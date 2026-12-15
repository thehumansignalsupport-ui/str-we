"use client";

import { useActionState, useState } from "react";
import { submitReview, type ReviewState } from "./actions";

export function ReviewForm({ order, token, itemId, title }: { order: string; token: string; itemId: number; title: string }) {
  const [state, action, pending] = useActionState<ReviewState, FormData>(submitReview, { ok: false });
  const [rating, setRating] = useState(0);
  const [open, setOpen] = useState(false);

  if (state.ok) return <p className="mt-4 text-sm text-accent" role="status">Thank you — your review of “{title}” has been published.</p>;
  if (!open) return <button onClick={() => setOpen(true)} className="link-quiet mt-4">Write a review</button>;

  return (
    <form action={action} className="mt-5 space-y-4 border-t border-line pt-5">
      <input type="hidden" name="order" value={order} />
      <input type="hidden" name="t" value={token} />
      <input type="hidden" name="item" value={itemId} />
      <input type="hidden" name="rating" value={rating} />
      <fieldset>
        <legend className="label">Your rating</legend>
        <div className="flex gap-1" role="radiogroup" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <button type="button" key={n} role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => setRating(n)} className="p-1 text-accent">
              <svg width="26" height="26" viewBox="0 0 20 20" fill={n <= rating ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.1"><path d="M10 2.5l2.3 4.9 5.2.7-3.8 3.7.9 5.3L10 14.6l-4.6 2.5.9-5.3L2.5 8.1l5.2-.7z" /></svg>
            </button>
          ))}
        </div>
      </fieldset>
      <div>
        <label className="label" htmlFor={`rn-${itemId}`}>Display name</label>
        <input id={`rn-${itemId}`} name="name" className="field" maxLength={40} required placeholder="e.g. Sam R." />
      </div>
      <div>
        <label className="label" htmlFor={`rb-${itemId}`}>Your review (optional)</label>
        <textarea id={`rb-${itemId}`} name="body" rows={4} className="field" maxLength={2000} />
      </div>
      {state.message && <p role="alert" className="text-sm text-[#8a3b2e]">{state.message}</p>}
      <button className="btn btn-primary btn-sm" disabled={pending}>{pending ? "Submitting…" : "Submit review"}</button>
    </form>
  );
}
