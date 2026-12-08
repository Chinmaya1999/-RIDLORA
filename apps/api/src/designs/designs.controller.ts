import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Post, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { designDocumentSchema, fitsPrintArea } from '@platform/design-engine';
import { printZones } from '@platform/shared';
import { COLOUR_CODES, SIZE_CODES } from '@platform/types';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { owns } from '../auth/ownership';
import { SessionService } from '../auth/session.service';
import { Budget } from '../common/limits';
import { objectId } from '../commerce/pricing.service';
import { sha256, token } from '../common/crypto';
import { parse } from '../common/validate';
import { PrismaService } from '../prisma.service';
import { imageInfo } from './image-info';

const saveSchema = z.object({
  brand: z.enum(['men', 'women']),
  slug: z.string().max(120),
  colour: z.enum(COLOUR_CODES),
  size: z.enum(SIZE_CODES),
  name: z.string().trim().min(1).max(80),
  document: designDocumentSchema,
  previewId: objectId,
  printIds: z.array(objectId).max(7),
  originalIds: z.array(objectId).max(60),
});

const MB = 1024 * 1024;
// Stops anyone filling the database. The shop-wide cap holds even if addresses are faked.
const perVisitor = new Budget(150 * MB, 60 * 60_000);
const shopWide = new Budget(1000 * MB, 24 * 60 * 60_000);

@Controller()
export class DesignsController {
  constructor(private readonly prisma: PrismaService, private readonly sessions: SessionService) {}

  @Throttle({ default: { limit: 40, ttl: 60_000 } })
  @Post('uploads')
  async upload(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const data: unknown = request.body;
    if (!Buffer.isBuffer(data)) throw new BadRequestException('Send a PNG or JPEG image');
    const info = imageInfo(data);
    if (!info || info.width < 1 || info.height < 1 || info.width > 8000 || info.height > 8000) throw new BadRequestException('Send a PNG or JPEG up to 8000 pixels');
    const busy = 'Upload limit reached. Please try again later.';
    perVisitor.check(request.ip ?? '', data.length, busy);
    shopWide.check('all', data.length, busy);
    perVisitor.add(request.ip ?? '', data.length);
    shopWide.add('all', data.length);
    const guest = this.sessions.ensureGuest(request, response);
    const key = token(24);
    await this.prisma.fileBlob.create({ data: { key, mimeType: info.mime, data: new Uint8Array(data) } });
    const asset = await this.prisma.uploadedAsset.create({
      data: {
        userId: (await this.sessions.user(request))?.id, kind: 'CUSTOMER_UPLOAD', storageKey: key, ownerHash: guest,
        mimeType: info.mime, byteSize: data.length, width: info.width, height: info.height, checksum: sha256(data.toString('base64')),
      },
    });
    return { id: asset.id, url: `/api/v1/files/${key}`, width: info.width, height: info.height };
  }

  // Keys are 192-bit random values, so a file is reachable only by someone given its address.
  @Throttle({ default: { limit: 600, ttl: 60_000 } })
  @Get('files/:key')
  async file(@Param('key') key: string, @Res() response: Response) {
    const blob = await this.prisma.fileBlob.findUnique({ where: { key } });
    if (!blob) throw new NotFoundException();
    response.setHeader('content-type', blob.mimeType);
    response.setHeader('cache-control', 'private, max-age=86400');
    response.send(Buffer.from(blob.data));
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('designs')
  async save(@Body() body: unknown, @Req() request: Request) {
    const input = parse(saveSchema, body);
    const product = await this.prisma.product.findFirst({
      where: { slug: input.slug, status: 'ACTIVE', customisable: true, brand: { is: { slug: input.brand } } },
      include: { category: true },
    });
    if (!product) throw new BadRequestException('This product cannot be customised');

    const zones = printZones(product.category.garmentType);
    const used = input.document.surfaces.filter((s) => s.layers.length > 0);
    if (!used.length) throw new BadRequestException('Add something to your design first');
    for (const surface of used) {
      const zone = zones.find((z) => z.placement === surface.placement);
      if (!zone) throw new BadRequestException('That placement is not available on this garment');
      if (!surface.layers.every((l) => fitsPrintArea(l, zone))) throw new BadRequestException('Artwork must stay inside the print area');
    }

    const ids = [input.previewId, ...input.printIds, ...input.originalIds];
    const imageIds = used.flatMap((s) => s.layers.flatMap((l) => (l.type === 'image' ? [l.assetId] : [])));
    if (!imageIds.every((id) => input.originalIds.includes(id))) throw new BadRequestException('An uploaded image is missing');
    const assets = await this.prisma.uploadedAsset.findMany({ where: { id: { in: ids } } });
    const owner = await this.sessions.owner(request);
    // Ids can be guessed, so each file must also belong to the caller. Same answer for both failures.
    const mine = assets.every((a) => owns(owner, { userId: a.userId, guestHash: a.ownerHash }));
    // A new preview or print file cannot be one that another design already uses.
    const reused = assets.some((a) => a.designId && !input.originalIds.includes(a.id));
    if (assets.length !== new Set(ids).size || !mine || reused) throw new BadRequestException('An uploaded file is missing. Please add it again.');

    const user = await this.sessions.user(request);
    const brandId = product.brandId;
    const design = await this.prisma.customDesign.create({
      data: {
        userId: user?.id, guestTokenHash: owner.guest, brandId, productId: product.id, name: input.name,
        colour: input.colour, size: input.size, document: input.document,
      },
    });
    for (const surface of used) {
      for (const [position, layer] of surface.layers.entries()) {
        await this.prisma.designLayer.create({
          data: { designId: design.id, placement: surface.placement as never, position, type: layer.type, data: layer, assetId: layer.type === 'image' ? layer.assetId : null },
        });
      }
    }
    // Files are linked once; one already belonging to another design is left with it.
    for (const asset of assets) {
      if (asset.designId) continue;
      const kind = asset.id === input.previewId ? 'MOCKUP' : input.printIds.includes(asset.id) ? 'PRINT_EXPORT' : 'CUSTOMER_UPLOAD';
      await this.prisma.uploadedAsset.update({ where: { id: asset.id }, data: { designId: design.id, kind, userId: user?.id } });
    }
    return { id: design.id, preview: `/api/v1/files/${assets.find((a) => a.id === input.previewId)!.storageKey}` };
  }

  @Get('account/designs')
  async mine(@Req() request: Request) {
    const user = await this.sessions.user(request);
    if (!user) return [];
    const designs = await this.prisma.customDesign.findMany({
      where: { userId: user.id }, orderBy: { createdAt: 'desc' },
      include: { assets: true, product: { include: { brand: true } } },
    });
    return designs.map((d) => ({
      id: d.id, name: d.name, brand: d.product.brand.slug, slug: d.product.slug, colour: d.colour, size: d.size, document: d.document,
      preview: d.assets.filter((a) => a.kind === 'MOCKUP').map((a) => `/api/v1/files/${a.storageKey}`)[0] ?? null,
      assets: d.assets.filter((a) => a.kind === 'CUSTOMER_UPLOAD').map((a) => ({ id: a.id, url: `/api/v1/files/${a.storageKey}` })),
    }));
  }
}
