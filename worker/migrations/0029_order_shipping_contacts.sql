-- Checkout's original shipping destination is separate from staff corrections.
ALTER TABLE stripe_test_orders ADD COLUMN recipient_name TEXT NOT NULL DEFAULT '';
ALTER TABLE stripe_test_orders ADD COLUMN contact_phone TEXT NOT NULL DEFAULT '';
ALTER TABLE stripe_test_orders ADD COLUMN shipping_line1 TEXT NOT NULL DEFAULT '';
ALTER TABLE stripe_test_orders ADD COLUMN shipping_line2 TEXT NOT NULL DEFAULT '';
ALTER TABLE stripe_test_orders ADD COLUMN shipping_city TEXT NOT NULL DEFAULT '';
ALTER TABLE stripe_test_orders ADD COLUMN shipping_region TEXT NOT NULL DEFAULT '';
ALTER TABLE stripe_test_orders ADD COLUMN shipping_postal_code TEXT NOT NULL DEFAULT '';
ALTER TABLE stripe_test_orders ADD COLUMN shipping_country TEXT NOT NULL DEFAULT '';
