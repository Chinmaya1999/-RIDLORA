import { BRANDS } from '@platform/shared';
import { ReviewForm } from '../../../components/review-form';
import { getProduct, listProducts } from '../../../lib/api';

export default async function ReviewPage() {
  const cards = (await listProducts({ limit: '60' })) ?? [];
  const products = await Promise.all(cards.map((c) => getProduct(BRANDS[c.brand].slug, c.slug)));
  return <ReviewForm products={products.flatMap((p) => (p ? [{ id: p.id, name: `${BRANDS[p.brand].name} · ${p.name}` }] : []))} />;
}
