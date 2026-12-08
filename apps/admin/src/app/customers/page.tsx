'use client';

import { formatINR } from '@platform/shared';
import { Table } from '../../components/shell';
import { useData } from '../../lib/client';

export default function Customers() {
  const { data, error } = useData<{ id: string; name: string | null; email: string | null; joined: string; orders: number; spent: number }[]>('/admin/customers');
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">Customers</h1>
      {error && <p className="text-red-700">{error}</p>}
      <Table head={['Name', 'Email', 'Joined', 'Orders', 'Spent']} rows={(data ?? []).map((c) => [c.name, c.email, new Date(c.joined).toLocaleDateString('en-IN'), c.orders, formatINR(c.spent)])} />
    </div>
  );
}
