/* =====================================================================================
   Databases I - Winter 2026 - Milestone 2
   Local Business Delivery and Fulfillment Management System
   Team 87

   Student 1: Farah Tarek
   Student 2: Bassem Ahmed Farhat
   Student 3: Rawan Waleed
   Student 4: Abdalla Hamdi
   Student 5: Habiba Albarody
   ===================================================================================== */

USE master;
GO

IF DB_ID('LocalDeliveryMarketplace_Team_87') IS NOT NULL
BEGIN
    ALTER DATABASE LocalDeliveryMarketplace_Team_87 SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    DROP DATABASE LocalDeliveryMarketplace_Team_87;
END
GO

-- Abdalla Hamdi
CREATE DATABASE LocalDeliveryMarketplace_Team_87;
GO

USE LocalDeliveryMarketplace_Team_87;
GO

-- Abdalla Hamdi
CREATE OR ALTER PROCEDURE createAllTables
AS
BEGIN
    CREATE TABLE Zone (
        zone_id INT IDENTITY(1,1) PRIMARY KEY,
        zone_name VARCHAR(50) NOT NULL UNIQUE,
        delivery_fee DECIMAL(10,2) NOT NULL CHECK (delivery_fee >= 0)
    );
    CREATE TABLE Users (
        user_id INT IDENTITY(1,1) PRIMARY KEY,
        first_name VARCHAR(30) NOT NULL,
        middle_name VARCHAR(30),
        last_name VARCHAR(30) NOT NULL,
        username VARCHAR(30) NOT NULL UNIQUE,
        password VARCHAR(30) NOT NULL,
        email VARCHAR(100) NOT NULL UNIQUE,
        dob DATE,
        account_status VARCHAR(20) NOT NULL DEFAULT 'Active'
    );
    CREATE TABLE User_Phone (
        user_id INT NOT NULL,
        phone CHAR(11) NOT NULL,
        PRIMARY KEY (user_id, phone),
        CONSTRAINT FK_User_Phone_Users FOREIGN KEY (user_id) REFERENCES Users(user_id)
    );
    CREATE TABLE Admin (
        admin_id INT PRIMARY KEY,
        role VARCHAR(20) NOT NULL DEFAULT 'Super Admin',
        zone_id INT CONSTRAINT FK_Admin_ZONE FOREIGN KEY REFERENCES Zone(zone_id), -- NULL for Super Admins
        CONSTRAINT FK_Admin_Users FOREIGN KEY (admin_id) REFERENCES Users(user_id)
    );
    CREATE TABLE Partner (
        partner_id INT PRIMARY KEY,
        CONSTRAINT FK_Partner_Users FOREIGN KEY (partner_id) REFERENCES Users(user_id)
    );
    CREATE TABLE Rider (
        rider_id INT PRIMARY KEY,
        vehicle_type VARCHAR(30) NOT NULL,
        plate_no VARCHAR(15) NOT NULL UNIQUE,
        license_no VARCHAR(20) NOT NULL UNIQUE,
        is_available BIT NOT NULL DEFAULT 1,
        zone_id INT NOT NULL CONSTRAINT FK_Rider_Zone FOREIGN KEY REFERENCES Zone(zone_id),
        CONSTRAINT FK_Rider_Users FOREIGN KEY (rider_id) REFERENCES Users(user_id)
    );
    CREATE TABLE Customer (
        customer_id INT PRIMARY KEY,
        wallet_balance DECIMAL(10,2) NOT NULL DEFAULT 0.00 CHECK (wallet_balance >= 0),
        CONSTRAINT FK_Customer_Users FOREIGN KEY (customer_id) REFERENCES Users(user_id)
    );
    CREATE TABLE Address (
        address_id INT IDENTITY(1,1) PRIMARY KEY,
        description VARCHAR(150) NOT NULL,
        is_active BIT NOT NULL DEFAULT 1,
        customer_id INT NOT NULL CONSTRAINT FK_Address_Customer FOREIGN KEY REFERENCES Customer(customer_id),
        zone_id INT NOT NULL CONSTRAINT FK_Address_Zone FOREIGN KEY REFERENCES Zone(zone_id)
    );
    CREATE TABLE Card (
        card_id INT IDENTITY(1,1) PRIMARY KEY,
        card_no CHAR(16) NOT NULL,
        card_holder_name VARCHAR(100) NOT NULL,
        expiration_date DATE NOT NULL,
        customer_id INT NOT NULL CONSTRAINT FK_Card_Customer FOREIGN KEY REFERENCES Customer(customer_id),
        CONSTRAINT UC_Customer_Card UNIQUE (customer_id, card_no)
    );
    CREATE TABLE Business (
        business_id INT IDENTITY(1,1) PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        description VARCHAR(255),
        link_website VARCHAR(255),
        opening_hour TIME NOT NULL,
        closing_hour TIME NOT NULL,
        expected_delivery_time INT NOT NULL CHECK (expected_delivery_time > 0),
        status VARCHAR(20) NOT NULL DEFAULT 'Pending',
        suspension_reason VARCHAR(255),
        partner_id INT NOT NULL UNIQUE CONSTRAINT FK_Business_Partner FOREIGN KEY REFERENCES Partner(partner_id),
        zone_id INT NOT NULL CONSTRAINT FK_Business_Zone FOREIGN KEY REFERENCES Zone(zone_id),
        CONSTRAINT CHK_Suspension_Reason CHECK (
            (status = 'Suspended' AND suspension_reason IS NOT NULL) OR
            (status <> 'Suspended' AND suspension_reason IS NULL)
        )
    );
    CREATE TABLE Business_Phone (
        business_id INT,
        phone CHAR(11),
        PRIMARY KEY (business_id, phone),
        CONSTRAINT FK_BusinessPhone_Business FOREIGN KEY (business_id) REFERENCES Business(business_id)
    );
    CREATE TABLE Restaurant (
        business_id INT PRIMARY KEY,
        cuisine_type VARCHAR(50) NOT NULL,
        food_category VARCHAR(50) NOT NULL,
        CONSTRAINT FK_Restaurant_Business FOREIGN KEY (business_id) REFERENCES Business(business_id)
    );
    CREATE TABLE Pharmacy (
        business_id INT PRIMARY KEY,
        pharmacy_type VARCHAR(50) NOT NULL,
        CONSTRAINT FK_Pharmacy_Business FOREIGN KEY (business_id) REFERENCES Business(business_id) ON DELETE CASCADE
    );
    CREATE TABLE Blacklist (
        customer_id INT PRIMARY KEY,
        admin_id INT NOT NULL,
        reason VARCHAR(255) NOT NULL,
        CONSTRAINT FK_Blacklist_Customer FOREIGN KEY (customer_id) REFERENCES Customer(customer_id),
        CONSTRAINT FK_Blacklist_Admin FOREIGN KEY (admin_id) REFERENCES Admin(admin_id)
    );
    CREATE TABLE Product (
        product_id INT IDENTITY(1,1) PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        description VARCHAR(255),
        category VARCHAR(50) NOT NULL,
        price DECIMAL(10, 2) NOT NULL CHECK (price > 0),
        discount_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
        is_available BIT NOT NULL DEFAULT 1,
        business_id INT NOT NULL,
        CONSTRAINT FK_Product_Business FOREIGN KEY (business_id) REFERENCES Business(business_id),
        CONSTRAINT CHK_Product_Discount CHECK (discount_amount >= 0 AND discount_amount <= 0.5 * price)
    );
    CREATE TABLE Favorite_Business (
        customer_id INT,
        business_id INT,
        PRIMARY KEY (customer_id, business_id),
        CONSTRAINT FK_FavBusiness_Customer FOREIGN KEY (customer_id) REFERENCES Customer(customer_id),
        CONSTRAINT FK_FavBusiness_Business FOREIGN KEY (business_id) REFERENCES Business(business_id)
    );
    CREATE TABLE Favorite_Product (
        customer_id INT,
        product_id INT,
        PRIMARY KEY (customer_id, product_id),
        CONSTRAINT FK_FavProduct_Customer FOREIGN KEY (customer_id) REFERENCES Customer(customer_id),
        CONSTRAINT FK_FavProduct_Product FOREIGN KEY (product_id) REFERENCES Product(product_id)
    );
    CREATE TABLE Voucher (
        voucher_id INT IDENTITY(1,1) PRIMARY KEY,
        promo_code VARCHAR(30) NOT NULL UNIQUE,
        is_percentage BIT NOT NULL,
        amount DECIMAL(10, 2) NOT NULL CHECK (amount > 0),
        expiry_date DATE NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'Unused',
        customer_id INT NOT NULL,
        CONSTRAINT FK_Voucher_Customer FOREIGN KEY (customer_id) REFERENCES Customer(customer_id)
    );
    CREATE TABLE Cart (
        cart_id INT IDENTITY(1,1) PRIMARY KEY,
        status VARCHAR(20) NOT NULL DEFAULT 'Active',
        created_at DATETIME NOT NULL DEFAULT GETDATE(),
        customer_id INT NOT NULL,
        address_id INT NOT NULL,
        CONSTRAINT FK_Cart_Customer FOREIGN KEY (customer_id) REFERENCES Customer(customer_id),
        CONSTRAINT FK_Cart_Address FOREIGN KEY (address_id) REFERENCES Address(address_id)
    );
    CREATE TABLE CartItem (
        cart_id INT,
        product_id INT,
        quantity INT NOT NULL CHECK (quantity BETWEEN 1 AND 10),
        notes VARCHAR(255),
        unit_price DECIMAL(10, 2), -- set at checkout
        PRIMARY KEY (cart_id, product_id),
        CONSTRAINT FK_CartItem_Cart FOREIGN KEY (cart_id) REFERENCES Cart(cart_id),
        CONSTRAINT FK_CartItem_Product FOREIGN KEY (product_id) REFERENCES Product(product_id)
    );
    CREATE TABLE Orders (
        order_id INT IDENTITY(1,1) PRIMARY KEY,
        order_date DATETIME NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'Placed',
        discount_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
        total_amount DECIMAL(10, 2) NOT NULL,
        cart_id INT NOT NULL UNIQUE,
        zone_id INT NOT NULL,
        voucher_id INT,
        CONSTRAINT FK_Orders_Cart FOREIGN KEY (cart_id) REFERENCES Cart(cart_id),
        CONSTRAINT FK_Orders_Zone FOREIGN KEY (zone_id) REFERENCES Zone(zone_id),
        CONSTRAINT FK_Orders_Voucher FOREIGN KEY (voucher_id) REFERENCES Voucher(voucher_id)
    );
    CREATE TABLE SubOrder (
        suborder_id INT IDENTITY(1,1) PRIMARY KEY,
        status VARCHAR(20) NOT NULL DEFAULT 'Placed',
        total_price DECIMAL(10, 2) NOT NULL,
        delivery_fee DECIMAL(10, 2) NOT NULL,
        order_id INT NOT NULL,
        business_id INT NOT NULL,
        CONSTRAINT FK_SubOrder_Orders FOREIGN KEY (order_id) REFERENCES Orders(order_id),
        CONSTRAINT FK_SubOrder_Business FOREIGN KEY (business_id) REFERENCES Business(business_id),
        CONSTRAINT unique_order_business UNIQUE (order_id, business_id)
    );
    CREATE TABLE Delivery (
        delivery_id INT IDENTITY(1,1) PRIMARY KEY,
        assigned_at DATETIME NOT NULL,
        picked_up_at DATETIME,
        delivered_at DATETIME,
        tracking_time INT, -- minutes from pickup to delivery
        rider_rating INT CHECK (rider_rating BETWEEN 1 AND 5),
        suborder_id INT NOT NULL UNIQUE,
        rider_id INT NOT NULL,
        CONSTRAINT FK_Delivery_SubOrder FOREIGN KEY (suborder_id) REFERENCES SubOrder(suborder_id),
        CONSTRAINT FK_Delivery_Rider FOREIGN KEY (rider_id) REFERENCES Rider(rider_id)
    );
    CREATE TABLE Payment (
        payment_id INT IDENTITY(1,1) PRIMARY KEY,
        amount DECIMAL(10, 2) NOT NULL,
        currency VARCHAR(3) NOT NULL DEFAULT 'EGP',
        method VARCHAR(20) NOT NULL,
        transaction_date DATETIME NOT NULL,
        refunded_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
        order_id INT NOT NULL UNIQUE,
        card_id INT,
        CONSTRAINT FK_Payment_Orders FOREIGN KEY (order_id) REFERENCES Orders(order_id),
        CONSTRAINT FK_Payment_Card FOREIGN KEY (card_id) REFERENCES Card(card_id),
        CONSTRAINT CHK_Refunded_Amount CHECK (refunded_amount <= amount)
    );
    CREATE TABLE Feedback (
        feedback_id INT IDENTITY(1,1) PRIMARY KEY,
        headline VARCHAR(100) NOT NULL,
        description VARCHAR(500),
        rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
        feedback_date DATETIME NOT NULL DEFAULT GETDATE(),
        suborder_id INT NOT NULL UNIQUE,
        CONSTRAINT FK_Feedback_SubOrder FOREIGN KEY (suborder_id) REFERENCES SubOrder(suborder_id)
    );
END
GO

-- Abdalla Hamdi
CREATE OR ALTER PROCEDURE dropAllTables
AS
BEGIN
    DROP TABLE IF EXISTS Feedback;
    DROP TABLE IF EXISTS Payment;
    DROP TABLE IF EXISTS Delivery;
    DROP TABLE IF EXISTS SubOrder;
    DROP TABLE IF EXISTS Orders;
    DROP TABLE IF EXISTS CartItem;
    DROP TABLE IF EXISTS Cart;
    DROP TABLE IF EXISTS Voucher;
    DROP TABLE IF EXISTS Favorite_Product;
    DROP TABLE IF EXISTS Favorite_Business;
    DROP TABLE IF EXISTS Product;
    DROP TABLE IF EXISTS Blacklist;
    DROP TABLE IF EXISTS Pharmacy;
    DROP TABLE IF EXISTS Restaurant;
    DROP TABLE IF EXISTS Business_Phone;
    DROP TABLE IF EXISTS Business;
    DROP TABLE IF EXISTS Card;
    DROP TABLE IF EXISTS Address;
    DROP TABLE IF EXISTS Customer;
    DROP TABLE IF EXISTS Rider;
    DROP TABLE IF EXISTS Partner;
    DROP TABLE IF EXISTS Admin;
    DROP TABLE IF EXISTS User_Phone;
    DROP TABLE IF EXISTS Users;
    DROP TABLE IF EXISTS Zone;
END
GO

-- Abdalla Hamdi
CREATE PROCEDURE dropAllProceduresFunctionsViews
AS
BEGIN
    DROP VIEW IF EXISTS allBusinessProfiles;
    DROP VIEW IF EXISTS BusinessesPerZone;
    DROP VIEW IF EXISTS BusinessRatingsSummary;
    DROP VIEW IF EXISTS ActiveVouchers;
    DROP VIEW IF EXISTS PendingBusinessApprovals;
    DROP VIEW IF EXISTS RiderPerformanceSummary;
    DROP VIEW IF EXISTS TopSellingProducts;
    DROP VIEW IF EXISTS ZoneDeliveryPerformance;

    DROP PROCEDURE IF EXISTS createAllTables;
    DROP PROCEDURE IF EXISTS dropAllTables;
    DROP PROCEDURE IF EXISTS Register_User;
    DROP PROCEDURE IF EXISTS Review_Business;
    DROP PROCEDURE IF EXISTS Customer_Register;
    DROP PROCEDURE IF EXISTS Partner_Register;
    DROP PROCEDURE IF EXISTS Rider_Register;
    DROP PROCEDURE IF EXISTS Change_Password;
    DROP PROCEDURE IF EXISTS Create_Admin;
    DROP PROCEDURE IF EXISTS Approve_Business;
    DROP PROCEDURE IF EXISTS Reject_Business;
    DROP PROCEDURE IF EXISTS Suspend_Business;
    DROP PROCEDURE IF EXISTS Reinstate_Business;
    DROP PROCEDURE IF EXISTS Create_Zone;
    DROP PROCEDURE IF EXISTS Update_Zone_Fee;
    DROP PROCEDURE IF EXISTS Assign_Admin_Zone;
    DROP PROCEDURE IF EXISTS Blacklist_Customer;
    DROP PROCEDURE IF EXISTS Issue_Voucher;
    DROP PROCEDURE IF EXISTS Lift_Customer_Blacklist;
    DROP PROCEDURE IF EXISTS Register_Business;
    DROP PROCEDURE IF EXISTS Update_Business_Info;
    DROP PROCEDURE IF EXISTS Toggle_Product_Status;
    DROP PROCEDURE IF EXISTS Set_Product_Promotion;
    DROP PROCEDURE IF EXISTS Add_Customer_Address;
    DROP PROCEDURE IF EXISTS Update_Delete_Customer_Address;
    DROP PROCEDURE IF EXISTS Upsert_Product;
    DROP PROCEDURE IF EXISTS Change_Active_Address;
    DROP PROCEDURE IF EXISTS Add_Card;
    DROP PROCEDURE IF EXISTS Create_Cart;
    DROP PROCEDURE IF EXISTS Add_To_Cart;
    DROP PROCEDURE IF EXISTS Remove_From_Cart;
    DROP PROCEDURE IF EXISTS Checkout_Cart;
    DROP PROCEDURE IF EXISTS Cancel_Order;
    DROP PROCEDURE IF EXISTS Reorder;
    DROP PROCEDURE IF EXISTS Submit_Feedback;
    DROP PROCEDURE IF EXISTS Rate_Rider;
    DROP PROCEDURE IF EXISTS Toggle_Favorite;
    DROP PROCEDURE IF EXISTS Set_Rider_Availability;
    DROP PROCEDURE IF EXISTS Mark_Picked_Up;
    DROP PROCEDURE IF EXISTS Mark_Delivered;

    DROP FUNCTION IF EXISTS Is_Super_Admin;
    DROP FUNCTION IF EXISTS Admin_Can_Act_On_Zone;
    DROP FUNCTION IF EXISTS Admin_Can_Act_On_Customer;
    DROP FUNCTION IF EXISTS Next_Cancellable_Order;
    DROP FUNCTION IF EXISTS CustomerLoginValidation;
    DROP FUNCTION IF EXISTS PartnerLoginValidation;
    DROP FUNCTION IF EXISTS RiderLoginValidation;
    DROP FUNCTION IF EXISTS AdminLoginValidation;
    DROP FUNCTION IF EXISTS ZoneOrderReport;
    DROP FUNCTION IF EXISTS TopRiders;
    DROP FUNCTION IF EXISTS Daily_Revenue_Report;
    DROP FUNCTION IF EXISTS BusinessSalesReport;
    DROP FUNCTION IF EXISTS BusinessFeedbackOverview;
    DROP FUNCTION IF EXISTS Calculate_Voucher_Discount;
    DROP FUNCTION IF EXISTS My_Order_History;
    DROP FUNCTION IF EXISTS My_Favorites;
    DROP FUNCTION IF EXISTS Recommended_Products;
    DROP FUNCTION IF EXISTS My_Active_Deliveries;
    DROP FUNCTION IF EXISTS My_Earnings;
    DROP FUNCTION IF EXISTS My_Rating_Summary;
    DROP FUNCTION IF EXISTS My_Delivery_History;
    DROP FUNCTION IF EXISTS Search_Platform;
    DROP FUNCTION IF EXISTS Reconcile_Order_Totals;
    DROP FUNCTION IF EXISTS Nearby_Businesses_By_Category;
    DROP FUNCTION IF EXISTS Platform_Health_Snapshot;
END
GO

-- Abdalla Hamdi
EXEC createAllTables;
GO

-- Bassem Ahmed Farhat
go
CREATE VIEW allBusinessProfiles AS
SELECT
    B.business_id,
    B.name as business_name,
    -- business_type: Restaurant if a Restaurant row exists, Pharmacy if a Pharmacy row exists
    CASE WHEN R.business_id is not null THEN 'Restaurant' WHEN P.business_id is not null THEN 'Pharmacy'
    END AS business_type,

    Z.zone_name,
    -- partner_name = first name + space + last name
    U.first_name + ' ' + U.last_name AS partner_name,
    B.status,
    B.opening_hour,
    B.closing_hour
from Business B
join Partner PA
    on B.partner_id = PA.partner_id
join Users U
    on PA.partner_id = U.user_id
join Zone Z
    on B.zone_id = Z.zone_id
-- LEFT JOIN so the business still shows even if it has no row in this subtype table
left join Restaurant R
    on B.business_id = R.business_id
left join Pharmacy P
    on B.business_id = P.business_id;
go

-- Abdalla Hamdi
CREATE OR ALTER VIEW BusinessesPerZone
AS
SELECT Z.zone_id, Z.zone_name, COUNT(B.business_id) AS business_count
FROM Zone Z
LEFT OUTER JOIN Business B
    ON Z.zone_id = B.zone_id
   AND B.status = 'Active'
GROUP BY Z.zone_id, Z.zone_name;
GO

-- BusinessRatingsSummary
-- Habiba Albarody
CREATE OR ALTER VIEW dbo.BusinessRatingsSummary
AS
SELECT
    b.business_id,
    b.name AS business_name,
    CAST(AVG(CAST(f.rating AS DECIMAL(10,2))) AS DECIMAL(10,2)) AS avg_rating,
    COUNT(f.feedback_id) AS ratings_count
FROM dbo.Business AS b
LEFT JOIN dbo.SubOrder AS s ON s.business_id = b.business_id
LEFT JOIN dbo.Feedback AS f ON f.suborder_id = s.suborder_id
GROUP BY b.business_id, b.name;
GO

-- 4.2d ActiveVouchers
-- Farah Tarek
-- vouchers that can still be used: not used yet and not expired
-- cast to date so a voucher that expires today still shows
CREATE VIEW ActiveVouchers AS
SELECT voucher_id, promo_code, customer_id, is_percentage, amount, expiry_date
FROM Voucher
WHERE status = 'Unused' AND expiry_date >= CAST(GETDATE() AS DATE);
GO

-- Bassem Ahmed Farhat

go
create view PendingBusinessApprovals as 
select 
B.business_id, B.name as business_name,   
-- business_type derived from the subtype tables
CASE WHEN R.business_id IS NOT NULL THEN 'Restaurant' WHEN P.business_id IS NOT NULL THEN 'Pharmacy' END AS business_type,
-- partner_name = first + ' ' + last
Z.zone_name,U.first_name + ' ' + U.last_name AS partner_name
FROM Business B
join Partner PA
    on B.partner_id = PA.partner_id
join Users U
    on PA.partner_id = U.user_id
join Zone Z
    on B.zone_id = Z.zone_id
LEFT join Restaurant R
    on B.business_id = R.business_id
LEFT join Pharmacy P
    on B.business_id = P.business_id
-- only businesses still awaiting approval
where B.status = 'Pending';
go

-- RiderPerformanceSummary
-- Habiba Albarody
CREATE OR ALTER VIEW dbo.RiderPerformanceSummary
AS
SELECT
    r.rider_id,
    u.first_name + ' ' + u.last_name AS rider_name,
    z.zone_name,
    COUNT(CASE WHEN s.status = 'Delivered' THEN 1 END) AS completed_deliveries,
    CAST(AVG(CASE WHEN s.status = 'Delivered'
                  THEN CAST(d.rider_rating AS DECIMAL(10,2)) END) AS DECIMAL(10,2)) AS avg_rating
FROM dbo.Rider AS r
INNER JOIN dbo.Users AS u ON u.user_id = r.rider_id
INNER JOIN dbo.Zone AS z ON z.zone_id = r.zone_id
LEFT JOIN dbo.Delivery AS d ON d.rider_id = r.rider_id
LEFT JOIN dbo.SubOrder AS s ON s.suborder_id = d.suborder_id
GROUP BY r.rider_id, u.first_name, u.last_name, z.zone_name;
GO

-- Bassem Ahmed Farhat
go
CREATE view TopSellingProducts as 
-- only the 10 best sellers
select top 10
p.product_id,
p.name AS product_name,
B.name as business_name,
CASE WHEN R.business_id IS NOT NULL THEN 'Restaurant' WHEN PH.business_id IS NOT NULL THEN 'Pharmacy' END AS business_type,
-- units sold = total quantity across all items
sum(ci.quantity) AS units_sold,
-- revenue = quantity x unit price (price fixed at checkout)
Sum (ci.quantity * ci.unit_price) as total_revenue
From Product p
join business B  on p.business_id = B.business_id 
join CartItem ci  on ci.product_id = p.product_id
join cart c  on c.cart_id = ci.cart_id
join orders o on o.cart_id = c.cart_id
-- match the SubOrder of THIS product's business within the order
join suborder so  on so.order_id = o.order_id and so.business_id = p.business_id
left join Restaurant R on B.business_id = R.business_id
left join Pharmacy PH on B.business_id = PH.business_id
-- exclude cancelled sub-orders
where so.status <> 'Cancelled'
group by p.product_id, p.name, B.name,  R.business_id , PH.business_id
-- best first; ties -> smaller product_id (TOP + ORDER BY is allowed in a view)
order by units_sold DESC, p.product_id ASC;

go

-- ZoneDeliveryPerformance  (zone = the ORDER's zone, as the spec says)
-- Habiba Albarody
CREATE OR ALTER VIEW dbo.ZoneDeliveryPerformance
AS
SELECT
    z.zone_id,
    z.zone_name,
    COUNT(d.delivery_id) AS delivery_count,
    CAST(AVG(CAST(d.tracking_time AS DECIMAL(10,2))) AS DECIMAL(10,2)) AS avg_tracking_time
FROM dbo.Zone AS z
LEFT JOIN dbo.Orders AS o ON o.zone_id = z.zone_id
LEFT JOIN dbo.SubOrder AS s ON s.order_id = o.order_id AND s.status = 'Delivered'
LEFT JOIN dbo.Delivery AS d ON d.suborder_id = s.suborder_id
GROUP BY z.zone_id, z.zone_name;
GO

-- Farah Tarek  (helper)
-- shared by all the register procedures so we dont repeat the same checks
-- returns the new user id through @new_id OUTPUT
CREATE PROCEDURE Register_User
    @first_name VARCHAR(30),
    @middle_name VARCHAR(30),
    @last_name VARCHAR(30),
    @username VARCHAR(30),
    @password VARCHAR(30),
    @email VARCHAR(100),
    @phone CHAR(11),
    @dob DATE,
    @new_id INT OUTPUT
AS
BEGIN
    -- missing or wrong input -> -1
    -- email must look like a@b.c, phone must be exactly 11 digits
    IF @first_name IS NULL OR LTRIM(RTRIM(@first_name)) = ''
        OR @last_name IS NULL OR LTRIM(RTRIM(@last_name)) = ''
        OR @username IS NULL OR LTRIM(RTRIM(@username)) = ''
        OR @password IS NULL OR @password = ''
        OR @email IS NULL OR @email NOT LIKE '%_@_%._%'
        OR @phone IS NULL OR LEN(@phone) <> 11 OR @phone LIKE '%[^0-9]%'
        RETURN -1;

    -- username and email are unique, check before insert so we return -2 instead of an error
    IF EXISTS (SELECT 1 FROM Users WHERE username = @username OR email = @email)
        RETURN -2;

    -- account_status not given, default is Active
    -- empty middle name is saved as NULL
    INSERT INTO Users (first_name, middle_name, last_name, username, password, email, dob)
    VALUES (@first_name, NULLIF(LTRIM(RTRIM(@middle_name)), ''), @last_name,
            @username, @password, @email, @dob);

    -- user_id is identity so we read it back using the username
    SELECT @new_id = user_id FROM Users WHERE username = @username;

    -- phone in its own table since a user can have more than one
    INSERT INTO User_Phone (user_id, phone) VALUES (@new_id, @phone);

    RETURN 0;
END
GO

-- 4.3a Customer_Register
-- Farah Tarek
CREATE PROCEDURE Customer_Register
    @first_name VARCHAR(30),
    @middle_name VARCHAR(30),
    @last_name VARCHAR(30),
    @username VARCHAR(30),
    @password VARCHAR(30),
    @email VARCHAR(100),
    @phone CHAR(11),
    @dob DATE
AS
BEGIN
    DECLARE @code INT;
    DECLARE @new_id INT;


    -- create the user first, @code gets 0 / -1 / -2
    EXEC @code = Register_User @first_name, @middle_name, @last_name, @username,
                               @password, @email, @phone, @dob, @new_id OUTPUT;

    -- pass the same error back so the caller knows what went wrong
    IF @code <> 0
    BEGIN
        RETURN @code;
    END

    -- same id as Users (pk and fk), new customer starts with wallet 0
    INSERT INTO Customer (customer_id, wallet_balance) VALUES (@new_id, 0);

    RETURN 0;
END
GO

-- 4.3b Partner_Register
-- Farah Tarek
CREATE PROCEDURE Partner_Register
    @first_name VARCHAR(30),
    @middle_name VARCHAR(30),
    @last_name VARCHAR(30),
    @username VARCHAR(30),
    @password VARCHAR(30),
    @email VARCHAR(100),
    @phone CHAR(11),
    @dob DATE
AS
BEGIN
    DECLARE @code INT;
    DECLARE @new_id INT;


    -- create the user first, @code gets 0 / -1 / -2
    EXEC @code = Register_User @first_name, @middle_name, @last_name, @username,
                               @password, @email, @phone, @dob, @new_id OUTPUT;

    IF @code <> 0
    BEGIN
        RETURN @code;
    END

    -- only the id, the business is registered later
    INSERT INTO Partner (partner_id) VALUES (@new_id);

    RETURN 0;
END
GO

-- 4.3c Rider_Register
-- Farah Tarek
CREATE PROCEDURE Rider_Register
    @first_name VARCHAR(30),
    @middle_name VARCHAR(30),
    @last_name VARCHAR(30),
    @username VARCHAR(30),
    @password VARCHAR(30),
    @email VARCHAR(100),
    @phone CHAR(11),
    @dob DATE,
    @vehicle_type VARCHAR(30),
    @plate_no VARCHAR(15),
    @license_no VARCHAR(20),
    @zone_id INT
AS
BEGIN
    DECLARE @code INT;
    DECLARE @new_id INT;

    -- all invalid input is reported (-1) before any duplicate check (-2)
    IF @first_name IS NULL OR LTRIM(RTRIM(@first_name)) = ''
        OR @last_name IS NULL OR LTRIM(RTRIM(@last_name)) = ''
        OR @username IS NULL OR LTRIM(RTRIM(@username)) = ''
        OR @password IS NULL OR @password = ''
        OR @email IS NULL OR @email NOT LIKE '%_@_%._%'
        OR @phone IS NULL OR LEN(@phone) <> 11 OR @phone LIKE '%[^0-9]%'
        OR @vehicle_type IS NULL OR LTRIM(RTRIM(@vehicle_type)) = ''
        OR @plate_no IS NULL OR LTRIM(RTRIM(@plate_no)) = ''
        OR @license_no IS NULL OR LTRIM(RTRIM(@license_no)) = ''
        OR @zone_id IS NULL
        RETURN -1;

    -- zone has to exist
    IF NOT EXISTS (SELECT 1 FROM Zone WHERE zone_id = @zone_id)
        RETURN -1;

    -- plate and license are unique for riders
    IF EXISTS (SELECT 1 FROM Rider WHERE plate_no = @plate_no OR license_no = @license_no)
        RETURN -2;


    EXEC @code = Register_User @first_name, @middle_name, @last_name, @username,
                               @password, @email, @phone, @dob, @new_id OUTPUT;

    IF @code <> 0
    BEGIN
        RETURN @code;
    END

    -- new rider starts available (is_available = 1)
    INSERT INTO Rider (rider_id, vehicle_type, plate_no, license_no, is_available, zone_id)
    VALUES (@new_id, @vehicle_type, @plate_no, @license_no, 1, @zone_id);

    RETURN 0;
END
GO

-- 4.3d CustomerLoginValidation
-- Farah Tarek
-- 1 only if username and password match a customer with an Active account, else 0
-- join with Customer so other user types cant log in here
-- COLLATE makes the password case sensitive
CREATE FUNCTION dbo.CustomerLoginValidation (@username VARCHAR(30), @password VARCHAR(30))
RETURNS BIT
AS
BEGIN
    DECLARE @success BIT;
    SET @success = 0;
    IF EXISTS (SELECT 1
               FROM Users U JOIN Customer C ON C.customer_id = U.user_id
               WHERE U.username = @username
                 AND U.password = @password COLLATE Latin1_General_CS_AS
                 AND U.account_status = 'Active')
        SET @success = 1;
    RETURN @success;
END
GO

-- 4.3e PartnerLoginValidation
-- Farah Tarek
-- 1 only if username and password match a partner with an Active account, else 0
-- join with Partner so other user types cant log in here
-- COLLATE makes the password case sensitive
CREATE FUNCTION dbo.PartnerLoginValidation (@username VARCHAR(30), @password VARCHAR(30))
RETURNS BIT
AS
BEGIN
    DECLARE @success BIT;
    SET @success = 0;
    IF EXISTS (SELECT 1
               FROM Users U JOIN Partner P ON P.partner_id = U.user_id
               WHERE U.username = @username
                 AND U.password = @password COLLATE Latin1_General_CS_AS
                 AND U.account_status = 'Active')
        SET @success = 1;
    RETURN @success;
END
GO

-- 4.3f RiderLoginValidation
-- Farah Tarek
-- 1 only if username and password match a rider with an Active account, else 0
-- join with Rider so other user types cant log in here
-- COLLATE makes the password case sensitive
CREATE FUNCTION dbo.RiderLoginValidation (@username VARCHAR(30), @password VARCHAR(30))
RETURNS BIT
AS
BEGIN
    DECLARE @success BIT;
    SET @success = 0;
    IF EXISTS (SELECT 1
               FROM Users U JOIN Rider R ON R.rider_id = U.user_id
               WHERE U.username = @username
                 AND U.password = @password COLLATE Latin1_General_CS_AS
                 AND U.account_status = 'Active')
        SET @success = 1;
    RETURN @success;
END
GO

-- 4.3g AdminLoginValidation
-- Farah Tarek
-- 1 only if username and password match a admin with an Active account, else 0
-- join with Admin so other user types cant log in here
-- COLLATE makes the password case sensitive
CREATE FUNCTION dbo.AdminLoginValidation (@username VARCHAR(30), @password VARCHAR(30))
RETURNS BIT
AS
BEGIN
    DECLARE @success BIT;
    SET @success = 0;
    IF EXISTS (SELECT 1
               FROM Users U JOIN Admin A ON A.admin_id = U.user_id
               WHERE U.username = @username
                 AND U.password = @password COLLATE Latin1_General_CS_AS
                 AND U.account_status = 'Active')
        SET @success = 1;
    RETURN @success;
END
GO

-- 4.3h Change_Password
-- Farah Tarek
CREATE PROCEDURE Change_Password
    @user_id INT,
    @old_password VARCHAR(30),
    @new_password VARCHAR(30),
    @new_password_repeat VARCHAR(30),
    @success BIT OUTPUT
AS
BEGIN
    -- start as failed, only set to 1 after the update
    SET @success = 0;

    IF @user_id IS NULL OR @old_password IS NULL
       OR @new_password IS NULL OR @new_password_repeat IS NULL
        RETURN -1;

    -- new password cant be empty and must match the repeat exactly
    IF @new_password = '' OR @new_password <> @new_password_repeat COLLATE Latin1_General_CS_AS
        RETURN -1;

    -- new password cant be the same as the old one
    IF @new_password = @old_password COLLATE Latin1_General_CS_AS
        RETURN -1;

    -- old password must be right
    IF NOT EXISTS (SELECT 1 FROM Users
                   WHERE user_id = @user_id
                     AND password = @old_password COLLATE Latin1_General_CS_AS)
        RETURN -1;

    UPDATE Users SET password = @new_password WHERE user_id = @user_id;

    SET @success = 1;
    RETURN 0;
END
GO

-- Farah Tarek  (helper)
-- 1 if this admin is a Super Admin, used by Create_Admin and Assign_Admin_Zone
CREATE FUNCTION dbo.Is_Super_Admin (@admin_id INT)
RETURNS BIT
AS
BEGIN
    DECLARE @ok BIT;
    SET @ok = 0;
    IF EXISTS (SELECT 1 FROM Admin WHERE admin_id = @admin_id AND role = 'Super Admin')
        SET @ok = 1;
    RETURN @ok;
END
GO

-- 4.4a Create_Admin
-- Farah Tarek
CREATE PROCEDURE Create_Admin
    @first_name VARCHAR(30),
    @middle_name VARCHAR(30),
    @last_name VARCHAR(30),
    @username VARCHAR(30),
    @password VARCHAR(30),
    @email VARCHAR(100),
    @phone CHAR(11),
    @dob DATE,
    @role VARCHAR(20),
    @zone_id INT,
    @super_admin_id INT
AS
BEGIN
    DECLARE @code INT;
    DECLARE @new_id INT;

    -- only a super admin can create admins
    IF dbo.Is_Super_Admin(@super_admin_id) = 0
        RETURN -3;

    -- null role means Super Admin
    IF @role IS NULL
        SET @role = 'Super Admin';

    IF @role NOT IN ('Super Admin', 'Zone Admin')
        RETURN -1;

    -- super admin has no zone, zone admin needs a zone that exists
    IF @role = 'Super Admin' AND @zone_id IS NOT NULL
        RETURN -1;

    IF @role = 'Zone Admin' AND @zone_id IS NULL
        RETURN -1;

    IF @role = 'Zone Admin' AND NOT EXISTS (SELECT 1 FROM Zone WHERE zone_id = @zone_id)
        RETURN -1;


    EXEC @code = Register_User @first_name, @middle_name, @last_name, @username,
                               @password, @email, @phone, @dob, @new_id OUTPUT;

    IF @code <> 0
    BEGIN
        RETURN @code;
    END

    INSERT INTO Admin (admin_id, role, zone_id) VALUES (@new_id, @role, @zone_id);

    RETURN 0;
END
GO

-- Farah Tarek  (helper)
-- 1 if super admin, or zone admin of this same zone
CREATE FUNCTION dbo.Admin_Can_Act_On_Zone (@admin_id INT, @zone_id INT)
RETURNS BIT
AS
BEGIN
    DECLARE @ok BIT;
    SET @ok = 0;
    IF EXISTS (SELECT 1 FROM Admin
               WHERE admin_id = @admin_id
                 AND (role = 'Super Admin' OR (role = 'Zone Admin' AND zone_id = @zone_id)))
        SET @ok = 1;
    RETURN @ok;
END
GO

-- 4.4b / 4.4c helper: Review_Business must come before Approve_Business and Reject_Business
-- Farah Tarek
CREATE PROCEDURE Review_Business
    @business_id INT,
    @admin_id INT,
    @new_status VARCHAR(20)
AS
BEGIN
    -- same checks for approve and reject, only the new status is different
    DECLARE @zone INT;
    DECLARE @status VARCHAR(20);

    SELECT @zone = zone_id, @status = status FROM Business WHERE business_id = @business_id;

    -- zone admin can only review businesses in their zone
    IF dbo.Admin_Can_Act_On_Zone(@admin_id, @zone) = 0
        RETURN -3;

    -- only pending businesses can be reviewed
    IF @status IS NULL OR @status <> 'Pending'
        RETURN -4;

    UPDATE Business SET status = @new_status WHERE business_id = @business_id;
    RETURN 0;
END
GO

-- 4.4b Approve_Business
-- Farah Tarek
CREATE PROCEDURE Approve_Business
    @business_id INT,
    @admin_id INT
AS
BEGIN
    DECLARE @code INT;
    -- approve = pending to active, return the helper's code (0 / -3 / -4)
    EXEC @code = Review_Business @business_id, @admin_id, 'Active';
    RETURN @code;
END
GO

-- 4.4c Reject_Business
-- Farah Tarek
CREATE PROCEDURE Reject_Business
    @business_id INT,
    @admin_id INT
AS
BEGIN
    DECLARE @code INT;
    -- reject = pending to rejected
    EXEC @code = Review_Business @business_id, @admin_id, 'Rejected';
    RETURN @code;
END
GO

-- Abdalla Hamdi
CREATE OR ALTER PROCEDURE Suspend_Business
    @business_id INT,
    @admin_id INT,
    @reason VARCHAR(255)
AS
BEGIN
    DECLARE @biz_zone INT, @biz_status VARCHAR(20);
    DECLARE @role VARCHAR(20), @admin_zone INT;

    IF @business_id IS NULL OR @admin_id IS NULL
       OR @reason IS NULL OR @reason = ''
        RETURN -1;

    SELECT @biz_zone = zone_id, @biz_status = status
    FROM Business WHERE business_id = @business_id;
    IF @biz_zone IS NULL
        RETURN -1;

    SELECT @role = role, @admin_zone = zone_id
    FROM Admin WHERE admin_id = @admin_id;
    IF @role IS NULL
        RETURN -3;
    IF @role = 'Zone Admin' AND (@admin_zone IS NULL OR @admin_zone <> @biz_zone)
        RETURN -3;
    IF @biz_status <> 'Active'
        RETURN -4;

    DECLARE @subs TABLE (suborder_id INT PRIMARY KEY, order_id INT, part DECIMAL(10,2));
    DECLARE @refunds TABLE (order_id INT PRIMARY KEY, customer_id INT,
                            method VARCHAR(20), refund DECIMAL(10,2));

    INSERT INTO @subs (suborder_id, order_id, part)
    SELECT suborder_id, order_id, total_price + delivery_fee
    FROM SubOrder
    WHERE business_id = @business_id
      AND status IN ('Placed', 'Assigned');

    UPDATE Business
    SET status = 'Suspended', suspension_reason = @reason
    WHERE business_id = @business_id AND status = 'Active';

    UPDATE Product SET is_available = 0 WHERE business_id = @business_id;

    UPDATE SO SET SO.status = 'Cancelled'
    FROM SubOrder SO JOIN @subs S ON S.suborder_id = SO.suborder_id;

    INSERT INTO @refunds (order_id, customer_id, method, refund)
    SELECT O.order_id, C.customer_id, P.method, PR.total_part
    FROM (SELECT order_id, SUM(part) AS total_part FROM @subs GROUP BY order_id) PR
    JOIN Orders O ON O.order_id = PR.order_id
    JOIN Cart C ON C.cart_id = O.cart_id
    JOIN Payment P ON P.order_id = O.order_id;

    
    UPDATE R SET R.refund = P.amount - P.refunded_amount
    FROM @refunds R JOIN Payment P ON P.order_id = R.order_id
    WHERE R.refund > P.amount - P.refunded_amount;

    UPDATE P SET P.refunded_amount = P.refunded_amount + R.refund
    FROM Payment P JOIN @refunds R ON R.order_id = P.order_id;

    UPDATE CU SET CU.wallet_balance = CU.wallet_balance + W.cash
    FROM Customer CU
    JOIN (SELECT customer_id, SUM(refund) AS cash
          FROM @refunds WHERE method <> 'Cash'
          GROUP BY customer_id) W ON W.customer_id = CU.customer_id;

    
    UPDATE Orders SET status = 'Placed'
    WHERE order_id IN (SELECT order_id FROM @subs);

    UPDATE Orders SET status = 'In Progress'
    WHERE order_id IN (SELECT order_id FROM @subs)
      AND EXISTS (SELECT 1 FROM SubOrder SO
                  WHERE SO.order_id = Orders.order_id
                    AND SO.status IN ('Picked Up', 'Delivered'));

    UPDATE Orders SET status = 'Delivered'
    WHERE order_id IN (SELECT order_id FROM @subs)
      AND NOT EXISTS (SELECT 1 FROM SubOrder SO
                      WHERE SO.order_id = Orders.order_id
                        AND SO.status NOT IN ('Cancelled', 'Delivered'));

    UPDATE Orders SET status = 'Cancelled'
    WHERE order_id IN (SELECT order_id FROM @subs)
      AND NOT EXISTS (SELECT 1 FROM SubOrder SO
                      WHERE SO.order_id = Orders.order_id
                        AND SO.status <> 'Cancelled');


    UPDATE V SET V.status = 'Unused'
    FROM Voucher V JOIN Orders O ON O.voucher_id = V.voucher_id
    WHERE O.order_id IN (SELECT order_id FROM @subs)
      AND O.status = 'Cancelled';

    UPDATE Orders SET voucher_id = NULL
    WHERE order_id IN (SELECT order_id FROM @subs)
      AND status = 'Cancelled'
      AND voucher_id IS NOT NULL;

    RETURN 0;
END
GO

-- Abdalla Hamdi
CREATE PROCEDURE Reinstate_Business
    @business_id INT,
    @super_admin_id INT
AS
BEGIN


    IF @business_id IS NULL OR @super_admin_id IS NULL
        RETURN -1;
    IF NOT EXISTS (SELECT 1 FROM Business WHERE business_id = @business_id)
        RETURN -1;
    IF NOT EXISTS (SELECT 1 FROM Admin
                   WHERE admin_id = @super_admin_id AND role = 'Super Admin')
        RETURN -3;
    IF NOT EXISTS (SELECT 1 FROM Business
                   WHERE business_id = @business_id AND status = 'Suspended')
        RETURN -4;

    UPDATE Business
    SET status = 'Active', suspension_reason = NULL
    WHERE business_id = @business_id AND status = 'Suspended';
    RETURN 0;
END
GO

-- Abdalla Hamdi
CREATE PROCEDURE Create_Zone
    @zone_name VARCHAR(50),
    @delivery_fee DECIMAL(10,2),
    @super_admin_id INT
AS
BEGIN


    IF @zone_name IS NULL OR @zone_name = ''
       OR @delivery_fee IS NULL OR @delivery_fee < 0
       OR @super_admin_id IS NULL
        RETURN -1;

    IF NOT EXISTS (SELECT 1 FROM Admin
                   WHERE admin_id = @super_admin_id AND role = 'Super Admin')
        RETURN -3;

    IF EXISTS (SELECT 1 FROM Zone WHERE zone_name = @zone_name)
        RETURN -2;

    INSERT INTO Zone (zone_name, delivery_fee) VALUES (@zone_name, @delivery_fee);
    RETURN 0;
END
GO

-- Abdalla Hamdi
CREATE PROCEDURE Update_Zone_Fee
    @zone_id INT,
    @new_fee DECIMAL(10,2),
    @super_admin_id INT
AS
BEGIN

    IF @zone_id IS NULL OR @super_admin_id IS NULL
       OR @new_fee IS NULL OR @new_fee < 0
        RETURN -1;

    IF NOT EXISTS (SELECT 1 FROM Admin
                   WHERE admin_id = @super_admin_id AND role = 'Super Admin')
        RETURN -3;

    IF NOT EXISTS (SELECT 1 FROM Zone WHERE zone_id = @zone_id)
        RETURN -1;

    UPDATE Zone SET delivery_fee = @new_fee WHERE zone_id = @zone_id;
    RETURN 0;
END
GO

-- 4.4h Assign_Admin_Zone
-- Farah Tarek
CREATE PROCEDURE Assign_Admin_Zone
    @admin_id INT,
    @zone_id INT,
    @super_admin_id INT
AS
BEGIN
    -- super_admin_id is who does it, admin_id is who gets moved
    IF dbo.Is_Super_Admin(@super_admin_id) = 0
        RETURN -3;

    -- only zone admins have a zone
    IF NOT EXISTS (SELECT 1 FROM Admin WHERE admin_id = @admin_id AND role = 'Zone Admin')
        RETURN -1;

    IF NOT EXISTS (SELECT 1 FROM Zone WHERE zone_id = @zone_id)
        RETURN -1;

    UPDATE Admin SET zone_id = @zone_id WHERE admin_id = @admin_id;
    RETURN 0;
END
GO

-- 4.4i Issue_Voucher
-- Farah Tarek
CREATE PROCEDURE Issue_Voucher
    @customer_id INT,
    @promo_code VARCHAR(30),
    @is_percentage BIT,
    @amount DECIMAL(10,2),
    @expiry_date DATE,
    @admin_id INT
AS
BEGIN
    -- any admin can issue (super or zone)
    IF NOT EXISTS (SELECT 1 FROM Admin WHERE admin_id = @admin_id)
        RETURN -3;

    -- percentage cant be more than 100, expiry cant be in the past
    -- all invalid input is reported (-1) before the duplicate check (-2)
    IF @promo_code IS NULL OR LTRIM(RTRIM(@promo_code)) = '' OR @is_percentage IS NULL
        OR @amount IS NULL OR @amount <= 0
        OR (@is_percentage = 1 AND @amount > 100)
        OR @expiry_date IS NULL OR @expiry_date < CAST(GETDATE() AS DATE)
        RETURN -1;

    IF NOT EXISTS (SELECT 1 FROM Customer WHERE customer_id = @customer_id)
        RETURN -1;

    -- blacklisted customers cant get vouchers
    IF EXISTS (SELECT 1 FROM Users WHERE user_id = @customer_id AND account_status = 'Blacklisted')
        OR EXISTS (SELECT 1 FROM Blacklist WHERE customer_id = @customer_id)
        RETURN -3;

    -- promo code is unique
    IF EXISTS (SELECT 1 FROM Voucher WHERE promo_code = @promo_code)
        RETURN -2;

    INSERT INTO Voucher (promo_code, is_percentage, amount, expiry_date, status, customer_id)
    VALUES (@promo_code, @is_percentage, @amount, @expiry_date, 'Unused', @customer_id);

    RETURN 0;
END
GO

-- Farah Tarek  (helper)
-- super admin can act on anyone
-- zone admin only if the customer has an address (active or not) in their zone
CREATE FUNCTION dbo.Admin_Can_Act_On_Customer (@admin_id INT, @customer_id INT)
RETURNS BIT
AS
BEGIN
    DECLARE @ok BIT;
    SET @ok = 0;
    IF EXISTS (SELECT 1 FROM Admin WHERE admin_id = @admin_id AND role = 'Super Admin')
        SET @ok = 1;
    IF EXISTS (SELECT 1
               FROM Admin AD JOIN Address A ON A.zone_id = AD.zone_id
               WHERE AD.admin_id = @admin_id AND AD.role = 'Zone Admin'
                 AND A.customer_id = @customer_id)
        SET @ok = 1;
    RETURN @ok;
END
GO

-- Farah Tarek  (helper)
-- first order of the customer that Cancel_Order would accept:
-- not cancelled and nothing picked up or delivered. NULL if none left
-- joined with cart because orders dont have customer_id
CREATE FUNCTION dbo.Next_Cancellable_Order (@customer_id INT)
RETURNS INT
AS
BEGIN
    DECLARE @order_id INT;
    SELECT @order_id = MIN(O.order_id)
    FROM Orders O JOIN Cart C ON C.cart_id = O.cart_id
    WHERE C.customer_id = @customer_id
      AND O.status <> 'Cancelled'
      AND NOT EXISTS (SELECT 1 FROM SubOrder S
                      WHERE S.order_id = O.order_id
                        AND S.status IN ('Picked Up', 'Delivered'));
    RETURN @order_id;
END
GO

-- 4.4j Blacklist_Customer (uses Cancel_Order from Student 3)
-- Farah Tarek
CREATE PROCEDURE Blacklist_Customer
    @customer_id INT,
    @admin_id INT,
    @reason VARCHAR(255)
AS
BEGIN
    DECLARE @order_id INT;
    DECLARE @order_status VARCHAR(20);

    IF @reason IS NULL OR LTRIM(RTRIM(@reason)) = ''
        RETURN -1;

    IF NOT EXISTS (SELECT 1 FROM Customer WHERE customer_id = @customer_id)
        RETURN -1;

    IF dbo.Admin_Can_Act_On_Customer(@admin_id, @customer_id) = 0
        RETURN -3;

    -- already blacklisted
    IF EXISTS (SELECT 1 FROM Users WHERE user_id = @customer_id AND account_status = 'Blacklisted')
        OR EXISTS (SELECT 1 FROM Blacklist WHERE customer_id = @customer_id)
        RETURN -4;

    -- cancel their orders one by one using Cancel_Order (it does the refunds)
    SET @order_id = dbo.Next_Cancellable_Order(@customer_id);

    WHILE @order_id IS NOT NULL
    BEGIN
        EXEC Cancel_Order @order_id;

        -- if it didnt get cancelled stop, otherwise we get the same order forever
        SELECT @order_status = status FROM Orders WHERE order_id = @order_id;
        IF @order_status <> 'Cancelled'
            BREAK;

        SET @order_id = dbo.Next_Cancellable_Order(@customer_id);
    END


    UPDATE Users SET account_status = 'Blacklisted' WHERE user_id = @customer_id;

    -- save who blacklisted them, only this admin can lift it
    INSERT INTO Blacklist (customer_id, admin_id, reason)
    VALUES (@customer_id, @admin_id, @reason);

    -- orders has a fk to voucher, so unlink first then delete
    -- only unused ones, used vouchers stay as history
    UPDATE Orders SET voucher_id = NULL
    WHERE voucher_id IN (SELECT voucher_id FROM Voucher
                         WHERE customer_id = @customer_id AND status = 'Unused');

    DELETE FROM Voucher WHERE customer_id = @customer_id AND status = 'Unused';

    RETURN 0;
END
GO

-- 4.4k Lift_Customer_Blacklist
-- Farah Tarek
CREATE PROCEDURE Lift_Customer_Blacklist
    @customer_id INT,
    @admin_id INT
AS
BEGIN
    -- not blacklisted
    IF NOT EXISTS (SELECT 1 FROM Blacklist WHERE customer_id = @customer_id)
        RETURN -4;

    -- only the admin who blacklisted them can lift it
    IF NOT EXISTS (SELECT 1 FROM Blacklist WHERE customer_id = @customer_id AND admin_id = @admin_id)
        RETURN -3;


    -- deleted vouchers are not brought back
    DELETE FROM Blacklist WHERE customer_id = @customer_id;

    UPDATE Users SET account_status = 'Active' WHERE user_id = @customer_id;

    RETURN 0;
END
GO

-- Abdalla Hamdi
CREATE OR ALTER FUNCTION dbo.ZoneOrderReport (@zone_id INT, @from_date DATE, @to_date DATE)
RETURNS TABLE
AS
RETURN
(
    SELECT Z.zone_id,
           Z.zone_name,
           COUNT(O.order_id) AS number_of_orders,
           CAST(ISNULL(AVG(O.total_amount), 0) AS DECIMAL(10,2)) AS avg_order_total,
           CAST(ISNULL(SUM(S.total), 0) * 0.10 AS DECIMAL(10,2)) AS platform_commission
    FROM Zone Z
    LEFT JOIN (SELECT order_id, zone_id, total_amount
               FROM Orders
               WHERE status <> 'Cancelled'
                 AND CAST(order_date AS DATE) BETWEEN @from_date AND @to_date) O
           ON O.zone_id = Z.zone_id
    LEFT JOIN (SELECT order_id, SUM(total_price) AS total
               FROM SubOrder
               WHERE status <> 'Cancelled'
               GROUP BY order_id) S
           ON S.order_id = O.order_id
    WHERE Z.zone_id = @zone_id
      AND @from_date IS NOT NULL
      AND @to_date IS NOT NULL
      AND @from_date <= @to_date
    GROUP BY Z.zone_id, Z.zone_name
);
GO

-- TopRiders
-- Habiba Albarody
CREATE OR ALTER FUNCTION dbo.TopRiders (@from_date DATE, @to_date DATE)
RETURNS TABLE
AS
RETURN
(
    WITH RiderTotals AS
    (
        SELECT
            r.rider_id,
            u.first_name + ' ' + u.last_name AS rider_name,
            COUNT(*) AS completed_delivery_count
        FROM dbo.Rider AS r
        INNER JOIN dbo.Users AS u ON u.user_id = r.rider_id
        INNER JOIN dbo.Delivery AS d ON d.rider_id = r.rider_id
        INNER JOIN dbo.SubOrder AS s ON s.suborder_id = d.suborder_id
        WHERE s.status = 'Delivered'
          AND @from_date IS NOT NULL AND @to_date IS NOT NULL AND @from_date <= @to_date
          AND d.delivered_at >= @from_date
          AND d.delivered_at < DATEADD(DAY, 1, @to_date)
        GROUP BY r.rider_id, u.first_name, u.last_name
    ),
    RankedRiders AS
    (
        SELECT ROW_NUMBER() OVER (ORDER BY completed_delivery_count DESC, rider_id ASC) AS rider_rank,
               rider_id, rider_name, completed_delivery_count
        FROM RiderTotals
    )
    SELECT CAST(rider_rank AS INT) AS rider_rank, rider_id, rider_name, completed_delivery_count
    FROM RankedRiders
    WHERE rider_rank <= 5
);
GO

-- Abdalla Hamdi
CREATE FUNCTION Daily_Revenue_Report (@report_date DATE)
RETURNS TABLE
AS
RETURN
(
    SELECT Z.zone_name,
           BT.business_type,
           COUNT(SO.suborder_id) AS number_of_suborders,
           ISNULL(SUM(SO.total_price), 0.00) AS gross_sales,
           ISNULL(SUM(SO.delivery_fee), 0.00) AS delivery_fees,
           CAST(ISNULL(SUM(SO.total_price), 0.00) * 0.10 AS DECIMAL(10,2)) AS platform_commission
    FROM SubOrder SO
    INNER JOIN Orders O ON O.order_id = SO.order_id
    INNER JOIN Zone Z ON Z.zone_id = O.zone_id
    INNER JOIN (SELECT business_id, 'Restaurant' AS business_type FROM Restaurant
                UNION ALL
                SELECT business_id, 'Pharmacy' AS business_type FROM Pharmacy) BT
            ON BT.business_id = SO.business_id
    WHERE SO.status <> 'Cancelled'
      AND CAST(O.order_date AS DATE) = @report_date
    GROUP BY Z.zone_name, BT.business_type
);
GO

-- Bassem Ahmed Farhat
go
CREATE PROCEDURE Register_Business
@partner_id INT,
@name VARCHAR(100),
@description VARCHAR(255),
@link_website VARCHAR(255),
@zone_id INT,
@opening_hour TIME,
@closing_hour TIME,
@expected_delivery_time INT,
@phone CHAR(11),
@business_type VARCHAR(20),
@cuisine_type VARCHAR(50),
@food_category VARCHAR(50),
@pharmacy_type VARCHAR(50)
AS
BEGIN
 -- Case 1: invalid business type
 IF @business_type NOT IN ('Restaurant', 'Pharmacy')
BEGIN
    RETURN -1;
END
-- Case 2: Restaurant needs cuisine + food category, and no pharmacy_type
IF @business_type = 'Restaurant'
BEGIN
IF @cuisine_type IS NULL
    OR @food_category IS NULL
    OR @pharmacy_type IS NOT NULL
    BEGIN
    RETURN -1;
    END
END

-- Case 3: Pharmacy needs pharmacy_type, and no cuisine/food category
IF @business_type = 'Pharmacy'
BEGIN
    IF @pharmacy_type IS NULL
    OR @cuisine_type IS NOT NULL
    OR @food_category IS NOT NULL
    BEGIN
RETURN -1;
    END
END

-- Case 4: partner has no business yet -> create a new Pending one
IF NOT EXISTS (
SELECT 1
FROM Business
WHERE partner_id = @partner_id
)
BEGIN
    INSERT INTO Business
    (
    name, description, link_website,
    opening_hour, closing_hour,
    expected_delivery_time, status,
    partner_id, zone_id
    )
    VALUES
    (
    @name, @description, @link_website,
    @opening_hour, @closing_hour,
    @expected_delivery_time, 'Pending',
    @partner_id, @zone_id
    );

DECLARE @business_id INT;
-- get the id of the new business
SET @business_id = SCOPE_IDENTITY();

-- save its phone
INSERT INTO Business_Phone (business_id, phone)
VALUES (@business_id, @phone);

IF @business_type = 'Restaurant'
BEGIN
    INSERT INTO Restaurant
    (business_id, cuisine_type, food_category)
    VALUES
    (@business_id, @cuisine_type, @food_category);
END
ELSE IF @business_type = 'Pharmacy'
BEGIN
    INSERT INTO Pharmacy
    (business_id, pharmacy_type)
    VALUES
    (@business_id, @pharmacy_type);
END

RETURN 0;
END

-- Case 5: partner already has a Pending / Active / Suspended business -> duplicate
IF EXISTS (
    SELECT 1
    FROM Business
    WHERE partner_id = @partner_id
        AND status IN ('Pending', 'Active', 'Suspended')
)
BEGIN
    RETURN -2;
END

-- Case 6: Rejected business -> overwrite it and send it back to Pending
IF EXISTS (
    SELECT 1
    FROM Business
    WHERE partner_id = @partner_id AND status = 'Rejected'
)
BEGIN
    SELECT @business_id = business_id FROM Business WHERE partner_id = @partner_id;

    UPDATE Business SET name = @name,
        description = @description,
        link_website = @link_website,
        opening_hour = @opening_hour,
        closing_hour = @closing_hour,
        expected_delivery_time = @expected_delivery_time,
        status = 'Pending',
        zone_id = @zone_id
    WHERE business_id = @business_id;

    -- replace the phone
    DELETE FROM Business_Phone WHERE business_id = @business_id;

    INSERT INTO Business_Phone (business_id, phone) VALUES (@business_id, @phone);

    -- replace the Restaurant / Pharmacy row
    DELETE FROM Restaurant WHERE business_id = @business_id;

    DELETE FROM Pharmacy WHERE business_id = @business_id;

    IF @business_type = 'Restaurant'
    BEGIN
        INSERT INTO Restaurant
    (business_id, cuisine_type, food_category)
    VALUES
    (@business_id, @cuisine_type, @food_category);
    END
    ELSE IF @business_type = 'Pharmacy'
    BEGIN
        INSERT INTO Pharmacy
        (business_id, pharmacy_type)
        VALUES
        (@business_id, @pharmacy_type);
    END

    RETURN 0;
END
END;
go

-- Bassem Ahmed Farhat
go
CREATE PROCEDURE Update_Business_Info
@business_id INT,
@opening_hour TIME,
@closing_hour TIME,
@phone CHAR(11),
@link_website VARCHAR(255)
AS
BEGIN

-- business must exist
IF NOT EXISTS (
    SELECT 1
    FROM Business
    WHERE business_id = @business_id)
BEGIN
    RETURN -1;
END

-- phone is char(11): must be exactly 11 characters
IF @phone IS NULL OR LEN(@phone) <> 11 
BEGIN
    RETURN -1;
END

IF EXISTS (
    SELECT 1
    -- same phone already registered for this business -> duplicate
    FROM Business_Phone
    WHERE business_id = @business_id AND phone = @phone)
BEGIN
    RETURN -2;
END

-- update hours + website
UPDATE Business
SET opening_hour = @opening_hour, closing_hour = @closing_hour, link_website = @link_website
WHERE business_id = @business_id;
-- add the new phone (does not remove the old ones)
INSERT INTO Business_Phone (business_id, phone)
VALUES (@business_id, @phone);
RETURN 0;
END;
go

-- Bassem Ahmed Farhat
go
CREATE PROCEDURE Upsert_Product
@business_id INT,
@product_id INT,
@name VARCHAR(100),
@description VARCHAR(255),
@category VARCHAR(50),
@price DECIMAL(10,2),
@is_available BIT
AS
Begin
-- input validation
IF @name IS NULL OR @name = ''
   OR @category IS NULL OR @category = ''
   OR @price IS NULL OR @price <= 0
   OR @is_available IS NULL
    RETURN -1;

    DECLARE @status VARCHAR(20);
    -- read the business status
    SELECT @status = status FROM Business WHERE business_id = @business_id;
    -- business does not exist
    IF @status IS NULL RETURN -1;
    -- suspended business cannot change its catalog -> wrong status
    IF @status = 'Suspended' RETURN -4;

    -- NULL product_id => ADD a new product
    IF @product_id IS NULL
    BEGIN
        -- discount_amount not given -> default 0
        INSERT INTO Product (name, description, category, price, is_available, business_id)
        VALUES (@name, @description, @category, @price, @is_available, @business_id);
        RETURN 0;
    END

    -- UPDATE path: product must belong to this business, else not-owner (-3)
    IF NOT EXISTS (SELECT 1 FROM Product
                   WHERE product_id = @product_id AND business_id = @business_id)
        RETURN -3;

    -- keep existing discount <= 50% of the new price (BR-7)
    IF EXISTS (SELECT 1 FROM Product
               WHERE product_id = @product_id AND discount_amount > 0.5 * @price)
        RETURN -1;

    -- apply the update
    UPDATE Product
    SET name = @name, description = @description, category = @category, price = @price, is_available = @is_available
    WHERE product_id = @product_id AND business_id = @business_id;

    RETURN 0;
END;
GO

-- Bassem Ahmed Farhat
go
create procedure Toggle_Product_Status
@product_id int, @is_available bit
As 
Begin

-- trying to reactivate? check the business is not Suspended
IF @is_available = 1 and exists(
select 1 from product P
join business B on P.business_id = B.business_id
where P.product_id = @product_id AND B.status = 'Suspended' AND @is_available = 1)
Begin 
return -4
END

-- set the new availability flag
update product 
set is_available = @is_available
where product_id = @product_id
End
go

-- Bassem Ahmed Farhat
go
create procedure Set_Product_Promotion
@product_id int, @discount_amount decimal(10,2)
As 
Begin

-- product must exist
if not exists (select 1 from product where product_id = @product_id)
Begin
return -1
END

-- discount cannot be more than 50% of the price
if exists (
select 1 from product
where product_id = @product_id AND @discount_amount > 0.5 * price)
Begin
return -1
END

-- NULL or negative discount is invalid
if @discount_amount is null or @discount_amount < 0
Begin
return -1
END

-- 0 removes the promotion
update product 
set discount_amount = @discount_amount
where product_id =@product_id 
End
go

-- Bassem Ahmed Farhat
go
CREATE FUNCTION dbo.BusinessSalesReport (@business_id int, @from_date date, @to_date date)
RETURNS TABLE
AS
RETURN (
-- units_sold = SUM(quantity), revenue = SUM(quantity * unit_price)
select P.product_id, P.name as product_name , SUM(CI.quantity) as units_sold , SUM(CI.quantity * CI.unit_price) as revenue_per_product
from product P 
-- INNER JOIN => only products that were sold
join CartItem CI on P.product_id = CI.product_id
-- order date lives in Orders
join Orders O on CI.cart_id = O.cart_id
-- the SubOrder of this business inside the order (gives us its status)
join SubOrder SO on O.order_id = SO.order_id AND P.business_id = SO.business_id
-- this business only, date range, and not cancelled
where P.business_id = @business_id and  O.order_date between @from_date and  @to_date and SO.status <> 'Cancelled' 
-- one row per product
group by P.product_id, P.name  
);
go

-- BusinessFeedbackOverview  (empty table if the business does not exist)
-- Habiba Albarody
CREATE OR ALTER FUNCTION dbo.BusinessFeedbackOverview (@business_id INT)
RETURNS TABLE
AS
RETURN
(
    SELECT x.avg_rating, x.number_of_feedbacks, x.five_star, x.four_star,
           x.three_star, x.two_star, x.one_star
    FROM
    (
        SELECT
            CAST(AVG(CAST(f.rating AS DECIMAL(10,2))) AS DECIMAL(10,2)) AS avg_rating,
            COUNT(f.feedback_id) AS number_of_feedbacks,
            COUNT(CASE WHEN f.rating = 5 THEN 1 END) AS five_star,
            COUNT(CASE WHEN f.rating = 4 THEN 1 END) AS four_star,
            COUNT(CASE WHEN f.rating = 3 THEN 1 END) AS three_star,
            COUNT(CASE WHEN f.rating = 2 THEN 1 END) AS two_star,
            COUNT(CASE WHEN f.rating = 1 THEN 1 END) AS one_star
        FROM dbo.SubOrder AS s
        INNER JOIN dbo.Feedback AS f ON f.suborder_id = s.suborder_id
        WHERE s.business_id = @business_id
    ) AS x
    WHERE EXISTS (SELECT 1 FROM dbo.Business WHERE business_id = @business_id)
);
GO

-- 4.6a Add_Customer_Address
-- Rawan Waleed
-- adds address, makes it the active one
CREATE PROCEDURE Add_Customer_Address
    @customer_id INT,
    @description VARCHAR(150),
    @zone_id     INT
AS
BEGIN
    SET NOCOUNT ON;                                   -- no "rows affected" noise

    IF @customer_id IS NULL OR @zone_id IS NULL
       OR @description IS NULL OR LTRIM(RTRIM(@description)) = ''
        RETURN -1;                                    -- [-1] missing/blank input
    IF NOT EXISTS (SELECT 1 FROM Customer WHERE customer_id = @customer_id)
        RETURN -1;                                    -- [-1] customer not found
    IF NOT EXISTS (SELECT 1 FROM Zone WHERE zone_id = @zone_id)
        RETURN -1;                                    -- [-1] zone not found

    BEGIN TRY

        UPDATE Address SET is_active = 0 WHERE customer_id = @customer_id;   -- deactivate all old

        INSERT INTO Address (description, is_active, customer_id, zone_id)
        VALUES (@description, 1, @customer_id, @zone_id);                    -- new one = active

        RETURN 0;                                     -- [0] success
    END TRY
    BEGIN CATCH
        RETURN -1;                                    -- [-1] unexpected SQL error
    END CATCH
END
GO

-- 4.6b Update_Delete_Customer_Address   (action = 'Update' or 'Remove'/'Delete')
-- Rawan Waleed
-- updates or deletes my address
CREATE PROCEDURE Update_Delete_Customer_Address
    @customer_id INT,
    @address_id  INT,
    @description VARCHAR(150),
    @zone_id     INT,
    @action      VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;

    IF @customer_id IS NULL OR @address_id IS NULL OR @action IS NULL
        RETURN -1;                                    -- [-1] missing input
    IF @action NOT IN ('Update', 'Remove', 'Delete')
        RETURN -1;                                    -- [-1] unknown action

    IF NOT EXISTS (SELECT 1 FROM Address WHERE address_id = @address_id)
        RETURN -1;                                    -- [-1] address doesn't exist
    IF NOT EXISTS (SELECT 1 FROM Address
                   WHERE address_id = @address_id AND customer_id = @customer_id)
        RETURN -3;                                    -- [-3] exists but NOT mine

    -- address belongs to a Placed / In Progress order
    IF EXISTS (SELECT 1
               FROM Orders O JOIN Cart C ON C.cart_id = O.cart_id
               WHERE C.address_id = @address_id
                 AND O.status IN ('Placed', 'In Progress'))
        RETURN -4;                                    -- [-4] rider is delivering there now

    IF @action = 'Update'
    BEGIN
        IF @description IS NULL OR LTRIM(RTRIM(@description)) = '' OR @zone_id IS NULL
            RETURN -1;                                -- [-1] blank new data
        IF NOT EXISTS (SELECT 1 FROM Zone WHERE zone_id = @zone_id)
            RETURN -1;                                -- [-1] zone not found

        UPDATE Address
        SET description = @description, zone_id = @zone_id
        WHERE address_id = @address_id;
        RETURN 0;                                     -- [0] updated
    END

    -- Delete / Remove: rejected if any cart uses the address
    IF EXISTS (SELECT 1 FROM Cart WHERE address_id = @address_id)
        RETURN -4;                                    -- [-4] any cart uses it (keeps FK safe)

    DELETE FROM Address WHERE address_id = @address_id;
    RETURN 0;                                         -- [0] deleted
END
GO

-- 4.6c Change_Active_Address
-- Rawan Waleed
-- switches my active address
CREATE PROCEDURE Change_Active_Address
    @customer_id    INT,
    @new_address_id INT
AS
BEGIN
    SET NOCOUNT ON;

    IF @customer_id IS NULL OR @new_address_id IS NULL
        RETURN -1;                                    -- [-1] missing input
    IF NOT EXISTS (SELECT 1 FROM Customer WHERE customer_id = @customer_id)
        RETURN -1;                                    -- [-1] customer not found
    IF NOT EXISTS (SELECT 1 FROM Address
                   WHERE address_id = @new_address_id AND customer_id = @customer_id)
        RETURN -3;                                    -- [-3] not my address

    BEGIN TRY

        UPDATE Address
        SET is_active = CASE WHEN address_id = @new_address_id THEN 1 ELSE 0 END
        WHERE customer_id = @customer_id;             -- all rows flipped at once

        RETURN 0;                                     -- [0] success
    END TRY
    BEGIN CATCH
        RETURN -1;                                    -- [-1] SQL error
    END CATCH
END
GO

-- 4.6d Add_Card
-- Rawan Waleed
-- saves a card (16 digits, not expired)
CREATE PROCEDURE Add_Card
    @customer_id      INT,
    @card_no          CHAR(16),
    @card_holder_name VARCHAR(100),
    @expiration_date  DATE
AS
BEGIN
    SET NOCOUNT ON;

    IF @customer_id IS NULL OR @card_no IS NULL OR @card_holder_name IS NULL
       OR @expiration_date IS NULL
        RETURN -1;                                    -- [-1] missing input
    IF NOT EXISTS (SELECT 1 FROM Customer WHERE customer_id = @customer_id)
        RETURN -1;                                    -- [-1] customer not found
    IF LEN(@card_no) <> 16 OR @card_no LIKE '%[^0-9]%'
        RETURN -1;                                    -- [-1] not exactly 16 digits
    IF LTRIM(RTRIM(@card_holder_name)) = ''
        RETURN -1;                                    -- [-1] blank holder name
    IF @expiration_date < CAST(GETDATE() AS DATE)
        RETURN -1;                                    -- [-1] card expired
    IF EXISTS (SELECT 1 FROM Card WHERE customer_id = @customer_id AND card_no = @card_no)
        RETURN -2;                                    -- [-2] duplicate card

    INSERT INTO Card (card_no, card_holder_name, expiration_date, customer_id)
    VALUES (@card_no, @card_holder_name, @expiration_date, @customer_id);
    RETURN 0;                                         -- [0] saved
END
GO

-- 4.6e Create_Cart
-- Rawan Waleed
-- new Active cart for my active address
CREATE PROCEDURE Create_Cart
    @customer_id INT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @address_id INT;

    IF @customer_id IS NULL
        RETURN -1;                                    -- [-1] missing input
    IF NOT EXISTS (SELECT 1 FROM Customer WHERE customer_id = @customer_id)
        RETURN -1;                                    -- [-1] customer not found
    IF EXISTS (SELECT 1 FROM Users
               WHERE user_id = @customer_id AND account_status = 'Blacklisted')
        RETURN -3;                                    -- [-3] blacklisted can't shop

    SELECT @address_id = address_id
    FROM Address
    WHERE customer_id = @customer_id AND is_active = 1;

    IF @address_id IS NULL
        RETURN -1;                                    -- [-1] no active address yet

    IF EXISTS (SELECT 1 FROM Cart WHERE address_id = @address_id AND status = 'Active')
        RETURN -2;                                    -- [-2] already have Active cart here

    INSERT INTO Cart (status, created_at, customer_id, address_id)
    VALUES ('Active', GETDATE(), @customer_id, @address_id);
    RETURN 0;                                         -- [0] created
END
GO

-- 4.6f Add_To_Cart
-- Rawan Waleed
-- adds product to cart (max 10 each)
CREATE PROCEDURE Add_To_Cart
    @cart_id    INT,
    @product_id INT,
    @quantity   INT,
    @notes      VARCHAR(255)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @customer_id INT, @cart_status VARCHAR(20), @cart_addr INT;
    DECLARE @active_addr INT, @addr_zone INT;
    DECLARE @is_available BIT, @biz_status VARCHAR(20), @biz_zone INT;
    DECLARE @current_qty INT;

    IF @cart_id IS NULL OR @product_id IS NULL OR @quantity IS NULL OR @quantity < 1
        RETURN -1;                                    -- [-1] null or qty < 1

    SELECT @customer_id = customer_id, @cart_status = status, @cart_addr = address_id
    FROM Cart WHERE cart_id = @cart_id;
    IF @customer_id IS NULL
        RETURN -1;                                    -- [-1] cart not found

    SELECT @is_available = P.is_available, @biz_status = B.status, @biz_zone = B.zone_id
    FROM Product P JOIN Business B ON B.business_id = P.business_id
    WHERE P.product_id = @product_id;
    IF @biz_status IS NULL
        RETURN -1;                                    -- [-1] product not found

    IF @cart_status <> 'Active'
        RETURN -4;                                    -- [-4] cart already checked out
    IF EXISTS (SELECT 1 FROM Users
               WHERE user_id = @customer_id AND account_status = 'Blacklisted')
        RETURN -3;                                    -- [-3] blacklisted

    -- the cart must belong to the customer's active address
    SELECT @active_addr = address_id FROM Address
    WHERE customer_id = @customer_id AND is_active = 1;
    IF @active_addr IS NULL OR @active_addr <> @cart_addr
        RETURN -4;                                    -- [-4] old cart (address changed)

    IF @is_available = 0 OR @biz_status <> 'Active'
        RETURN -4;                                    -- [-4] product off / business not Active

    SELECT @addr_zone = zone_id FROM Address WHERE address_id = @cart_addr;
    IF @addr_zone <> @biz_zone
        RETURN -5;                                    -- [-5] business doesn't deliver to my zone

    SELECT @current_qty = quantity FROM CartItem
    WHERE cart_id = @cart_id AND product_id = @product_id;

    IF ISNULL(@current_qty, 0) + @quantity > 10
        RETURN -6;                                    -- [-6] max 10 of one product (TOTAL)

    IF @current_qty IS NULL
        INSERT INTO CartItem (cart_id, product_id, quantity, notes, unit_price)
        VALUES (@cart_id, @product_id, @quantity, @notes, NULL);   -- new row, price NULL until checkout
    ELSE
        UPDATE CartItem
        SET quantity = quantity + @quantity,
            notes    = ISNULL(@notes, notes)          -- keep old note if no new one
        WHERE cart_id = @cart_id AND product_id = @product_id;

    RETURN 0;                                         -- [0] added
END
GO

-- 4.6g Remove_From_Cart
-- Rawan Waleed
-- removes a product from my cart
CREATE PROCEDURE Remove_From_Cart
    @cart_id    INT,
    @product_id INT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @cart_status VARCHAR(20), @customer_id INT;

    IF @cart_id IS NULL OR @product_id IS NULL
        RETURN -1;                                    -- [-1] missing input

    SELECT @cart_status = status, @customer_id = customer_id FROM Cart WHERE cart_id = @cart_id;
    IF @cart_status IS NULL
        RETURN -1;                                    -- [-1] cart not found
    IF @cart_status <> 'Active'
        RETURN -4;                                    -- [-4] cart not Active
    IF EXISTS (SELECT 1 FROM Users
               WHERE user_id = @customer_id AND account_status = 'Blacklisted')
        RETURN -3;                                    -- [-3] blacklisted
    IF NOT EXISTS (SELECT 1 FROM CartItem WHERE cart_id = @cart_id AND product_id = @product_id)
        RETURN -1;                                    -- [-1] product not in cart

    DELETE FROM CartItem WHERE cart_id = @cart_id AND product_id = @product_id;
    RETURN 0;                                         -- [0] removed
END
GO

-- 4.6h Calculate_Voucher_Discount  (must exist before Checkout_Cart)
-- Rawan Waleed
-- voucher discount on the subtotal (0 if invalid)
CREATE FUNCTION dbo.Calculate_Voucher_Discount
    (@voucher_id INT, @order_subtotal DECIMAL(10,2))
RETURNS DECIMAL(10,2)
AS
BEGIN
    DECLARE @is_pct BIT, @amount DECIMAL(10,2), @discount DECIMAL(10,2);

    IF @order_subtotal IS NULL OR @order_subtotal < 0
        RETURN -1;                                    -- [-1] error signal (functions can't RETURN codes otherwise)
    IF @voucher_id IS NULL
        RETURN 0;                                     -- [0] no voucher = no discount

    SELECT @is_pct = is_percentage, @amount = amount
    FROM Voucher
    WHERE voucher_id = @voucher_id
      AND status = 'Unused'
      AND expiry_date >= CAST(GETDATE() AS DATE);

    IF @amount IS NULL
        RETURN 0;                                     -- [0] used / expired / not found

    IF @is_pct = 1
        SET @discount = ROUND(@order_subtotal * @amount / 100, 2);   -- % voucher
    ELSE
        SET @discount = @amount;                                     -- fixed voucher

    IF @discount > @order_subtotal
        SET @discount = @order_subtotal;              -- cap: total never negative

    RETURN @discount;
END
GO

-- 4.6i Checkout_Cart
-- Rawan Waleed
-- cart -> order, suborders, riders, payment
CREATE PROCEDURE Checkout_Cart
    @cart_id        INT,
    @voucher_id     INT,
    @payment_method VARCHAR(20),
    @card_id        INT
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @customer_id INT, @cart_status VARCHAR(20), @cart_addr INT, @active_addr INT;
    DECLARE @zone_id INT, @fee DECIMAL(10,2);
    DECLARE @now TIME = CAST(GETDATE() AS TIME);
    DECLARE @today DATE = CAST(GETDATE() AS DATE);
    DECLARE @subtotal DECIMAL(10,2), @biz_count INT, @discount DECIMAL(10,2), @total DECIMAL(10,2);
    DECLARE @v_owner INT, @v_status VARCHAR(20), @v_expiry DATE;
    DECLARE @order_id INT, @sid INT, @rid INT;

    -- ===== PART 1: VALIDATION (nothing written yet) =====
    IF @cart_id IS NULL OR @payment_method IS NULL
       OR @payment_method NOT IN ('Cash', 'Card', 'Wallet')
        RETURN -1;                                    -- [-1] bad input / unknown payment method

    SELECT @customer_id = customer_id, @cart_status = status, @cart_addr = address_id
    FROM Cart WHERE cart_id = @cart_id;
    IF @customer_id IS NULL
        RETURN -1;                                    -- [-1] cart not found

    IF @cart_status <> 'Active'
        RETURN -4;                                    -- [-4] already checked out
    IF EXISTS (SELECT 1 FROM Users
               WHERE user_id = @customer_id AND account_status = 'Blacklisted')
        RETURN -3;                                    -- [-3] blacklisted
    IF NOT EXISTS (SELECT 1 FROM CartItem WHERE cart_id = @cart_id)
        RETURN -9;                                    -- [-9] empty cart

    -- the cart must be the one of the active address
    SELECT @active_addr = address_id FROM Address
    WHERE customer_id = @customer_id AND is_active = 1;
    IF @active_addr IS NULL OR @active_addr <> @cart_addr
        RETURN -4;                                    -- [-4] cart is for an old address

    SELECT @zone_id = A.zone_id, @fee = Z.delivery_fee
    FROM Address A JOIN Zone Z ON Z.zone_id = A.zone_id
    WHERE A.address_id = @cart_addr;                  -- zone + fee of delivery address

    -- products: unavailable / business not Active
    IF EXISTS (SELECT 1
               FROM CartItem CI
               JOIN Product  P ON P.product_id  = CI.product_id
               JOIN Business B ON B.business_id = P.business_id
               WHERE CI.cart_id = @cart_id
                 AND (P.is_available = 0 OR B.status <> 'Active'))
        RETURN -4;                                    -- [-4] some item no longer orderable

    -- zone mismatch
    IF EXISTS (SELECT 1
               FROM CartItem CI
               JOIN Product  P ON P.product_id  = CI.product_id
               JOIN Business B ON B.business_id = P.business_id
               WHERE CI.cart_id = @cart_id AND B.zone_id <> @zone_id)
        RETURN -5;                                    -- [-5] business in another zone

    -- business closed now (BR-6)
    IF EXISTS (SELECT 1
               FROM CartItem CI
               JOIN Product  P ON P.product_id  = CI.product_id
               JOIN Business B ON B.business_id = P.business_id
               WHERE CI.cart_id = @cart_id
                 AND CASE
                       WHEN B.opening_hour = B.closing_hour THEN 1            -- open 24h
                       WHEN B.opening_hour < B.closing_hour                   -- normal hours
                            THEN CASE WHEN @now >= B.opening_hour AND @now < B.closing_hour
                                      THEN 1 ELSE 0 END
                       ELSE CASE WHEN @now >= B.opening_hour OR @now < B.closing_hour   -- crosses midnight
                                 THEN 1 ELSE 0 END
                     END = 0)
        RETURN -4;                                    -- [-4] a business is closed now

    -- voucher validity (BR-13)
    IF @voucher_id IS NOT NULL
    BEGIN
        SELECT @v_owner = customer_id, @v_status = status, @v_expiry = expiry_date
        FROM Voucher WHERE voucher_id = @voucher_id;

        IF @v_owner IS NULL RETURN -1;                -- [-1] voucher doesn't exist
        IF @v_owner <> @customer_id RETURN -3;        -- [-3] not my voucher
        IF @v_status <> 'Unused' RETURN -4;           -- [-4] already used
        IF @v_expiry < @today RETURN -1;              -- [-1] expired
    END

    -- ===== PART 2: PRICING (BR-9) =====
    SELECT @subtotal  = SUM(CI.quantity * (P.price - P.discount_amount)),   -- price after product promo
           @biz_count = COUNT(DISTINCT P.business_id)                        -- fee is PER business
    FROM CartItem CI JOIN Product P ON P.product_id = CI.product_id
    WHERE CI.cart_id = @cart_id;

    SET @discount = dbo.Calculate_Voucher_Discount(@voucher_id, @subtotal);
    IF @discount < 0
        RETURN -1;                                    -- [-1] function signalled error
    SET @total = @subtotal + (@biz_count * @fee) - @discount;

    -- ===== PART 3: PAYMENT CHECKS (BR-10) =====
    IF @payment_method = 'Card'
    BEGIN
        IF @card_id IS NULL
            RETURN -7;                                -- [-7] Card chosen but no card picked
        IF NOT EXISTS (SELECT 1 FROM Card
                       WHERE card_id = @card_id AND customer_id = @customer_id
                         AND expiration_date >= @today)
            RETURN -7;                                -- [-7] card not mine / expired
    END
    ELSE IF @payment_method = 'Wallet'
    BEGIN
        IF (SELECT wallet_balance FROM Customer WHERE customer_id = @customer_id) < @total
            RETURN -7;                                -- [-7] wallet balance too low
    END                                               -- Cash: no check

    -- at least one available rider in the zone
    IF NOT EXISTS (SELECT 1 FROM Rider R
                   JOIN Users U ON U.user_id = R.rider_id AND U.account_status = 'Active'
                   WHERE R.zone_id = @zone_id AND R.is_available = 1)
        RETURN -8;                                    -- [-8] no rider in zone

    -- ===== PART 4: WRITES =====
    BEGIN TRY

        -- freeze unit prices (later price changes won't touch this order)
        UPDATE CI
        SET CI.unit_price = P.price - P.discount_amount
        FROM CartItem CI JOIN Product P ON P.product_id = CI.product_id
        WHERE CI.cart_id = @cart_id;

        INSERT INTO Orders (order_date, status, discount_amount, total_amount,
                            cart_id, zone_id, voucher_id)
        VALUES (GETDATE(), 'Placed', @discount, @total, @cart_id, @zone_id, @voucher_id);
        SET @order_id = SCOPE_IDENTITY();             -- id just created (safe in this scope)

        -- one SubOrder per business
        INSERT INTO SubOrder (status, total_price, delivery_fee, order_id, business_id)
        SELECT 'Placed', SUM(CI.quantity * CI.unit_price), @fee, @order_id, P.business_id
        FROM CartItem CI JOIN Product P ON P.product_id = CI.product_id
        WHERE CI.cart_id = @cart_id
        GROUP BY P.business_id
        ORDER BY P.business_id;

        -- one Delivery per SubOrder, least-busy rider each time (BR-12)
        -- loop (not 1 INSERT) because rider workload changes after each pick
        WHILE 1 = 1
        BEGIN
            SET @sid = NULL;
            SELECT TOP 1 @sid = suborder_id
            FROM SubOrder
            WHERE order_id = @order_id AND status = 'Placed'
            ORDER BY suborder_id;
            IF @sid IS NULL BREAK;                    -- none left 'Placed' -> done

            SET @rid = NULL;
            SELECT TOP 1 @rid = R.rider_id
            FROM Rider R
            JOIN Users U ON U.user_id = R.rider_id AND U.account_status = 'Active'
            WHERE R.zone_id = @zone_id AND R.is_available = 1
            ORDER BY (SELECT COUNT(*)                 -- fewest open deliveries first
                      FROM Delivery D JOIN SubOrder S ON S.suborder_id = D.suborder_id
                      WHERE D.rider_id = R.rider_id
                        AND S.status IN ('Assigned', 'Picked Up')),
                     R.rider_id;                      -- tie -> smaller id

            IF @rid IS NULL
            BEGIN
                RETURN -8;                            -- [-8] rider vanished mid-loop
            END

            INSERT INTO Delivery (assigned_at, suborder_id, rider_id)
            VALUES (GETDATE(), @sid, @rid);

            UPDATE SubOrder SET status = 'Assigned' WHERE suborder_id = @sid;   -- so loop moves on
        END

        INSERT INTO Payment (amount, currency, method, transaction_date,
                             refunded_amount, order_id, card_id)
        VALUES (@total, 'EGP', @payment_method, GETDATE(), 0, @order_id,
                CASE WHEN @payment_method = 'Card' THEN @card_id ELSE NULL END);

        IF @payment_method = 'Wallet'
            UPDATE Customer SET wallet_balance = wallet_balance - @total      -- only Wallet pays now
            WHERE customer_id = @customer_id;

        IF @voucher_id IS NOT NULL
            UPDATE Voucher SET status = 'Used' WHERE voucher_id = @voucher_id;

        UPDATE Cart SET status = 'Checked Out' WHERE cart_id = @cart_id;      -- lets me create a new cart

        RETURN 0;                                     -- [0] order placed
    END TRY
    BEGIN CATCH
        RETURN -1;                                    -- [-1] SQL error (no BEGIN TRAN = no rollback!)
    END CATCH
END
GO

-- 4.6j Cancel_Order
-- Rawan Waleed
-- cancels order and refunds the remaining amount
CREATE PROCEDURE Cancel_Order
    @order_id INT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @status VARCHAR(20), @customer_id INT, @voucher_id INT;
    DECLARE @method VARCHAR(20), @amount DECIMAL(10,2), @refunded DECIMAL(10,2);
    DECLARE @remaining DECIMAL(10,2);

    IF @order_id IS NULL
        RETURN -1;                                    -- [-1] missing input

    SELECT @status = O.status, @voucher_id = O.voucher_id, @customer_id = C.customer_id
    FROM Orders O JOIN Cart C ON C.cart_id = O.cart_id
    WHERE O.order_id = @order_id;
    IF @status IS NULL
        RETURN -1;                                    -- [-1] order not found

    IF @status = 'Cancelled'
        RETURN -4;                                    -- [-4] already cancelled
    IF EXISTS (SELECT 1 FROM SubOrder
               WHERE order_id = @order_id AND status IN ('Picked Up', 'Delivered'))
        RETURN -4;                                    -- [-4] too late, part already picked up

    SELECT @method = method, @amount = amount, @refunded = refunded_amount
    FROM Payment WHERE order_id = @order_id;
    SET @remaining = CASE WHEN @amount IS NULL THEN 0 ELSE @amount - @refunded END;   -- amount shown to user

    BEGIN TRY

        UPDATE SubOrder SET status = 'Cancelled'
        WHERE order_id = @order_id AND status IN ('Placed', 'Assigned');

        -- refund the remaining amount (BR-14)
        IF @amount IS NOT NULL
        BEGIN
            UPDATE Payment SET refunded_amount = refunded_amount + @remaining
            WHERE order_id = @order_id;

            IF @method <> 'Cash'
                UPDATE Customer SET wallet_balance = wallet_balance + @remaining   -- refund INTO wallet
                WHERE customer_id = @customer_id;
        END

        UPDATE Orders SET status = 'Cancelled' WHERE order_id = @order_id;

        -- restore the voucher
        IF @voucher_id IS NOT NULL
        BEGIN
            UPDATE Voucher SET status = 'Unused' WHERE voucher_id = @voucher_id;
            UPDATE Orders SET voucher_id = NULL WHERE order_id = @order_id;
        END

        RETURN 0;                                     -- [0] cancelled
    END TRY
    BEGIN CATCH
        RETURN -1;                                    -- [-1] SQL error
    END CATCH
END
GO

-- 4.6k Reorder
-- Rawan Waleed
-- copies an old order into a new Active cart
CREATE PROCEDURE Reorder
    @order_id   INT,
    @address_id INT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @customer_id INT, @order_zone INT, @addr_zone INT, @addr_owner INT;
    DECLARE @orig_cart INT, @new_cart INT;

    IF @order_id IS NULL OR @address_id IS NULL
        RETURN -1;                                    -- [-1] missing input

    SELECT @customer_id = C.customer_id, @orig_cart = C.cart_id, @order_zone = O.zone_id
    FROM Orders O JOIN Cart C ON C.cart_id = O.cart_id
    WHERE O.order_id = @order_id;
    IF @customer_id IS NULL
        RETURN -1;                                    -- [-1] order not found

    IF EXISTS (SELECT 1 FROM Users
               WHERE user_id = @customer_id AND account_status = 'Blacklisted')
        RETURN -3;                                    -- [-3] blacklisted

    SELECT @addr_owner = customer_id, @addr_zone = zone_id
    FROM Address WHERE address_id = @address_id;
    IF @addr_owner IS NULL
        RETURN -1;                                    -- [-1] address not found
    IF @addr_owner <> @customer_id
        RETURN -3;                                    -- [-3] not my address
    IF @addr_zone <> @order_zone
        RETURN -5;                                    -- [-5] different zone than old order

    IF EXISTS (SELECT 1 FROM Cart WHERE address_id = @address_id AND status = 'Active')
        RETURN -2;                                    -- [-2] already an Active cart there

    IF NOT EXISTS (SELECT 1
                   FROM CartItem CI
                   JOIN Product  P ON P.product_id  = CI.product_id
                   JOIN Business B ON B.business_id = P.business_id
                   WHERE CI.cart_id = @orig_cart
                     AND P.is_available = 1 AND B.status = 'Active'
                     AND B.zone_id = @addr_zone)
        RETURN -9;                                    -- [-9] nothing left to reorder

    BEGIN TRY

        UPDATE Address
        SET is_active = CASE WHEN address_id = @address_id THEN 1 ELSE 0 END
        WHERE customer_id = @customer_id;             -- chosen address becomes active

        INSERT INTO Cart (status, created_at, customer_id, address_id)
        VALUES ('Active', GETDATE(), @customer_id, @address_id);
        SET @new_cart = SCOPE_IDENTITY();

        INSERT INTO CartItem (cart_id, product_id, quantity, notes, unit_price)
        SELECT @new_cart, CI.product_id, CI.quantity, CI.notes, NULL   -- price NULL: re-frozen at new checkout
        FROM CartItem CI
        JOIN Product  P ON P.product_id  = CI.product_id
        JOIN Business B ON B.business_id = P.business_id
        WHERE CI.cart_id = @orig_cart
          AND P.is_available = 1 AND B.status = 'Active'
          AND B.zone_id = @addr_zone;                 -- unavailable items silently skipped

        RETURN 0;                                     -- [0] new cart ready
    END TRY
    BEGIN CATCH
        RETURN -1;                                    -- [-1] SQL error
    END CATCH
END
GO

-- Submit_Feedback
-- Habiba Albarody
CREATE OR ALTER PROCEDURE dbo.Submit_Feedback
    @suborder_id INT,
    @headline    VARCHAR(100),
    @description VARCHAR(500),
    @rating      INT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @suborder_status VARCHAR(20);

    IF @suborder_id IS NULL
       OR @headline IS NULL OR LTRIM(RTRIM(@headline)) = ''
       OR @rating IS NULL OR @rating NOT BETWEEN 1 AND 5
        RETURN -1;

    SELECT @suborder_status = status FROM dbo.SubOrder WHERE suborder_id = @suborder_id;
    IF @suborder_status IS NULL
        RETURN -1;

    IF EXISTS (SELECT 1 FROM dbo.Feedback WHERE suborder_id = @suborder_id)
        RETURN -2;

    IF @suborder_status <> 'Delivered'
        RETURN -4;

    BEGIN TRY
        INSERT INTO dbo.Feedback (headline, description, rating, feedback_date, suborder_id)
        VALUES (@headline, @description, @rating, GETDATE(), @suborder_id);
        RETURN 0;
    END TRY
    BEGIN CATCH
        IF ERROR_NUMBER() IN (2601, 2627) RETURN -2;
        RETURN -1;
    END CATCH
END;
GO

-- Rate_Rider
-- Habiba Albarody
CREATE OR ALTER PROCEDURE dbo.Rate_Rider
    @suborder_id  INT,
    @rider_rating INT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @delivery_id INT, @suborder_status VARCHAR(20), @existing_rating INT;

    IF @suborder_id IS NULL
       OR @rider_rating IS NULL OR @rider_rating NOT BETWEEN 1 AND 5
        RETURN -1;

    SELECT @suborder_status = status FROM dbo.SubOrder WHERE suborder_id = @suborder_id;
    IF @suborder_status IS NULL
        RETURN -1;

    SELECT @delivery_id = delivery_id, @existing_rating = rider_rating
    FROM dbo.Delivery WHERE suborder_id = @suborder_id;

    IF @existing_rating IS NOT NULL
        RETURN -2;
    IF @suborder_status <> 'Delivered' OR @delivery_id IS NULL
        RETURN -4;

    BEGIN TRY
        UPDATE dbo.Delivery SET rider_rating = @rider_rating WHERE delivery_id = @delivery_id;
        RETURN 0;
    END TRY
    BEGIN CATCH
        RETURN -1;
    END CATCH
END;
GO

-- 4.6n My_Order_History
-- Rawan Waleed
-- my orders list
CREATE FUNCTION dbo.My_Order_History (@customer_id INT)
RETURNS TABLE
AS
RETURN
(
    SELECT O.order_id,
           O.order_date,
           Z.zone_name,
           O.status,
           (SELECT COUNT(*) FROM SubOrder S WHERE S.order_id = O.order_id) AS number_of_suborders,
           O.discount_amount,
           O.total_amount,
           P.method AS payment_method,
           P.refunded_amount
    FROM Orders O
    JOIN Cart C ON C.cart_id = O.cart_id
    JOIN Zone Z ON Z.zone_id = O.zone_id
    LEFT JOIN Payment P ON P.order_id = O.order_id
    WHERE C.customer_id = @customer_id
);
GO

-- Bassem Ahmed Farhat
go
CREATE PROCEDURE Toggle_Favorite
@customer_id INT, @item_id INT, @item_type VARCHAR(20)
AS
BEGIN
-- BUSINESS favorites
IF @item_type = 'Business'
BEGIN
IF EXISTS (
SELECT 1
-- already a favorite?
FROM Favorite_Business
WHERE customer_id = @customer_id AND business_id = @item_id)

BEGIN
-- yes -> remove it (toggle off)
DELETE FROM Favorite_Business
WHERE customer_id = @customer_id AND business_id = @item_id;
END

ELSE
BEGIN
-- no -> add it (toggle on)
INSERT INTO Favorite_Business (customer_id, business_id)
VALUES (@customer_id, @item_id);
END
END

-- PRODUCT favorites: same toggle logic on Favorite_Product
ELSE IF @item_type = 'Product'
BEGIN
IF EXISTS (
SELECT 1
FROM Favorite_Product
WHERE customer_id = @customer_id AND product_id = @item_id)
BEGIN
DELETE FROM Favorite_Product
WHERE customer_id = @customer_id AND product_id = @item_id;
END

ELSE
BEGIN
INSERT INTO Favorite_Product (customer_id, product_id)
VALUES (@customer_id, @item_id);
END
END

ELSE
BEGIN
-- item_type is neither Business nor Product
RETURN -1;
END

RETURN 0;
END;

go

-- Bassem Ahmed Farhat
go
CREATE FUNCTION My_Favorites( @customer_id INT)
RETURNS TABLE
AS
RETURN
(
-- is_orderable: product available AND business Active
SELECT P.product_id, P.name AS product_name, B.name AS business_name, CASE WHEN P.is_available = 1 AND B.status = 'Active' THEN 1 ELSE 0 END AS is_orderable
-- start from this customer's favorite products
from Favorite_Product FP
join product P on FP.product_id = P.product_id
join Business B on P.business_id = B.business_id
-- only this customer's favorites
where FP.customer_id = @customer_id    
);
go

-- Recommended_Products
-- Habiba Albarody
CREATE OR ALTER FUNCTION dbo.Recommended_Products (@customer_id INT)
RETURNS TABLE
AS
RETURN
(
    WITH ActiveAddress AS
    (
        SELECT a.zone_id
        FROM dbo.Address AS a
        WHERE a.customer_id = @customer_id AND a.is_active = 1
    ),
    PreviousOrderLines AS
    (
        SELECT ci.product_id, p.category, ci.quantity
        FROM dbo.Cart AS c
        INNER JOIN dbo.Orders AS o ON o.cart_id = c.cart_id
        INNER JOIN dbo.CartItem AS ci ON ci.cart_id = c.cart_id
        INNER JOIN dbo.Product AS p ON p.product_id = ci.product_id
        WHERE c.customer_id = @customer_id
    ),
    CategoryPreference AS
    (
        SELECT pol.category, SUM(pol.quantity) AS ordered_quantity
        FROM PreviousOrderLines AS pol
        GROUP BY pol.category
    ),
    PreviouslyOrderedProducts AS
    (
        SELECT DISTINCT pol.product_id FROM PreviousOrderLines AS pol
    )
    SELECT TOP (10)
        p.product_id,
        p.name AS product_name,
        b.name AS business_name,
        p.category,
        CAST(p.price - p.discount_amount AS DECIMAL(10,2)) AS final_price
    FROM dbo.Product AS p
    INNER JOIN dbo.Business AS b ON b.business_id = p.business_id
    INNER JOIN ActiveAddress AS aa ON aa.zone_id = b.zone_id
    INNER JOIN CategoryPreference AS cp ON cp.category = p.category
    LEFT JOIN PreviouslyOrderedProducts AS pop ON pop.product_id = p.product_id
    WHERE b.status = 'Active'
      AND p.is_available = 1
      AND pop.product_id IS NULL
    ORDER BY cp.ordered_quantity DESC, p.product_id ASC
);
GO

-- Set_Rider_Availability
-- Habiba Albarody
CREATE OR ALTER PROCEDURE dbo.Set_Rider_Availability
    @rider_id     INT,
    @is_available BIT
AS
BEGIN
    SET NOCOUNT ON;

    IF @rider_id IS NULL OR @is_available IS NULL
        RETURN -1;

    IF NOT EXISTS (SELECT 1 FROM dbo.Rider WHERE rider_id = @rider_id)
        RETURN -3;

    BEGIN TRY
        UPDATE dbo.Rider SET is_available = @is_available WHERE rider_id = @rider_id;
        RETURN 0;
    END TRY
    BEGIN CATCH
        RETURN -1;
    END CATCH
END;
GO

-- My_Active_Deliveries
-- Habiba Albarody
CREATE OR ALTER FUNCTION dbo.My_Active_Deliveries (@rider_id INT)
RETURNS TABLE
AS
RETURN
(
    SELECT
        d.delivery_id,
        o.order_id,
        s.suborder_id,
        b.name AS business_name,
        u.first_name + ' ' + u.last_name AS customer_name,
        a.description AS address_description,
        z.zone_name,
        s.status,
        d.assigned_at
    FROM dbo.Delivery AS d
    INNER JOIN dbo.SubOrder AS s ON s.suborder_id = d.suborder_id
    INNER JOIN dbo.Orders AS o ON o.order_id = s.order_id
    INNER JOIN dbo.Business AS b ON b.business_id = s.business_id
    INNER JOIN dbo.Cart AS c ON c.cart_id = o.cart_id
    INNER JOIN dbo.Address AS a ON a.address_id = c.address_id
    INNER JOIN dbo.Zone AS z ON z.zone_id = o.zone_id
    INNER JOIN dbo.Users AS u ON u.user_id = c.customer_id
    WHERE d.rider_id = @rider_id
      AND s.status IN ('Assigned', 'Picked Up')
);
GO

-- Mark_Picked_Up
-- Habiba Albarody
CREATE OR ALTER PROCEDURE dbo.Mark_Picked_Up
    @delivery_id INT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @suborder_id INT, @order_id INT, @status VARCHAR(20);

    IF @delivery_id IS NULL
        RETURN -1;

    SELECT @suborder_id = d.suborder_id, @order_id = s.order_id, @status = s.status
    FROM dbo.Delivery AS d
    INNER JOIN dbo.SubOrder AS s ON s.suborder_id = d.suborder_id
    WHERE d.delivery_id = @delivery_id;

    IF @suborder_id IS NULL
        RETURN -1;
    IF @status <> 'Assigned'
        RETURN -4;

    BEGIN TRY
        BEGIN TRANSACTION;

        UPDATE dbo.Delivery SET picked_up_at = GETDATE() WHERE delivery_id = @delivery_id;
        UPDATE dbo.SubOrder SET status = 'Picked Up' WHERE suborder_id = @suborder_id;
        -- a Picked Up SubOrder always makes the order In Progress (BR-11)
        UPDATE dbo.Orders SET status = 'In Progress' WHERE order_id = @order_id;

        COMMIT TRANSACTION;
        RETURN 0;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        RETURN -1;
    END CATCH
END;
GO

-- Mark_Delivered
-- Habiba Albarody
CREATE OR ALTER PROCEDURE dbo.Mark_Delivered
    @delivery_id INT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @suborder_id INT, @order_id INT, @status VARCHAR(20),
            @picked_up_at DATETIME, @delivered_at DATETIME;

    IF @delivery_id IS NULL
        RETURN -1;

    SELECT @suborder_id = d.suborder_id, @order_id = s.order_id,
           @status = s.status, @picked_up_at = d.picked_up_at
    FROM dbo.Delivery AS d
    INNER JOIN dbo.SubOrder AS s ON s.suborder_id = d.suborder_id
    WHERE d.delivery_id = @delivery_id;

    IF @suborder_id IS NULL
        RETURN -1;
    IF @status <> 'Picked Up' OR @picked_up_at IS NULL
        RETURN -4;

    SET @delivered_at = GETDATE();

    BEGIN TRY
        BEGIN TRANSACTION;

        UPDATE dbo.Delivery
        SET delivered_at = @delivered_at,
            tracking_time = DATEDIFF(MINUTE, @picked_up_at, @delivered_at)
        WHERE delivery_id = @delivery_id;

        UPDATE dbo.SubOrder SET status = 'Delivered' WHERE suborder_id = @suborder_id;

        -- recompute parent order status (BR-11)
        UPDATE dbo.Orders
        SET status =
            CASE
                WHEN NOT EXISTS (SELECT 1 FROM dbo.SubOrder
                                 WHERE order_id = @order_id AND status <> 'Cancelled')
                    THEN 'Cancelled'
                WHEN NOT EXISTS (SELECT 1 FROM dbo.SubOrder
                                 WHERE order_id = @order_id
                                   AND status NOT IN ('Delivered', 'Cancelled'))
                    THEN 'Delivered'
                WHEN EXISTS (SELECT 1 FROM dbo.SubOrder
                             WHERE order_id = @order_id
                               AND status IN ('Picked Up', 'Delivered'))
                    THEN 'In Progress'
                ELSE 'Placed'
            END
        WHERE order_id = @order_id;

        COMMIT TRANSACTION;
        RETURN 0;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        RETURN -1;
    END CATCH
END;
GO

-- My_Earnings  (empty table on invalid input)
-- Habiba Albarody
CREATE OR ALTER FUNCTION dbo.My_Earnings (@rider_id INT, @from_date DATE, @to_date DATE)
RETURNS TABLE
AS
RETURN
(
    SELECT x.completed_deliveries, x.total_delivery_fees, x.total_earnings
    FROM
    (
        SELECT
            COUNT(*) AS completed_deliveries,
            CAST(ISNULL(SUM(s.delivery_fee), 0) AS DECIMAL(10,2)) AS total_delivery_fees,
            CAST(ISNULL(SUM(s.delivery_fee * 0.80), 0) AS DECIMAL(10,2)) AS total_earnings
        FROM dbo.Delivery AS d
        INNER JOIN dbo.SubOrder AS s ON s.suborder_id = d.suborder_id
        WHERE d.rider_id = @rider_id
          AND s.status = 'Delivered'
          AND d.delivered_at >= @from_date
          AND d.delivered_at < DATEADD(DAY, 1, @to_date)
    ) AS x
    WHERE EXISTS (SELECT 1 FROM dbo.Rider WHERE rider_id = @rider_id)
      AND @from_date IS NOT NULL AND @to_date IS NOT NULL
      AND @from_date <= @to_date
);
GO

-- My_Rating_Summary  (empty table if the rider does not exist)
-- Habiba Albarody
CREATE OR ALTER FUNCTION dbo.My_Rating_Summary (@rider_id INT)
RETURNS TABLE
AS
RETURN
(
    SELECT x.avg_rating, x.ratings_count, x.five_star, x.four_star,
           x.three_star, x.two_star, x.one_star
    FROM
    (
        SELECT
            CAST(AVG(CAST(d.rider_rating AS DECIMAL(10,2))) AS DECIMAL(10,2)) AS avg_rating,
            COUNT(d.rider_rating) AS ratings_count,
            COUNT(CASE WHEN d.rider_rating = 5 THEN 1 END) AS five_star,
            COUNT(CASE WHEN d.rider_rating = 4 THEN 1 END) AS four_star,
            COUNT(CASE WHEN d.rider_rating = 3 THEN 1 END) AS three_star,
            COUNT(CASE WHEN d.rider_rating = 2 THEN 1 END) AS two_star,
            COUNT(CASE WHEN d.rider_rating = 1 THEN 1 END) AS one_star
        FROM dbo.Delivery AS d
        INNER JOIN dbo.SubOrder AS s ON s.suborder_id = d.suborder_id
        WHERE d.rider_id = @rider_id
          AND s.status = 'Delivered'
    ) AS x
    WHERE EXISTS (SELECT 1 FROM dbo.Rider WHERE rider_id = @rider_id)
);
GO

-- My_Delivery_History  (empty table on invalid dates)
-- Habiba Albarody
CREATE OR ALTER FUNCTION dbo.My_Delivery_History (@rider_id INT, @from_date DATE, @to_date DATE)
RETURNS TABLE
AS
RETURN
(
    SELECT
        d.delivery_id,
        o.order_id,
        b.name AS business_name,
        s.status,
        d.assigned_at,
        d.picked_up_at,
        d.delivered_at,
        d.tracking_time
    FROM dbo.Delivery AS d
    INNER JOIN dbo.SubOrder AS s ON s.suborder_id = d.suborder_id
    INNER JOIN dbo.Orders AS o ON o.order_id = s.order_id
    INNER JOIN dbo.Business AS b ON b.business_id = s.business_id
    WHERE d.rider_id = @rider_id
      AND s.status IN ('Delivered', 'Cancelled')
      AND @from_date IS NOT NULL AND @to_date IS NOT NULL AND @from_date <= @to_date
      AND d.assigned_at >= @from_date
      AND d.assigned_at < DATEADD(DAY, 1, @to_date)
);
GO

-- Bassem Ahmed Farhat
go 
CREATE FUNCTION Search_Platform
(
    @customer_id INT,
    @keyword VARCHAR(100)
)
RETURNS TABLE
AS
RETURN
(
SELECT
    B.business_id,
    B.name AS business_name,

    CASE
        -- priority 1: exact match
        WHEN B.name = @keyword THEN 1
        -- priority 2: name starts with keyword
        WHEN B.name LIKE @keyword + '%' THEN 2
        -- priority 3: name contains keyword
        WHEN B.name LIKE '%' + @keyword + '%' THEN 3
    END AS priority

-- start from the customer's addresses...
FROM Address A
-- ...and take businesses in the same zone as that address
join Business B on b.zone_id = a.zone_id
    WHERE A.customer_id = @customer_id
    -- only the ACTIVE address counts
    AND A.is_active = 1
    -- customers only see Active businesses (BR-5)
    AND B.status = 'Active'
    -- must at least contain the keyword
    AND b.name LIKE '%' + @keyword + '%');
go

-- Reconcile_Order_Totals
-- Habiba Albarody
CREATE OR ALTER FUNCTION dbo.Reconcile_Order_Totals()
RETURNS TABLE
AS
RETURN
(
    WITH SubOrderTotals AS
    (
        SELECT s.order_id,
               CAST(SUM(s.total_price + s.delivery_fee) AS DECIMAL(10,2)) AS suborders_total
        FROM dbo.SubOrder AS s
        GROUP BY s.order_id
    )
    SELECT
        o.order_id,
        CAST(ISNULL(st.suborders_total, 0.00) - o.discount_amount AS DECIMAL(10,2)) AS expected_total,
        CAST(o.total_amount AS DECIMAL(10,2)) AS order_total,
        CAST(p.amount AS DECIMAL(10,2)) AS payment_amount
    FROM dbo.Orders AS o
    LEFT JOIN SubOrderTotals AS st ON st.order_id = o.order_id
    LEFT JOIN dbo.Payment AS p ON p.order_id = o.order_id
    WHERE o.total_amount <> CAST(ISNULL(st.suborders_total, 0.00) - o.discount_amount AS DECIMAL(10,2))
       OR p.payment_id IS NULL
       OR p.amount <> o.total_amount
);
GO

-- Bassem Ahmed Farhat
go
CREATE FUNCTION Nearby_Businesses_By_Category
(
    @address_id INT,
    @product_category VARCHAR(50)
)
RETURNS TABLE
AS
RETURN
(
SELECT
    B.business_id,
    B.name AS business_name,
    Z.zone_name,

    CASE
        -- same_zone flag
        WHEN B.zone_id = A.zone_id THEN 1
        ELSE 0
    END AS same_zone,
    (
        -- zone_avg_delivery_time: average tracking_time of Delivered deliveries in this zone
        SELECT AVG(CAST(D.tracking_time AS DECIMAL(10,2)))
        FROM Delivery D

        join SubOrder SO
            on D.suborder_id = SO.suborder_id

        join Business B2
            on SO.business_id = B2.business_id

        WHERE B2.zone_id = B.zone_id
            AND SO.status = 'Delivered'
    ) AS zone_avg_delivery_time
FROM Business B
join Zone Z
    on B.zone_id = Z.zone_id
-- the address given as input (gives us its zone)
join Address A
    on A.address_id = @address_id
WHERE
    -- only Active businesses
    B.status = 'Active'

    -- at least one available product in the requested category
    AND EXISTS
    (
        SELECT 1
        FROM Product P
        WHERE P.business_id = B.business_id
            AND P.category = @product_category
            AND P.is_available = 1
    )
-- same zone first, then fastest average delivery time
ORDER BY
    CASE
        WHEN B.zone_id = A.zone_id THEN 1
        ELSE 0
    END DESC,

    (
        SELECT AVG(CAST(D.tracking_time AS DECIMAL(10,2)))
        FROM Delivery D
        join SubOrder SO
            on D.suborder_id = SO.suborder_id
        join Business B2
            on SO.business_id = B2.business_id
        WHERE B2.zone_id = B.zone_id
            AND SO.status = 'Delivered'
    ) ASC

-- required so ORDER BY is legal inside the function
OFFSET 0 ROWS
);
go

-- Platform_Health_Snapshot
-- Habiba Albarody
CREATE OR ALTER FUNCTION dbo.Platform_Health_Snapshot()
RETURNS TABLE
AS
RETURN
(
    SELECT
        CAST((SELECT COUNT(*) FROM dbo.Business WHERE status = 'Active') AS INT) AS active_businesses,
        CAST((SELECT COUNT(*) FROM dbo.Rider WHERE is_available = 1) AS INT) AS available_riders,
        CAST((SELECT COUNT(*) FROM dbo.Orders
              WHERE order_date >= CONVERT(DATE, GETDATE())
                AND order_date < DATEADD(DAY, 1, CONVERT(DATE, GETDATE()))) AS INT) AS orders_today,
        CAST((SELECT AVG(CAST(d.tracking_time AS DECIMAL(10,2)))
              FROM dbo.Delivery AS d
              INNER JOIN dbo.SubOrder AS s ON s.suborder_id = d.suborder_id
              WHERE s.status = 'Delivered'
                AND d.delivered_at >= CONVERT(DATE, GETDATE())
                AND d.delivered_at < DATEADD(DAY, 1, CONVERT(DATE, GETDATE()))) AS DECIMAL(10,2)) AS avg_delivery_time_today,
        CAST((SELECT COUNT(*) FROM dbo.Feedback
              WHERE rating <= 2
                AND feedback_date >= CONVERT(DATE, GETDATE())
                AND feedback_date < DATEADD(DAY, 1, CONVERT(DATE, GETDATE()))) AS INT) AS low_ratings_today
);
GO
