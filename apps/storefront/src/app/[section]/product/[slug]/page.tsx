import { BRANDS, GARMENT_COLOURS } from '@platform/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProductGrid } from '../../../../components/product-card';
import { ProductView } from '../../../../components/product-view';
import { getProduct, listProducts } from '../../../../lib/api';
import { leadColour, mockup, photosFor } from '../../../../lib/media';
import { brandForSection } from '../../../../lib/sections';

type Props = { params: Promise<{ section: string; slug: string }>; searchParams: Promise<{ colour?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { section, slug } = await params;
  const product = brandForSection(section) ? await getProduct(section, slug) : undefined;
  return product
    ? { title: `${product.name} · ${BRANDS[product.brand].name}`, description: product.description, alternates: { canonical: `/${section}/product/${slug}` } }
    : {};
}

export default async function ProductPage({ params, searchParams }: Props) {
  const { section, slug } = await params;
  if (!brandForSection(section)) notFound();
  const product = await getProduct(section, slug);
  if (!product) notFound();

  const requested = (await searchParams).colour;
  const colour = product.colours.find((c) => GARMENT_COLOURS[c].slug === requested) ?? leadColour(product);
  const related = (await listProducts({ brand: section }))?.filter((p) => p.slug !== slug).slice(0, 4) ?? [];
  // "<" is escaped so catalogue text cannot close the script element.
  const structured = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'Product', name: product.name, description: product.description,
    brand: { '@type': 'Brand', name: BRANDS[product.brand].name }, image: photosFor(product, colour)[0]?.url ?? mockup(product.brand, product.garmentType, colour),
    ...(product.isSample ? {} : { offers: { '@type': 'Offer', priceCurrency: 'INR', price: product.price / 100 } }),
  }).replace(/</g, '\\u003c');

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structured }} />
      <ProductView key={product.slug} product={product} initialColour={colour} />
      {related.length > 0 && (
        <section className="mx-auto max-w-[1500px] px-4 py-20 md:px-8">
          <h2 className="display mb-10 text-2xl !uppercase md:text-4xl">You may also like</h2>
          <ProductGrid products={related} />
        </section>
      )}
    </>
  );
}
