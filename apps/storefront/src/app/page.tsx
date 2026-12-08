import { BRANDS, READY_DESIGNS } from '@platform/shared';
import { BRAND_CODES } from '@platform/types';
import { buttonStyles } from '@platform/ui';
import Link from 'next/link';
import { Hanging, Pattern } from '../components/atelier';
import { ColourShowcase } from '../components/colour-showcase';
import { Parallax, Reveal } from '../components/motion';
import { ProductGrid } from '../components/product-card';
import { Rail } from '../components/rail';
import { Seam } from '../components/seam';
import { FittingRoom } from '../components/fitting-room';
import { listProducts } from '../lib/api';
import { campaignFor } from '../lib/campaign';
import { mockup } from '../lib/media';
import { BRAND_COPY } from '../lib/sections';

function Heading({ eyebrow, title, href }: { eyebrow: string; title: string; href?: string }) {
  return (
    <Reveal className="mb-10 flex items-end justify-between gap-6">
      <div>
        <p className="text-[11px] uppercase tracking-[0.35em] text-muted">{eyebrow}</p>
        <h2 className="display mt-2 text-3xl !uppercase md:text-5xl">{title}</h2>
      </div>
      {href && <Link href={href} className="link-line text-xs uppercase tracking-[0.2em] whitespace-nowrap">View all</Link>}
    </Reveal>
  );
}

export default async function HomePage() {
  const [newest, featured, best] = await Promise.all([
    listProducts({ sort: 'newest', limit: '16' }),
    listProducts({ featured: 'true', limit: '4' }),
    listProducts({ sort: 'best', limit: '4' }),
  ]);
  const section = 'mx-auto max-w-[1500px] px-4 py-24 md:px-8';

  return (
    <>
      <Seam campaigns={{ RIDLORA: campaignFor('RIDLORA'), MORVIKAFASHION: campaignFor('MORVIKAFASHION') }} />

      <FittingRoom products={newest} />

      <section className="overflow-hidden bg-[#e9e3d8] py-20">
        <div className="mx-auto max-w-[1500px] px-4 md:px-8">
          <Heading eyebrow="Just in" title="Fresh off the rail" href="/search" />
        </div>
        <Rail products={newest} />
      </section>

      {best && best.length > 0 && (
        <section className={`${section} !pt-0`}>
          <Heading eyebrow="Most ordered" title="Best sellers" />
          <ProductGrid products={best} />
        </section>
      )}

      {BRAND_CODES.map((code, i) => (
        <section key={code} data-brand={code} className="thread overflow-hidden">
          <div className={`mx-auto grid max-w-[1500px] items-center gap-10 px-4 py-20 md:grid-cols-2 md:px-8 ${i ? 'md:[&>*:first-child]:order-2' : ''}`}>
            <div className="grid grid-cols-2 gap-4">
              <Parallax distance={30} className="card-cloth stitched relative overflow-hidden p-3 text-[#3a342b]">
                <Pattern brand={code} opacity={0.12} ink="#6b5a45" />
                <Hanging brand={code} garment="PULLOVER_HOODIE" colour={i ? 'FOREST_GREEN' : 'JET_BLACK'} alt="" />
              </Parallax>
              <Parallax distance={80} className="patch mt-16 aspect-[4/5] overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={mockup(code, 'ROUND_NECK', i ? 'FOREST_GREEN' : 'NAVY_BLUE', 'detail')} alt="" className="h-full w-full object-cover" />
              </Parallax>
            </div>
            <Reveal className="md:px-12">
              <p className="text-[11px] uppercase tracking-[0.35em] text-muted">{BRANDS[code].tagline}</p>
              <h2 className="display mt-4 text-4xl md:text-6xl">{BRAND_COPY[code].headline}</h2>
              <p className="mt-6 max-w-md text-muted">{BRAND_COPY[code].story}</p>
              <Link href={`/${BRANDS[code].slug}`} className={`${buttonStyles({ size: 'lg' })} mt-9`}>Explore {code === 'RIDLORA' ? "men's" : "women's"} collection</Link>
            </Reveal>
          </div>
        </section>
      ))}

      <ColourShowcase />

      <section className={section}>
        <Heading eyebrow="Ready-made" title="Designs to wear" href="/designs" />
        <div className="grid gap-6 sm:grid-cols-3">
          {READY_DESIGNS.slice(0, 3).map((d, i) => (
            <Reveal key={d.id} delay={i * 0.1}>
              <Link href={`/design?template=${d.id}`} className="patch group flex aspect-square flex-col items-center justify-center bg-[#161616] p-6 text-center text-[#f0ede5] transition-colors hover:bg-[#263c32]">
                {d.lines.map((l) => <span key={l.text} className="block transition-transform duration-700 group-hover:scale-110" style={{ fontFamily: l.font, fontSize: `${Math.min(l.sizeMm, 56) / 14}vw` }}>{l.text}</span>)}
                <span className="mt-8 text-[11px] uppercase tracking-[0.25em] opacity-60">{d.name}</span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      <section className={`${section} !pt-0`}>
        <Heading eyebrow="The edit" title="Featured" />
        <ProductGrid products={featured} />
      </section>
    </>
  );
}
