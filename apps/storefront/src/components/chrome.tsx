'use client';

import { BRANDS, GARMENTS, GARMENT_COLOURS, SHIPPING, formatINR } from '@platform/shared';
import { BRAND_CODES, GARMENT_TYPES, type BrandCode } from '@platform/types';
import { buttonStyles } from '@platform/ui';
import { AnimatePresence, motion } from 'motion/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { emblem, mockup } from '../lib/media';
import { lineKey, useReady, useShop } from '../lib/store';
import { Hanging, Pattern, WORLD } from './atelier';
import { NewsletterForm } from './newsletter-form';

const brandOfPath = (path: string): BrandCode | undefined => BRAND_CODES.find((c) => path === `/${BRANDS[c].slug}` || path.startsWith(`/${BRANDS[c].slug}/`));

const ICONS = {
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l4.5 4.5',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.600-7 10-7 10z',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM5 20c1-4 4-5.5 7-5.5s6 1.500 7 5.500',
  bag: 'M5 8h14l-1 12H6L5 8zM9 8a3 3 0 016 0',
  menu: 'M3 7h18M3 12h18M3 17h18',
  close: 'M5 5l14 14M19 5L5 19',
} as const;

export function Icon({ name, className = 'size-5' }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" className={className} aria-hidden>
      <path d={ICONS[name]} />
    </svg>
  );
}

export function Header() {
  const path = usePathname();
  const brand = brandOfPath(path);
  const ready = useReady();
  const count = useShop((s) => s.items.reduce((n, i) => n + i.quantity, 0));
  const setOpen = useShop((s) => s.setOpen);
  const [menu, setMenu] = useState(false);
  const [hover, setHover] = useState<BrandCode | null>(null);
  // Close overlays after navigating.
  const [seen, setSeen] = useState(path);
  if (seen !== path) {
    setSeen(path);
    setMenu(false);
    setHover(null);
  }

  const links = [
    { href: '/men', label: 'Men', brand: 'RIDLORA' as const },
    { href: '/women', label: 'Women', brand: 'MORVIKAFASHION' as const },
    { href: '/design', label: 'Design Studio' },
    { href: '/designs', label: 'Ready-made' },
    { href: '/track', label: 'Track order' },
  ];

  return (
    <div data-brand={brand} className="sticky top-0 z-40 !bg-transparent" onMouseLeave={() => setHover(null)}>
      <div className="overflow-hidden border-b-2 border-dashed border-white/30 bg-[#111] py-2 text-[11px] uppercase tracking-[0.25em] text-[#f0ede5]">
        <div className="marquee flex w-max gap-16 whitespace-nowrap">
          {Array.from({ length: 2 }).flatMap((_, n) =>
            [`Free delivery above ${formatINR(SHIPPING.freeFrom)}`, 'Five signature colours', 'Design your own', 'Cash on delivery available'].map((t) => <span key={`${n}-${t}`} className="flex items-center gap-16">{t}<span aria-hidden>✕</span></span>),
          )}
        </div>
      </div>
      <header className="border-b-2 border-dashed border-ink/20 bg-surface/92 text-ink backdrop-blur-xl">
        <div className="mx-auto grid h-[72px] max-w-[1500px] grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 md:px-8">
          <div className="flex items-center gap-7">
            <button type="button" className="lg:hidden" onClick={() => setMenu(true)} aria-label="Open menu"><Icon name="menu" /></button>
            <nav className="hidden items-center gap-6 text-[12px] uppercase tracking-[0.18em] whitespace-nowrap lg:flex" aria-label="Main">
              {links.slice(0, 4).map((l) => (
                <Link key={l.href} href={l.href} onMouseEnter={() => setHover(l.brand ?? null)} onFocus={() => setHover(l.brand ?? null)} className="link-line py-6">
                  {l.label}
                </Link>
              ))}
            </nav>
          </div>
          <Link href={brand ? `/${BRANDS[brand].slug}` : '/'} className="flex items-center justify-center gap-3">
            {brand && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={emblem(brand)} alt="" className="h-9 w-auto" />
            )}
            <span className="display text-lg whitespace-nowrap md:text-2xl">{brand ? BRANDS[brand].name : 'RIDLORA · MORVIKA'}</span>
          </Link>
          <div className="flex items-center justify-end gap-4 md:gap-5">
            <Link href="/search" aria-label="Search"><Icon name="search" /></Link>
            <Link href="/wishlist" aria-label="Wishlist" className="hidden sm:block"><Icon name="heart" /></Link>
            <Link href="/account" aria-label="Account" className="hidden sm:block"><Icon name="user" /></Link>
            <button type="button" onClick={() => setOpen(true)} aria-label={`Shopping bag, ${ready ? count : 0} items`} className="relative">
              <Icon name="bag" />
              {ready && count > 0 && <span className="absolute -top-2 -right-2 grid size-4 place-items-center rounded-full bg-accent text-[10px] text-accent-ink">{count}</span>}
            </button>
          </div>
        </div>
        <AnimatePresence>
          {hover && (
            <motion.div key={hover} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute inset-x-0 hidden border-b border-line bg-surface shadow-xl lg:block">
              <div className="relative overflow-hidden text-[#f6f1e8]" style={{ background: WORLD[hover].background }}>
                <Pattern brand={hover} />
                <div className="relative mx-auto grid max-w-[1100px] grid-cols-4 gap-4 px-8 py-6">
                  {GARMENT_TYPES.map((g) => (
                    <Link key={g} href={`/${BRANDS[hover].slug}/${GARMENTS[g].slug}`} onClick={() => setHover(null)} className="rail-rod swing block text-center">
                      <Hanging brand={hover} garment={g} colour="OFF_WHITE" alt="" className="mx-auto max-w-44" />
                      <span className="mt-1 block text-xs tracking-[0.18em] uppercase">{GARMENTS[g].name}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
      <AnimatePresence>
        {menu && (
          <motion.nav initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ ease: [0.22, 1, 0.36, 1], duration: 0.5 }} className="fixed inset-0 z-50 h-dvh overflow-y-auto bg-surface p-6 text-ink" aria-label="Menu">
            <button type="button" onClick={() => setMenu(false)} aria-label="Close menu"><Icon name="close" /></button>
            <ul className="mt-10 space-y-5">
              {[...links, { href: '/wishlist', label: 'Wishlist' }, { href: '/account', label: 'My account' }].map((l) => (
                <li key={l.href}><Link href={l.href} onClick={() => setMenu(false)} className="display text-3xl">{l.label}</Link></li>
              ))}
            </ul>
          </motion.nav>
        )}
      </AnimatePresence>
    </div>
  );
}

export function CartDrawer() {
  const { items, open, setOpen, remove, setQuantity } = useShop();
  const estimate = items.reduce((s, i) => s + i.price * i.quantity, 0);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    addEventListener('keydown', close);
    return () => removeEventListener('keydown', close);
  }, [open, setOpen]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.button type="button" aria-label="Close bag" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} className="fixed inset-0 z-50 bg-black/50" />
          <motion.aside role="dialog" aria-label="Shopping bag" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ ease: [0.22, 1, 0.36, 1], duration: 0.5 }} className="fixed top-0 right-0 z-50 flex h-dvh w-full max-w-md flex-col border-l-2 border-dashed border-ink/30 bg-surface text-ink">
            <div className="flex items-center justify-between border-b border-line p-5">
              <h2 className="text-xs uppercase tracking-[0.25em]">Your bag ({items.length})</h2>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close"><Icon name="close" /></button>
            </div>
            <ul className="flex-1 space-y-5 overflow-y-auto p-5">
              {items.length === 0 && <li className="py-16 text-center text-muted">Your bag is empty.</li>}
              {items.map((i) => (
                <li key={lineKey(i)} className="flex gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={i.preview ?? i.photo ?? mockup(i.brand, i.garment, i.colour)} alt="" className="h-28 w-[90px] bg-line object-cover" />
                  <div className="flex-1 text-sm">
                    <p>{i.name}{i.designId && ' · Custom'}</p>
                    <p className="text-muted">{GARMENT_COLOURS[i.colour].name} · {i.size}</p>
                    <div className="mt-2 flex items-center gap-3">
                      <button type="button" className="size-7 border border-line" onClick={() => setQuantity(lineKey(i), i.quantity - 1)} aria-label="Decrease quantity">−</button>
                      <span>{i.quantity}</span>
                      <button type="button" className="size-7 border border-line" onClick={() => setQuantity(lineKey(i), i.quantity + 1)} aria-label="Increase quantity">+</button>
                      <button type="button" className="ml-auto text-xs underline" onClick={() => remove(lineKey(i))}>Remove</button>
                    </div>
                    <p className="mt-2">{formatINR(i.price * i.quantity)}</p>
                  </div>
                </li>
              ))}
            </ul>
            {items.length > 0 && (
              <div className="thread space-y-3 bg-raised p-5">
                <p className="flex justify-between text-sm"><span>Subtotal</span><span>{formatINR(estimate)}</span></p>
                <p className="text-xs text-muted">{estimate >= SHIPPING.freeFrom ? 'You have free delivery.' : `${formatINR(SHIPPING.freeFrom - estimate)} more for free delivery.`}</p>
                <Link href="/checkout" onClick={() => setOpen(false)} className={`${buttonStyles({ size: 'lg' })} w-full`}>Checkout</Link>
                <Link href="/cart" onClick={() => setOpen(false)} className="block text-center text-sm underline">View bag</Link>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

export function Footer() {
  const columns = [
    ...BRAND_CODES.map((c) => ({ title: BRANDS[c].name, links: GARMENT_TYPES.map((g) => [`/${BRANDS[c].slug}/${GARMENTS[g].slug}`, GARMENTS[g].name]) })),
    { title: 'Help', links: [['/track', 'Track order'], ['/size-guide', 'Size guide'], ['/policies/shipping', 'Delivery'], ['/policies/returns', 'Returns']] },
    { title: 'Company', links: [['/about', 'About us'], ['/design', 'Design Studio'], ['/policies/privacy', 'Privacy'], ['/policies/terms', 'Terms']] },
  ];
  return (
    <footer className="overflow-hidden bg-[#0e0e0e] px-3 pt-3 pb-3 text-[#f0ede5]">
      <div className="stitched px-4 pt-16 pb-8 md:px-8">
      <div className="mx-auto max-w-[1500px]">
        <div className="grid gap-12 *:min-w-0 lg:grid-cols-[1.4fr_2fr]">
          <div>
            <p className="display text-3xl">Join the house</p>
            <div className="mt-6 [--ink:#f0ede5] [--ink-muted:#a5a29b] [--surface:#0e0e0e]"><NewsletterForm /></div>
          </div>
          <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
            {columns.map((c) => (
              <div key={c.title}>
                <h2 className="text-[11px] uppercase tracking-[0.25em] opacity-60">{c.title}</h2>
                <ul className="mt-4 space-y-2 text-sm">
                  {c.links.map(([href, label]) => <li key={href}><Link href={href!} className="link-line">{label}</Link></li>)}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <p aria-hidden className="mt-20 text-center text-[min(8.4vw,9rem)] whitespace-nowrap leading-none font-semibold tracking-[-0.05em] text-transparent [-webkit-text-stroke:1px_rgb(240_237_229/0.28)]">RIDLORA·MORVIKA</p>
        <p className="mt-6 border-t border-white/10 pt-6 text-xs opacity-60">© RIDLORA · MORVIKAFASHION. Prices include GST.</p>
      </div>
      </div>
    </footer>
  );
}
