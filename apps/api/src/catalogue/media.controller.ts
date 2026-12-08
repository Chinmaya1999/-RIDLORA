import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { PrismaService } from '../prisma.service';

/** Serves product photos only; customer artwork is never reachable through this route. */
@Throttle({ default: { limit: 2400, ttl: 60_000 } })
@Controller('media')
export class MediaController {
  constructor(private readonly prisma: PrismaService) {}

  @Get(':key')
  async photo(@Param('key') key: string, @Res() response: Response) {
    const used = await this.prisma.productImage.findFirst({ where: { storageKey: key }, select: { id: true } });
    const blob = used && (await this.prisma.fileBlob.findUnique({ where: { key } }));
    if (!blob) throw new NotFoundException();
    response.setHeader('content-type', blob.mimeType);
    response.setHeader('cache-control', 'public, max-age=31536000, immutable');
    response.send(Buffer.from(blob.data));
  }
}
