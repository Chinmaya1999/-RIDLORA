import { PageLabel } from '../../components/atelier';
import { Wishlist } from '../../components/wishlist';
import { listProducts } from '../../lib/api';

export default async function WishlistPage() {
  const products = (await listProducts({ limit: '60' })) ?? [];
  return (
    <div className="mx-auto max-w-[1500px] px-4 py-12 md:px-8">
      <PageLabel title="Wishlist" note="Pinned to your board" />
      <Wishlist products={products} />
    </div>
  );
}
