import { PageLabel } from '../../components/atelier';
import { ProductGrid } from '../../components/product-card';
import { listProducts } from '../../lib/api';

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? '').trim().toLowerCase();
  const all = await listProducts({ limit: '60' });
  const found = all && q ? all.filter((p) => `${p.name} ${p.brand} ${p.categorySlug}`.toLowerCase().includes(q)) : all;
  return (
    <div className="mx-auto max-w-[1500px] px-4 py-12 md:px-8">
      <PageLabel title={q ? `Results for “${q}”` : 'All pieces'} />
      <form className="mx-auto mb-10 flex max-w-lg gap-2" role="search">
        <input name="q" defaultValue={q} placeholder="Search hoodies, polos, tees…" aria-label="Search" className="field" />
        <button type="submit" className="stitch-btn border border-ink px-6 text-xs uppercase tracking-widest">Search</button>
      </form>
      <ProductGrid products={found} />
    </div>
  );
}
