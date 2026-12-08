'use client';

import { formatINR } from '@platform/shared';
import { Button } from '@platform/ui';
import { type FormEvent } from 'react';
import { Table } from '../../components/shell';
import { api, run, useData } from '../../lib/client';

interface Coupon { id: string; code: string; type: string; value: number; minSubtotal: number; usedCount: number; usageLimit: number | null; active: boolean }
interface Review { id: string; rating: number; body: string | null; status: string; product: { name: string } }

export default function Marketing() {
  const coupons = useData<Coupon[]>('/admin/coupons');
  const reviews = useData<Review[]>('/admin/reviews');
  const subscribers = useData<{ id: string; email: string; consentedAt: string }[]>('/admin/subscribers');

  function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const type = String(f.get('type'));
    // Percentages are stored in basis points and rupee amounts in paise; both are ×100.
    void run(() => api('/admin/coupons', {
      body: {
        code: String(f.get('code')).toUpperCase(), type, value: Math.round(Number(f.get('value') || 0) * 100),
        minSubtotal: Math.round(Number(f.get('min') || 0) * 100), usageLimit: Number(f.get('limit')) || undefined,
      },
    }), async () => { form.reset(); await coupons.reload(); });
  }

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Marketing</h1>
      <section className="space-y-3">
        <h2 className="font-medium">Coupons</h2>
        <form onSubmit={create} className="flex flex-wrap gap-2">
          <input name="code" required placeholder="CODE" aria-label="Code" className="input uppercase" />
          <select name="type" className="input" aria-label="Type"><option value="PERCENT">% off</option><option value="FIXED">₹ off</option><option value="FREE_SHIPPING">Free delivery</option></select>
          <input name="value" type="number" min={0} step="0.01" placeholder="Value" aria-label="Value" className="input w-28" />
          <input name="min" type="number" min={0} placeholder="Min order ₹" aria-label="Minimum order" className="input w-32" />
          <input name="limit" type="number" min={1} placeholder="Total uses" aria-label="Usage limit" className="input w-28" />
          <Button type="submit">Add</Button>
        </form>
        <Table head={['Code', 'Offer', 'Minimum', 'Used', 'Status']} rows={(coupons.data ?? []).map((c) => [
          c.code,
          c.type === 'PERCENT' ? `${c.value / 100}% off` : c.type === 'FIXED' ? `${formatINR(c.value)} off` : 'Free delivery',
          formatINR(c.minSubtotal), `${c.usedCount}${c.usageLimit ? ` / ${c.usageLimit}` : ''}`,
          <button key="t" type="button" className="underline" onClick={() => run(() => api(`/admin/coupons/${c.id}`, { method: 'PATCH', body: { active: !c.active } }), coupons.reload)}>{c.active ? 'Active · disable' : 'Off · enable'}</button>,
        ])} />
      </section>
      <section className="space-y-3">
        <h2 className="font-medium">Reviews</h2>
        <Table head={['Product', 'Rating', 'Review', 'Status', '']} rows={(reviews.data ?? []).map((r) => [
          r.product.name, r.rating, r.body, r.status,
          <span key="a" className="flex gap-3">{(['PUBLISHED', 'REJECTED'] as const).map((status) => <button key={status} type="button" className="underline" onClick={() => run(() => api(`/admin/reviews/${r.id}`, { method: 'PATCH', body: { status } }), reviews.reload)}>{status === 'PUBLISHED' ? 'Publish' : 'Reject'}</button>)}</span>,
        ])} />
      </section>
      <section className="space-y-3">
        <h2 className="font-medium">Newsletter subscribers</h2>
        <Table head={['Email', 'Joined']} rows={(subscribers.data ?? []).map((s) => [s.email, new Date(s.consentedAt).toLocaleDateString('en-IN')])} />
      </section>
    </div>
  );
}
