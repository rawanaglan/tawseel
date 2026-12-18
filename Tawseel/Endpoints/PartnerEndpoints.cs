using Tawseel.Data;
using static Tawseel.Data.Reply;

namespace Tawseel.Endpoints;

public static class PartnerEndpoints
{
    public record BusinessRequest(
        string? Name, string? Description, string? LinkWebsite, int? ZoneId,
        TimeOnly? OpeningHour, TimeOnly? ClosingHour, int? ExpectedDeliveryTime, string? Phone,
        string? BusinessType, string? CuisineType, string? FoodCategory, string? PharmacyType);
    public record InfoRequest(TimeOnly? OpeningHour, TimeOnly? ClosingHour, string? Phone, string? LinkWebsite);
    public record ProductRequest(int? ProductId, string? Name, string? Description, string? Category, decimal? Price, bool? IsAvailable);
    public record StatusRequest(bool? IsAvailable);
    public record DiscountRequest(decimal? DiscountAmount);

    public static void MapPartnerEndpoints(this WebApplication app)
    {
        var g = app.MapGroup("/api/partner").RequireAuthorization(p => p.RequireRole("partner"));

        g.MapGet("/profile", async (HttpContext ctx, Db db) =>
            Ok(await db.OneAsync("SELECT * FROM dbo.h_PartnerProfile(@partner_id)", new { partner_id = ctx.UserId() })));

        // 3.4.b My business and where it stands
        g.MapGet("/business", async (HttpContext ctx, Db db) =>
        {
            var business = await MyBusiness(db, ctx.UserId());
            var phones = business is null
                ? new List<Dictionary<string, object?>>()
                : await db.QueryAsync("SELECT * FROM dbo.h_BusinessPhones(@business_id)", new { business_id = business["business_id"] });
            return Ok(new { business, phones });
        });

        g.MapPost("/business", async (BusinessRequest r, HttpContext ctx, Db db) =>
        {
            var res = await db.ExecAsync("Register_Business", new
            {
                partner_id = ctx.UserId(), name = N(r.Name), description = N(r.Description), link_website = N(r.LinkWebsite),
                zone_id = r.ZoneId, opening_hour = r.OpeningHour, closing_hour = r.ClosingHour,
                expected_delivery_time = r.ExpectedDeliveryTime, phone = N(r.Phone), business_type = N(r.BusinessType),
                cuisine_type = N(r.CuisineType), food_category = N(r.FoodCategory), pharmacy_type = N(r.PharmacyType),
            });
            return Of(res.Code, $"{r.Name} was sent for review. You'll see it go Active here once an admin approves it.",
                (-3, "Only partners can register a business.", "Sign in with your partner account."),
                (-1, "Some business details are missing or not valid.",
                    "Fill in the name, zone, hours and delivery time. A restaurant needs a cuisine and food category; a pharmacy needs a pharmacy type. The phone must be 11 digits."),
                (-2, "You already have a business on Tawseel.", "You can only register again if your business was rejected."));
        });

        g.MapPost("/business/info", async (InfoRequest r, HttpContext ctx, Db db) =>
        {
            var business = await MyBusiness(db, ctx.UserId());
            if (business is null) return Fail("You haven't registered a business yet.", "Register your business first.");
            var res = await db.ExecAsync("Update_Business_Info", new
            {
                business_id = business["business_id"], opening_hour = r.OpeningHour, closing_hour = r.ClosingHour,
                phone = N(r.Phone), link_website = N(r.LinkWebsite),
            });
            return Of(res.Code, N(r.Phone) is null ? "Your business details were updated." : $"Your details were updated and {r.Phone} was added.",
                (-1, "The phone number must be exactly 11 digits.", "Fix the number, or leave it empty."),
                (-2, $"{r.Phone} is already one of your phone numbers.", "Enter a different number, or leave it empty."));
        });

        // 3.4.c Products
        g.MapGet("/products", async (HttpContext ctx, Db db) => Ok(new
        {
            products = await db.QueryAsync("SELECT * FROM dbo.h_MyProducts(@partner_id) ORDER BY category, product_name", new { partner_id = ctx.UserId() }),
            categories = await db.QueryAsync("SELECT category FROM h_ProductCategories ORDER BY category"),
        }));

        g.MapPost("/products", async (ProductRequest r, HttpContext ctx, Db db) =>
        {
            var business = await MyBusiness(db, ctx.UserId());
            if (business is null) return Fail("You haven't registered a business yet.", "Register your business before adding products.");
            var res = await db.ExecAsync("Upsert_Product", new
            {
                business_id = business["business_id"], product_id = r.ProductId, name = N(r.Name), description = N(r.Description),
                category = N(r.Category), price = r.Price, is_available = r.IsAvailable,
            });
            return Of(res.Code, r.ProductId is null ? $"{r.Name} was added to your menu." : $"{r.Name} was saved.",
                (-1, "Some product details are missing or not valid.",
                    "Enter a name, a category and a price above 0. If the product has a discount, the price must stay at least double the discount."),
                (-3, "This product belongs to another business.", "You can only edit your own products."),
                (-4, "Your business is suspended, so products can't be changed.", "Wait until an admin reinstates your business."));
        });

        g.MapPost("/products/{id:int}/status", async (int id, StatusRequest r, HttpContext ctx, Db db) =>
        {
            var product = await MyProduct(db, ctx.UserId(), id);
            if (product is null) return Fail("This product isn't on your menu.", "Refresh the page.", -3);
            var res = await db.ExecAsync("Toggle_Product_Status", new { product_id = id, is_available = r.IsAvailable });
            var name = product["product_name"];
            return Of(res.Code, r.IsAvailable == true ? $"{name} is back on your menu." : $"{name} is hidden from customers.",
                (-1, "Choose whether the product is available.", "Try the switch again."),
                (-4, "Your business is suspended, so products can't be switched on.", "Wait until an admin reinstates your business."));
        });

        g.MapPost("/products/{id:int}/discount", async (int id, DiscountRequest r, HttpContext ctx, Db db) =>
        {
            var product = await MyProduct(db, ctx.UserId(), id);
            if (product is null) return Fail("This product isn't on your menu.", "Refresh the page.", -3);
            var res = await db.ExecAsync("Set_Product_Promotion", new { product_id = id, discount_amount = r.DiscountAmount });
            var name = product["product_name"];
            return Of(res.Code,
                (r.DiscountAmount ?? 0) == 0 ? $"The discount on {name} was removed." : $"{name} is now {Money(r.DiscountAmount)} off.",
                (-1, "The discount must be between 0 and 50% of the price.", $"Enter at most {Money(Convert.ToDecimal(product["price"]) / 2)}."));
        });

        // 3.4.d Performance
        g.MapGet("/performance", async (DateOnly from, DateOnly to, HttpContext ctx, Db db) =>
        {
            var business = await MyBusiness(db, ctx.UserId());
            if (business is null) return Ok(null);
            var id = business["business_id"];
            return Ok(new
            {
                sales = await db.QueryAsync("SELECT * FROM dbo.BusinessSalesReport(@business_id, @from_date, @to_date) ORDER BY revenue_per_product DESC",
                    new { business_id = id, from_date = from, to_date = to }),
                feedback = await db.OneAsync("SELECT * FROM dbo.BusinessFeedbackOverview(@business_id)", new { business_id = id }),
            });
        });
    }

    private static Task<Dictionary<string, object?>?> MyBusiness(Db db, int partnerId)
        => db.OneAsync("SELECT * FROM dbo.h_MyBusiness(@partner_id)", new { partner_id = partnerId });

    private static Task<Dictionary<string, object?>?> MyProduct(Db db, int partnerId, int productId)
        => db.OneAsync("SELECT * FROM dbo.h_MyProducts(@partner_id) WHERE product_id = @product_id",
            new { partner_id = partnerId, product_id = productId });
}
