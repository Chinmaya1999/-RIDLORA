'use client';

import { GARMENT_COLOURS, formatINR } from '@platform/shared';
import type { OrderStatus, OrderView } from '@platform/types';
import { Button, buttonStyles } from '@platform/ui';
import Link from 'next/link';
import { type FormEvent, useEffect, useState } from 'react';
import { api } from '../lib/client';
import { PageLabel } from './atelier';

export const statusLabel = (s: OrderStatus) => s.split('_').map((w) => w[0] + w.slice(1).toLowerCase()).join(' ');

export function OrderCard({ order }: { order: OrderView }) {
  const flow: OrderStatus[] = order.items.some((i) => i.designId)
    ? ['PAYMENT_CONFIRMED', 'ARTWORK_REVIEW', 'ARTWORK_APPROVED', 'PRODUCTION', 'QUALITY_CHECK', 'PACKED', 'SHIPPED', 'DELIVERED']
    : ['PAYMENT_CONFIRMED', 'PACKED', 'SHIPPED', 'DELIVERED'];
  const reached = new Set(order.history.map((h) => h.status));
  const name = (s: OrderStatus) => (s === 'PAYMENT_CONFIRMED' ? 'Confirmed' : statusLabel(s));
  return (
    <article className="stitched bg-raised p-6">
      <div className="flex flex-wrap justify-between gap-2">
        <h2 className="font-medium">Order {order.number}</h2>
        <p className="text-sm">{name(order.status)}</p>
      </div>
      <p className="text-xs text-muted">{new Date(order.placedAt).toLocaleString('en-IN')} · {order.paymentMethod === 'COD' ? 'Cash on delivery' : order.paid ? 'Paid online' : 'Online payment pending'}</p>
      <ol className="mt-6 flex flex-col gap-3 sm:flex-row sm:gap-0" aria-label="Progress">
        {flow.map((s, i) => (
          <li key={s} className="relative flex flex-1 items-center gap-3 sm:flex-col sm:gap-2">
            {i > 0 && <span aria-hidden className={`absolute top-2 right-1/2 left-[-50%] hidden border-t-2 sm:block ${reached.has(s) ? 'border-accent' : 'border-dashed border-line'}`} />}
            <span aria-hidden data-done={reached.has(s) ? '' : undefined} className="knot relative shrink-0" />
            <span className={`text-[11px] sm:text-center sm:text-[10px] ${reached.has(s) ? '' : 'text-muted'}`}>{name(s)}</span>
          </li>
        ))}
      </ol>
      <ul className="mt-5 space-y-1 text-sm">
        {order.items.map((i) => (
          <li key={i.id} className="flex justify-between gap-4">
            <span>{i.quantity} × {i.name} ({GARMENT_COLOURS[i.colour].name}, {i.size}){i.designId && ' · custom'}</span>
            <span>{formatINR(i.total)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 flex justify-between border-t border-line pt-3"><span>Total</span><span>{formatINR(order.total)}</span></p>
      <p className="mt-3 text-sm text-muted">Delivering to {order.address.fullName}, {order.address.line1}, {order.address.city} {order.address.pinCode}</p>
      {order.tracking && <p className="mt-2 text-sm">Shipped with {order.tracking.courier}, tracking number <b>{order.tracking.awb}</b></p>}
    </article>
  );
}

export function Confirmation({ number }: { number: string }) {
  const [order, setOrder] = useState<OrderView>();
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    const saved = JSON.parse(sessionStorage.getItem('rm-order') ?? 'null') as { number: string; email: string } | null;
    const email = saved?.number === number ? saved.email : '';
    api<OrderView>(`/orders/track?number=${encodeURIComponent(number)}&email=${encodeURIComponent(email)}`).then(setOrder).catch(() => setMissing(true));
  }, [number]);
  if (missing) return <p className="px-4 py-24 text-center">To see this order, use <Link href="/track" className="underline">Track order</Link>.</p>;
  if (!order) return <p className="py-24 text-center text-muted">Loading your order…</p>;
  const placed = !['PENDING_PAYMENT', 'PAYMENT_FAILED', 'CANCELLED'].includes(order.status);
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <PageLabel title={placed ? 'Thank you for your order' : 'Order awaiting payment'} note={order.number} />
      <p className="mt-3 mb-8 text-muted">Keep your order number <b>{order.number}</b>. You can track it with your email address.</p>
      <OrderCard order={order} />
      <Link href="/" className={`${buttonStyles({ variant: 'outline' })} mt-8`}>Continue shopping</Link>
    </div>
  );
}

export function TrackForm() {
  const [order, setOrder] = useState<OrderView>();
  const [error, setError] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setError('');
    try {
      setOrder(await api<OrderView>(`/orders/track?number=${encodeURIComponent(String(f.get('number')))}&email=${encodeURIComponent(String(f.get('email')))}`));
    } catch (err) {
      setOrder(undefined);
      setError((err as Error).message);
    }
  }
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <PageLabel title="Track your order" note="Follow the thread" />
      <form onSubmit={submit} className="mt-8 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <input name="number" required placeholder="Order number" aria-label="Order number" className="field" />
        <input name="email" type="email" required placeholder="Email used" aria-label="Email" className="field" />
        <Button type="submit" className="h-12">Track</Button>
      </form>
      <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>
      {order && <div className="mt-6"><OrderCard order={order} /></div>}
    </div>
  );
}
