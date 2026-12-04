ALTER TABLE order_refunds ADD COLUMN cancels_order INTEGER NOT NULL DEFAULT 0;
ALTER TABLE order_history ADD COLUMN audience TEXT NOT NULL DEFAULT 'customer';
ALTER TABLE order_history ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE order_history ADD COLUMN retry_at INTEGER NOT NULL DEFAULT 0;
CREATE INDEX order_notice_queue ON order_history(notice,retry_at,id);

CREATE TRIGGER order_ops_notice AFTER INSERT ON order_history
WHEN NEW.audience='customer' AND (NEW.action='Payment received' OR (NEW.action='Payment status' AND NEW.detail='paid')) BEGIN
  INSERT INTO order_history(session_id,action,detail,notice,audience)
  VALUES(NEW.session_id,'New paid order','Review device and service fulfillment','queued','operations');
END;
UPDATE stripe_test_orders SET course='pending' WHERE description LIKE '% · education %' AND course='none';
UPDATE stripe_test_orders SET service='none' WHERE description LIKE '% · only %' AND service='pending';

CREATE TRIGGER order_cancel_refund_result AFTER UPDATE OF state ON order_refunds
WHEN NEW.cancels_order=1 AND OLD.state<>NEW.state AND NEW.state IN ('succeeded','failed','canceled') BEGIN
  UPDATE stripe_test_orders SET cancelled=iif(NEW.state='succeeded',1,0),
    revision=revision+1 WHERE session_id=NEW.session_id;
END;
CREATE TRIGGER order_release_services AFTER UPDATE OF state ON order_refunds
WHEN NEW.state='succeeded' AND OLD.state<>'succeeded' BEGIN
  UPDATE stripe_test_orders SET
    service=iif(service IN ('pending','booked'),'cancelled',service),
    course=iif(course IN ('pending','booked'),'cancelled',course)
  WHERE session_id=NEW.session_id AND amount_cents=(SELECT sum(amount) FROM order_refunds WHERE session_id=NEW.session_id AND state='succeeded');
END;
UPDATE stripe_test_orders SET service='cancelled' WHERE cancelled=1 AND service IN ('pending','booked');
