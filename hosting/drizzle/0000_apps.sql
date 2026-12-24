CREATE TABLE members (
  id TEXT PRIMARY KEY, app TEXT NOT NULL, email TEXT NOT NULL,
  name TEXT, phone TEXT, salt TEXT NOT NULL, digest TEXT NOT NULL,
  UNIQUE(app,email), UNIQUE(app,phone)
);
--> statement-breakpoint
CREATE TABLE sessions (
  token TEXT PRIMARY KEY, member TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE, expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX session_expiry ON sessions(expires);
--> statement-breakpoint
CREATE TABLE challenges (
  id TEXT PRIMARY KEY, address TEXT NOT NULL UNIQUE, profile TEXT NOT NULL,
  code_hash TEXT NOT NULL, tries INTEGER NOT NULL, expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX throttle_expiry ON limits(expires);
--> statement-breakpoint
CREATE TABLE entries (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  record TEXT NOT NULL, created INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX ledger_owner ON entries(owner,created);
--> statement-breakpoint
CREATE TABLE rentals (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  car TEXT NOT NULL, depot TEXT NOT NULL, pickup TEXT NOT NULL, dropoff TEXT NOT NULL,
  status TEXT NOT NULL, created INTEGER NOT NULL, info TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX car_dates ON rentals(car,pickup,dropoff);
--> statement-breakpoint
CREATE INDEX driver_dates ON rentals(owner,pickup,dropoff);
