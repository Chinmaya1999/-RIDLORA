/** Creates or promotes a staff account:  npm run admin:create -- you@example.com [ROLE] */
import { PrismaClient } from '@platform/database';
import { ROLE_CODES, type RoleCode } from '@platform/types';
import { hashPassword, token } from './common/crypto';

async function main() {
  const [email, roleArg = 'SUPER_ADMIN'] = process.argv.slice(2);
  if (!email?.includes('@') || !ROLE_CODES.includes(roleArg as RoleCode)) {
    throw new Error(`Usage: npm run admin:create -- you@example.com [${ROLE_CODES.join('|')}]`);
  }
  const prisma = new PrismaClient();
  try {
    const role = await prisma.role.findUniqueOrThrow({ where: { code: roleArg as RoleCode } });
    const password = token(12);
    const data = { roleId: role.id, passwordHash: await hashPassword(password) };
    const existing = await prisma.user.findFirst({ where: { email: email.toLowerCase() } });
    if (existing) {
      await prisma.user.update({ where: { id: existing.id }, data });
      await prisma.session.deleteMany({ where: { userId: existing.id } });
    } else await prisma.user.create({ data: { ...data, email: email.toLowerCase(), name: 'Staff' } });
    console.log(`\n  Account: ${email}\n  Role:    ${roleArg}\n  Password (shown once): ${password}\n`);
  } finally {
    await prisma.$disconnect();
  }
}

void main();
