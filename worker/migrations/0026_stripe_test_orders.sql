CREATE TABLE stripe_test_orders (
  session_id TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL CHECK(currency='usd'),
  created_at INTEGER NOT NULL
);
