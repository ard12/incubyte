import { useMemo, useState } from 'react';
import { bookingApi, useRemote } from './service.ts';
import { ManageEvents } from './ManageEvents.tsx';

import { Calendar } from './Calendar.tsx';
import { MyBookings } from './MyBookings.tsx';

export function Dashboard({ token, onExpired }: { token: string; onExpired: () => void }) {
  const api = useMemo(() => bookingApi(token, onExpired), [token, onExpired]);
  const { data: user, error } = useRemote<{ role: string }>(api, 'auth/me');
  const [view, setView] = useState('calendar');
  return (
    <main className="booking-page">
      <section className="booking-sheet">
        <header className="toolbar">
          <div className="brand">
            <span aria-hidden="true">↗</span>Event Ticket Booking
          </div>
          <nav aria-label="Booking navigation">
            <button
              aria-current={view === 'calendar' ? 'page' : undefined}
              onClick={() => setView('calendar')}
            >
              Events
            </button>
            <button
              aria-current={view === 'bookings' ? 'page' : undefined}
              onClick={() => setView('bookings')}
            >
              My bookings
            </button>
            {user?.role === 'admin' && (
              <button
                aria-current={view === 'admin' ? 'page' : undefined}
                onClick={() => setView('admin')}
              >
                Manage events
              </button>
            )}
          </nav>
        </header>
        <div className="sheet-body">
          {error && <p role="alert">{error}</p>}
          {view === 'admin' && user?.role === 'admin' ? (
            <ManageEvents api={api} />
          ) : view === 'bookings' ? (
            <MyBookings api={api} />
          ) : (
            <Calendar api={api} />
          )}
        </div>
      </section>
    </main>
  );
}
