'use client';

import { formatINR } from '@platform/shared';
import { ORDER_STATUSES } from '@platform/types';
import Link from 'next/link';
import { useState } from 'react';
import { Table } from '../../components/shell';
import { useData } from '../../lib/client';

interface Row { id: string; number: string; placedAt: string; status: string; total: number; email: string; method: string; paid: boolean; custom: boolean }

export default function Orders() {
  const [status, setStatus] = useState('');
  const [brand, setBrand] = useState('');
  const [payment, setPayment] = useState('');
  const [from, setFrom] = useState('');
  const query = new URLSearchParams(Object.entries({ status, brand }).filter(([, v]) => v));
  const { data, error } = useData<Row[]>(`/admin/orders?${query}`);
  const rows = (data ?? []).filter((o) => (!payment || (payment === 'paid') === o.paid) && (!from || o.placedAt >= from));
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">Orders</h1>
      <div className="flex flex-wrap gap-2">
        <select className="input" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status"><option value="">All statuses</option>{ORDER_STATUSES.map((s) => <option key={s} value={s}>{s.replaceAll('_', ' ')}</option>)}</select>
        <select className="input" value={brand} onChange={(e) => setBrand(e.target.value)} aria-label="Brand"><option value="">Both brands</option><option value="men">RIDLORA</option><option value="women">MORVIKAFASHION</option></select>
        <select className="input" value={payment} onChange={(e) => setPayment(e.target.value)} aria-label="Payment"><option value="">Any payment</option><option value="paid">Paid</option><option value="unpaid">Not yet paid</option></select>
        <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
      </div>
      {error && <p className="text-red-700">{error}</p>}
      <Table
        head={['Order', 'Placed', 'Customer', 'Status', 'Payment', 'Total']}
        rows={rows.map((o) => [
          <Link key="n" href={`/orders/${o.id}`} className="underline">{o.number}</Link>,
          new Date(o.placedAt).toLocaleDateString('en-IN'),
          o.email,
          <span key="s">{o.status.replaceAll('_', ' ')}{o.custom && ' · custom'}</span>,
          `${o.method} · ${o.paid ? 'paid' : 'unpaid'}`,
          formatINR(o.total),
        ])}
        empty="No orders match."
      />
    </div>
  );
}
