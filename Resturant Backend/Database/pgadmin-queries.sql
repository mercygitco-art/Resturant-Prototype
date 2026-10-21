-- Sorrel Restaurant PostgreSQL query workspace
-- Open this file in pgAdmin's Query Tool while connected to sorrel_restaurant.
-- All starter queries are read-only.

-- Confirm the active database and login.
SELECT current_database() AS database_name, current_user AS database_user;

-- Browse menu items.
SELECT
    "Id",
    "Name",
    "Category",
    "Price",
    "IsAvailable"
FROM "MenuItems"
ORDER BY "Category", "Name";

-- Review reservations, newest dates first.
SELECT
    "Id",
    "Name",
    "Email",
    "Date",
    "Time",
    "Guests",
    "Status",
    "CreatedAtUtc"
FROM "Reservations"
ORDER BY "Date" DESC, "Time";

-- Review pickup orders and their line items.
SELECT
    orders."Id" AS order_id,
    orders."CustomerName",
    orders."PickupTime",
    orders."Total",
    orders."Status",
    orders."CreatedAtUtc",
    items."Name" AS item_name,
    items."Quantity",
    items."UnitPrice"
FROM "PickupOrders" AS orders
LEFT JOIN "PickupOrderItems" AS items
    ON items."PickupOrderId" = orders."Id"
ORDER BY orders."CreatedAtUtc" DESC, items."Name";

-- Count records in each project table.
SELECT 'MenuItems' AS table_name, count(*) AS row_count FROM "MenuItems"
UNION ALL
SELECT 'Reservations', count(*) FROM "Reservations"
UNION ALL
SELECT 'PickupOrders', count(*) FROM "PickupOrders"
UNION ALL
SELECT 'PickupOrderItems', count(*) FROM "PickupOrderItems";
