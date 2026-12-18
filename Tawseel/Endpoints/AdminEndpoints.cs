using Tawseel.Data;
using static Tawseel.Data.Reply;

namespace Tawseel.Endpoints;

public static class AdminEndpoints
{
    public record ReasonRequest(string? Reason);
    public record CreateAdminRequest(
        string? FirstName, string? MiddleName, string? LastName, string? Username, string? Password,
        string? Email, string? Phone, DateOnly? Dob, string? Role, int? ZoneId);
    public record ZoneRequest(int? ZoneId);
    public record VoucherRequest(int? CustomerId, string? PromoCode, bool? IsPercentage, decimal? Amount, DateOnly? ExpiryDate);
    public record NewZoneRequest(string? ZoneName, decimal? DeliveryFee);
    public record FeeRequest(decimal? NewFee);

    private const string NotSuper = "Only a Super Admin can do this.";
    private const string AskSuper = "Ask a Super Admin to do it for you.";

    public static void MapAdminEndpoints(this WebApplication app)
    {
        var g = app.MapGroup("/api/admin").RequireAuthorization(p => p.RequireRole("admin"));

        // 3.2.a Home page: my name, my role and (for a Zone Admin) my zone.
        g.MapGet("/profile", async (HttpContext ctx, Db db) =>
            Ok(await db.OneAsync("SELECT * FROM dbo.h_AdminProfile(@admin_id)", new { admin_id = ctx.UserId() })));

        // 3.3.a Platform dashboard
        g.MapGet("/dashboard", async (Db db) => Ok(new
        {
            health = await db.OneAsync("SELECT * FROM dbo.Platform_Health_Snapshot()"),
            mismatches = await db.QueryAsync("SELECT * FROM dbo.Reconcile_Order_Totals() ORDER BY order_id"),
        }));

        // ---------------------------------------------------------------- businesses
        // 3.2.b
        g.MapGet("/pending", async (Db db) =>
            Ok(await db.QueryAsync("SELECT * FROM PendingBusinessApprovals ORDER BY business_id")));

        g.MapPost("/businesses/{id:int}/approve", async (int id, HttpContext ctx, Db db) =>
        {
            var name = await BusinessName(db, id);
            var r = await db.ExecAsync("Approve_Business", new { business_id = id, admin_id = ctx.UserId() });
            return Of(r.Code, $"{name} was approved and is now open to customers.",
                (-1, "This business no longer exists.", "Refresh the list."),
                (-3, $"{name} is outside your zone.", "Only a Super Admin or the admin of its zone can review it."),
                (-4, $"{name} is no longer waiting for approval.", "Refresh the list to see its current status."));
        });

        g.MapPost("/businesses/{id:int}/reject", async (int id, HttpContext ctx, Db db) =>
        {
            var name = await BusinessName(db, id);
            var r = await db.ExecAsync("Reject_Business", new { business_id = id, admin_id = ctx.UserId() });
            return Of(r.Code, $"{name} was rejected. The partner can correct it and register again.",
                (-1, "This business no longer exists.", "Refresh the list."),
                (-3, $"{name} is outside your zone.", "Only a Super Admin or the admin of its zone can review it."),
                (-4, $"{name} is no longer waiting for approval.", "Refresh the list to see its current status."));
        });

        // 3.2.c Browse all businesses, filtered by status and type
        g.MapGet("/businesses", async (string? status, string? type, Db db) => Ok(new
        {
            businesses = await db.QueryAsync(
                @"SELECT * FROM allBusinessProfiles
                  WHERE (@status IS NULL OR status = @status) AND (@type IS NULL OR business_type = @type)
                  ORDER BY business_name",
                new { status = N(status), type = N(type) }),
            suspended = await db.QueryAsync("SELECT * FROM h_SuspendedBusinesses"),
        }));

        g.MapPost("/businesses/{id:int}/suspend", async (int id, ReasonRequest req, HttpContext ctx, Db db) =>
        {
            var name = await BusinessName(db, id);
            var r = await db.ExecAsync("Suspend_Business", new { business_id = id, admin_id = ctx.UserId(), reason = N(req.Reason) });
            return Of(r.Code, $"{name} is suspended. Its products are hidden and open orders were cancelled and refunded.",
                (-1, "A reason is needed to suspend a business.", "Write why it is being suspended."),
                (-3, $"{name} is outside your zone.", "Only a Super Admin or the admin of its zone can suspend it."),
                (-4, $"Only an Active business can be suspended, and {name} is not Active.", "Refresh the list to see its status."));
        });

        g.MapPost("/businesses/{id:int}/reinstate", async (int id, HttpContext ctx, Db db) =>
        {
            var name = await BusinessName(db, id);
            var r = await db.ExecAsync("Reinstate_Business", new { business_id = id, super_admin_id = ctx.UserId() });
            return Of(r.Code, $"{name} is Active again. The partner can now switch its products back on.",
                (-1, "This business no longer exists.", "Refresh the list."),
                (-3, NotSuper, AskSuper),
                (-4, $"{name} is not suspended.", "Refresh the list to see its status."));
        });

        // ---------------------------------------------------------------- admins (Super Admin)
        g.MapGet("/admins", async (Db db) =>
            Ok(await db.QueryAsync("SELECT * FROM h_AdminList ORDER BY role DESC, admin_name")));

        g.MapPost("/admins", async (CreateAdminRequest r, HttpContext ctx, Db db) =>
        {
            var res = await db.ExecAsync("Create_Admin", new
            {
                first_name = N(r.FirstName), middle_name = N(r.MiddleName), last_name = N(r.LastName),
                username = N(r.Username), password = r.Password, email = N(r.Email), phone = N(r.Phone), dob = r.Dob,
                role = N(r.Role), zone_id = r.Role == "Zone Admin" ? r.ZoneId : null, super_admin_id = ctx.UserId(),
            });
            return Of(res.Code, $"{r.FirstName} {r.LastName} can now sign in as a {r.Role}.",
                (-3, NotSuper, AskSuper),
                (-1, "Some details are missing or not valid.",
                    "Fill in every required field. A Zone Admin needs a zone; a Super Admin has none. The phone must be 11 digits."),
                (-2, "That username or email is already used.", "Choose another username or email."));
        });

        g.MapPost("/admins/{id:int}/zone", async (int id, ZoneRequest req, HttpContext ctx, Db db) =>
        {
            var r = await db.ExecAsync("Assign_Admin_Zone", new { admin_id = id, zone_id = req.ZoneId, super_admin_id = ctx.UserId() });
            var zone = await ZoneName(db, req.ZoneId);
            return Of(r.Code, $"The admin now manages {zone}.",
                (-3, NotSuper, AskSuper),
                (-1, "Only a Zone Admin can be moved to a zone.", "Pick a Zone Admin and an existing zone."));
        });

        // ---------------------------------------------------------------- customers, vouchers, blacklist
        g.MapGet("/customers", async (Db db) => Ok(new
        {
            customers = await db.QueryAsync("SELECT * FROM h_CustomerList ORDER BY customer_name"),
            blacklisted = await db.QueryAsync("SELECT * FROM h_BlacklistedCustomers ORDER BY customer_name"),
        }));

        g.MapGet("/vouchers", async (Db db) =>
            Ok(await db.QueryAsync("SELECT * FROM ActiveVouchers ORDER BY expiry_date, promo_code")));

        g.MapPost("/vouchers", async (VoucherRequest r, HttpContext ctx, Db db) =>
        {
            var customer = await CustomerName(db, r.CustomerId);
            var res = await db.ExecAsync("Issue_Voucher", new
            {
                customer_id = r.CustomerId, promo_code = N(r.PromoCode), is_percentage = r.IsPercentage,
                amount = r.Amount, expiry_date = r.ExpiryDate, admin_id = ctx.UserId(),
            });
            return Of(res.Code, $"The voucher {r.PromoCode} was issued to {customer}.",
                (-3, $"{customer} is blacklisted, so they can't receive vouchers.", "Lift the blacklist first, or choose another customer."),
                (-1, "The voucher details are not valid.",
                    "Pick a customer, enter a code, an amount above 0 (a percentage must be 1 to 100) and an expiry date from today on."),
                (-2, $"The promo code {r.PromoCode} already exists.", "Choose another code."));
        });

        g.MapPost("/customers/{id:int}/blacklist", async (int id, ReasonRequest req, HttpContext ctx, Db db) =>
        {
            var customer = await CustomerName(db, id);
            var r = await db.ExecAsync("Blacklist_Customer", new { customer_id = id, admin_id = ctx.UserId(), reason = N(req.Reason) });
            return Of(r.Code, $"{customer} is blacklisted. Their open orders were cancelled and refunded, and their vouchers removed.",
                (-1, "A reason is needed to blacklist a customer.", "Write why the customer is being blacklisted."),
                (-3, $"{customer} has no address in your zone.", "Only a Super Admin or the admin of their zone can blacklist them."),
                (-4, $"{customer} is already blacklisted.", "Nothing to do."));
        });

        g.MapPost("/customers/{id:int}/lift", async (int id, HttpContext ctx, Db db) =>
        {
            var customer = await CustomerName(db, id);
            var r = await db.ExecAsync("Lift_Customer_Blacklist", new { customer_id = id, admin_id = ctx.UserId() });
            return Of(r.Code, $"{customer} can use Tawseel again.",
                (-3, "Only the admin who blacklisted this customer can lift it.", "Ask that admin to lift the blacklist."),
                (-4, $"{customer} is not blacklisted.", "Refresh the list."));
        });

        // ---------------------------------------------------------------- zones (3.3.b)
        g.MapGet("/zones", async (Db db) =>
            Ok(await db.QueryAsync("SELECT * FROM h_ZoneList ORDER BY zone_name")));

        g.MapPost("/zones", async (NewZoneRequest r, HttpContext ctx, Db db) =>
        {
            var res = await db.ExecAsync("Create_Zone", new { zone_name = N(r.ZoneName), delivery_fee = r.DeliveryFee, super_admin_id = ctx.UserId() });
            return Of(res.Code, $"{r.ZoneName} was added with a delivery fee of {Money(r.DeliveryFee)}.",
                (-3, NotSuper, AskSuper),
                (-1, "Enter a zone name and a delivery fee of 0 or more.", "Fix the highlighted fields."),
                (-2, $"A zone called {r.ZoneName} already exists.", "Choose another name."));
        });

        g.MapPost("/zones/{id:int}/fee", async (int id, FeeRequest r, HttpContext ctx, Db db) =>
        {
            var zone = await ZoneName(db, id);
            var res = await db.ExecAsync("Update_Zone_Fee", new { zone_id = id, new_fee = r.NewFee, super_admin_id = ctx.UserId() });
            return Of(res.Code, $"Delivery in {zone} now costs {Money(r.NewFee)}. Orders already placed keep their old fee.",
                (-3, NotSuper, AskSuper),
                (-1, "The fee must be 0 or more.", "Enter a valid amount."));
        });

        // ---------------------------------------------------------------- insights
        // 3.3.c Zone comparison for a date range
        g.MapGet("/insights/zones", async (DateOnly from, DateOnly to, Db db) =>
        {
            var zones = await db.QueryAsync("SELECT * FROM h_ZoneList ORDER BY zone_id");
            var reports = new List<Dictionary<string, object?>>();
            foreach (var z in zones)
                reports.AddRange(await db.QueryAsync("SELECT * FROM dbo.ZoneOrderReport(@zone_id, @from_date, @to_date)",
                    new { zone_id = z["zone_id"], from_date = from, to_date = to }));
            return Ok(new
            {
                zones,
                businesses = await db.QueryAsync("SELECT * FROM BusinessesPerZone"),
                delivery = await db.QueryAsync("SELECT * FROM ZoneDeliveryPerformance"),
                orders = reports,
            });
        });

        // 3.3.d Revenue of a day
        g.MapGet("/insights/revenue", async (DateOnly date, Db db) => Ok(new
        {
            rows = await db.QueryAsync("SELECT * FROM dbo.Daily_Revenue_Report(@report_date) ORDER BY zone_name, business_type",
                new { report_date = date }),
            days = await db.QueryAsync("SELECT TOP 10 * FROM h_OrderDays ORDER BY order_day DESC"),
        }));

        // 3.3.e Riders
        g.MapGet("/insights/riders", async (DateOnly from, DateOnly to, Db db) => Ok(new
        {
            top = await db.QueryAsync("SELECT * FROM dbo.TopRiders(@from_date, @to_date) ORDER BY rider_rank",
                new { from_date = from, to_date = to }),
            all = await db.QueryAsync("SELECT * FROM RiderPerformanceSummary ORDER BY rider_name"),
        }));

        // 3.3.f Market
        g.MapGet("/insights/market", async (Db db) => Ok(new
        {
            products = await db.QueryAsync("SELECT * FROM TopSellingProducts ORDER BY units_sold DESC, product_id"),
            ratings = await db.QueryAsync("SELECT * FROM BusinessRatingsSummary ORDER BY avg_rating DESC, ratings_count DESC"),
        }));
    }

    private static async Task<string> BusinessName(Db db, int id)
        => (await db.OneAsync("SELECT business_name FROM allBusinessProfiles WHERE business_id = @id", new { id }))?["business_name"] as string
           ?? "This business";

    private static async Task<string> CustomerName(Db db, int? id)
        => (await db.OneAsync("SELECT customer_name FROM h_CustomerList WHERE customer_id = @id", new { id }))?["customer_name"] as string
           ?? "the customer";

    private static async Task<string> ZoneName(Db db, int? id)
        => (await db.OneAsync("SELECT zone_name FROM h_ZoneList WHERE zone_id = @id", new { id }))?["zone_name"] as string
           ?? "the zone";
}
