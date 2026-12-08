// Attaches the lookbook photos to the sample products. Safe to run again: products with photos are skipped.
//   npm run db:photos
import { PrismaClient } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '../../../brand-assets/catalogue');
const prisma = new PrismaClient();
// Photographed colours are listed in this order, so the first one leads the product.
const ORDER = ['jet-black', 'off-white', 'charcoal-grey', 'forest-green', 'navy-blue'];

try {
  const colours = await prisma.colour.findMany();
  const products = await prisma.product.findMany({ where: { isSample: true }, include: { brand: true, category: true, images: true } });
  for (const product of products) {
    const dir = join(root, product.brand.code.toLowerCase(), product.category.slug);
    if (product.images.length || !existsSync(dir)) continue;
    const files = readdirSync(dir)
      .filter((f) => /^[a-z-]+-\d\.jpg$/.test(f))
      .sort((a, b) => ORDER.indexOf(a.slice(0, -6)) - ORDER.indexOf(b.slice(0, -6)) || a.localeCompare(b));
    for (const [position, file] of files.entries()) {
      const slug = file.slice(0, -6);
      const colour = colours.find((c) => c.code.toLowerCase().replaceAll('_', '-') === slug);
      const key = randomBytes(24).toString('base64url');
      await prisma.fileBlob.create({ data: { key, mimeType: 'image/jpeg', data: new Uint8Array(readFileSync(join(dir, file))) } });
      await prisma.productImage.create({
        data: { productId: product.id, colourId: colour?.id, view: 'LIFESTYLE', storageKey: key, altText: `${product.name} in ${colour?.name ?? slug}`, width: 1000, height: 1250, position, isConcept: true },
      });
    }
    console.log(`${product.brand.code} ${product.category.slug}: ${files.length} photos`);
  }
} finally {
  await prisma.$disconnect();
}
