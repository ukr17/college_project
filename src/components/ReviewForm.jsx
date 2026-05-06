import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

export function ReviewForm({ booking, onClose, onSubmit, submitting, error }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  useEffect(() => {
    if (booking) {
      setRating(5);
      setComment('');
    }
  }, [booking]);

  if (!booking) return null;

  async function handleSubmit(event) {
    event.preventDefault();
    await onSubmit({ booking_id: booking.id, rating, comment });
  }

  return (
    <div className="modalBackdrop">
      <div className="modal reviewModal">
        <button className="closeBtn" type="button" onClick={onClose} aria-label="Close review form"><X /></button>
        <h3>Leave review for {booking.service_name}</h3>
        <p>{booking.booking_date} at {booking.booking_time}</p>
        <form onSubmit={handleSubmit} className="reviewForm">
          <label>
            Rating
            <select value={rating} onChange={(e) => setRating(Number(e.target.value))}>
              {[5, 4, 3, 2, 1].map((value) => (
                <option key={value} value={value}>{value} star{value > 1 ? 's' : ''}</option>
              ))}
            </select>
          </label>
          <label>
            Comment
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Tell us what went well or how we can improve."
              maxLength={500}
            />
          </label>
          {error && <p className="errorText">{error}</p>}
          <button className="primaryBtn full" type="submit" disabled={submitting}>
            {submitting ? 'Submitting review...' : 'Submit review'}
          </button>
        </form>
      </div>
    </div>
  );
}
