using Tawseel.Data;
using static Tawseel.Data.Reply;

namespace Tawseel.Endpoints;

public static class RiderEndpoints
{
    public record AvailabilityRequest(bool? IsAvailable);

    public static void MapRiderEndpoints(this WebApplication app)
    {
        var g = app.MapGroup("/api/rider").RequireAuthorization(p => p.RequireRole("rider"));

        // Home: profile with current availability
        g.MapGet("/profile", async (HttpContext ctx, Db db) => Ok(new
        {
            profile = await db.OneAsync("SELECT * FROM dbo.h_RiderProfile(@rider_id)", new { rider_id = ctx.UserId() }),
            ratings = await db.OneAsync("SELECT * FROM dbo.My_Rating_Summary(@rider_id)", new { rider_id = ctx.UserId() }),
        }));

        // 3.4.e Switch availability
        g.MapPost("/availability", async (AvailabilityRequest r, HttpContext ctx, Db db) =>
        {
            var res = await db.ExecAsync("Set_Rider_Availability", new { rider_id = ctx.UserId(), is_available = r.IsAvailable });
            return Of(res.Code,
                r.IsAvailable == true ? "You're online. New orders in your zone can be assigned to you." : "You're offline. No new orders will be assigned to you.",
                (-3, "This account isn't a rider.", "Sign in with your rider account."),
                (-1, "Choose online or offline.", "Try the switch again."));
        });

        // 3.4.f Active deliveries
        g.MapGet("/deliveries", async (HttpContext ctx, Db db) =>
            Ok(await db.QueryAsync("SELECT * FROM dbo.My_Active_Deliveries(@rider_id) ORDER BY assigned_at, delivery_id",
                new { rider_id = ctx.UserId() })));

        g.MapPost("/deliveries/{id:int}/pickup", async (int id, HttpContext ctx, Db db) =>
        {
            var delivery = await MyDelivery(db, ctx.UserId(), id);
            if (delivery is null) return Fail("This delivery isn't assigned to you.", "Refresh your deliveries.", -3);
            var res = await db.ExecAsync("Mark_Picked_Up", new { delivery_id = id });
            return Of(res.Code, $"Picked up from {delivery["business_name"]}. Head to {delivery["customer_name"]}.",
                (-1, "This delivery no longer exists.", "Refresh your deliveries."),
                (-4, "This order can't be picked up now. It may have been cancelled or already picked up.", "Refresh your deliveries."));
        });

        g.MapPost("/deliveries/{id:int}/deliver", async (int id, HttpContext ctx, Db db) =>
        {
            var delivery = await MyDelivery(db, ctx.UserId(), id);
            if (delivery is null) return Fail("This delivery isn't assigned to you.", "Refresh your deliveries.", -3);
            var res = await db.ExecAsync("Mark_Delivered", new { delivery_id = id });
            return Of(res.Code, $"Delivered to {delivery["customer_name"]}. Nice work.",
                (-1, "This delivery no longer exists.", "Refresh your deliveries."),
                (-4, "Mark the order as picked up before delivering it.", "Use Picked up first."));
        });

        // 3.4.g Performance
        g.MapGet("/performance", async (DateOnly from, DateOnly to, HttpContext ctx, Db db) =>
        {
            var args = new { rider_id = ctx.UserId(), from_date = from, to_date = to };
            return Ok(new
            {
                earnings = await db.OneAsync("SELECT * FROM dbo.My_Earnings(@rider_id, @from_date, @to_date)", args),
                ratings = await db.OneAsync("SELECT * FROM dbo.My_Rating_Summary(@rider_id)", new { rider_id = ctx.UserId() }),
                history = await db.QueryAsync("SELECT * FROM dbo.My_Delivery_History(@rider_id, @from_date, @to_date) ORDER BY assigned_at DESC", args),
            });
        });
    }

    private static Task<Dictionary<string, object?>?> MyDelivery(Db db, int riderId, int deliveryId)
        => db.OneAsync("SELECT * FROM dbo.My_Active_Deliveries(@rider_id) WHERE delivery_id = @delivery_id",
            new { rider_id = riderId, delivery_id = deliveryId });
}
