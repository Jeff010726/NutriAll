-- Independent live order, refund and notification ledgers. Never copy sandbox records.
CREATE TABLE store_orders (
  session_id TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL CHECK(currency='usd'),
  created_at INTEGER NOT NULL
, payment_state TEXT NOT NULL DEFAULT 'paid', intent TEXT, email TEXT NOT NULL DEFAULT '', delivery TEXT NOT NULL DEFAULT 'pending', service TEXT NOT NULL DEFAULT 'pending', course TEXT NOT NULL DEFAULT 'none', carrier TEXT NOT NULL DEFAULT '', tracking TEXT NOT NULL DEFAULT '', owner TEXT NOT NULL DEFAULT '', cancelled INTEGER NOT NULL DEFAULT 0, address TEXT NOT NULL DEFAULT '', revision INTEGER NOT NULL DEFAULT 1, recipient_name TEXT NOT NULL DEFAULT '', contact_phone TEXT NOT NULL DEFAULT '', shipping_line1 TEXT NOT NULL DEFAULT '', shipping_line2 TEXT NOT NULL DEFAULT '', shipping_city TEXT NOT NULL DEFAULT '', shipping_region TEXT NOT NULL DEFAULT '', shipping_postal_code TEXT NOT NULL DEFAULT '', shipping_country TEXT NOT NULL DEFAULT '', shipping_fee_cents INTEGER NOT NULL DEFAULT 0, shipping_zone TEXT NOT NULL DEFAULT '');

CREATE TABLE store_order_refunds (
  request_id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES store_orders,
  amount INTEGER NOT NULL CHECK(amount>0), reason TEXT NOT NULL, state TEXT NOT NULL,
  provider_id TEXT UNIQUE, created INTEGER NOT NULL DEFAULT(unixepoch())
, cancels_order INTEGER NOT NULL DEFAULT 0);

CREATE TABLE store_order_history (
  id INTEGER PRIMARY KEY, session_id TEXT NOT NULL REFERENCES store_orders,
  action TEXT NOT NULL, detail TEXT NOT NULL, created INTEGER NOT NULL DEFAULT(unixepoch()),
  notice TEXT NOT NULL DEFAULT 'none', notice_error TEXT
, provider_message TEXT, audience TEXT NOT NULL DEFAULT 'customer', attempts INTEGER NOT NULL DEFAULT 0, retry_at INTEGER NOT NULL DEFAULT 0);

CREATE UNIQUE INDEX store_order_one_refund_inflight ON store_order_refunds(session_id) WHERE state='submitting';

CREATE INDEX store_order_history_lookup ON store_order_history(session_id,id);

CREATE INDEX store_order_notice_queue ON store_order_history(notice,retry_at,id);

CREATE TRIGGER store_order_received AFTER INSERT ON store_orders WHEN NEW.payment_state='paid' BEGIN
  INSERT INTO store_order_history(session_id,action,detail,notice) VALUES(NEW.session_id,'Payment received',NEW.description,'queued');
END;

CREATE TRIGGER store_order_payment_updated AFTER UPDATE OF payment_state ON store_orders WHEN OLD.payment_state<>NEW.payment_state BEGIN
  INSERT INTO store_order_history(session_id,action,detail,notice) VALUES(NEW.session_id,'Payment status',NEW.payment_state,'queued');
END;

CREATE TRIGGER store_order_refund_updated AFTER UPDATE OF state ON store_order_refunds WHEN OLD.state<>NEW.state BEGIN
  INSERT INTO store_order_history(session_id,action,detail,notice) VALUES(NEW.session_id,'Refund '||NEW.state,printf('USD %.2f',NEW.amount/100.0),CASE WHEN NEW.state='succeeded' THEN 'queued' ELSE 'none' END);
END;

CREATE TRIGGER store_order_external_refund AFTER INSERT ON store_order_refunds WHEN NEW.provider_id IS NOT NULL BEGIN
  INSERT INTO store_order_history(session_id,action,detail,notice) VALUES(NEW.session_id,'Refund '||NEW.state,printf('USD %.2f',NEW.amount/100.0),CASE WHEN NEW.state='succeeded' THEN 'queued' ELSE 'none' END);
END;

CREATE TRIGGER store_order_ops_notice AFTER INSERT ON store_order_history
WHEN NEW.audience='customer' AND (NEW.action='Payment received' OR (NEW.action='Payment status' AND NEW.detail='paid')) BEGIN
  INSERT INTO store_order_history(session_id,action,detail,notice,audience)
  VALUES(NEW.session_id,'New paid order','Review device and service fulfillment','queued','operations');
END;

CREATE TRIGGER store_order_cancel_refund_result AFTER UPDATE OF state ON store_order_refunds
WHEN NEW.cancels_order=1 AND OLD.state<>NEW.state AND NEW.state IN ('succeeded','failed','canceled') BEGIN
  UPDATE store_orders SET cancelled=iif(NEW.state='succeeded',1,0),
    revision=revision+1 WHERE session_id=NEW.session_id;
END;

CREATE TRIGGER store_order_release_services AFTER UPDATE OF state ON store_order_refunds
WHEN NEW.state='succeeded' AND OLD.state<>'succeeded' BEGIN
  UPDATE store_orders SET
    service=iif(service IN ('pending','booked'),'cancelled',service),
    course=iif(course IN ('pending','booked'),'cancelled',course)
  WHERE session_id=NEW.session_id AND amount_cents=(SELECT sum(amount) FROM store_order_refunds WHERE session_id=NEW.session_id AND state='succeeded');
END;
CREATE TABLE store_requests (
  id TEXT PRIMARY KEY,
  request_key TEXT NOT NULL UNIQUE,
  brand TEXT NOT NULL, offer TEXT NOT NULL, quantity INTEGER NOT NULL,
  subtotal INTEGER NOT NULL, fee INTEGER NOT NULL, zone TEXT NOT NULL, rate_revision INTEGER NOT NULL,
  recipient TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL,
  street TEXT NOT NULL, city TEXT NOT NULL, state TEXT NOT NULL, zip TEXT NOT NULL,
  acknowledged INTEGER NOT NULL, existing_patient INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', tax INTEGER NOT NULL DEFAULT 0, units INTEGER, session_id TEXT UNIQUE, checkout_url TEXT,
  approved_at INTEGER, created_at INTEGER NOT NULL DEFAULT(unixepoch())
);
