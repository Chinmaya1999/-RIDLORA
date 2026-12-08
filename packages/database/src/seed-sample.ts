/**
 * DEVELOPMENT ONLY. Invented products and prices, all flagged isSample.
 *   npm run db:sample           create them
 *   npm run db:sample:remove    delete them
 */
import { PrismaClient } from '@prisma/client';
import { BRAND_CODES, GARMENT_TYPES, type BrandCode, type GarmentType } from '@platform/types';

const prisma = new PrismaClient();

const PRICES: Record<GarmentType, number> = {
  ROUND_NECK: 99900, POLO: 149900, PULLOVER_HOODIE: 229900, ZIP_HOODIE: 249900,
};

const NAMES: Record<BrandCode, Record<GarmentType, string>> = {
  RIDLORA: {
    ROUND_NECK: 'Essential Crew Tee', POLO: 'Classic Pique Polo',
    PULLOVER_HOODIE: 'Heavyweight Pullover Hoodie', ZIP_HOODIE: 'Everyday Zip Hoodie',
  },
  MORVIKAFASHION: {
    ROUND_NECK: 'Soft Contour Tee', POLO: 'Fitted Pique Polo',
    PULLOVER_HOODIE: 'Relaxed Pullover Hoodie', ZIP_HOODIE: 'Tailored Zip Hoodie',
  },
};

async function remove() {
  const products = await prisma.product.findMany({ where: { isSample: true }, select: { id: true } });
  const productIds = products.map((p) => p.id);
  const variants = await prisma.productVariant.findMany({ where: { productId: { in: productIds } }, select: { id: true } });
  const variantIds = variants.map((v) => v.id);
  const skus = await prisma.sku.findMany({ where: { variantId: { in: variantIds } }, select: { id: true } });
  const skuIds = skus.map((s) => s.id);
  await prisma.inventory.deleteMany({ where: { skuId: { in: skuIds } } });
  await prisma.sku.deleteMany({ where: { id: { in: skuIds } } });
  await prisma.productVariant.deleteMany({ where: { id: { in: variantIds } } });
  await prisma.product.deleteMany({ where: { id: { in: productIds } } });
  console.log(`Removed ${productIds.length} sample products.`);
}

async function create() {
  const colours = await prisma.colour.findMany({ orderBy: { position: 'asc' } });
  const sizes = await prisma.size.findMany({ orderBy: { position: 'asc' } });
  let created = 0;

  for (const brandCode of BRAND_CODES) {
    const brand = await prisma.brand.findUniqueOrThrow({ where: { code: brandCode }, include: { categories: true } });
    for (const [index, garmentType] of GARMENT_TYPES.entries()) {
      const category = brand.categories.find((c) => c.garmentType === garmentType);
      if (!category) throw new Error(`Run db:seed first: ${brandCode} has no ${garmentType} category`);
      const name = NAMES[brandCode][garmentType];
      const slug = `sample-${name.toLowerCase().replaceAll(' ', '-')}`;
      if (await prisma.product.findFirst({ where: { brandId: brand.id, slug } })) continue;

      const product = await prisma.product.create({
        data: {
          brandId: brand.id, categoryId: category.id, name, slug,
          description: 'Sample product for development. The real description, fabric and price are still to be supplied.',
          basePrice: PRICES[garmentType], featured: index % 2 === 0, status: 'ACTIVE', isSample: true, customisable: true,
        },
      });

      await prisma.productVariant.createMany({
        data: colours.flatMap((colour) => sizes.map((size) => ({ productId: product.id, colourId: colour.id, sizeId: size.id }))),
      });
      const variants = await prisma.productVariant.findMany({ where: { productId: product.id }, include: { colour: true, size: true } });
      await prisma.sku.createMany({
        data: variants.map((v) => ({
          variantId: v.id,
          code: `SAMPLE-${brandCode.slice(0, 3)}-${index}-${v.colour.code}-${v.size.code}`,
        })),
      });
      const skus = await prisma.sku.findMany({ where: { variantId: { in: variants.map((v) => v.id) } } });
      // Every seventh SKU is left out of stock so that state can be seen.
      await prisma.inventory.createMany({ data: skus.map((s, i) => ({ skuId: s.id, onHand: i % 7 === 0 ? 0 : 10 })) });
      created += 1;
    }
  }
  await prisma.product.updateMany({ where: { isSample: true }, data: { customisable: true } });
  console.log(`Created ${created} sample products.`);
}

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Sample data is not allowed in production.');
  await (process.argv.includes('--remove') ? remove() : create());
}

main().finally(() => prisma.$disconnect());
