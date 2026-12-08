import { BRANDS, GARMENTS } from '@platform/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageLabel } from '../../../components/atelier';
import { Catalogue, type Filters } from '../../../components/catalogue';
import { brandForSection, garmentForSlug } from '../../../lib/sections';

type Props = { params: Promise<{ section: string; category: string }>; searchParams: Promise<Filters> };

async function resolve(params: Props['params']) {
  const { section, category } = await params;
  const brand = brandForSection(section);
  const garment = garmentForSlug(category);
  return brand && garment ? { brand, garment, section, category } : undefined;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await resolve(params);
  if (!found) return {};
  return {
    title: `${GARMENTS[found.garment].name} · ${BRANDS[found.brand].name}`,
    alternates: { canonical: `/${found.section}/${found.category}` },
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const found = await resolve(params);
  if (!found) notFound();
  return (
    <>
      <div className="px-4 pt-12">
        <PageLabel title={GARMENTS[found.garment].name} note={BRANDS[found.brand].name} />
      </div>
      <Catalogue section={found.section} category={found.category} path={`/${found.section}/${found.category}`} filters={await searchParams} />
    </>
  );
}
