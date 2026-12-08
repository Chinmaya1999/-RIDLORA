'use client';

import { GARMENT_COLOURS, formatINR } from '@platform/shared';
import type { Quote } from '@platform/types';
import { Button, buttonStyles } from '@platform/ui';
import { PageLabel } from './atelier';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { api } from '../lib/client';
import { mockup } from '../lib/media';
import { lineKey, toRequest, useReady, useShop } from '../lib/store';

const STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'];

/** Server-priced totals for the current bag. */
function useQuote(coupon: string) {
  const items = useShop((s) => s.items);
  const [state, setState] = useState<{ quote?: Quote; error?: string }>({});
  const signature = JSON.stringify(items.map(toRequest));
  useEffect(() => {
    const request = JSON.parse(signature) as unknown[];
    let stale = false;
    if (!request.length) return;
    api<Quote>('/checkout/quote', { body: { items: request, couponCode: coupon || undefined } })
      .then((quote) => !stale && setState({ quote }))
      .catch((e: Error) => !stale && setState({ error: e.message }));
    return () => { stale = true; };
  }, [signature, coupon]);
  return state;
}

function Summary({ quote, error, editable }: { quote?: Quote; error?: string; editable?: boolean }) {
  const { items, remove, setQuantity } = useShop();
  return (
    <div className="tag-shadow">
    <div className="receipt">
      <p className="thread border-t-0 border-b-2 border-dashed border-b-line pb-3 text-center text-[10px] tracking-[0.4em] uppercase">RIDLORA · MORVIKA</p>
      <ul className="divide-y divide-line">
        {items.map((i, index) => {
          const line = quote?.lines.length === items.length ? quote.lines[index] : undefined;
          return (
            <li key={lineKey(i)} className="flex gap-3 py-4 sm:gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={i.preview ?? i.photo ?? mockup(i.brand, i.garment, i.colour)} alt="" className="h-24 w-[76px] shrink-0 bg-line object-cover sm:h-28 sm:w-[90px]" />
              <div className="min-w-0 flex-1 text-sm">
                <p>{i.name}{i.designId && ' · Custom print'}</p>
                <p className="text-muted">{GARMENT_COLOURS[i.colour].name} · {i.size} · Qty {i.quantity}</p>
                {line && !line.inStock && <p className="text-red-700">Only {line.available} available</p>}
                {editable && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 sm:gap-3">
                    <button type="button" className="size-8 border border-line" onClick={() => setQuantity(lineKey(i), i.quantity - 1)} aria-label="Decrease quantity">−</button>
                    <span>{i.quantity}</span>
                    <button type="button" className="size-8 border border-line" onClick={() => setQuantity(lineKey(i), i.quantity + 1)} aria-label="Increase quantity">+</button>
                    <button type="button" className="text-xs underline" onClick={() => remove(lineKey(i))}>Remove</button>
                  </div>
                )}
              </div>
              <p className="text-sm">{formatINR(line?.total ?? i.price * i.quantity)}</p>
            </li>
          );
        })}
      </ul>
      {error && <p role="alert" className="py-3 text-sm text-red-700">{error}</p>}
      {quote && (
        <dl className="space-y-2 border-t border-line pt-4 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatINR(quote.subtotal)}</dd></div>
          {quote.discount > 0 && <div className="flex justify-between"><dt>Discount</dt><dd>− {formatINR(quote.discount)}</dd></div>}
          <div className="flex justify-between"><dt>Delivery</dt><dd>{formatINR(quote.shipping)}</dd></div>
          <div className="flex justify-between border-t border-line pt-3 text-lg"><dt>Total</dt><dd>{formatINR(quote.total)}</dd></div>
          <p className="text-xs text-muted">Includes GST of {formatINR(quote.tax)}</p>
        </dl>
      )}
    </div>
    </div>
  );
}

function Empty() {
  return (
    <div className="py-24 text-center">
      <p className="text-muted">Your bag is empty.</p>
      <Link href="/" className={`${buttonStyles()} mt-6`}>Start shopping</Link>
    </div>
  );
}

export function CartPage() {
  const ready = useReady();
  const count = useShop((s) => s.items.length);
  const { quote, error } = useQuote('');
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <PageLabel title="Your bag" note="Packing slip" />
      {!ready ? null : count === 0 ? <Empty /> : (
        <>
          <Summary quote={quote} error={error} editable />
          <Link href="/checkout" className={`${buttonStyles({ size: 'lg' })} mt-8 w-full`}>Proceed to checkout</Link>
        </>
      )}
    </div>
  );
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

const loadRazorpay = () =>
  new Promise<void>((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('The payment window could not load. Check your connection.'));
    document.body.append(script);
  });

interface Placed { number: string; total: number; razorpay?: { keyId: string; orderId: string } }

export function CheckoutPage() {
  const ready = useReady();
  const router = useRouter();
  const { items, clear } = useShop();
  const [code, setCode] = useState('');
  const [coupon, setCoupon] = useState('');
  const { quote, error } = useQuote(coupon);
  const [options, setOptions] = useState<{ razorpay: boolean; cod: boolean }>();
  const [method, setMethod] = useState<'RAZORPAY' | 'COD'>('COD');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const attempt = useRef<{ signature: string; key: string } | null>(null);

  useEffect(() => {
    api<{ razorpay: boolean; cod: boolean }>('/checkout/options').then((o) => {
      setOptions(o);
      setMethod(o.razorpay ? 'RAZORPAY' : 'COD');
    }).catch(() => setProblem('Checkout is unavailable right now.'));
  }, []);

  function done(number: string, email: string) {
    sessionStorage.setItem('rm-order', JSON.stringify({ number, email }));
    clear();
    router.push(`/order/${number}`);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setProblem('');
    const f = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    try {
      const body = {
        items: items.map(toRequest),
        email: f.email!.trim().toLowerCase(),
        paymentMethod: method,
        couponCode: coupon || undefined,
        note: f.note || undefined,
        address: { fullName: f.fullName, phone: f.phone, line1: f.line1, line2: f.line2 || undefined, city: f.city, state: f.state, pinCode: f.pinCode },
      };
      // The same details resubmitted reuse one key, so a double click cannot order twice.
      const signature = JSON.stringify(body);
      if (attempt.current?.signature !== signature) attempt.current = { signature, key: crypto.randomUUID() };
      const placed = await api<Placed>('/orders', { body: { ...body, idempotencyKey: attempt.current.key } });

      if (!placed.razorpay) return done(placed.number, body.email);
      await loadRazorpay();
      new window.Razorpay!({
        key: placed.razorpay.keyId,
        order_id: placed.razorpay.orderId,
        name: 'RIDLORA · MORVIKAFASHION',
        description: `Order ${placed.number}`,
        prefill: { name: f.fullName, email: body.email, contact: f.phone },
        handler: async (r: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          try {
            await api('/payments/razorpay/verify', { body: { orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature } });
            done(placed.number, body.email);
          } catch {
            setProblem(`We could not confirm payment yet. If you were charged, track order ${placed.number} shortly.`);
            setBusy(false);
          }
        },
        modal: { ondismiss: () => { setProblem('Payment was not completed. You can try again.'); setBusy(false); } },
      }).open();
    } catch (e) {
      setProblem((e as Error).message);
      setBusy(false);
    }
  }

  if (!ready) return null;
  if (!items.length) return <Empty />;

  const field = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block text-xs uppercase tracking-widest">
      {label}
      <input name={name} required className="field mt-1 normal-case tracking-normal" {...props} />
    </label>
  );

  return (
    <div className="mx-auto grid max-w-6xl gap-12 px-4 py-12 lg:grid-cols-[1.3fr_1fr]">
      <form onSubmit={submit} className="space-y-4">
        <h1 className="woven inline-block px-8 py-4 text-3xl display !uppercase">Checkout</h1>
        <h2 className="thread mt-6 pt-5 text-sm font-medium">1. Contact</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {field('email', 'Email', { type: 'email', autoComplete: 'email' })}
          {field('phone', 'Mobile number', { inputMode: 'numeric', pattern: '[6-9][0-9]{9}', title: '10-digit mobile number', autoComplete: 'tel-national' })}
        </div>
        <h2 className="thread mt-6 pt-5 text-sm font-medium">2. Delivery address</h2>
        {field('fullName', 'Full name', { autoComplete: 'name', minLength: 2 })}
        {field('line1', 'House, street', { autoComplete: 'address-line1', minLength: 5 })}
        {field('line2', 'Area, landmark (optional)', { required: false, autoComplete: 'address-line2' })}
        <div className="grid gap-3 sm:grid-cols-3">
          {field('city', 'City', { autoComplete: 'address-level2' })}
          <label className="block text-xs uppercase tracking-widest">
            State
            <select name="state" required defaultValue="" className="field mt-1 normal-case tracking-normal">
              <option value="" disabled>Select</option>
              {STATES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          {field('pinCode', 'PIN code', { inputMode: 'numeric', pattern: '[1-9][0-9]{5}', title: '6-digit PIN code', autoComplete: 'postal-code' })}
        </div>
        {field('note', 'Order note (optional)', { required: false, maxLength: 500 })}
        <h2 className="thread mt-6 pt-5 text-sm font-medium">3. Payment</h2>
        {options && (
          <div className="space-y-2">
            {([['RAZORPAY', 'Pay online (UPI, card, net banking)', options.razorpay], ['COD', 'Cash on delivery', options.cod]] as const).map(([value, label, enabled]) => (
              <label key={value} className={`flex items-center gap-3 border border-dashed border-ink/30 bg-raised p-4 text-sm has-checked:border-solid has-checked:border-ink ${enabled ? '' : 'opacity-50'}`}>
                <input type="radio" name="method" disabled={!enabled} checked={method === value} onChange={() => setMethod(value)} />
                {label}
                {!enabled && <span className="ml-auto text-xs">Not available yet</span>}
              </label>
            ))}
          </div>
        )}
        <p role="alert" className="min-h-5 text-sm text-red-700">{problem}</p>
        <Button type="submit" size="lg" className="w-full" disabled={busy || !quote || !options || quote.lines.some((l) => !l.inStock)}>
          {busy ? 'Please wait…' : method === 'COD' ? 'Place order' : 'Pay securely'}
        </Button>
        <p className="text-xs text-muted">By ordering you accept our <Link href="/policies/terms" className="underline">terms</Link>.</p>
      </form>
      <aside className="lg:sticky lg:top-32 lg:self-start">
        <div className="mb-4 flex gap-2">
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Coupon code" aria-label="Coupon code" className="field" />
          <Button variant="outline" onClick={() => setCoupon(code.trim())}>Apply</Button>
        </div>
        {coupon && error && <button type="button" className="text-xs underline" onClick={() => { setCoupon(''); setCode(''); }}>Remove coupon</button>}
        <Summary quote={quote} error={error} />
      </aside>
    </div>
  );
}
