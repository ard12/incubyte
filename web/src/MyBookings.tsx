import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PageTitle } from './Programme.tsx';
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
function Receipt({
  item,
  now,
  api,
  refresh,
  selected,
}: {
  item: Booking;
  now: number;
  api: Api;
  refresh: () => void;
  selected: boolean;
}) {
  const action = useAction();
  const title = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (selected) title.current?.focus();
  }, [selected]);
  useEffect(() => {
    if (action.notice && item.status === 'cancelled') title.current?.focus();
  }, [action.notice, item.status]);
  return (
    <li className="receipt">
      <div className="receipt-main">
        <div className={'receipt-state ' + item.status}>
          {item.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
        </div>
        <h2 ref={title} tabIndex={-1}>
          {item.name}
        </h2>
        <p>{item.venue}</p>
        <time dateTime={item.startsAt}>{dateFormat.format(new Date(item.startsAt))}</time>
        <small>Booked {dateFormat.format(new Date(item.bookedAt))}</small>
      </div>
      <div className="receipt-stub">
        <p>
          {item.tickets} {item.tickets === 1 ? 'ticket' : 'tickets'} × {item.ticketPrice}
        </p>
        <strong>Total {item.totalPrice}</strong>
        {item.status === 'confirmed' && Date.parse(item.startsAt) > now && (
          <>
            <button
              className="text-action"
              disabled={action.pending}
              aria-describedby={'return-' + item.id}
              onClick={() =>
                void action.run(async () => {
                  try {
                    await api('bookings/' + item.id + '/cancel', 'POST');
                  } finally {
                    refresh();
                  }
                }, 'Booking cancelled.')
              }
            >
              Cancel booking
            </button>
            <small id={'return-' + item.id}>
              Cancellation returns {item.tickets} {item.tickets === 1 ? 'seat' : 'seats'}.
            </small>
          </>
        )}
        {action.notice && <p role="status">{action.notice}</p>}
        {action.error && <p role="alert">{action.error}</p>}
      </div>
    </li>
  );
}

export function MyBookings({ api, receiptId, onBrowse }: { api: Api; receiptId: string | null; onBrowse: () => void }) {
  const [revision, refresh] = useState(0);
  const { data, error } = useRemote<Booking[]>(api, 'bookings/me', revision);
  const now = useEventClock(data);
  return (
    <>
      <div className="title-line">
        <PageTitle>My bookings</PageTitle>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : !data ? (
        <p>Loading bookings…</p>
      ) : !data.length ? (
        <div className="empty-state">
          <h2>You have no bookings yet.</h2>
          <button onClick={onBrowse}>Browse events</button>
        </div>
      ) : (
        <ul className="receipts">
          {data.map((item) => (
            <Receipt
              key={item.id}
              item={item}
              selected={item.id === receiptId}
              now={now}
              api={api}
              refresh={() => refresh((n) => n + 1)}
            />
          ))}
        </ul>
      )}
    </>
  );
}
