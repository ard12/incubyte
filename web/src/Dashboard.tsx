import { useMemo, useState } from 'react';
import { bookingApi, dateFormat, useRemote, type Api, type BookingEvent } from './service.ts';
import { ManageEvents } from './ManageEvents.tsx';

function Calendar({api}:{api:Api}) {
  const {data:events,error} = useRemote<BookingEvent[]>(api,'events');
  return <>
    <h1>Upcoming events</h1>
    {error ? <p role="alert">{error}</p> : !events ? <p role="status">Loading events…</p> :
      !events.length ? <p>No upcoming events.</p> :
      <ul className="records">{events.map(event=><li key={event.id}>
        <div className="eyebrow">{event.category}</div><h2>{event.name}</h2><p>{event.venue}</p>
        <time dateTime={event.startsAt}>{dateFormat.format(new Date(event.startsAt))}</time>
        <p>Ticket price {event.ticketPrice}</p><p>{event.seatsAvailable ? 'Seats available: '+event.seatsAvailable : 'Sold out'}</p>
      </li>)}</ul>}
  </>;
}

export function Dashboard({token,onExpired}:{token:string;onExpired:()=>void}) {
  const api = useMemo(()=>bookingApi(token,onExpired),[token,onExpired]);
  const {data:user,error} = useRemote<{role:string}>(api,'auth/me');
  const [view,setView] = useState('calendar');
  return <main className="booking-page"><section className="booking-sheet">
    <header className="toolbar"><div className="brand"><span aria-hidden="true">↗</span>Event Ticket Booking</div>
      <nav aria-label="Booking navigation">
        <button aria-current={view==='calendar'?'page':undefined} onClick={()=>setView('calendar')}>Events</button>
        {user?.role==='admin' && <button aria-current={view==='admin'?'page':undefined} onClick={()=>setView('admin')}>Manage events</button>}
      </nav></header>
    <div className="sheet-body">
      {error && <p role="alert">{error}</p>}
      {view==='admin' && user?.role==='admin' ? <ManageEvents api={api}/> : <Calendar api={api}/>}
    </div></section></main>;
}
