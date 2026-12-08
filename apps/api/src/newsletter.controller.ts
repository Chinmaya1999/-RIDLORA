import { BadRequestException, Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { PrismaService } from './prisma.service';

const bodySchema = z.object({ email: z.email().max(254) });

@Controller('newsletter')
export class NewsletterController {
  constructor(private readonly prisma: PrismaService) {}

  // Same response for new and existing addresses, so subscribers cannot be probed.
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post()
  @HttpCode(204)
  async subscribe(@Body() body: unknown): Promise<void> {
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Enter a valid email address');
    const email = parsed.data.email.toLowerCase();
    await this.prisma.newsletterSubscriber.upsert({
      where: { email },
      create: { email },
      update: { unsubscribedAt: null },
    });
  }
}
