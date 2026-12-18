using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Tawseel.Data;
using static Tawseel.Data.Reply;

namespace Tawseel.Endpoints;

public static class AuthEndpoints
{
    // 4.3.d - 4.3.g: one login function per user type.
    private static readonly Dictionary<string, string> LoginFunction = new()
    {
        ["customer"] = "CustomerLoginValidation",
        ["partner"] = "PartnerLoginValidation",
        ["rider"] = "RiderLoginValidation",
        ["admin"] = "AdminLoginValidation",
    };

    public record LoginRequest(string? Role, string? Username, string? Password);

    public record RegisterRequest(
        string? FirstName, string? MiddleName, string? LastName,
        string? Username, string? Password, string? Email, string? Phone, DateOnly? Dob,
        string? VehicleType, string? PlateNo, string? LicenseNo, int? ZoneId);

    public record PasswordRequest(string? OldPassword, string? NewPassword, string? NewPasswordRepeat);

    public static void MapAuthEndpoints(this WebApplication app)
    {
        var g = app.MapGroup("/api/auth");

        // Zones are needed on the public rider registration form.
        app.MapGet("/api/zones", async (Db db) =>
            Ok(await db.QueryAsync("SELECT * FROM h_ZoneList ORDER BY zone_name")));

        g.MapGet("/me", (HttpContext ctx) =>
        {
            if (ctx.User.Identity?.IsAuthenticated != true) return Results.Json(new { ok = false }, statusCode: 401);
            return Ok(new
            {
                userId = ctx.UserId(),
                role = ctx.User.FindFirstValue(ClaimTypes.Role),
                name = ctx.User.FindFirstValue(ClaimTypes.Name),
            });
        });

        g.MapPost("/login", async (LoginRequest req, HttpContext ctx, Db db) =>
        {
            var role = req.Role?.ToLowerInvariant() ?? "";
            if (!LoginFunction.TryGetValue(role, out var function))
                return Fail("Choose who you are signing in as.", "Pick Customer, Partner, Rider or Admin.");
            if (string.IsNullOrWhiteSpace(req.Username) || string.IsNullOrEmpty(req.Password))
                return Fail("Enter your username and password.", "Both fields are required.");

            var signedIn = await SignIn(ctx, db, role, function, req.Username.Trim(), req.Password);
            return signedIn is null
                ? Fail("Wrong username or password.", "Check both and try again. Passwords are case-sensitive.", 0)
                : Done($"Welcome back, {signedIn.Value.Name}.", new { role, name = signedIn.Value.Name });
        });

        // 4.3.a Customer_Register, 4.3.b Partner_Register, 4.3.c Rider_Register
        g.MapPost("/register/{role}", async (string role, RegisterRequest r, HttpContext ctx, Db db) =>
        {
            role = role.ToLowerInvariant();
            ProcResult result;
            var common = new
            {
                first_name = N(r.FirstName), middle_name = N(r.MiddleName), last_name = N(r.LastName),
                username = N(r.Username), password = r.Password, email = N(r.Email), phone = N(r.Phone), dob = r.Dob,
            };

            switch (role)
            {
                case "customer":
                    result = await db.ExecAsync("Customer_Register", common);
                    break;
                case "partner":
                    result = await db.ExecAsync("Partner_Register", common);
                    break;
                case "rider":
                    result = await db.ExecAsync("Rider_Register", new
                    {
                        common.first_name, common.middle_name, common.last_name, common.username,
                        common.password, common.email, common.phone, common.dob,
                        vehicle_type = N(r.VehicleType), plate_no = N(r.PlateNo),
                        license_no = N(r.LicenseNo), zone_id = r.ZoneId,
                    });
                    break;
                default:
                    return Fail("Admins can't register here.", "Ask a Super Admin to create your admin account.", -3);
            }

            if (result.Code != 0)
                return Of(result.Code, "",
                    (-1, "Some details are missing or not valid.",
                        "Fill in first name, last name, username, password and email. The phone must be 11 digits and the birth date can't be in the future."),
                    (-2, role == "rider"
                            ? "That username, email, plate number or license number is already registered."
                            : "That username or email is already registered.",
                        "Choose another one, or sign in if this is your account."));

            // Registration succeeded: sign the new user in straight away.
            var signedIn = await SignIn(ctx, db, role, LoginFunction[role], common.username!, r.Password!);
            return Done($"Your account is ready, {signedIn?.Name ?? common.first_name}.", new { role, name = signedIn?.Name });
        });

        g.MapPost("/logout", async (HttpContext ctx) =>
        {
            await ctx.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return Done("You are signed out.");
        });

        // 4.3.h Change_Password (any signed-in user)
        g.MapPost("/password", async (PasswordRequest r, HttpContext ctx, Db db) =>
        {
            var result = await db.ExecAsync("Change_Password", new
            {
                user_id = ctx.UserId(),
                old_password = r.OldPassword,
                new_password = r.NewPassword,
                new_password_repeat = r.NewPasswordRepeat,
                success = false,
            }, "success");

            return Of(result.Code, "Your password was changed. Use the new one next time you sign in.",
                (-1, "The password wasn't changed.",
                    "Check that your current password is right, that both new passwords match, and that the new one is different from the current one."));
        }).RequireAuthorization();
    }

    /// <summary>Validates with the Milestone 2 login function, then stores the user in the session cookie.</summary>
    private static async Task<(int Id, string Name)?> SignIn(HttpContext ctx, Db db, string role, string function, string username, string password)
    {
        var valid = await db.ScalarAsync<bool>($"SELECT dbo.{function}(@username, @password)", new { username, password });
        if (!valid) return null;

        var userId = await db.ScalarAsync<int?>("SELECT dbo.h_GetUserId(@username)", new { username });
        if (userId is null) return null;

        var name = await DisplayName(db, role, userId.Value) ?? username;

        var identity = new ClaimsIdentity(new[]
        {
            new Claim(ClaimTypes.NameIdentifier, userId.Value.ToString()),
            new Claim(ClaimTypes.Role, role),
            new Claim(ClaimTypes.Name, name),
        }, CookieAuthenticationDefaults.AuthenticationScheme);

        await ctx.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, new ClaimsPrincipal(identity));
        return (userId.Value, name);
    }

    private static async Task<string?> DisplayName(Db db, string role, int id) => role switch
    {
        "admin" => (await db.OneAsync("SELECT admin_name AS n FROM dbo.h_AdminProfile(@id)", new { id }))?["n"] as string,
        "partner" => (await db.OneAsync("SELECT partner_name AS n FROM dbo.h_PartnerProfile(@id)", new { id }))?["n"] as string,
        "rider" => (await db.OneAsync("SELECT rider_name AS n FROM dbo.h_RiderProfile(@id)", new { id }))?["n"] as string,
        "customer" => (await db.OneAsync("SELECT customer_name AS n FROM dbo.h_CustomerProfile(@id)", new { id }))?["n"] as string,
        _ => null,
    };
}
