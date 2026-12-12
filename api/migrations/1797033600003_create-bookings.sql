-- Up Migration
CREATE FUNCTION booking_open(starts_at timestamptz, decision_time timestamptz)
RETURNS boolean LANGUAGE sql IMMUTABLE STRICT AS 'SELECT $1 > $2';

CREATE TABLE bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  tickets integer NOT NULL CHECK (tickets > 0),
  ticket_price numeric(12,2) NOT NULL CHECK (ticket_price >= 0),
  total_price numeric(22,2) GENERATED ALWAYS AS (ticket_price * tickets) STORED,
  booked_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed','cancelled'))
);
CREATE INDEX bookings_user_time ON bookings(user_id, booked_at DESC);
CREATE INDEX bookings_event ON bookings(event_id);

-- Down Migration
DROP TABLE bookings;
DROP FUNCTION booking_open(timestamptz,timestamptz);
