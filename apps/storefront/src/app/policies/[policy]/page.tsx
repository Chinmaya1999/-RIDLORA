import { SHIPPING, formatINR } from '@platform/shared';
import { PageLabel } from '../../../components/atelier';
import { notFound } from 'next/navigation';

const POLICIES: Record<string, { title: string; points: string[] }> = {
  shipping: { title: 'Delivery', points: [`Delivery is free on orders above ${formatINR(SHIPPING.freeFrom)}; otherwise ${formatINR(SHIPPING.fee)}.`, 'We deliver within India.', 'Custom pieces ship after artwork approval and production.', 'Delivery timelines: to be confirmed.'] },
  returns: { title: 'Returns and cancellations', points: ['You can cancel from your account before production begins.', 'Return window: to be confirmed.', 'Rules for custom-printed items: to be confirmed.', 'Refund timing: to be confirmed.'] },
  privacy: { title: 'Privacy', points: ['We collect your contact, address and order details to fulfil orders.', 'Artwork you upload is used to produce your order.', 'Passwords are stored only as secure hashes.', 'Full policy and grievance contact: to be confirmed.'] },
  terms: { title: 'Terms', points: ['You must own, or have permission to use, any artwork you upload.', 'We may reject artwork that is unlawful or infringes others’ rights.', 'Previews are computer-generated; colours and placement may vary slightly.', 'Business name, address and GSTIN: to be confirmed.'] },
};

export default async function PolicyPage({ params }: { params: Promise<{ policy: string }> }) {
  const policy = POLICIES[(await params).policy];
  if (!policy) notFound();
  return (
    <article className="mx-auto max-w-2xl px-4 py-16">
      <PageLabel title={policy.title} note="The care label" />
      <p className="mt-4 border-l-4 border-amber-500 pl-4 text-sm">Draft. This must be completed and reviewed before the shop takes real orders.</p>
      <ul className="stitched mt-8 list-disc space-y-3 bg-raised py-8 pr-8 pl-10">{policy.points.map((p) => <li key={p}>{p}</li>)}</ul>
    </article>
  );
}
