import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AdminController } from './admin/admin.controller';
import { AuthController } from './auth/auth.controller';
import { PermissionsGuard } from './auth/permissions.guard';
import { SessionService } from './auth/session.service';
import { CatalogueController } from './catalogue/catalogue.controller';
import { MediaController } from './catalogue/media.controller';
import { CommerceController } from './commerce/commerce.controller';
import { OrdersService } from './commerce/orders.service';
import { PricingService } from './commerce/pricing.service';
import { RazorpayService } from './commerce/razorpay.service';
import { OriginGuard } from './common/origin.guard';
import { DesignsController } from './designs/designs.controller';
import { HealthController } from './health.controller';
import { NewsletterController } from './newsletter.controller';
import { PrismaService } from './prisma.service';

@Module({
  // In-memory limits suit one instance; move to Redis storage before running several.
  imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }])],
  controllers: [HealthController, CatalogueController, MediaController, NewsletterController, AuthController, CommerceController, DesignsController, AdminController],
  providers: [
    PrismaService, SessionService, PermissionsGuard, PricingService, OrdersService, RazorpayService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: OriginGuard },
  ],
})
export class AppModule {}
