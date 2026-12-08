import { Injectable } from '@nestjs/common';
import type { Request, Response } from 'express';
import { sha256, token } from '../common/crypto';
import { PrismaService } from '../prisma.service';
import type { Owner } from './ownership';

const COOKIE = 'sid';
const LIFETIME = 30 * 24 * 60 * 60 * 1000;
// Staff accounts can change the shop, so they sign in again each working day.
const STAFF_LIFETIME = 12 * 60 * 60 * 1000;
const GUEST = 'gid';

export interface CurrentUser {
  id: string;
  email: string | null;
  name: string | null;
  role: string;
  permissions: string[];
}

@Injectable()
export class SessionService {
  constructor(private readonly prisma: PrismaService) {}

  private read(request: Request, name = COOKIE): string | undefined {
    return request.headers.cookie?.split(';').map((c) => c.trim()).find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);
  }

  private options() {
    return { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/' };
  }

  /** Identifies this browser, so uploads and designs stay private to whoever made them. */
  guest(request: Request): string | undefined {
    const value = this.read(request, GUEST);
    return value ? sha256(value) : undefined;
  }

  ensureGuest(request: Request, response: Response): string {
    const existing = this.guest(request);
    if (existing) return existing;
    const value = token();
    response.cookie(GUEST, value, { ...this.options(), maxAge: LIFETIME });
    return sha256(value);
  }

  async owner(request: Request): Promise<Owner> {
    return { userId: (await this.user(request))?.id, guest: this.guest(request) };
  }

  async start(userId: string, response: Response): Promise<void> {
    const account = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { role: true } });
    const lifetime = account.role.code === 'CUSTOMER' ? LIFETIME : STAFF_LIFETIME;
    const value = token();
    await this.prisma.session.create({ data: { userId, refreshTokenHash: sha256(value), expiresAt: new Date(Date.now() + lifetime) } });
    response.cookie(COOKIE, value, { ...this.options(), maxAge: lifetime });
  }

  async end(request: Request, response: Response): Promise<void> {
    const value = this.read(request);
    if (value) await this.prisma.session.deleteMany({ where: { refreshTokenHash: sha256(value) } });
    response.clearCookie(COOKIE, this.options());
  }

  async user(request: Request): Promise<CurrentUser | null> {
    const value = this.read(request);
    if (!value) return null;
    const session = await this.prisma.session.findUnique({
      where: { refreshTokenHash: sha256(value) },
      include: { user: { include: { role: { include: { permissions: { include: { permission: true } } } } } } },
    });
    if (!session || session.expiresAt < new Date() || session.user.disabledAt) return null;
    const { user } = session;
    return { id: user.id, email: user.email, name: user.name, role: user.role.code, permissions: user.role.permissions.map((p) => p.permission.code) };
  }
}
