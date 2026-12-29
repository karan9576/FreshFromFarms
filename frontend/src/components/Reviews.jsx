import React from 'react';
import Link from 'next/link';
import { BadgeCheck, Star } from 'lucide-react';

const day = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });

const FIVE = [1, 2, 3, 4, 5];

// Two rows of stars: the filled row is cut at the rating, so 4.5 shows four and a half.
export function Stars({ value }) {
  return (
    <span className="rv-stars" role="img" aria-label={`${value} out of 5 stars`}>
      <span>{FIVE.map((n) => <Star key={n} size={16} aria-hidden="true" />)}</span>
      <span className="is-on" style={{ width: `${value * 20}%` }}>{FIVE.map((n) => <Star key={n} size={16} aria-hidden="true" />)}</span>
    </span>
  );
}

// Approved reviews on the product page. `data` is null when they could not be loaded.
export default function Reviews({ data }) {
  return (
    <section className="rv" id="reviews">
      <h2>Customer reviews</h2>
      {data?.count > 0 ? (
        <>
          <p className="rv-sum"><strong>{data.average}</strong> <Stars value={data.average} /> from {data.count} {data.count === 1 ? 'review' : 'reviews'}</p>
          <ul>
            {data.list.map((r, i) => (
              <li key={i}>
                <Stars value={r.rating} />
                <p>{r.text}</p>
                <small><strong>{r.name}</strong> <BadgeCheck size={14} aria-hidden="true" /> Bought from us · <time dateTime={r.date}>{day(r.date)}</time></small>
              </li>
            ))}
          </ul>
        </>
      ) : data && <p>No reviews yet.</p>}
      <p className="rv-note">Reviews come only from customers who ordered on this website and received their order. To write one, open <Link href="/my-orders" prefetch={false}>Track orders</Link>.</p>
    </section>
  );
}
