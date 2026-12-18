using System.Security.Claims;

namespace Tawseel.Data;

/// <summary>
/// Turns Milestone 2 return codes into messages a person understands: what went wrong
/// (message) and what to do about it (fix). Raw SQL errors and bare codes never reach the page.
/// </summary>
public static class Reply
{
    /// <summary>Messages used when an action has no specific message for a code (Table 3.1).</summary>
    private static readonly Dictionary<int, (string Message, string Fix)> Generic = new()
    {
        [-1] = ("Some of the information is missing or not valid.", "Check the highlighted fields and try again."),
        [-2] = ("This already exists.", "Use a different value."),
        [-3] = ("You are not allowed to do this.", "Sign in with an account that has permission, or contact support."),
        [-4] = ("This can't be done in its current state.", "Refresh the page to see the latest status."),
        [-5] = ("This doesn't deliver to your active address.", "Change your active address or choose another business."),
        [-6] = ("You can order at most 10 of one product.", "Lower the quantity."),
        [-7] = ("The payment can't be made.", "Choose another payment method."),
        [-8] = ("No rider is available in your zone right now.", "Try again in a few minutes."),
        [-9] = ("There is nothing to process.", "Add something first, then try again."),
    };

    /// <summary>Data for a page. The page renders it; no message is shown.</summary>
    public static IResult Ok(object? data) => Results.Json(new { ok = true, code = 0, data });

    /// <summary>A success message, optionally with data.</summary>
    public static IResult Done(string message, object? data = null)
        => Results.Json(new { ok = true, code = 0, message, data });

    /// <summary>A failure with a reason and how to fix it.</summary>
    public static IResult Fail(string message, string fix, int code = -1)
        => Results.Json(new { ok = false, code, message, fix });

    /// <summary>
    /// Picks the message for a procedure's return code. Cases are (code, message, fix);
    /// codes without a case fall back to the generic table.
    /// </summary>
    public static IResult Of(int code, string success, params (int Code, string Message, string Fix)[] cases)
        => Of(code, success, null, cases);

    public static IResult Of(int code, string success, object? data, params (int Code, string Message, string Fix)[] cases)
    {
        if (code == 0) return Done(success, data);
        foreach (var c in cases)
            if (c.Code == code) return Fail(c.Message, c.Fix, code);
        (string Message, string Fix) g = Generic.TryGetValue(code, out var found)
            ? found
            : ("That didn't work.", "Refresh the page and try again.");
        return Fail(g.Message, g.Fix, code);
    }

    /// <summary>Empty text becomes NULL so optional fields are stored as "not given".</summary>
    public static string? N(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    public static string Money(object? value) => $"EGP {Convert.ToDecimal(value ?? 0):0.00}";
}

public static class UserExtensions
{
    /// <summary>The signed-in user's id. Users never type their own id.</summary>
    public static int UserId(this HttpContext context)
        => int.Parse(context.User.FindFirstValue(ClaimTypes.NameIdentifier)!);
}
