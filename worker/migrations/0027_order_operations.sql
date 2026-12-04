ALTER TABLE stripe_test_orders ADD COLUMN payment_state TEXT NOT NULL DEFAULT 'paid';
ALTER TABLE stripe_test_orders ADD COLUMN intent TEXT;
ALTER TABLE stripe_test_orders ADD COLUMN email TEXT NOT NULL DEFAULT '';
ALTER TABLE stripe_test_orders ADD COLUMN delivery TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE stripe_test_orders ADD COLUMN service TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE stripe_test_orders ADD COLUMN course TEXT NOT NULL DEFAULT 'none';
ALTER TABLE stripe_test_orders ADD COLUMN carrier TEXT NOT NULL DEFAULT '';
ALTER TABLE stripe_test_orders ADD COLUMN tracking TEXT NOT NULL DEFAULT '';
ALTER TABLE stripe_test_orders ADD COLUMN owner TEXT NOT NULL DEFAULT '';
ALTER TABLE stripe_test_orders ADD COLUMN cancelled INTEGER NOT NULL DEFAULT 0;
ALTER TABLE stripe_test_orders ADD COLUMN address TEXT NOT NULL DEFAULT '';
ALTER TABLE stripe_test_orders ADD COLUMN revision INTEGER NOT NULL DEFAULT 1;
CREATE TABLE order_refunds (
  request_id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES stripe_test_orders,
  amount INTEGER NOT NULL CHECK(amount>0), reason TEXT NOT NULL, state TEXT NOT NULL,
  provider_id TEXT UNIQUE, created INTEGER NOT NULL DEFAULT(unixepoch())
);
CREATE UNIQUE INDEX order_one_refund_inflight ON order_refunds(session_id) WHERE state='submitting';
CREATE TABLE order_history (
  id INTEGER PRIMARY KEY, session_id TEXT NOT NULL REFERENCES stripe_test_orders,
  action TEXT NOT NULL, detail TEXT NOT NULL, created INTEGER NOT NULL DEFAULT(unixepoch()),
  notice TEXT NOT NULL DEFAULT 'none', notice_error TEXT
);
CREATE INDEX order_history_lookup ON order_history(session_id,id);
ALTER TABLE order_history ADD COLUMN provider_message TEXT;
CREATE TRIGGER order_received AFTER INSERT ON stripe_test_orders WHEN NEW.payment_state='paid' BEGIN
  INSERT INTO order_history(session_id,action,detail,notice) VALUES(NEW.session_id,'Payment received',NEW.description,'queued');
END;
CREATE TRIGGER order_payment_updated AFTER UPDATE OF payment_state ON stripe_test_orders WHEN OLD.payment_state<>NEW.payment_state BEGIN
  INSERT INTO order_history(session_id,action,detail,notice) VALUES(NEW.session_id,'Payment status',NEW.payment_state,'queued');
END;
CREATE TRIGGER order_refund_updated AFTER UPDATE OF state ON order_refunds WHEN OLD.state<>NEW.state BEGIN
  INSERT INTO order_history(session_id,action,detail,notice) VALUES(NEW.session_id,'Refund '||NEW.state,printf('USD %.2f',NEW.amount/100.0),CASE WHEN NEW.state='succeeded' THEN 'queued' ELSE 'none' END);
END;
CREATE TRIGGER order_external_refund AFTER INSERT ON order_refunds WHEN NEW.provider_id IS NOT NULL BEGIN
  INSERT INTO order_history(session_id,action,detail,notice) VALUES(NEW.session_id,'Refund '||NEW.state,printf('USD %.2f',NEW.amount/100.0),CASE WHEN NEW.state='succeeded' THEN 'queued' ELSE 'none' END);
END;
INSERT INTO order_history(session_id,action,detail,notice) SELECT session_id,'Payment received',description,'queued' FROM stripe_test_orders;
