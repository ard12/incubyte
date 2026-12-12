import { useState, type FormEvent } from 'react';
import {
  dateFormat,
  useAction,
  useEventClock,
  useRemote,
  type Api,
  type BookingEvent,
} from './service.ts';

function Search({ apply }: { apply: (query: string) => void }) {
  function search(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const params = new URLSearchParams();
    for (const [key, raw] of new FormData(e.currentTarget)) {
      const value = String(raw).trim();
      if (!value) continue;
      if (key === 'from' || key === 'to') {
        const date = new Date(value + 'T00:00:00');
        if (key === 'to') {
          date.setDate(date.getDate() + 1);
          date.setMilliseconds(-1);
        }
        params.set(key, date.toISOString());
      } else params.set(key, value);
    }
    apply(params.toString());
  }
  return (
    <details className="filters">
      <summary>Search and filter</summary>
      <form onSubmit={search} onReset={() => apply('')}>
        <div className="search-grid">
          {(
            [
              ['name', 'Event name', 'text'],
              ['venue', 'Venue', 'text'],
              ['category', 'Category', 'text'],
              ['from', 'From date', 'date'],
              ['to', 'To date', 'date'],
              ['minPrice', 'Minimum price', 'number'],
              ['maxPrice', 'Maximum price', 'number'],
            ] as const
          ).map(([key, label, type]) => (
            <label key={key}>
              {label}
              <input
                name={key}
                type={type}
                min={type === 'number' ? '0' : undefined}
                step={type === 'number' ? '0.01' : undefined}
              />
            </label>
          ))}
        </div>
        <div className="controls">
          <button className="primary">Search</button>
          <button type="reset">Clear filters</button>
        </div>
      </form>
    </details>
  );
}

export function Calendar({ api }: { api: Api }) {
  const [query, setQuery] = useState('');
  const [revision, refresh] = useState(0);
  const list = useRemote<BookingEvent[]>(
    api,
    query ? 'events/search?' + query : 'events',
    revision,
  );
  const action = useAction();
  const now = useEventClock(list.data);
  return (
    <>
      <h1>Upcoming events</h1>
      <Search apply={setQuery} />
      {action.error && <p role="alert">{action.error}</p>}
      <p role="status">{action.notice}</p>
      {list.error ? (
        <p role="alert">{list.error}</p>
      ) : !list.data ? (
        <p>Loading events…</p>
      ) : !list.data.length ? (
        <p className="empty-state">
          {query ? 'No events match these filters.' : 'No upcoming events.'}
        </p>
      ) : (
        <ul className="records">
          {list.data.map((event) => {
            const date = new Date(event.startsAt),
              started = date.getTime() <= now;
            const unavailable = started || event.seatsAvailable === 0;
            return (
              <li className="event-row" key={event.id}>
                <div className="date-stamp" aria-hidden="true">
                  <span>{date.toLocaleDateString(undefined, { month: 'short' })}</span>
                  <b>{date.getDate()}</b>
                </div>
                <div className="event-copy">
                  <div className="eyebrow">{event.category}</div>
                  <h2>{event.name}</h2>
                  <p>{event.venue}</p>
                  <time dateTime={event.startsAt}>{dateFormat.format(date)}</time>
                  <p>
                    {started
                      ? 'Event started'
                      : unavailable
                        ? 'Sold out'
                        : 'Seats available: ' + event.seatsAvailable}
                  </p>
                </div>
                <form
                  className="purchase"
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    const tickets = Number(new FormData(ev.currentTarget).get('tickets'));
                    void action.run(async () => {
                      try {
                        await api('events/' + event.id + '/book', 'POST', { tickets });
                      } finally {
                        refresh((n) => n + 1);
                      }
                    }, 'Booking confirmed.');
                  }}
                >
                  <strong>Ticket price {event.ticketPrice}</strong>
                  <div className="controls">
                    <label>
                      Tickets
                      <input
                        type="number"
                        name="tickets"
                        min="1"
                        max={event.seatsAvailable}
                        defaultValue="1"
                        required
                        disabled={unavailable}
                      />
                    </label>
                    <button className="primary" disabled={action.pending || unavailable}>
                      Book
                    </button>
                  </div>
                </form>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
