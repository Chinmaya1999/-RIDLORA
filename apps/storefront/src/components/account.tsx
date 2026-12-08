'use client';

import { GARMENT_COLOURS } from '@platform/shared';
import type { ColourCode, OrderView, SizeCode } from '@platform/types';
import { Button, buttonStyles } from '@platform/ui';
import Link from 'next/link';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { api } from '../lib/client';
import { PageLabel } from './atelier';
import { OrderCard } from './orders';

interface User { email: string; name: string | null }
interface Design { id: string; name: string; brand: string; slug: string; colour: ColourCode; size: SizeCode; preview: string | null }

export function Account() {
  const [user, setUser] = useState<User | null>();
  const [orders, setOrders] = useState<OrderView[]>([]);
  const [designs, setDesigns] = useState<Design[]>([]);
  const [register, setRegister] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'orders' | 'designs' | 'profile'>('orders');

  const load = useCallback(async () => {
    const { user: me } = await api<{ user: User | null }>('/auth/me');
    setUser(me);
    if (!me) return;
    setOrders(await api<OrderView[]>('/account/orders'));
    setDesigns(await api<Design[]>('/account/designs'));
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request resolves
    load().catch(() => setUser(null));
  }, [load]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    try {
      await api(register ? '/auth/register' : '/auth/login', { body: Object.fromEntries(new FormData(e.currentTarget)) });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function act(number: string, action: 'cancel' | 'return') {
    const reason = prompt(`Why do you want to ${action} this order?`);
    if (!reason) return;
    try {
      await api(`/account/orders/${number}/${action}`, { body: { reason } });
      await load();
    } catch (err) {
      alert((err as Error).message);
    }
  }

  if (user === undefined) return <p className="py-24 text-center text-muted">Loading…</p>;

  if (!user) {
    return (
      <div className="mx-auto max-w-sm px-4 py-16">
        <PageLabel title={register ? 'Create account' : 'Sign in'} note="Your fitting room" />
        <form onSubmit={submit} className="mt-8 space-y-3">
          {register && <input name="name" required placeholder="Name" aria-label="Name" autoComplete="name" className="field" />}
          <input name="email" type="email" required placeholder="Email" aria-label="Email" autoComplete="email" className="field" />
          <input name="password" type="password" required minLength={8} placeholder="Password (8+ characters)" aria-label="Password" autoComplete={register ? 'new-password' : 'current-password'} className="field" />
          <p role="alert" className="min-h-5 text-sm text-red-700">{error}</p>
          <Button type="submit" size="lg" className="w-full">{register ? 'Create account' : 'Sign in'}</Button>
        </form>
        <button type="button" onClick={() => { setRegister(!register); setError(''); }} className="mt-5 text-sm underline">
          {register ? 'I already have an account' : 'New here? Create an account'}
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <PageLabel title={`Hello, ${user.name}`} note="Your fitting room" />
      <div className="mt-8 flex gap-6 border-b border-line text-xs uppercase tracking-widest">
        {(['orders', 'designs', 'profile'] as const).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} aria-pressed={tab === t} className="pb-3 aria-pressed:border-b-2 aria-pressed:border-ink">{t === 'designs' ? 'My designs' : t}</button>
        ))}
      </div>
      <div className="mt-8 space-y-5">
        {tab === 'orders' && (orders.length === 0 ? <p className="text-muted">No orders yet.</p> : orders.map((o) => (
          <div key={o.number}>
            <OrderCard order={o} />
            <div className="mt-2 flex gap-4 text-xs">
              {['PENDING_PAYMENT', 'PAYMENT_CONFIRMED', 'ARTWORK_REVIEW'].includes(o.status) && <button type="button" className="underline" onClick={() => act(o.number, 'cancel')}>Cancel order</button>}
              {o.status === 'DELIVERED' && <button type="button" className="underline" onClick={() => act(o.number, 'return')}>Request return</button>}
              {o.status === 'DELIVERED' && <Link href="/account/review" className="underline">Write a review</Link>}
            </div>
          </div>
        )))}
        {tab === 'designs' && (designs.length === 0 ? <p className="text-muted">No saved designs. <Link href="/design" className="underline">Create one</Link>.</p> : (
          <ul className="grid grid-cols-2 gap-4 md:grid-cols-3">
            {designs.map((d) => (
              <li key={d.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {d.preview && <img src={d.preview} alt="" className="aspect-[4/5] w-full object-cover" />}
                <p className="mt-2 text-sm">{d.name}<br /><span className="text-muted">{GARMENT_COLOURS[d.colour].name} · {d.size}</span></p>
                <Link href={`/design?edit=${d.id}`} className={`${buttonStyles({ variant: 'outline' })} mt-2 w-full`}>Edit and reorder</Link>
              </li>
            ))}
          </ul>
        ))}
        {tab === 'profile' && (
          <div className="space-y-3 text-sm">
            <p>Name: {user.name}</p>
            <p>Email: {user.email}</p>
            <Button variant="outline" onClick={async () => { await api('/auth/logout', { method: 'POST' }); setUser(null); }}>Sign out</Button>
          </div>
        )}
      </div>
    </div>
  );
}
