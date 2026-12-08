/** Reference data every environment needs. Contains no sample products, customers or orders. */
import { PrismaClient } from '@prisma/client';
import { BRANDS, GARMENTS, GARMENT_COLOURS, PERMISSIONS, ROLE_PERMISSIONS } from '@platform/shared';
import { BRAND_CODES, COLOUR_CODES, GARMENT_TYPES, ROLE_CODES, SIZE_CODES } from '@platform/types';

const prisma = new PrismaClient();

const DESIGN_CATEGORIES = [
  ['animal-lovers', 'Animal Lovers'], ['minimal-typography', 'Minimal Typography'], ['streetwear', 'Streetwear'],
  ['nature', 'Nature'], ['abstract-art', 'Abstract Art'], ['travel', 'Travel'],
  ['personalised-names', 'Personalised Names'], ['initials-numbers', 'Initials and Numbers'],
  ['minimal-luxury', 'Minimal Luxury Graphics'],
] as const;

async function main() {
  // `update: {}` keeps anything an admin has since edited.
  for (const [position, code] of COLOUR_CODES.entries()) {
    const { name, hex } = GARMENT_COLOURS[code];
    await prisma.colour.upsert({ where: { code }, update: {}, create: { code, name, hex, position } });
  }
  for (const [position, code] of SIZE_CODES.entries()) {
    await prisma.size.upsert({ where: { code }, update: {}, create: { code, position } });
  }
  for (const code of BRAND_CODES) {
    const { name, slug, tagline } = BRANDS[code];
    const brand = await prisma.brand.upsert({ where: { code }, update: {}, create: { code, name, slug, tagline } });
    for (const [position, garmentType] of GARMENT_TYPES.entries()) {
      const category = GARMENTS[garmentType];
      await prisma.category.upsert({
        where: { brandId_slug: { brandId: brand.id, slug: category.slug } },
        update: {},
        create: { brandId: brand.id, garmentType, name: category.name, slug: category.slug, position },
      });
    }
  }
  for (const code of PERMISSIONS) {
    await prisma.permission.upsert({ where: { code }, update: {}, create: { code } });
  }
  for (const code of ROLE_CODES) {
    const name = code.split('_').map((w) => w[0] + w.slice(1).toLowerCase()).join(' ');
    const role = await prisma.role.upsert({ where: { code }, update: {}, create: { code, name } });
    for (const permissionCode of ROLE_PERMISSIONS[code]) {
      const { id: permissionId } = await prisma.permission.findUniqueOrThrow({ where: { code: permissionCode } });
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId } },
        update: {},
        create: { roleId: role.id, permissionId },
      });
    }
  }
  for (const [position, [slug, name]] of DESIGN_CATEGORIES.entries()) {
    await prisma.designCategory.upsert({ where: { slug }, update: {}, create: { slug, name, position } });
  }

  const counts = {
    brands: await prisma.brand.count(),
    categories: await prisma.category.count(),
    colours: await prisma.colour.count(),
    sizes: await prisma.size.count(),
    roles: await prisma.role.count(),
    permissions: await prisma.permission.count(),
    designCategories: await prisma.designCategory.count(),
    products: await prisma.product.count(),
  };
  console.log(counts);
}

main().finally(() => prisma.$disconnect());
