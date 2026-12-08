'use client';

import { GARMENT_COLOURS, canTransition, formatINR } from '@platform/shared';
import { ORDER_STATUSES, type ColourCode, type OrderStatus } from '@platform/types';
import { Button } from '@platform/ui';
import { useParams } from 'next/navigation';
import { Table } from '../../../components/shell';
import { api, run, useData } from '../../../lib/client';

interface Order {
  id: string; number: string; status: OrderStatus; placedAt: string; email: string; phone: string; paymentMethod: string; hasCustomItems: boolean; customerNote: string | null;
  subtotal: number; discountTotal: number; shippingTotal: number; taxTotal: number; grandTotal: number;
  shippingAddress: { fullName: string; line1: string; line2: string | null; city: string; state: string; pinCode: string };
  items: { id: string; productName: string; skuCode: string; colour: ColourCode; size: string; quantity: number; unitPrice: number; customCharge: number; taxRateBps: number; tax: number; lineTotal: number; brand: { name: string }; designSnapshot: unknown; design: null | { id: string; reviewStatus: string; files: { kind: string; url: string; width: number; height: number }[] } }[];
  history: { id: string; to: string; note: string | null; createdAt: string }[];
  payments: { status: string; providerPaymentId: string | null }[];
  shipments: { courier: string | null; awbCode: string | null }[];
}

const NOT_MANUAL: OrderStatus[] = ['PAYMENT_CONFIRMED', 'PAYMENT_FAILED', 'REFUNDED'];

function download(name: string, data: unknown) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  link.download = name;
  link.click();
}

export default function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: o, error, reload } = useData<Order>(`/admin/orders/${id}`);
  if (error) return <p className="text-red-700">{error}</p>;
  if (!o) return <p className="text-muted">Loading…</p>;
  const next = ORDER_STATUSES.filter((s) => !NOT_MANUAL.includes(s) && canTransition(o.status, s, { hasCustomItems: o.hasCustomItems }));
  const paid = o.payments.some((p) => p.status === 'CAPTURED');

  const move = (status: OrderStatus) => {
    let extra = {};
    if (status === 'SHIPPED') {
      const courier = prompt('Courier name');
      const awb = courier && prompt('Tracking (AWB) number');
      if (!courier || !awb) return;
      extra = { courier, awb };
    } else if (!confirm(`Move this order to ${status.replaceAll('_', ' ')}?`)) return;
    void run(() => api(`/admin/orders/${id}/status`, { body: { status, ...extra } }), reload);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Order {o.number}</h1>
          <p className="text-sm text-muted">{new Date(o.placedAt).toLocaleString('en-IN')} · {o.status.replaceAll('_', ' ')} · {o.paymentMethod} · {paid ? 'paid' : 'unpaid'}</p>
        </div>
        <Button variant="outline" onClick={() => window.print()} className="print:hidden">Print invoice summary</Button>
      </div>

      <div className="flex flex-wrap gap-2 print:hidden">
        {next.map((s) => <Button key={s} variant={s === 'CANCELLED' ? 'outline' : 'primary'} onClick={() => move(s)}>{s.replaceAll('_', ' ')}</Button>)}
        {o.status === 'REFUND_PROCESSING' && paid && (
          <Button onClick={() => {
            const reason = prompt('Refund reason');
            if (!reason) return;
            const manualConfirmed = o.paymentMethod === 'COD' ? confirm('Confirm you have already returned the money to the customer yourself.') : undefined;
            void run(() => api(`/admin/orders/${id}/refund`, { body: { reason, manualConfirmed } }), reload);
          }}>Refund {formatINR(o.grandTotal)}</Button>
        )}
      </div>

      <section className="border border-line bg-raised p-4 text-sm">
        <h2 className="font-medium">Customer</h2>
        <p>{o.shippingAddress.fullName} · {o.email} · {o.phone}</p>
        <p>{[o.shippingAddress.line1, o.shippingAddress.line2, o.shippingAddress.city, o.shippingAddress.state, o.shippingAddress.pinCode].filter(Boolean).join(', ')}</p>
        {o.customerNote && <p className="mt-2">Note: {o.customerNote}</p>}
        {o.shipments.map((s) => <p key={s.awbCode} className="mt-2">Shipped: {s.courier} {s.awbCode}</p>)}
      </section>

      <Table
        head={['Brand', 'Item', 'SKU', 'Qty', 'Unit', 'Print', 'GST', 'Total']}
        rows={o.items.map((i) => [i.brand.name, `${i.productName} · ${GARMENT_COLOURS[i.colour].name} · ${i.size}`, i.skuCode, i.quantity, formatINR(i.unitPrice), formatINR(i.customCharge), `${i.taxRateBps / 100}% (${formatINR(i.tax)})`, formatINR(i.lineTotal)])}
      />
      <p className="text-right text-sm">Subtotal {formatINR(o.subtotal)} · Discount {formatINR(o.discountTotal)} · Delivery {formatINR(o.shippingTotal)} · GST included {formatINR(o.taxTotal)}<br /><b>Total {formatINR(o.grandTotal)}</b></p>
      <p className="hidden text-xs print:block">Order summary only. Add your business name, address, GSTIN and HSN codes before using it as a tax invoice.</p>

      {o.items.filter((i) => i.design).map((i) => (
        <section key={i.id} className="border border-line bg-raised p-4 text-sm print:hidden">
          <h2 className="font-medium">Artwork for {i.productName} ({GARMENT_COLOURS[i.colour].name}, {i.size}) · {i.design!.reviewStatus}</h2>
          <div className="mt-3 flex flex-wrap gap-4">
            {i.design!.files.map((f) => (
              <figure key={f.url} className="w-40">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.url} alt={f.kind} className="h-40 w-40 border border-line bg-[#888] object-contain" />
                <figcaption className="mt-1 text-xs">{f.kind.replaceAll('_', ' ')} · {f.width}×{f.height}</figcaption>
                <a href={f.url} download={`${o.number}-${f.kind.toLowerCase()}`} className="text-xs underline">Download</a>
              </figure>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => download(`${o.number}-design.json`, { order: o.number, garment: i.productName, sku: i.skuCode, colour: i.colour, size: i.size, quantity: i.quantity, customerNote: o.customerNote, design: i.designSnapshot })}>Download design + job sheet</Button>
            <Button onClick={() => run(() => api(`/admin/designs/${i.design!.id}/review`, { body: { approve: true } }), reload)}>Approve artwork</Button>
            <Button variant="outline" onClick={() => { const note = prompt('Why is it rejected?'); if (note) void run(() => api(`/admin/designs/${i.design!.id}/review`, { body: { approve: false, note } }), reload); }}>Reject</Button>
          </div>
        </section>
      ))}

      <section className="text-sm print:hidden">
        <h2 className="mb-2 font-medium">History</h2>
        <ul>{o.history.map((h) => <li key={h.id}>{new Date(h.createdAt).toLocaleString('en-IN')} — {h.to.replaceAll('_', ' ')}{h.note && `: ${h.note}`}</li>)}</ul>
      </section>
    </div>
  );
}
