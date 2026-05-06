import { Clock, CalendarCheck, ShieldCheck } from 'lucide-react';
import { StatusPill } from './StatusPill';

export function WorkerSchedule({ bookings, available, onToggleAvailability, toggleLoading }) {
  const upcoming = bookings.filter((booking) => booking.status !== 'Completed');

  return (
    <section className="panel schedulePanel">
      <div className="scheduleHeader">
        <div>
          <span>Worker schedule</span>
          <h2>Your upcoming jobs</h2>
          <p>Review assignments and control your availability status.</p>
        </div>
        <button className="smallBtn" type="button" onClick={() => onToggleAvailability(!available)} disabled={toggleLoading}>
          {available ? 'Set unavailable' : 'Set available'}
        </button>
      </div>
      <div className="scheduleMeta">
        <div><ShieldCheck size={18} /> Availability: <strong>{available ? 'Available' : 'Unavailable'}</strong></div>
        <div><Clock size={18} /> {upcoming.length} upcoming job{upcoming.length === 1 ? '' : 's'}</div>
      </div>
      {upcoming.length ? (
        <div className="scheduleList">
          {upcoming.map((booking) => (
            <article key={booking.id} className="scheduleItem">
              <div>
                <h3>{booking.service_name}</h3>
                <p>{booking.booking_date} · {booking.booking_time} · {booking.duration}h</p>
                <p>{booking.address}</p>
              </div>
              <div className="scheduleItemMeta">
                <StatusPill status={booking.status} />
                <span>{booking.customer_name}</span>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="formMessage">No upcoming assignments. Update availability if you want new work.</p>
      )}
    </section>
  );
}
