/* =====================================================================================
   Tawseel - mock sample data
   Everything here is invented: people, phones, emails, businesses, products and orders.
   Run AFTER tawseel_base.sql and BEFORE Team_87.sql, on an empty database.
   Dates are relative to the day you run it, so there is always an order on the way.
   If anything fails, nothing is saved. If the database already has users, it does nothing.
   ===================================================================================== */
USE LocalDeliveryMarketplace_Team_87;
GO

SET NOCOUNT ON;
SET XACT_ABORT ON;

IF EXISTS (SELECT 1 FROM Users)
BEGIN
    PRINT 'The database already has data, so nothing was added.';
    RETURN;
END;

DECLARE @now DATETIME = GETDATE();
DECLARE @today DATE = CAST(@now AS DATE);

BEGIN TRANSACTION;

-- Zones (the four shown on the map on the home page)
SET IDENTITY_INSERT Zone ON;
INSERT INTO Zone (zone_id, zone_name, delivery_fee) VALUES
    (1, 'Maadi', 25),
    (2, 'Zamalek', 30),
    (3, 'New Cairo', 35),
    (4, 'Heliopolis', 30);
SET IDENTITY_INSERT Zone OFF;

-- Users. The password is Pass@ + the user id, e.g. user 17 -> Pass@017
SET IDENTITY_INSERT Users ON;
INSERT INTO Users (user_id, first_name, middle_name, last_name, username, password, email, dob, account_status) VALUES
    (1, 'Mona', NULL, 'Hassan', 'mona.hassan', 'Pass@001', 'mona.hassan@example.com', '1984-02-04', 'Active'),
    (2, 'Karim', NULL, 'Adel', 'karim.adel', 'Pass@002', 'karim.adel@example.com', '1990-03-05', 'Active'),
    (3, 'Laila', 'Samir', 'Nabil', 'laila.nabil', 'Pass@003', 'laila.nabil@example.com', '1988-04-06', 'Active'),
    (4, 'Tarek', NULL, 'Fouad', 'tarek.fouad', 'Pass@004', 'tarek.fouad@example.com', '1979-05-07', 'Active'),
    (5, 'Dina', 'Hany', 'Mostafa', 'dina.mostafa', 'Pass@005', 'dina.mostafa@example.com', '1985-06-08', 'Active'),
    (6, 'Sherif', NULL, 'Galal', 'sherif.galal', 'Pass@006', 'sherif.galal@example.com', '1982-07-09', 'Active'),
    (7, 'Nadia', NULL, 'Wahba', 'nadia.wahba', 'Pass@007', 'nadia.wahba@example.com', '1991-08-10', 'Active'),
    (8, 'Hossam', 'Ezzat', 'Ramy', 'hossam.ramy', 'Pass@008', 'hossam.ramy@example.com', '1976-09-11', 'Active'),
    (9, 'Yara', NULL, 'Lotfy', 'yara.lotfy', 'Pass@009', 'yara.lotfy@example.com', '1987-10-12', 'Active'),
    (10, 'Amr', NULL, 'Zidan', 'amr.zidan', 'Pass@010', 'amr.zidan@example.com', '1993-11-13', 'Active'),
    (11, 'Salma', 'Adel', 'Kamal', 'salma.kamal', 'Pass@011', 'salma.kamal@example.com', '1989-12-14', 'Active'),
    (12, 'Ali', NULL, 'Ibrahim', 'ali.ibrahim', 'Pass@012', 'ali.ibrahim@example.com', '1998-01-15', 'Active'),
    (13, 'Mahmoud', NULL, 'Saber', 'mahmoud.saber', 'Pass@013', 'mahmoud.saber@example.com', '1996-02-16', 'Active'),
    (14, 'Islam', 'Reda', 'Hegazy', 'islam.hegazy', 'Pass@014', 'islam.hegazy@example.com', '1999-03-17', 'Active'),
    (15, 'Mostafa', NULL, 'Anwar', 'mostafa.anwar', 'Pass@015', 'mostafa.anwar@example.com', '1995-04-18', 'Active'),
    (16, 'Omar', NULL, 'Shawky', 'omar.shawky', 'Pass@016', 'omar.shawky@example.com', '2000-05-19', 'Active'),
    (17, 'Ahmed', NULL, 'Salem', 'ahmed.salem', 'Pass@017', 'ahmed.salem@example.com', '2001-06-20', 'Active'),
    (18, 'Nour', 'Tamer', 'Helmy', 'nour.helmy', 'Pass@018', 'nour.helmy@example.com', '2003-07-21', 'Active'),
    (19, 'Youssef', NULL, 'Magdy', 'youssef.magdy', 'Pass@019', 'youssef.magdy@example.com', '1997-08-22', 'Active'),
    (20, 'Hana', NULL, 'Refaat', 'hana.refaat', 'Pass@020', 'hana.refaat@example.com', '1994-09-23', 'Active'),
    (21, 'Ziad', 'Khaled', 'Amin', 'ziad.amin', 'Pass@021', 'ziad.amin@example.com', '2002-10-24', 'Active'),
    (22, 'Samy', NULL, 'Lamei', 'samy.lamei', 'Pass@022', 'samy.lamei@example.com', '1992-11-25', 'Blacklisted');
SET IDENTITY_INSERT Users OFF;

-- Phones (made up, 019 is not a mobile prefix in Egypt)
INSERT INTO User_Phone (user_id, phone) VALUES
    (1, '01900000001'),
    (2, '01900000002'),
    (3, '01900000003'),
    (4, '01900000004'),
    (5, '01900000005'),
    (6, '01900000006'),
    (7, '01900000007'),
    (8, '01900000008'),
    (9, '01900000009'),
    (10, '01900000010'),
    (11, '01900000011'),
    (12, '01900000012'),
    (13, '01900000013'),
    (14, '01900000014'),
    (15, '01900000015'),
    (16, '01900000016'),
    (17, '01900000017'),
    (18, '01900000018'),
    (19, '01900000019'),
    (20, '01900000020'),
    (21, '01900000021'),
    (22, '01900000022');

-- Admin
INSERT INTO Admin (admin_id, role, zone_id) VALUES
    (1, 'Super Admin', NULL),
    (2, 'Zone Admin', 1),
    (3, 'Zone Admin', 3);

-- Partner
INSERT INTO Partner (partner_id) VALUES
    (4),
    (5),
    (6),
    (7),
    (8),
    (9),
    (10),
    (11);

-- Rider
INSERT INTO Rider (rider_id, vehicle_type, plate_no, license_no, is_available, zone_id) VALUES
    (12, 'Motorcycle', 'TWS 112', 'LIC-2026-012', 1, 1),
    (13, 'Scooter', 'TWS 113', 'LIC-2026-013', 1, 1),
    (14, 'Bicycle', 'TWS 114', 'LIC-2026-014', 1, 2),
    (15, 'Motorcycle', 'TWS 115', 'LIC-2026-015', 1, 3),
    (16, 'Scooter', 'TWS 116', 'LIC-2026-016', 1, 4);

-- Customer
INSERT INTO Customer (customer_id, wallet_balance) VALUES
    (17, 650),
    (18, 120),
    (19, 0),
    (20, 340),
    (21, 75),
    (22, 0);

-- Address
SET IDENTITY_INSERT Address ON;
INSERT INTO Address (address_id, description, is_active, customer_id, zone_id) VALUES
    (1, '12 Road 9, 3rd floor, Maadi', 1, 17, 1),
    (2, 'Villa 44, South 90th Street, New Cairo', 0, 17, 3),
    (3, '7 Brazil Street, flat 12, Zamalek', 1, 18, 2),
    (4, '21 Road 233, Degla, Maadi', 1, 19, 1),
    (5, '15 Second Sector, New Cairo', 1, 20, 3),
    (6, '30 Cleopatra Street, Heliopolis', 1, 21, 4),
    (7, '5 Road 15, Maadi', 1, 22, 1);
SET IDENTITY_INSERT Address OFF;

-- Cards (public test numbers, not real cards)
SET IDENTITY_INSERT Card ON;
INSERT INTO Card (card_id, card_no, card_holder_name, expiration_date, customer_id) VALUES
    (1, '4111111111111111', 'Ahmed Salem', DATEADD(YEAR, 2, @today), 17),
    (2, '5555555555554444', 'Nour Helmy', DATEADD(YEAR, 3, @today), 18);
SET IDENTITY_INSERT Card OFF;

-- Businesses (invented). Same opening and closing hour = open 24 hours
SET IDENTITY_INSERT Business ON;
INSERT INTO Business (business_id, name, description, link_website, opening_hour, closing_hour, expected_delivery_time, status, suspension_reason, partner_id, zone_id) VALUES
    (1, 'Koshary Corner', 'Koshary bowls, crispy onions and house garlic vinegar', NULL, '00:00', '00:00', 30, 'Active', NULL, 4, 1),
    (2, 'Green Cross Maadi', 'Medicine, vitamins and baby care', NULL, '00:00', '00:00', 25, 'Active', NULL, 5, 1),
    (3, 'Forno Zamalek', 'Wood-fired pizza and fresh pasta', NULL, '00:00', '00:00', 40, 'Active', NULL, 6, 2),
    (4, 'Fifth Street Grill', 'Charcoal kofta, shish tawook and family trays', NULL, '12:00', '02:00', 45, 'Active', NULL, 7, 3),
    (5, 'Sukkar House', 'Oriental sweets baked every morning', NULL, '09:00', '23:30', 35, 'Active', NULL, 8, 4),
    (6, 'CarePoint New Cairo', 'Pharmacy with a 24-hour counter', NULL, '00:00', '00:00', 25, 'Active', NULL, 9, 3),
    (7, 'Wok and Roll', 'Noodles and rice boxes cooked to order', NULL, '11:00', '23:00', 35, 'Pending', NULL, 10, 1),
    (8, 'Corner Burger', 'Smashed burgers and fries', NULL, '12:00', '01:00', 40, 'Suspended', 'Repeated late preparation complaints', 11, 2);
SET IDENTITY_INSERT Business OFF;

-- Business_Phone
INSERT INTO Business_Phone (business_id, phone) VALUES
    (1, '01900000101'),
    (2, '01900000102'),
    (3, '01900000103'),
    (4, '01900000104'),
    (5, '01900000105'),
    (6, '01900000106'),
    (7, '01900000107'),
    (8, '01900000108');

-- Restaurant
INSERT INTO Restaurant (business_id, cuisine_type, food_category) VALUES
    (1, 'Egyptian', 'Koshary'),
    (3, 'Italian', 'Pizza'),
    (4, 'Egyptian', 'Grills'),
    (5, 'Egyptian', 'Desserts'),
    (7, 'Asian', 'Noodles'),
    (8, 'American', 'Burgers');

-- Pharmacy
INSERT INTO Pharmacy (business_id, pharmacy_type) VALUES
    (2, 'Community'),
    (6, 'Community');

-- Product
SET IDENTITY_INSERT Product ON;
INSERT INTO Product (product_id, name, description, category, price, discount_amount, is_available, business_id) VALUES
    (1, 'Koshary Small', 'Rice, pasta, lentils and chickpeas', 'Koshary', 45, 0, 1, 1),
    (2, 'Koshary Large', 'Our classic bowl with extra onions', 'Koshary', 70, 10, 1, 1),
    (3, 'Koshary Family Tray', 'Serves four', 'Koshary', 210, 30, 1, 1),
    (4, 'Rice Pudding', 'Chilled, with cinnamon', 'Desserts', 35, 0, 1, 1),
    (5, 'Lemon Mint', 'Fresh, 400 ml', 'Drinks', 30, 0, 1, 1),
    (6, 'Liver Koshary', 'Alexandrian-style liver on top', 'Koshary', 95, 0, 0, 1),
    (7, 'Paracetamol 500 mg', '20 tablets', 'Medicine', 28, 0, 1, 2),
    (8, 'Vitamin C 1000 mg', '20 effervescent tablets', 'Vitamins', 85, 15, 1, 2),
    (9, 'Vitamin D3 Drops', '15 ml', 'Vitamins', 110, 0, 1, 2),
    (10, 'Baby Wipes', '72 sheets', 'Baby Care', 65, 0, 1, 2),
    (11, 'Sunscreen SPF 50', '50 ml', 'Skin Care', 320, 40, 1, 2),
    (12, 'Margherita', 'Tomato, mozzarella and basil', 'Pizza', 160, 0, 1, 3),
    (13, 'Four Cheese', 'Four cheeses and black pepper', 'Pizza', 215, 25, 1, 3),
    (14, 'Vegetable Pizza', 'Peppers, olives and mushrooms', 'Pizza', 185, 0, 1, 3),
    (15, 'Penne Arrabbiata', 'Spicy tomato sauce', 'Pasta', 145, 0, 1, 3),
    (16, 'Tiramisu', 'One slice', 'Desserts', 95, 0, 1, 3),
    (17, 'Kofta Plate', 'Four skewers with rice and salad', 'Grills', 190, 0, 1, 4),
    (18, 'Shish Tawook Sandwich', 'Garlic sauce and pickles', 'Sandwiches', 105, 0, 1, 4),
    (19, 'Mixed Grill Tray', 'Serves three', 'Grills', 560, 60, 1, 4),
    (20, 'Tahini Salad', NULL, 'Salads', 35, 0, 1, 4),
    (21, 'Basbousa', 'Half kilo', 'Desserts', 120, 0, 1, 5),
    (22, 'Konafa with Cream', 'One piece', 'Desserts', 75, 5, 1, 5),
    (23, 'Mixed Oriental Box', 'One kilo', 'Desserts', 290, 0, 1, 5),
    (24, 'Cough Syrup', '120 ml', 'Medicine', 60, 0, 1, 6),
    (25, 'Multivitamin', '30 tablets', 'Vitamins', 240, 20, 1, 6),
    (26, 'Digital Thermometer', NULL, 'Medical Devices', 150, 0, 1, 6),
    (27, 'Chicken Noodle Box', NULL, 'Noodles', 130, 0, 1, 7),
    (28, 'Classic Burger', NULL, 'Burgers', 140, 0, 0, 8),
    (29, 'Cheese Fries', NULL, 'Sides', 70, 0, 0, 8);
SET IDENTITY_INSERT Product OFF;

-- Voucher
SET IDENTITY_INSERT Voucher ON;
INSERT INTO Voucher (voucher_id, promo_code, is_percentage, amount, expiry_date, status, customer_id) VALUES
    (1, 'WELCOME50', 0, 50, DATEADD(DAY, 60, @today), 'Unused', 17),
    (2, 'MAADI10', 1, 10, DATEADD(DAY, 30, @today), 'Unused', 17),
    (3, 'FIRST20', 1, 20, DATEADD(DAY, 20, @today), 'Used', 17),
    (4, 'ZAMALEK15', 1, 15, DATEADD(DAY, 45, @today), 'Unused', 18),
    (5, 'SUMMER30', 0, 30, DATEADD(DAY, -10, @today), 'Unused', 17),
    (6, 'SWEET25', 0, 25, DATEADD(DAY, 30, @today), 'Unused', 21);
SET IDENTITY_INSERT Voucher OFF;

-- Blacklist
INSERT INTO Blacklist (customer_id, admin_id, reason) VALUES
    (22, 2, 'Refused three cash orders at the door');

-- Favorite_Business
INSERT INTO Favorite_Business (customer_id, business_id) VALUES
    (17, 1),
    (17, 2),
    (18, 3),
    (20, 4);

-- Favorite_Product
INSERT INTO Favorite_Product (customer_id, product_id) VALUES
    (17, 2),
    (17, 8),
    (17, 6),
    (18, 13);

-- Carts. Cart 13 is Ahmed Salem's open cart
SET IDENTITY_INSERT Cart ON;
INSERT INTO Cart (cart_id, status, created_at, customer_id, address_id) VALUES
    (1, 'Checked Out', DATEADD(MINUTE, -30255, @now), 17, 1),
    (2, 'Checked Out', DATEADD(MINUTE, -21615, @now), 18, 3),
    (3, 'Checked Out', DATEADD(MINUTE, -17295, @now), 20, 5),
    (4, 'Checked Out', DATEADD(MINUTE, -12975, @now), 21, 6),
    (5, 'Checked Out', DATEADD(MINUTE, -8655, @now), 19, 4),
    (6, 'Checked Out', DATEADD(MINUTE, -7215, @now), 18, 3),
    (7, 'Checked Out', DATEADD(MINUTE, -5775, @now), 17, 1),
    (8, 'Checked Out', DATEADD(MINUTE, -2895, @now), 17, 1),
    (9, 'Checked Out', DATEADD(MINUTE, -1455, @now), 19, 4),
    (10, 'Checked Out', DATEADD(MINUTE, -50, @now), 17, 1),
    (11, 'Checked Out', DATEADD(MINUTE, -35, @now), 18, 3),
    (12, 'Checked Out', DATEADD(MINUTE, -25, @now), 19, 4),
    (13, 'Active', DATEADD(MINUTE, -5, @now), 17, 1);
SET IDENTITY_INSERT Cart OFF;

-- Cart items. unit_price is filled in at checkout
INSERT INTO CartItem (cart_id, product_id, quantity, notes, unit_price) VALUES
    (1, 2, 2, NULL, 60),
    (1, 5, 2, NULL, 30),
    (1, 8, 1, NULL, 70),
    (2, 12, 1, NULL, 160),
    (2, 16, 2, NULL, 95),
    (3, 17, 2, NULL, 190),
    (3, 20, 1, NULL, 35),
    (3, 25, 1, NULL, 220),
    (4, 21, 1, NULL, 120),
    (4, 22, 3, NULL, 70),
    (5, 3, 1, NULL, 180),
    (5, 4, 4, NULL, 35),
    (6, 28, 2, NULL, 140),
    (7, 2, 1, NULL, 60),
    (7, 4, 1, NULL, 35),
    (8, 1, 2, NULL, 45),
    (8, 5, 1, NULL, 30),
    (9, 7, 1, NULL, 28),
    (9, 10, 2, NULL, 65),
    (10, 2, 1, NULL, 60),
    (10, 9, 1, NULL, 110),
    (11, 13, 1, NULL, 190),
    (11, 15, 1, NULL, 145),
    (12, 3, 1, NULL, 180),
    (12, 5, 3, NULL, 30),
    (13, 2, 2, 'Extra garlic vinegar, please', NULL),
    (13, 8, 1, NULL, NULL);

-- Orders
SET IDENTITY_INSERT Orders ON;
INSERT INTO Orders (order_id, order_date, status, discount_amount, total_amount, cart_id, zone_id, voucher_id) VALUES
    (1, DATEADD(MINUTE, -30240, @now), 'Delivered', 50.00, 250.00, 1, 1, 3),
    (2, DATEADD(MINUTE, -21600, @now), 'Delivered', 0, 380, 2, 2, NULL),
    (3, DATEADD(MINUTE, -17280, @now), 'Delivered', 0, 705, 3, 3, NULL),
    (4, DATEADD(MINUTE, -12960, @now), 'Delivered', 0, 360, 4, 4, NULL),
    (5, DATEADD(MINUTE, -8640, @now), 'Delivered', 0, 345, 5, 1, NULL),
    (6, DATEADD(MINUTE, -7200, @now), 'Delivered', 0, 310, 6, 2, NULL),
    (7, DATEADD(MINUTE, -5760, @now), 'Cancelled', 0, 120, 7, 1, NULL),
    (8, DATEADD(MINUTE, -2880, @now), 'Delivered', 0, 145, 8, 1, NULL),
    (9, DATEADD(MINUTE, -1440, @now), 'Delivered', 0, 183, 9, 1, NULL),
    (10, DATEADD(MINUTE, -35, @now), 'In Progress', 0, 220, 10, 1, NULL),
    (11, DATEADD(MINUTE, -20, @now), 'Placed', 0, 365, 11, 2, NULL),
    (12, DATEADD(MINUTE, -10, @now), 'Placed', 0, 295, 12, 1, NULL);
SET IDENTITY_INSERT Orders OFF;

-- SubOrders (one per business in each order)
SET IDENTITY_INSERT SubOrder ON;
INSERT INTO SubOrder (suborder_id, status, total_price, delivery_fee, order_id, business_id) VALUES
    (1, 'Delivered', 180, 25, 1, 1),
    (2, 'Delivered', 70, 25, 1, 2),
    (3, 'Delivered', 350, 30, 2, 3),
    (4, 'Delivered', 415, 35, 3, 4),
    (5, 'Delivered', 220, 35, 3, 6),
    (6, 'Delivered', 330, 30, 4, 5),
    (7, 'Delivered', 320, 25, 5, 1),
    (8, 'Delivered', 280, 30, 6, 8),
    (9, 'Cancelled', 95, 25, 7, 1),
    (10, 'Delivered', 120, 25, 8, 1),
    (11, 'Delivered', 158, 25, 9, 2),
    (12, 'Picked Up', 60, 25, 10, 1),
    (13, 'Assigned', 110, 25, 10, 2),
    (14, 'Assigned', 335, 30, 11, 3),
    (15, 'Assigned', 270, 25, 12, 1);
SET IDENTITY_INSERT SubOrder OFF;

-- Delivery
SET IDENTITY_INSERT Delivery ON;
INSERT INTO Delivery (delivery_id, assigned_at, picked_up_at, delivered_at, tracking_time, rider_rating, suborder_id, rider_id) VALUES
    (1, DATEADD(MINUTE, -30240, @now), DATEADD(MINUTE, -30228, @now), DATEADD(MINUTE, -30210, @now), 18, 5, 1, 12),
    (2, DATEADD(MINUTE, -30240, @now), DATEADD(MINUTE, -30228, @now), DATEADD(MINUTE, -30206, @now), 22, 4, 2, 13),
    (3, DATEADD(MINUTE, -21600, @now), DATEADD(MINUTE, -21588, @now), DATEADD(MINUTE, -21562, @now), 26, 4, 3, 14),
    (4, DATEADD(MINUTE, -17280, @now), DATEADD(MINUTE, -17268, @now), DATEADD(MINUTE, -17237, @now), 31, 5, 4, 15),
    (5, DATEADD(MINUTE, -17280, @now), DATEADD(MINUTE, -17268, @now), DATEADD(MINUTE, -17249, @now), 19, NULL, 5, 15),
    (6, DATEADD(MINUTE, -12960, @now), DATEADD(MINUTE, -12948, @now), DATEADD(MINUTE, -12924, @now), 24, 5, 6, 16),
    (7, DATEADD(MINUTE, -8640, @now), DATEADD(MINUTE, -8628, @now), DATEADD(MINUTE, -8607, @now), 21, 4, 7, 12),
    (8, DATEADD(MINUTE, -7200, @now), DATEADD(MINUTE, -7188, @now), DATEADD(MINUTE, -7140, @now), 48, 2, 8, 14),
    (9, DATEADD(MINUTE, -5760, @now), NULL, NULL, NULL, NULL, 9, 13),
    (10, DATEADD(MINUTE, -2880, @now), DATEADD(MINUTE, -2868, @now), DATEADD(MINUTE, -2851, @now), 17, NULL, 10, 12),
    (11, DATEADD(MINUTE, -1440, @now), DATEADD(MINUTE, -1428, @now), DATEADD(MINUTE, -1413, @now), 15, 5, 11, 13),
    (12, DATEADD(MINUTE, -35, @now), DATEADD(MINUTE, -23, @now), NULL, NULL, NULL, 12, 12),
    (13, DATEADD(MINUTE, -35, @now), NULL, NULL, NULL, NULL, 13, 13),
    (14, DATEADD(MINUTE, -20, @now), NULL, NULL, NULL, NULL, 14, 14),
    (15, DATEADD(MINUTE, -10, @now), NULL, NULL, NULL, NULL, 15, 12);
SET IDENTITY_INSERT Delivery OFF;

-- Payment
SET IDENTITY_INSERT Payment ON;
INSERT INTO Payment (payment_id, amount, currency, method, transaction_date, refunded_amount, order_id, card_id) VALUES
    (1, 250.00, 'EGP', 'Card', DATEADD(MINUTE, -30240, @now), 0, 1, 1),
    (2, 380, 'EGP', 'Cash', DATEADD(MINUTE, -21600, @now), 0, 2, NULL),
    (3, 705, 'EGP', 'Wallet', DATEADD(MINUTE, -17280, @now), 0, 3, NULL),
    (4, 360, 'EGP', 'Cash', DATEADD(MINUTE, -12960, @now), 0, 4, NULL),
    (5, 345, 'EGP', 'Cash', DATEADD(MINUTE, -8640, @now), 0, 5, NULL),
    (6, 310, 'EGP', 'Cash', DATEADD(MINUTE, -7200, @now), 0, 6, NULL),
    (7, 120, 'EGP', 'Wallet', DATEADD(MINUTE, -5760, @now), 120, 7, NULL),
    (8, 145, 'EGP', 'Cash', DATEADD(MINUTE, -2880, @now), 0, 8, NULL),
    (9, 183, 'EGP', 'Cash', DATEADD(MINUTE, -1440, @now), 0, 9, NULL),
    (10, 220, 'EGP', 'Card', DATEADD(MINUTE, -35, @now), 0, 10, 1),
    (11, 365, 'EGP', 'Cash', DATEADD(MINUTE, -20, @now), 0, 11, NULL),
    (12, 295, 'EGP', 'Cash', DATEADD(MINUTE, -10, @now), 0, 12, NULL);
SET IDENTITY_INSERT Payment OFF;

-- Feedback
SET IDENTITY_INSERT Feedback ON;
INSERT INTO Feedback (feedback_id, headline, description, rating, feedback_date, suborder_id) VALUES
    (1, 'Hot and fast', 'Still warm and the onions were crispy.', 5, DATEADD(MINUTE, -30150, @now), 1),
    (2, 'All good', 'Everything was in the bag.', 4, DATEADD(MINUTE, -30146, @now), 2),
    (3, 'Great crust', 'Best pizza on the island.', 5, DATEADD(MINUTE, -21502, @now), 3),
    (4, 'Tasty but slow', 'The kofta was great, it just took a while.', 3, DATEADD(MINUTE, -17177, @now), 4),
    (5, 'Fresh every time', 'Soft, warm and not too sweet.', 5, DATEADD(MINUTE, -12864, @now), 6),
    (6, 'Feeds everyone', 'The family tray is good value.', 4, DATEADD(MINUTE, -8547, @now), 7),
    (7, 'Cold fries', 'Arrived late and cold.', 2, DATEADD(MINUTE, -7080, @now), 8),
    (8, 'Quick', 'Came in fifteen minutes.', 5, DATEADD(MINUTE, -1353, @now), 11);
SET IDENTITY_INSERT Feedback OFF;

COMMIT TRANSACTION;
PRINT 'Sample data added.';
GO
