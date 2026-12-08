import { BRANDS, GARMENTS } from '@platform/shared';
import { GARMENT_TYPES } from '@platform/types';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Catalogue, type Filters } from '../../components/catalogue';
import { Hanging, Pattern, WORLD } from '../../components/atelier';
import { Words } from '../../components/motion';
import { campaignFor } from '../../lib/campaign';
import { emblem } from '../../lib/media';
import { BRAND_COPY, brandForSection } from '../../lib/sections';

type Props = { params: Promise<{ section: string }>; searchParams: Promise<Filters> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const brand = brandForSection((await params).section);
  return brand
    ? { title: `${BRANDS[brand].name} · ${BRANDS[brand].audience}`, description: BRAND_COPY[brand].intro, alternates: { canonical: `/${BRANDS[brand].slug}` } }
    : {};
}

export default async function BrandHome({ params, searchParams }: Props) {
  const { section } = await params;
  const brand = brandForSection(section);
  if (!brand) notFound();
  const campaign = campaignFor(brand);

  return (
    <>
      <section className="relative overflow-hidden text-[#f6f1e8]" style={{ background: WORLD[brand].background }}>
        {campaign.video && <video src={campaign.video} autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-cover opacity-60" />}
        {!campaign.video && campaign.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={campaign.image} alt="" className="ken-burns absolute inset-0 h-full w-full object-cover opacity-60" />
        )}
        <Pattern brand={brand} />
        <p aria-hidden className="absolute inset-x-0 top-6 text-center text-[20vw] leading-none font-semibold whitespace-nowrap text-[#f6f1e8]/8 select-none" style={{ fontFamily: WORLD[brand].font }}>{WORLD[brand].word}</p>
        <div className="relative mx-auto max-w-[1500px] px-4 pt-14 text-center md:px-8 md:pt-20">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={emblem(brand, true)} alt={`${BRANDS[brand].name} emblem`} className="mx-auto mb-5 h-16 w-auto md:h-24" />
          <p className="text-[11px] tracking-[0.35em] uppercase opacity-70">{BRANDS[brand].tagline}</p>
          <h1 className="display mt-4 text-4xl text-balance md:text-7xl"><Words text={BRAND_COPY[brand].headline} /></h1>
          <p className="mx-auto mt-5 max-w-xl opacity-80">{BRAND_COPY[brand].story}</p>
          <a href="#shop" className="stitch-btn mt-8 inline-flex h-12 items-center rounded-control border border-current px-8 text-xs tracking-[0.2em] uppercase hover:bg-[#f6f1e8] hover:text-black">Shop the collection</a>
        </div>
        <nav aria-label="Shop by category" className="relative mx-auto mt-10 grid max-w-[1300px] grid-cols-2 gap-y-8 px-2 pb-12 md:grid-cols-4">
          {GARMENT_TYPES.map((type, i) => (
            <Link key={type} href={`/${section}/${GARMENTS[type].slug}`} className="rail-rod swing group block text-center">
              <Hanging brand={brand} garment={type} colour={(['OFF_WHITE', 'CHARCOAL_GREY', 'OFF_WHITE', 'CHARCOAL_GREY'] as const)[i]!} alt="" />
              <span className="woven mx-auto -mt-3 inline-block px-4 py-2 text-[11px] tracking-[0.18em] text-ink uppercase">{GARMENTS[type].name} →</span>
            </Link>
          ))}
        </nav>
      </section>
      <div id="shop" className="scroll-mt-28">
        <Catalogue section={section} path={`/${section}`} filters={await searchParams} />
      </div>
    </>
  );
}
