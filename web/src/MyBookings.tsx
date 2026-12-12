import { useState } from 'react';
import { dateFormat, useRemote, useAction, useEventClock, type Api } from './service.ts';

type Booking = {
  id: string;
  name: string;
  venue: string;
  startsAt: string;
  tickets: number;
  ticketPrice: string;
  totalPrice: string;
  bookedAt: string;
  status: 'confirmed' | 'cancelled';
};

export function MyBookings({ api }: { api: Api }) {
  const [revision, refresh] = useState(0);
  const { data, error } = useRemote<Booking[]>(api, 'bookings/me', revision);
  const action = useAction();
  const now = useEventClock(data);
  return (
    <>
      <h1>My bookings</h1>
      {action.error && <p role="alert">{action.error}</p>}
      <p role="status">{action.notice}</p>
      {error ? (
        <p role="alert">{error}</p>
      ) : !data ? (
        <p>Loading bookings…</p>
      ) : !data.length ? (
        <p className="empty-state">You have no bookings yet.</p>
      ) : (
        <ul className="records">
          {data.map((item) => (
            <li key={item.id} className="booking-record">
              <div className="eyebrow">
                {item.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
              </div>
              <h2>{item.name}</h2>
              <p>
                {item.venue} · {dateFormat.format(new Date(item.startsAt))}
              </p>
              <dl className="receipt">
                <div>
                  <dt>Tickets</dt>
                  <dd>{item.tickets}</dd>
                </div>
                <div>
                  <dt>Price per ticket</dt>
                  <dd>{item.ticketPrice}</dd>
                </div>
              </dl>
              <strong>Total {item.totalPrice}</strong>
              <p className="muted">Booked {dateFormat.format(new Date(item.bookedAt))}</p>
              {item.status === 'confirmed' && Date.parse(item.startsAt) > now && (
                <button
                  disabled={action.pending}
                  onClick={() =>
                    void action.run(async () => {
                      try {
                        await api('bookings/' + item.id + '/cancel', 'POST');
                      } finally {
                        refresh((n) => n + 1);
                      }
                    }, 'Booking cancelled.')
                  }
                >
                  Cancel booking
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
