import { Injectable } from '@nestjs/common';
import type { Request, Response } from 'express';
import { sha256, token } from '../common/crypto';
import { PrismaService } from '../prisma.service';

const COOKIE = 'sid';
const LIFETIME = 30 * 24 * 60 * 60 * 1000;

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

  private read(request: Request): string | undefined {
    return request.headers.cookie?.split(';').map((c) => c.trim()).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  }

  private options() {
    return { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/' };
  }

  async start(userId: string, response: Response): Promise<void> {
    const value = token();
    await this.prisma.session.create({ data: { userId, refreshTokenHash: sha256(value), expiresAt: new Date(Date.now() + LIFETIME) } });
    response.cookie(COOKIE, value, { ...this.options(), maxAge: LIFETIME });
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
