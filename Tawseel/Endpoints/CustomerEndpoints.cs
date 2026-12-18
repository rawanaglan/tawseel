using Tawseel.Data;
using static Tawseel.Data.Reply;

namespace Tawseel.Endpoints;

public static class CustomerEndpoints
{
    public record AddressRequest(string? Description, int? ZoneId);
    public record CardRequest(string? CardNo, string? CardHolderName, DateOnly? ExpirationDate);
    public record CartItemRequest(int? ProductId, int? Quantity, string? Notes);
    public record CheckoutRequest(int? VoucherId, string? PaymentMethod, int? CardId);
    public record ReorderRequest(int? AddressId);
    public record FeedbackRequest(string? Headline, string? Description, int? Rating);
    public record RiderRatingRequest(int? RiderRating);
    public record FavoriteRequest(int? ItemId, string? ItemType);

    public static void MapCustomerEndpoints(this WebApplication app)
    {
        var g = app.MapGroup("/api/customer").RequireAuthorization(p => p.RequireRole("customer"));

        // ---------------------------------------------------------------- home & profile (3.5.a)
        g.MapGet("/profile", async (HttpContext ctx, Db db) => Ok(await Profile(db, ctx.UserId())));

        g.MapGet("/home", async (HttpContext ctx, Db db) =>
        {
            var me = ctx.UserId();
            var cartId = await ActiveCart(db, me);
            return Ok(new
            {
                profile = await Profile(db, me),
                recommended = await db.QueryAsync("SELECT * FROM dbo.Recommended_Products(@customer_id) ORDER BY product_id", new { customer_id = me }),
                orders = await db.QueryAsync("SELECT * FROM dbo.My_Order_History(@customer_id) ORDER BY order_date DESC", new { customer_id = me }),
                favorites = await db.QueryAsync("SELECT * FROM dbo.h_MyFavoriteBusinesses(@customer_id)", new { customer_id = me }),
                cartCount = cartId is null ? 0
                    : await db.ScalarAsync<int>("SELECT ISNULL(SUM(quantity), 0) FROM dbo.h_CartItems(@cart_id)", new { cart_id = cartId }),
            });
        });

        // ---------------------------------------------------------------- addresses (3.5.b)
        g.MapGet("/addresses", async (HttpContext ctx, Db db) => Ok(new
        {
            addresses = await db.QueryAsync("SELECT * FROM dbo.h_MyAddresses(@customer_id) ORDER BY is_active DESC, address_id", new { customer_id = ctx.UserId() }),
            zones = await db.QueryAsync("SELECT * FROM h_ZoneList ORDER BY zone_name"),
        }));

        g.MapPost("/addresses", async (AddressRequest r, HttpContext ctx, Db db) =>
        {
            var res = await db.ExecAsync("Add_Customer_Address", new { customer_id = ctx.UserId(), description = N(r.Description), zone_id = r.ZoneId });
            return Of(res.Code, $"{r.Description} was added and is now your active address.",
                (-3, "This account isn't a customer.", "Sign in with your customer account."),
                (-1, "Enter the address and choose its zone.", "Fill in both fields."));
        });

        g.MapPut("/addresses/{id:int}", async (int id, AddressRequest r, HttpContext ctx, Db db) =>
        {
            var res = await db.ExecAsync("Update_Delete_Customer_Address", new
            {
                customer_id = ctx.UserId(), address_id = id, description = N(r.Description), zone_id = r.ZoneId, action = "Update",
            });
            return Of(res.Code, "The address was updated.",
                (-1, "Enter the address and choose its zone.", "Fill in both fields."),
                (-3, "This address isn't yours.", "Refresh the page."),
                (-4, "An order on its way is being delivered to this address.", "Wait until it is delivered, then edit the address."));
        });

        g.MapDelete("/addresses/{id:int}", async (int id, HttpContext ctx, Db db) =>
        {
            var res = await db.ExecAsync("Update_Delete_Customer_Address", new
            {
                customer_id = ctx.UserId(), address_id = id, description = (string?)null, zone_id = (int?)null, action = "Delete",
            });
            return Of(res.Code, "The address was deleted.",
                (-1, "This address no longer exists.", "Refresh the page."),
                (-3, "This address isn't yours.", "Refresh the page."),
                (-4, "This address is used by a cart or an order, so it can't be deleted.",
                    "Addresses with order history are kept for your records. You can still edit it or choose another active address."));
        });

        g.MapPost("/addresses/{id:int}/activate", async (int id, HttpContext ctx, Db db) =>
        {
            var res = await db.ExecAsync("Change_Active_Address", new { customer_id = ctx.UserId(), new_address_id = id });
            return Of(res.Code, "Your active address changed. Businesses and your cart now follow this address.",
                (-3, "This address isn't yours.", "Refresh the page."));
        });

        // ---------------------------------------------------------------- cards (3.5.c)
        g.MapGet("/cards", async (HttpContext ctx, Db db) =>
            Ok(await db.QueryAsync("SELECT * FROM dbo.h_MyCards(@customer_id) ORDER BY expiration_date DESC", new { customer_id = ctx.UserId() })));

        g.MapPost("/cards", async (CardRequest r, HttpContext ctx, Db db) =>
        {
            var res = await db.ExecAsync("Add_Card", new
            {
                customer_id = ctx.UserId(), card_no = N(r.CardNo), card_holder_name = N(r.CardHolderName), expiration_date = r.ExpirationDate,
            });
            var last4 = r.CardNo is { Length: >= 4 } ? r.CardNo[^4..] : "";
            return Of(res.Code, $"The card ending in {last4} was saved.",
                (-3, "This account isn't a customer.", "Sign in with your customer account."),
                (-1, "The card details are not valid.", "Enter all 16 digits, the name on the card, and an expiry date that hasn't passed."),
                (-2, $"The card ending in {last4} is already saved.", "Use the saved card at checkout."));
        });

        // ---------------------------------------------------------------- cart (3.5.d)
        g.MapGet("/cart", async (HttpContext ctx, Db db) =>
        {
            var me = ctx.UserId();
            var cartId = await ActiveCart(db, me);
            return Ok(new
            {
                profile = await Profile(db, me),
                cartId,
                items = cartId is null ? new List<Dictionary<string, object?>>()
                    : await db.QueryAsync("SELECT * FROM dbo.h_CartItems(@cart_id) ORDER BY business_name, product_name", new { cart_id = cartId }),
            });
        });

        g.MapPost("/cart", async (HttpContext ctx, Db db) =>
        {
            var res = await db.ExecAsync("Create_Cart", new { customer_id = ctx.UserId() });
            return Of(res.Code, "Your cart is ready. Add products from businesses in your zone.", CreateCartCases);
        });

        g.MapPost("/cart/items", async (CartItemRequest r, HttpContext ctx, Db db) =>
        {
            var me = ctx.UserId();
            var opened = false;
            var cartId = await ActiveCart(db, me);
            if (cartId is null)
            {
                // No cart for the active address yet: open one first (Create_Cart), then add.
                var created = await db.ExecAsync("Create_Cart", new { customer_id = me });
                if (created.Code != 0) return Of(created.Code, "", CreateCartCases);
                cartId = await ActiveCart(db, me);
                opened = true;
            }

            var product = await ProductName(db, r.ProductId);
            var res = await db.ExecAsync("Add_To_Cart", new { cart_id = cartId, product_id = r.ProductId, quantity = r.Quantity, notes = N(r.Notes) });
            return Of(res.Code,
                (opened ? "We opened a cart for your active address. " : "") + $"{r.Quantity} × {product} added to your cart.",
                (-1, "Choose a product and a quantity of at least 1.", "Pick a quantity, then add again."),
                (-6, "You can order at most 10 of one product.", "Lower the quantity. Your cart already counts toward the 10."),
                (-4, $"{product} can't be added right now.", "It may be unavailable, or the business isn't open for orders. Try another product."),
                (-5, "This business doesn't deliver to your active address.", "Change your active address or choose a business in your zone."));
        });

        g.MapDelete("/cart/items/{productId:int}", async (int productId, HttpContext ctx, Db db) =>
        {
            var cartId = await ActiveCart(db, ctx.UserId());
            if (cartId is null) return Fail("You don't have an open cart.", "Start a cart first.", -1);
            var product = await ProductName(db, productId);
            var res = await db.ExecAsync("Remove_From_Cart", new { cart_id = cartId, product_id = productId });
            return Of(res.Code, $"{product} was removed from your cart.",
                (-1, $"{product} isn't in your cart.", "Refresh the cart."),
                (-4, "This cart can no longer be changed.", "Refresh the cart."));
        });

        // ---------------------------------------------------------------- checkout (3.5.e)
        g.MapGet("/checkout", async (HttpContext ctx, Db db) =>
        {
            var me = ctx.UserId();
            var profile = await Profile(db, me);
            var cartId = await ActiveCart(db, me);
            var items = cartId is null ? new List<Dictionary<string, object?>>()
                : await db.QueryAsync("SELECT * FROM dbo.h_CartItems(@cart_id) ORDER BY business_name, product_name", new { cart_id = cartId });
            var subtotal = items.Sum(i => Convert.ToDecimal(i["line_total"]));

            var zone = profile?["active_zone_id"] is null ? null
                : await db.OneAsync("SELECT * FROM h_ZoneList WHERE zone_id = @zone_id", new { zone_id = profile["active_zone_id"] });

            // Each voucher with what it would save on this cart (Calculate_Voucher_Discount).
            var vouchers = await db.QueryAsync("SELECT * FROM dbo.h_MyVouchers(@customer_id) ORDER BY expiry_date", new { customer_id = me });
            foreach (var v in vouchers)
                v["discount"] = await db.ScalarAsync<decimal>("SELECT dbo.Calculate_Voucher_Discount(@voucher_id, @order_subtotal)",
                    new { voucher_id = v["voucher_id"], order_subtotal = subtotal });

            var businessIds = items.Select(i => i["business_id"]).Distinct().ToList();
            var businesses = new List<Dictionary<string, object?>>();
            foreach (var id in businessIds)
            {
                var card = await db.OneAsync("SELECT * FROM h_BusinessCards WHERE business_id = @id", new { id });
                if (card is not null) businesses.Add(card);
            }

            return Ok(new
            {
                profile, cartId, items, subtotal, zone, vouchers, businesses,
                cards = await db.QueryAsync("SELECT * FROM dbo.h_MyCards(@customer_id) ORDER BY expiration_date DESC", new { customer_id = me }),
            });
        });

        g.MapPost("/checkout", async (CheckoutRequest r, HttpContext ctx, Db db) =>
        {
            var me = ctx.UserId();
            var cartId = await ActiveCart(db, me);
            if (cartId is null) return Fail("Your cart is empty.", "Add products before checking out.", -9);

            var res = await db.ExecAsync("Checkout_Cart", new
            {
                cart_id = cartId, voucher_id = r.VoucherId, payment_method = N(r.PaymentMethod),
                card_id = r.PaymentMethod == "Card" ? r.CardId : null,
            });

            object? order = null;
            if (res.Code == 0)
                order = await db.OneAsync("SELECT TOP 1 * FROM dbo.My_Order_History(@customer_id) ORDER BY order_id DESC", new { customer_id = me });

            var fourMessage = res.Code == -4 ? await WhyCartBlocked(db, cartId.Value, r.VoucherId) : default;

            return Of(res.Code, order is null ? "Your order was placed." : $"Order #{((Dictionary<string, object?>)order)["order_id"]} was placed. Riders are on their way to pick it up.",
                order,
                (-1, "The voucher or payment method isn't valid.", "Choose Cash, Card or Wallet, and a voucher that hasn't expired."),
                (-3, "Your account can't check out, or this voucher isn't yours.", "Remove the voucher and try again. If your account is blacklisted, contact support."),
                (-4, fourMessage.Message ?? "Something in your cart can't be ordered right now.", fourMessage.Fix ?? "Refresh the cart and try again."),
                (-5, "Some products are from a business that doesn't deliver to your active address.", "Remove them, or switch to an address in their zone."),
                (-7, r.PaymentMethod == "Wallet" ? "Your wallet balance is not enough for this order." : "Choose a saved card that hasn't expired.",
                    r.PaymentMethod == "Wallet" ? "Choose Cash or Card." : "Pick another card, add a new one, or pay with Cash."),
                (-8, "No rider is available in your zone right now.", "Try again in a few minutes."),
                (-9, "Your cart is empty.", "Add products before checking out."));
        });

        // ---------------------------------------------------------------- orders (3.6.c-e)
        g.MapGet("/orders", async (HttpContext ctx, Db db) =>
        {
            var orders = await db.QueryAsync("SELECT * FROM dbo.My_Order_History(@customer_id) ORDER BY order_date DESC", new { customer_id = ctx.UserId() });
            foreach (var o in orders)
                o["parts"] = await db.QueryAsync("SELECT * FROM dbo.h_OrderSubOrders(@order_id) ORDER BY suborder_id", new { order_id = o["order_id"] });
            return Ok(new
            {
                orders,
                zones = await db.QueryAsync("SELECT * FROM ZoneDeliveryPerformance"),
                addresses = await db.QueryAsync("SELECT * FROM dbo.h_MyAddresses(@customer_id) ORDER BY is_active DESC, address_id", new { customer_id = ctx.UserId() }),
            });
        });

        g.MapPost("/orders/{id:int}/cancel", async (int id, HttpContext ctx, Db db) =>
        {
            var order = await MyOrder(db, ctx.UserId(), id);
            if (order is null) return Fail("This order isn't yours.", "Refresh your orders.", -3);
            var refund = Convert.ToDecimal(order["total_amount"]) - Convert.ToDecimal(order["refunded_amount"] ?? 0m);
            var res = await db.ExecAsync("Cancel_Order", new { order_id = id });
            var how = (order["payment_method"] as string) == "Cash"
                ? "You paid cash on delivery, so nothing was charged."
                : $"{Money(refund)} went back to your wallet.";
            return Of(res.Code, $"Order #{id} was cancelled. {how}",
                (-1, "This order no longer exists.", "Refresh your orders."),
                (-4, "This order can't be cancelled because part of it was already picked up, or it was cancelled before.",
                    "You can leave feedback once it is delivered."));
        });

        g.MapPost("/orders/{id:int}/reorder", async (int id, ReorderRequest r, HttpContext ctx, Db db) =>
        {
            var order = await MyOrder(db, ctx.UserId(), id);
            if (order is null) return Fail("This order isn't yours.", "Refresh your orders.", -3);
            var res = await db.ExecAsync("Reorder", new { order_id = id, address_id = r.AddressId });
            return Of(res.Code, "A new cart is ready with the items still available. It is now your active address. Review it and check out.",
                (-1, "This order no longer exists.", "Refresh your orders."),
                (-3, "Choose one of your own addresses.", "Pick an address from the list. Blacklisted accounts can't reorder."),
                (-5, $"That address isn't in {order["zone_name"]}, where this order came from.", $"Choose an address in {order["zone_name"]}."),
                (-2, "That address already has an open cart.", "Check out or empty that cart first, or pick another address."),
                (-9, "None of the items in this order can be ordered now.", "Browse the businesses for something new."));
        });

        g.MapPost("/orders/{orderId:int}/parts/{partId:int}/feedback", async (int orderId, int partId, FeedbackRequest r, HttpContext ctx, Db db) =>
        {
            var part = await MyPart(db, ctx.UserId(), orderId, partId);
            if (part is null) return Fail("This part of the order isn't yours.", "Refresh your orders.", -3);
            var res = await db.ExecAsync("Submit_Feedback", new { suborder_id = partId, headline = N(r.Headline), description = N(r.Description), rating = r.Rating });
            return Of(res.Code, $"Thanks. Your review of {part["business_name"]} is posted.",
                (-1, "Add a headline and choose 1 to 5 stars.", "Fill in the missing parts."),
                (-4, "You can review this part once it is delivered.", "Come back after the rider delivers it."),
                (-2, $"You already reviewed {part["business_name"]} for this order.", "Each delivered part can be reviewed once."));
        });

        g.MapPost("/orders/{orderId:int}/parts/{partId:int}/rate-rider", async (int orderId, int partId, RiderRatingRequest r, HttpContext ctx, Db db) =>
        {
            var part = await MyPart(db, ctx.UserId(), orderId, partId);
            if (part is null) return Fail("This part of the order isn't yours.", "Refresh your orders.", -3);
            var res = await db.ExecAsync("Rate_Rider", new { suborder_id = partId, rider_rating = r.RiderRating });
            return Of(res.Code, $"You rated {part["rider_name"]} {r.RiderRating} out of 5.",
                (-1, "Choose 1 to 5 stars.", "Tap a star."),
                (-4, "You can rate the rider once this part is delivered.", "Come back after it arrives."),
                (-2, "You already rated this rider for this delivery.", "Each delivery can be rated once."));
        });

        // ---------------------------------------------------------------- browsing (3.6.a)
        g.MapGet("/explore", async (HttpContext ctx, Db db) => Ok(new
        {
            profile = await Profile(db, ctx.UserId()),
            categories = await db.QueryAsync("SELECT * FROM h_ProductCategories WHERE orderable_products > 0 ORDER BY orderable_products DESC, category"),
        }));

        g.MapGet("/search", async (string? q, HttpContext ctx, Db db) =>
        {
            if (string.IsNullOrWhiteSpace(q)) return Ok(new List<object>());
            var results = await db.QueryAsync("SELECT * FROM dbo.Search_Platform(@customer_id, @keyword) ORDER BY priority, business_id",
                new { customer_id = ctx.UserId(), keyword = q.Trim() });
            return Ok(await WithCards(db, results));
        });

        g.MapGet("/browse", async (string category, HttpContext ctx, Db db) =>
        {
            var profile = await Profile(db, ctx.UserId());
            if (profile?["active_address_id"] is null)
                return Fail("You don't have an active address.", "Add an address so we know where to deliver.", -1);
            var results = await db.QueryAsync(
                @"SELECT * FROM dbo.Nearby_Businesses_By_Category(@address_id, @product_category)
                  ORDER BY same_zone DESC, zone_avg_delivery_time, business_id",
                new { address_id = profile["active_address_id"], product_category = category });
            return Ok(await WithCards(db, results));
        });

        g.MapGet("/businesses/{id:int}", async (int id, HttpContext ctx, Db db) =>
        {
            var me = ctx.UserId();
            var details = await db.OneAsync("SELECT * FROM dbo.h_BusinessDetails(@business_id)", new { business_id = id });
            if (details is null) return Fail("This business doesn't exist.", "Go back and choose another.", -1);
            var cartId = await ActiveCart(db, me);
            return Ok(new
            {
                details,
                card = await db.OneAsync("SELECT * FROM h_BusinessCards WHERE business_id = @id", new { id }),
                rating = await db.OneAsync("SELECT * FROM BusinessRatingsSummary WHERE business_id = @id", new { id }),
                products = await db.QueryAsync("SELECT * FROM dbo.h_BusinessProducts(@business_id) ORDER BY category, product_name", new { business_id = id }),
                profile = await Profile(db, me),
                isFavorite = await db.OneAsync("SELECT 1 AS yes FROM dbo.h_MyFavoriteBusinesses(@customer_id) WHERE business_id = @id", new { customer_id = me, id }) is not null,
                favoriteProducts = (await db.QueryAsync("SELECT product_id FROM dbo.My_Favorites(@customer_id)", new { customer_id = me }))
                    .Select(x => x["product_id"]).ToList(),
                inCart = cartId is null ? new List<Dictionary<string, object?>>()
                    : await db.QueryAsync("SELECT product_id, quantity FROM dbo.h_CartItems(@cart_id)", new { cart_id = cartId }),
            });
        });

        // ---------------------------------------------------------------- favorites (3.6.b)
        g.MapGet("/favorites", async (HttpContext ctx, Db db) =>
        {
            var me = new { customer_id = ctx.UserId() };
            return Ok(new
            {
                products = await db.QueryAsync("SELECT * FROM dbo.My_Favorites(@customer_id) ORDER BY product_name", me),
                businesses = await WithCards(db, await db.QueryAsync("SELECT * FROM dbo.h_MyFavoriteBusinesses(@customer_id) ORDER BY business_name", me)),
                recommended = await db.QueryAsync("SELECT * FROM dbo.Recommended_Products(@customer_id) ORDER BY product_id", me),
            });
        });

        g.MapPost("/favorites", async (FavoriteRequest r, HttpContext ctx, Db db) =>
        {
            var me = ctx.UserId();
            bool wasFavorite;
            string name;
            if (r.ItemType == "Business")
            {
                wasFavorite = await db.OneAsync("SELECT 1 AS yes FROM dbo.h_MyFavoriteBusinesses(@customer_id) WHERE business_id = @id", new { customer_id = me, id = r.ItemId }) is not null;
                name = (await db.OneAsync("SELECT business_name FROM h_BusinessCards WHERE business_id = @id", new { id = r.ItemId }))?["business_name"] as string ?? "This business";
            }
            else
            {
                wasFavorite = await db.OneAsync("SELECT 1 AS yes FROM dbo.My_Favorites(@customer_id) WHERE product_id = @id", new { customer_id = me, id = r.ItemId }) is not null;
                name = await ProductName(db, r.ItemId);
            }
            var res = await db.ExecAsync("Toggle_Favorite", new { customer_id = me, item_id = r.ItemId, item_type = N(r.ItemType) });
            return Of(res.Code, wasFavorite ? $"{name} was removed from your favorites." : $"{name} was added to your favorites.",
                new { favorite = !wasFavorite },
                (-3, "This account isn't a customer.", "Sign in with your customer account."),
                (-1, "This item no longer exists.", "Refresh the page."));
        });
    }

    private static readonly (int, string, string)[] CreateCartCases =
    {
        (-3, "Your account is blacklisted, so you can't start a cart.", "Contact support."),
        (-1, "You don't have an active address yet.", "Add an address so we know where to deliver."),
        (-2, "You already have an open cart for this address.", "Keep adding to it from any business in your zone."),
    };

    private static Task<Dictionary<string, object?>?> Profile(Db db, int customerId)
        => db.OneAsync("SELECT * FROM dbo.h_CustomerProfile(@customer_id)", new { customer_id = customerId });

    private static Task<int?> ActiveCart(Db db, int customerId)
        => db.ScalarAsync<int?>("SELECT dbo.h_MyActiveCart(@customer_id)", new { customer_id = customerId });

    private static async Task<string> ProductName(Db db, int? productId)
        => (await db.OneAsync("SELECT product_name FROM h_ProductCatalog WHERE product_id = @id", new { id = productId }))?["product_name"] as string
           ?? "This product";

    private static Task<Dictionary<string, object?>?> MyOrder(Db db, int customerId, int orderId)
        => db.OneAsync("SELECT * FROM dbo.My_Order_History(@customer_id) WHERE order_id = @order_id", new { customer_id = customerId, order_id = orderId });

    private static async Task<Dictionary<string, object?>?> MyPart(Db db, int customerId, int orderId, int partId)
    {
        if (await MyOrder(db, customerId, orderId) is null) return null;
        return await db.OneAsync("SELECT * FROM dbo.h_OrderSubOrders(@order_id) WHERE suborder_id = @suborder_id",
            new { order_id = orderId, suborder_id = partId });
    }

    /// <summary>Adds the display details (type, zone, open now, rating) to a list of businesses.</summary>
    private static async Task<List<Dictionary<string, object?>>> WithCards(Db db, List<Dictionary<string, object?>> rows)
    {
        if (rows.Count == 0) return rows;
        var cards = (await db.QueryAsync("SELECT * FROM h_BusinessCards"))
            .ToDictionary(c => Convert.ToInt32(c["business_id"]));
        foreach (var row in rows)
            if (cards.TryGetValue(Convert.ToInt32(row["business_id"]), out var card))
                foreach (var (key, value) in card)
                    row.TryAdd(key, value);
        return rows;
    }

    /// <summary>Checkout returned -4 (wrong status). Find which reason applies so the message is specific.</summary>
    private static async Task<(string? Message, string? Fix)> WhyCartBlocked(Db db, int cartId, int? voucherId)
    {
        var items = await db.QueryAsync("SELECT * FROM dbo.h_CartItems(@cart_id)", new { cart_id = cartId });
        var unavailable = items.FirstOrDefault(i => i["is_available"] is false);
        if (unavailable is not null)
            return ($"{unavailable["product_name"]} is no longer available.", "Remove it from your cart, then check out.");

        foreach (var businessId in items.Select(i => i["business_id"]).Distinct())
        {
            var card = await db.OneAsync("SELECT * FROM h_BusinessCards WHERE business_id = @id", new { id = businessId });
            if (card is null) continue;
            if (card["status"] as string != "Active")
                return ($"{card["business_name"]} isn't taking orders right now.", "Remove its products from your cart, then check out.");
            if (card["is_open_now"] is false)
                return ($"{card["business_name"]} is closed now. It opens at {card["opening_hour"]}.", "Remove its products, or check out when it opens.");
        }

        if (voucherId is not null)
            return ("This voucher was already used.", "Choose another voucher or check out without one.");

        return ("Your cart no longer matches your active address.", "Switch back to the address this cart was made for, or start a new cart.");
    }
}
