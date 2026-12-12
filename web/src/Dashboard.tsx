import { useMemo, useState } from 'react';
import { bookingApi, useRemote } from './service.ts';
import { Brand } from './Programme.tsx';
import { ManageEvents } from './ManageEvents.tsx';
import { Calendar } from './Calendar.tsx';
import { MyBookings } from './MyBookings.tsx';

export function Dashboard({ token, onExpired }: { token: string; onExpired: () => void }) {
  const api = useMemo(() => bookingApi(token, onExpired), [token, onExpired]);
  const { data: user, error } = useRemote<{ role: string }>(api, 'auth/me');
  const [view, setView] = useState('calendar');
  const [receiptId, setReceiptId] = useState<string | null>(null);
  function navigate(view: string, bookingId: string | null = null) {
    setReceiptId(bookingId);
    setView(view);
  }
  return (
    <div className="frame">
      <header className="masthead">
        <Brand />
        <nav aria-label="Booking navigation">
          {[
            ['calendar', 'Events'],
            ['bookings', 'My bookings'],
            ...(user?.role === 'admin' ? [['admin', 'Manage events']] : []),
          ].map(([key, label]) => (
            <button
              key={key}
              aria-current={view === key ? 'page' : undefined}
              onClick={() => navigate(key)}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>
      <main className="page-content">
        {error && <p role="alert">{error}</p>}
        {view === 'admin' && user?.role === 'admin' ? (
          <ManageEvents api={api} />
        ) : view === 'bookings' ? (
          <MyBookings api={api} receiptId={receiptId} onBrowse={() => navigate('calendar')} />
        ) : (
          <Calendar api={api} onReceipt={id => navigate('bookings', id)} />
        )}
      </main>
    </div>
  );
}
