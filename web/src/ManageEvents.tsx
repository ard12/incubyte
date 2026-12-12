import { useState, type FormEvent } from 'react';
import { useRemote, useAction, dateFormat, type Api, type BookingEvent } from './service.ts';

function localTime(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, -1);
}

export function ManageEvents({ api }: { api: Api }) {
  const [revision, refresh] = useState(0);
  const [editing, setEditing] = useState<BookingEvent | 'new' | null>(null);
  const list = useRemote<BookingEvent[]>(api, 'events/manage', revision);
  const action = useAction();
  const event = editing && editing !== 'new' ? editing : null;
  function save(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const fields = Object.fromEntries(new FormData(ev.currentTarget));
    void action.run(async () => {
      const payload = {
        ...fields,
        startsAt: new Date(String(fields.startsAt)).toISOString(),
        seatsAvailable: Number(fields.seatsAvailable),
      };
      await api(event ? 'events/' + event.id : 'events', event ? 'PUT' : 'POST', payload);
      setEditing(null);
      refresh((n) => n + 1);
    }, 'Event saved.');
  }
  return (
    <>
      <div className="section-title">
        <h1>Manage events</h1>
        {!editing && (
          <button className="primary" onClick={() => setEditing('new')}>
            New event
          </button>
        )}
      </div>
      {action.error && <p role="alert">{action.error}</p>}
      <p role="status">{action.notice}</p>
      {editing ? (
        <form key={event?.id ?? 'new'} onSubmit={save} className="editor">
          <h2>{event ? 'Edit event' : 'New event'}</h2>
          <div className="field-grid">
            {(
              [
                ['code', 'Event code'],
                ['name', 'Event name'],
                ['venue', 'Venue'],
                ['category', 'Category'],
              ] as const
            ).map(([key, label]) => (
              <label key={key}>
                {label}
                <input name={key} defaultValue={event?.[key]} required maxLength={240} />
              </label>
            ))}
            <label>
              Start time
              <input
                type="datetime-local"
                name="startsAt"
                step="any"
                defaultValue={localTime(event?.startsAt)}
                required
              />
            </label>
            <label>
              Ticket price
              <input
                type="number"
                min="0"
                max="9999999999.99"
                step="0.01"
                name="ticketPrice"
                defaultValue={event?.ticketPrice}
                required
              />
            </label>
            {!event && (
              <label>
                Available seats
                <input
                  type="number"
                  min="0"
                  max="2147483647"
                  step="1"
                  name="seatsAvailable"
                  required
                />
              </label>
            )}
          </div>
          <div className="controls">
            <button className="primary" disabled={action.pending}>
              Save event
            </button>
            <button type="button" onClick={() => setEditing(null)}>
              Close editor
            </button>
          </div>
        </form>
      ) : list.error ? (
        <p role="alert">{list.error}</p>
      ) : !list.data ? (
        <p>Loading events…</p>
      ) : !list.data.length ? (
        <p>No events to manage.</p>
      ) : (
        <ul className="records">
          {list.data.map((item) => (
            <li key={item.id}>
              <div className="eyebrow">
                {item.category} · {item.code}
              </div>
              <h2>{item.name}</h2>
              <p>
                {item.venue} · {dateFormat.format(new Date(item.startsAt))}
              </p>
              <p>Seats available: {item.seatsAvailable}</p>
              <div className="controls">
                <button disabled={action.pending} onClick={() => setEditing(item)}>
                  Edit
                </button>
                <button
                  disabled={action.pending}
                  onClick={() => {
                    if (window.confirm('Delete ' + item.name + '?'))
                      void action.run(async () => {
                        await api('events/' + item.id, 'DELETE');
                        refresh((n) => n + 1);
                      }, 'Event deleted.');
                  }}
                >
                  Delete
                </button>
              </div>
              <form
                className="controls"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  const seats = Number(new FormData(ev.currentTarget).get('seats'));
                  void action.run(async () => {
                    await api('events/' + item.id + '/add-seats', 'POST', { seats });
                    refresh((n) => n + 1);
                  }, 'Seats added.');
                }}
              >
                <label>
                  Seats to add
                  <input
                    name="seats"
                    type="number"
                    min="1"
                    max="2147483647"
                    defaultValue="1"
                    required
                  />
                </label>
                <button disabled={action.pending}>Add seats</button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
