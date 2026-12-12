-- Up Migration
CREATE TABLE events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  venue text NOT NULL,
  category text NOT NULL,
  starts_at timestamptz NOT NULL,
  ticket_price numeric(12, 2) NOT NULL CHECK (ticket_price >= 0),
  seats_available integer NOT NULL CHECK (seats_available >= 0)
);

CREATE INDEX events_starts_at_code_idx ON events (starts_at, code);

-- Down Migration
DROP TABLE events;
