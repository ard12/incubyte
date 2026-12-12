import { useEffect, useState } from 'react';

type BookingEvent = {
  id: string;
  name: string;
  category: string;
  venue: string;
  startsAt: string;
  ticketPrice: string;
  seatsAvailable: number;
};

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function Dashboard({ token, onExpired }: { token: string; onExpired: () => void }) {
  const [events, setEvents] = useState<BookingEvent[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch('/api/events', {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (response.status === 401) {
          if (!controller.signal.aborted) onExpired();
          return;
        }
        if (!response.ok) throw new Error('Event request failed');
        const result = await response.json();
        if (!controller.signal.aborted) setEvents(result);
      } catch {
        if (!controller.signal.aborted) setError('Could not load upcoming events. Please refresh to try again.');
      }
    }
    void load();
    return () => controller.abort();
  }, [token, onExpired]);

  return (
    <main className="min-h-svh bg-[#e9eee7] px-5 py-10 text-[#172d24] sm:py-16">
      <section aria-labelledby="events-title" className="mx-auto max-w-3xl overflow-hidden rounded-xl border border-[#bfccbf] bg-[#fffdf4] shadow-lg">
        <header className="border-b border-dashed border-[#a5afa4] px-6 py-5 font-semibold sm:px-10">Event Ticket Booking</header>
        <div className="px-6 py-8 sm:p-10">
          <h1 id="events-title" className="mb-6 font-serif text-4xl tracking-tight">Upcoming events</h1>
          {error ? <p role="alert">{error}</p> : events === null ? <p role="status">Loading events…</p> :
            events.length === 0 ? <p>No upcoming events.</p> : (
              <ul className="divide-y divide-[#bfccbf] border-y border-[#bfccbf]">
                {events.map(event => (
                  <li key={event.id} className="grid gap-3 py-5 sm:grid-cols-[1fr_auto]">
                    <div>
                      <p className="text-sm text-[#526256]">{event.category}</p>
                      <h2 className="my-1 font-serif text-2xl">{event.name}</h2>
                      <p>{event.venue}</p>
                      <time dateTime={event.startsAt} className="text-sm">{dateFormat.format(new Date(event.startsAt))}</time>
                    </div>
                    <div className="sm:text-right">
                      <p>Ticket price {event.ticketPrice}</p>
                      <p className="text-sm text-[#526256]">{event.seatsAvailable === 0 ? 'Sold out' : `Seats available: ${event.seatsAvailable}`}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
        </div>
      </section>
    </main>
  );
}
