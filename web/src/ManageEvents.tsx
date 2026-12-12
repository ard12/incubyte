import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { PageTitle } from './Programme.tsx';
import { useAction, useRemote, type Api, type BookingEvent } from './service.ts';

function localTime(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, -1);
}
function Editor({
  event,
  save,
  close,
  pending,
}: {
  event: BookingEvent | null;
  save: (e: FormEvent<HTMLFormElement>) => void;
  close: () => void;
  pending: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <form onSubmit={save} className="editor">
      <h2 tabIndex={-1} ref={heading}>
        {event ? 'Edit event' : 'New event'}
      </h2>
      <div className="field-grid">
        {(
          [
            ['name', 'Event name'],
            ['code', 'Event code'],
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
            aria-describedby="zone"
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
            <input type="number" min="0" max="2147483647" step="1" name="seatsAvailable" required />
          </label>
        )}
      </div>
      <small id="zone">
        Start time is local to {Intl.DateTimeFormat().resolvedOptions().timeZone}.
      </small>
      <div className="editor-actions">
        <button className="primary" disabled={pending}>
          Save event
        </button>
        <button type="button" disabled={pending} onClick={close}>
          Close editor
        </button>
      </div>
    </form>
  );
}
function Inventory({ item, api, refresh }: { item: BookingEvent; api: Api; refresh: () => void }) {
  const action = useAction();
  return (
    <div className="stock">
      <strong>Seats available: {item.seatsAvailable}</strong>
      <form
        aria-label={'Inventory for ' + item.name}
        onSubmit={(e) => {
          e.preventDefault();
          if (action.pending) return;
          const seats = Number(new FormData(e.currentTarget).get('seats'));
          void action.run(async () => {
            await api('events/' + item.id + '/add-seats', 'POST', { seats });
            refresh();
          }, 'Seats added.');
        }}
      >
        <label>
          Seats to add
          <input name="seats" type="number" min="1" max="2147483647" defaultValue="1" required />
        </label>
        <button aria-disabled={action.pending}>Add seats</button>
      </form>
      {action.notice && <p role="status">{action.notice}</p>}
      {action.error && <p role="alert">{action.error}</p>}
    </div>
  );
}
export function ManageEvents({ api }: { api: Api }) {
  const [revision, refresh] = useState(0),
    [editing, setEditing] = useState<BookingEvent | 'new' | null>(null);
  const list = useRemote<BookingEvent[]>(api, 'events/manage', revision);
  const action = useAction(),
    restore = useRef<string | null>(null);
  const event = editing && editing !== 'new' ? editing : null;
  useLayoutEffect(() => {
    if (!editing && restore.current) {
      const target = document.getElementById(restore.current);
      if (target) {
        target.focus();
        restore.current = null;
      }
    }
  }, [editing, list.data, action.pending]);
  function close() {
    restore.current = event ? 'edit-' + event.id : 'new-event';
    setEditing(null);
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    void action.run(async () => {
      const payload = {
        ...fields,
        startsAt: new Date(String(fields.startsAt)).toISOString(),
        ...(!event && { seatsAvailable: Number(fields.seatsAvailable) }),
      };
      const saved = await api<BookingEvent>(
        event ? 'events/' + event.id : 'events',
        event ? 'PUT' : 'POST',
        payload,
      );
      restore.current = 'edit-' + saved.id;
      setEditing(null);
      refresh((n) => n + 1);
    }, 'Event saved.');
  }
  return (
    <>
      <div className="title-line">
        <PageTitle>Manage events</PageTitle>
        {!editing && (
          <button id="new-event" className="primary" onClick={() => setEditing('new')}>
            New event
          </button>
        )}
      </div>
      {action.error && <p role="alert">{action.error}</p>}
      <p role="status">{action.notice}</p>
      {editing ? (
        <Editor event={event} save={save} close={close} pending={action.pending} />
      ) : list.error ? (
        <p role="alert">{list.error}</p>
      ) : !list.data ? (
        <p>Loading events…</p>
      ) : !list.data.length ? (
        <p className="empty-state">No events to manage.</p>
      ) : (
        <>
          <div className="roster-labels" aria-hidden="true">
            <span>Event</span>
            <span>Schedule &amp; price</span>
            <span>Inventory</span>
            <span>Actions</span>
          </div>
          <ul className="roster">
            {list.data.map((item) => (
              <li key={item.id} aria-labelledby={'title-' + item.id}>
                <div className="roster-name">
                  <span className="kicker">
                    {item.code} / {item.category}
                  </span>
                  <h2 id={'title-' + item.id}>{item.name}</h2>
                  <p>{item.venue}</p>
                </div>
                <div className="schedule">
                  <time dateTime={item.startsAt}>
                    {new Date(item.startsAt).toLocaleDateString(undefined, {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                    <br />
                    {new Date(item.startsAt).toLocaleTimeString(undefined, {
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </time>
                  <p>{item.ticketPrice} / ticket</p>
                </div>
                <Inventory item={item} api={api} refresh={() => refresh((n) => n + 1)} />
                <div className="row-actions" role="group" aria-label={'Actions for ' + item.name}>
                  <button id={'edit-' + item.id} onClick={() => setEditing(item)}>
                    Edit
                  </button>
                  <button
                    className="destructive"
                    disabled={action.pending}
                    onClick={() => {
                      if (window.confirm('Delete ' + item.name + '?'))
                        void action.run(async () => {
                          await api('events/' + item.id, 'DELETE');
                          restore.current = 'new-event';
                          refresh((n) => n + 1);
                        }, 'Event deleted.');
                    }}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
