'use client';

import { Button } from '@platform/ui';
import { type FormEvent, useState } from 'react';
import { api } from '../lib/client';

export function ReviewForm({ products }: { products: { id: string; name: string }[] }) {
  const [message, setMessage] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await api('/reviews', { body: { productId: f.get('productId'), rating: Number(f.get('rating')), body: f.get('body') } });
      setMessage('Thank you. Your review will appear once approved.');
    } catch (err) {
      setMessage((err as Error).message);
    }
  }
  return (
    <form onSubmit={submit} className="mx-auto max-w-md space-y-3 px-4 py-16">
      <h1 className="display text-3xl">Write a review</h1>
      <select name="productId" required className="field" aria-label="Product">{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      <select name="rating" className="field" aria-label="Rating">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} stars</option>)}</select>
      <textarea name="body" required minLength={3} maxLength={1000} rows={5} className="field !h-auto py-3" aria-label="Your review" placeholder="Your review" />
      <Button type="submit">Submit</Button>
      <p role="status" className="text-sm">{message}</p>
    </form>
  );
}
