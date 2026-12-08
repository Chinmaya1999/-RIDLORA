import { CUSTOM_PRINT_SURCHARGE, READY_DESIGNS, formatINR } from '@platform/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { PageLabel } from '../../components/atelier';
import { Reveal } from '../../components/motion';

export const metadata: Metadata = { title: 'Ready-made designs' };

export default async function DesignsPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { category } = await searchParams;
  const categories = [...new Set(READY_DESIGNS.map((d) => d.category))];
  const shown = READY_DESIGNS.filter((d) => !category || d.category === category);
  return (
    <div className="mx-auto max-w-[1500px] px-4 py-14 md:px-8">
      <PageLabel title="Ready-made designs" note="The patch wall">
        <p className="mx-auto mt-5 max-w-xl text-muted">Pick one, then change the words, colour and position. {formatINR(CUSTOM_PRINT_SURCHARGE)} per print position.</p>
      </PageLabel>
      <nav className="mb-10 flex flex-wrap justify-center gap-2 text-xs uppercase tracking-widest" aria-label="Categories">
        {[undefined, ...categories].map((c) => (
          <Link key={c ?? 'all'} href={c ? `/designs?category=${encodeURIComponent(c)}` : '/designs'} aria-current={c === category ? 'true' : undefined} className="border border-line px-4 py-2 aria-[current]:bg-ink aria-[current]:text-surface">{c ?? 'All'}</Link>
        ))}
      </nav>
      <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((d, i) => (
          <Reveal key={d.id} delay={(i % 3) * 0.08}>
            <Link href={`/design?template=${d.id}`} className="group block">
              <div className="patch flex aspect-square flex-col items-center justify-center overflow-hidden bg-[#161616] p-6 text-center text-[#f0ede5] transition duration-500 group-hover:-rotate-2 group-hover:bg-[#243a59]">
                {d.lines.map((l) => <span key={l.text} className="block leading-tight whitespace-nowrap transition-transform duration-700 group-hover:scale-105" style={{ fontFamily: l.font, fontSize: Math.min(l.sizeMm, 90) }}>{l.text}</span>)}
              </div>
              <p className="mt-4 text-center text-sm">{d.name}<span className="block text-muted">{d.category} · Customise →</span></p>
            </Link>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
