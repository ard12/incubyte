import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { EventArt, PageTitle } from './Programme.tsx';
import { useAction, useEventClock, useRemote, type Api, type BookingEvent } from './service.ts';

function Search({ apply, resetVersion }: { apply: (q: string) => void; resetVersion: number }) {
  const [expanded, setExpanded] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  useLayoutEffect(() => {
    if (resetVersion) {
      form.current?.reset();
      setExpanded(false);
      searchInput.current?.focus();
    }
  }, [resetVersion]);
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
    if (expanded) {
      setExpanded(false);
      toggle.current?.focus();
    }
  }
  return (
    <form className="filter-form" ref={form} onSubmit={search} role="search">
      <label className="name-search">
        <span className="sr-only">Event name</span>
        <span className="search-icon" aria-hidden="true" />
        <input ref={searchInput} name="name" type="search" placeholder="Find an event by name" />
      </label>
      <button className="search-submit">Search</button>
      <button
        ref={toggle}
        type="button"
        className="filter-toggle"
        aria-controls="advanced-filters"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        Search and filter
      </button>
      <div className="filter-fields" id="advanced-filters" hidden={!expanded}>
        {(
          [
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
        <button className="primary">Apply filters</button>
        <button
          type="button"
          onClick={() => {
            form.current?.reset();
            apply('');
            setExpanded(false);
            searchInput.current?.focus();
          }}
        >
          Clear filters
        </button>
      </div>
    </form>
  );
}

function subtotal(unit: string, quantity: number) {
  const [whole, fraction = ''] = unit.split('.');
  const cents = (BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'))) * BigInt(quantity);
  return String(cents / 100n) + '.' + String(cents % 100n).padStart(2, '0');
}

function Purchase({
  event,
  started,
  api,
  refresh,
  onReceipt,
}: {
  event: BookingEvent;
  started: boolean;
  api: Api;
  refresh: () => void;
  onReceipt: (bookingId: string) => void;
}) {
  const [count, setCount] = useState('1');
  const [bookingId, setBookingId] = useState<string | null>(null);
  const action = useAction();
  const next = useRef<HTMLButtonElement>(null);
  const unavailable = started || event.seatsAvailable === 0;
  const tickets = Number(count);
  const valid = Number.isSafeInteger(tickets) && tickets > 0 && tickets <= event.seatsAvailable;
  useLayoutEffect(() => {
    if (action.notice) next.current?.focus();
  }, [action.notice]);
  return (
    <div className="ticket-purchase">
      <div className="sale-facts">
        <strong>{event.ticketPrice === '0.00' ? 'Free' : event.ticketPrice + ' / ticket'}</strong>
        <span>
          {started
            ? 'Event started'
            : unavailable
              ? 'Sold out'
              : 'Seats available: ' + event.seatsAvailable}
        </span>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid || unavailable) return;
          void action.run(async () => {
            try {
              const booking = await api<{ id: string }>('events/' + event.id + '/book', 'POST', { tickets });
              setBookingId(booking.id);
            } finally {
              refresh();
            }
          }, 'Booking confirmed.');
        }}
        className="buy-line"
      >
        {!unavailable && (
          <>
            <label>
              Tickets
              <input
                type="number"
                name="tickets"
                min="1"
                max={event.seatsAvailable}
                required
                value={count}
                onChange={(ev) => setCount(ev.target.value)}
              />
            </label>
            <output>
              {valid ? 'Total ' + subtotal(event.ticketPrice, tickets) : 'Choose a valid quantity'}
            </output>
          </>
        )}
        <button className="primary" disabled={unavailable || action.pending}>
          Book
        </button>
      </form>
      {action.error && <p role="alert">{action.error}</p>}
      {action.notice && bookingId && (
        <div className="booking-notice">
          <p role="status">{action.notice}</p>
          <button ref={next} className="text-action" onClick={() => onReceipt(bookingId)}>
            View receipt
          </button>
        </div>
      )}
    </div>
  );
}

export function Calendar({ api, onReceipt }: { api: Api; onReceipt: (bookingId: string) => void }) {
  const [query, setQuery] = useState(''),
    [revision, refresh] = useState(0),
    [reset, setReset] = useState(0);
  const list = useRemote<BookingEvent[]>(
    api,
    query ? 'events/search?' + query : 'events',
    revision,
  );
  const now = useEventClock(list.data);
  function clear() {
    setQuery('');
    setReset((n) => n + 1);
  }
  return (
    <>
      <div className="title-line">
        <PageTitle>Upcoming events</PageTitle>
        {list.data && (
          <span className="count">
            {list.data.length} {list.data.length === 1 ? 'event' : 'events'}
          </span>
        )}
      </div>
      <Search apply={setQuery} resetVersion={reset} />
      {query && (
        <div className="applied">
          Filtered results{' '}
          <button className="text-action" onClick={clear}>
            Clear filters
          </button>
        </div>
      )}
      {list.error ? (
        <p role="alert">{list.error}</p>
      ) : !list.data ? (
        <p role="status">Loading events…</p>
      ) : !list.data.length ? (
        <div className="empty-state">
          <p className="empty-title">{query ? 'No events match these filters.' : 'No upcoming events.'}</p>
          {query && <button onClick={clear}>Show all events</button>}
        </div>
      ) : (
        <ul className="lineup">
          {list.data.map((event) => {
            const date = new Date(event.startsAt);
            return (
              <li key={event.id} className="event-card">
                <EventArt category={event.category} />
                <div className="bill-copy">
                  <div className="event-meta">
                    <time dateTime={event.startsAt}>
                      {date.toLocaleDateString(undefined, {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </time>
                    <span>{event.category}</span>
                  </div>
                  <h2>{event.name}</h2>
                  <p className="venue">
                    {event.venue} <span aria-hidden="true">/</span>{' '}
                    {date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
                  </p>
                </div>
                <Purchase
                  event={event}
                  started={date.getTime() <= now}
                  api={api}
                  onReceipt={onReceipt}
                  refresh={() => refresh((n) => n + 1)}
                />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
