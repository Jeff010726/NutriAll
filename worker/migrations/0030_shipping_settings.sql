CREATE TABLE shipping_settings (
  id INTEGER PRIMARY KEY CHECK (id=1),
  revision INTEGER NOT NULL DEFAULT 1,
  rules TEXT NOT NULL DEFAULT '[]'
);
INSERT INTO shipping_settings (id) VALUES (1);
ALTER TABLE stripe_test_orders ADD COLUMN shipping_fee_cents INTEGER NOT NULL DEFAULT 0;
ALTER TABLE stripe_test_orders ADD COLUMN shipping_zone TEXT NOT NULL DEFAULT '';
