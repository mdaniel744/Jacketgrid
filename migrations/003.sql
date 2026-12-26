-- Only new bank orders need manual invoices. Keep historic orders unchanged.
CREATE TABLE IF NOT EXISTS invoice_mail (
  order_id TEXT PRIMARY KEY REFERENCES orders(id),
  status TEXT NOT NULL CHECK(status IN ('pending','sent','stopped')),
  sent_at TEXT,
  seller TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS stop_invoice AFTER UPDATE OF status ON orders
WHEN NEW.status != 'Awaiting payment'
BEGIN
  UPDATE invoice_mail SET status='stopped' WHERE order_id=NEW.id AND status='pending';
END;
INSERT OR IGNORE INTO migrations(version) VALUES(3);
