import { BadRequestException, Body, Controller, Get, HttpCode, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { hashPassword, verifyPassword } from '../common/crypto';
import { parse } from '../common/validate';
import { PrismaService } from '../prisma.service';
import { SessionService } from './session.service';

const credentials = z.object({ email: z.email().max(254).transform((v) => v.toLowerCase()), password: z.string().min(8).max(200) });
const registration = credentials.extend({ name: z.string().trim().min(1).max(80) });

@Controller('auth')
export class AuthController {
  constructor(private readonly prisma: PrismaService, private readonly sessions: SessionService) {}

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('register')
  async register(@Body() body: unknown, @Res({ passthrough: true }) response: Response) {
    const { email, password, name } = parse(registration, body);
    if (await this.prisma.user.findFirst({ where: { email } })) throw new BadRequestException('An account with this email already exists');
    const role = await this.prisma.role.findUniqueOrThrow({ where: { code: 'CUSTOMER' } });
    const user = await this.prisma.user.create({ data: { email, name, passwordHash: await hashPassword(password), roleId: role.id } });
    await this.sessions.start(user.id, response);
    return { email, name };
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  async login(@Body() body: unknown, @Res({ passthrough: true }) response: Response) {
    const { email, password } = parse(credentials, body);
    const user = await this.prisma.user.findFirst({ where: { email } });
    if (!user?.passwordHash || user.disabledAt || !(await verifyPassword(password, user.passwordHash))) {
      throw new UnauthorizedException('Email or password is incorrect');
    }
    await this.sessions.start(user.id, response);
    return { email, name: user.name };
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.sessions.end(request, response);
  }

  @Get('me')
  async me(@Req() request: Request) {
    return { user: await this.sessions.user(request) };
  }
}
