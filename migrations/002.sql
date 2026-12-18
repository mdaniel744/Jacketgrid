-- The immutable purchase snapshot records the preference, never payment credentials.
CREATE TABLE IF NOT EXISTS settlements(
  order_id TEXT NOT NULL REFERENCES orders(id),
  operation TEXT NOT NULL CHECK(operation IN ('payment','refund')),
  amount INTEGER NOT NULL CHECK(amount >= 0),
  currency TEXT NOT NULL,
  reference TEXT COLLATE NOCASE NOT NULL UNIQUE,
  actor TEXT NOT NULL,
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(order_id,operation)
);
INSERT OR IGNORE INTO migrations(version) VALUES(2);
