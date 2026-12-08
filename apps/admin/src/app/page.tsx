'use client';

import { GARMENT_COLOURS, formatINR } from '@platform/shared';
import type { ColourCode } from '@platform/types';
import { Table } from '../components/shell';
import { useData } from '../lib/client';

interface Row { label: string; units: number; revenue: number }
interface Summary {
  revenue: number; orders: number; pending: number; delivered: number; custom: number; customers: number; subscribers: number;
  daily: { day: string; revenue: number }[]; byBrand: Row[]; byProduct: Row[]; byColour: Row[]; bySize: Row[];
  lowStock: { sku: string; product: string; colour: ColourCode; size: string; available: number }[];
}

function Report({ title, rows, name = (l: string) => l }: { title: string; rows: Row[]; name?: (label: string) => string }) {
  return (
    <section>
      <h2 className="mb-2 font-medium">{title}</h2>
      <Table head={['', 'Units', 'Revenue']} rows={rows.map((r) => [name(r.label), r.units, formatINR(r.revenue)])} empty="No sales yet." />
    </section>
  );
}

export default function Overview() {
  const { data, error } = useData<Summary>('/admin/summary');
  if (error) return <p className="text-red-700">{error}</p>;
  if (!data) return <p className="text-muted">Loading…</p>;
  const peak = Math.max(1, ...data.daily.map((d) => d.revenue));
  const tiles = [['Revenue', formatINR(data.revenue)], ['Orders', data.orders], ['Open orders', data.pending], ['Delivered', data.delivered], ['Custom orders', data.custom], ['Customers', data.customers], ['Subscribers', data.subscribers]];
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Overview</h1>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(([label, value]) => <div key={label} className="border border-line bg-raised p-4"><dt className="text-xs text-muted">{label}</dt><dd className="mt-1 text-xl font-semibold">{value}</dd></div>)}
      </dl>
      <section>
        <h2 className="mb-2 font-medium">Revenue, last 30 days</h2>
        <div className="flex h-40 items-end gap-1 border border-line bg-raised p-3">
          {data.daily.map((d) => <div key={d.day} title={`${d.day}: ${formatINR(d.revenue)}`} className="flex-1 bg-[#263c32]" style={{ height: `${Math.max(1, (d.revenue / peak) * 100)}%` }} />)}
        </div>
        <p className="mt-1 flex justify-between text-xs text-muted"><span>{data.daily[0]?.day}</span><span>Peak day {formatINR(peak > 1 ? peak : 0)}</span><span>{data.daily.at(-1)?.day}</span></p>
      </section>
      <div className="grid gap-6 xl:grid-cols-2">
        <Report title="By brand" rows={data.byBrand} />
        <Report title="Top products" rows={data.byProduct} />
        <Report title="By colour" rows={data.byColour} name={(c) => GARMENT_COLOURS[c as ColourCode].name} />
        <Report title="By size" rows={data.bySize} />
      </div>
      <section>
        <h2 className="mb-2 font-medium">Low stock</h2>
        <Table head={['SKU', 'Product', 'Colour', 'Size', 'Available']} rows={data.lowStock.map((s) => [s.sku, s.product, GARMENT_COLOURS[s.colour].name, s.size, s.available])} empty="Stock levels are healthy." />
      </section>
    </div>
  );
}
