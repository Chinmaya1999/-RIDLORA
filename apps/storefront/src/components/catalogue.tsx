import { GARMENT_COLOURS } from '@platform/shared';
import { COLOUR_CODES } from '@platform/types';
import Link from 'next/link';
import { listProducts } from '../lib/api';
import { ProductGrid } from './product-card';

export interface Filters {
  colour?: string | string[];
  sort?: string | string[];
}

const SORTS = [['newest', 'Newest'], ['best', 'Best selling'], ['price-asc', 'Price ↑'], ['price-desc', 'Price ↓']] as const;

/** Filters are plain links, so each view is shareable and works without JavaScript. */
export async function Catalogue({ section, category, path, filters }: { section: string; category?: string; path: string; filters: Filters }) {
  const colour = COLOUR_CODES.find((c) => GARMENT_COLOURS[c].slug === filters.colour);
  const sort = SORTS.find(([value]) => value === filters.sort)?.[0] ?? 'newest';
  const products = await listProducts({ brand: section, category, colour, sort });
  const href = (next: { colour?: string; sort: string }) => {
    const query = new URLSearchParams();
    if (next.colour) query.set('colour', next.colour);
    if (next.sort !== 'newest') query.set('sort', next.sort);
    return query.size ? `${path}?${query}` : path;
  };
  const current = colour && GARMENT_COLOURS[colour].slug;

  return (
    <div className="mx-auto max-w-[1500px] px-4 py-12 md:px-8">
      <div className="thread mb-10 flex flex-wrap items-center justify-between gap-5 border-b-2 border-dashed border-b-line py-4 text-sm">
        <div className="flex flex-wrap items-center gap-3">
          <Link href={href({ sort })} scroll={false} className={colour ? 'text-muted' : 'underline underline-offset-8'}>All colours</Link>
          {COLOUR_CODES.map((c) => (
            <Link key={c} href={href({ colour: GARMENT_COLOURS[c].slug, sort })} scroll={false} aria-label={GARMENT_COLOURS[c].name} aria-current={c === colour ? 'true' : undefined} title={GARMENT_COLOURS[c].name} className="spool size-8 rounded-full ring-1 ring-black/25 aria-[current]:ring-2 aria-[current]:ring-ink aria-[current]:ring-offset-4 aria-[current]:ring-offset-surface" style={{ backgroundColor: GARMENT_COLOURS[c].hex }} />
          ))}
        </div>
        <div className="flex flex-wrap gap-4">
          {SORTS.map(([value, label]) => (
            <Link key={value} href={href({ colour: current, sort: value })} scroll={false} className={value === sort ? 'underline underline-offset-8' : 'text-muted'}>{label}</Link>
          ))}
        </div>
      </div>
      {sort === 'best' && products?.length === 0 ? <p className="py-16 text-center text-muted">Best sellers appear after the first orders.</p> : <ProductGrid products={products} colour={colour} />}
    </div>
  );
}
