/* =====================================================================================
   Team 87 - helper views and functions for the Milestone 3 website
   Run AFTER the given database script and seed_data.sql.
   They only READ data; all business logic stays in the Milestone 2 procedures.
   Safe to run more than once (CREATE OR ALTER).
   ===================================================================================== */
USE LocalDeliveryMarketplace_Team_87;
GO

-- The partner's own name for the partner home page (h_MyBusiness has no partner name).
CREATE OR ALTER FUNCTION h_PartnerProfile (@partner_id INT)
RETURNS TABLE
AS
RETURN
(
    SELECT p.partner_id,
           u.first_name + ' ' + u.last_name AS partner_name,
           u.username,
           u.account_status
    FROM Partner p
    INNER JOIN Users u ON u.user_id = p.partner_id
    WHERE p.partner_id = @partner_id
);
GO

-- My favorite businesses (My_Favorites only returns favorite products).
CREATE OR ALTER FUNCTION h_MyFavoriteBusinesses (@customer_id INT)
RETURNS TABLE
AS
RETURN
(
    SELECT b.business_id,
           b.name AS business_name
    FROM Favorite_Business fb
    INNER JOIN Business b ON b.business_id = fb.business_id
    WHERE fb.customer_id = @customer_id
);
GO

-- Product categories, for "browse by category" and the partner's category suggestions.
CREATE OR ALTER VIEW h_ProductCategories
AS
SELECT p.category,
       COUNT(CASE WHEN p.is_available = 1 AND b.status = 'Active' THEN 1 END) AS orderable_products
FROM Product p
INNER JOIN Business b ON b.business_id = p.business_id
GROUP BY p.category;
GO

-- Display details of a business for cards in search, browse, favorites and checkout.
CREATE OR ALTER VIEW h_BusinessCards
AS
SELECT b.business_id,
       b.name AS business_name,
       b.description,
       CASE WHEN r.business_id IS NOT NULL THEN 'Restaurant'
            WHEN ph.business_id IS NOT NULL THEN 'Pharmacy' END AS business_type,
       r.cuisine_type,
       r.food_category,
       ph.pharmacy_type,
       b.zone_id,
       z.zone_name,
       b.opening_hour,
       b.closing_hour,
       dbo.h_IsBusinessOpen(b.opening_hour, b.closing_hour, CAST(GETDATE() AS TIME)) AS is_open_now,
       b.expected_delivery_time,
       b.status,
       rs.avg_rating,
       rs.ratings_count
FROM Business b
INNER JOIN Zone z ON z.zone_id = b.zone_id
LEFT JOIN Restaurant r ON r.business_id = b.business_id
LEFT JOIN Pharmacy ph ON ph.business_id = b.business_id
LEFT JOIN BusinessRatingsSummary rs ON rs.business_id = b.business_id;
GO

-- Product names, so messages can name the product ("2 x Koshary Large added to your cart").
CREATE OR ALTER VIEW h_ProductCatalog
AS
SELECT p.product_id,
       p.name AS product_name,
       p.category,
       p.business_id,
       b.name AS business_name
FROM Product p
INNER JOIN Business b ON b.business_id = p.business_id;
GO

-- Days that have orders, so the admin can jump to a day in the daily revenue report.
CREATE OR ALTER VIEW h_OrderDays
AS
SELECT CAST(order_date AS DATE) AS order_day,
       COUNT(*) AS orders
FROM Orders
GROUP BY CAST(order_date AS DATE);
GO

PRINT 'Team 87 helpers created.';
GO
