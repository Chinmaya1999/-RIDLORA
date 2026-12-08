import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Permission } from '@platform/shared';
import type { Request } from 'express';
import { SessionService } from './session.service';

export const Requires = (permission: Permission) => SetMetadata('permission', permission);

/** Denies by default: every admin route must declare the permission it needs. */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly sessions: SessionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { actorId?: string }>();
    const user = await this.sessions.user(request);
    if (!user) throw new UnauthorizedException('Sign in required');
    const needed = this.reflector.get<string | undefined>('permission', context.getHandler());
    if (!needed || !user.permissions.includes(needed)) throw new ForbiddenException('You do not have access to this');
    request.actorId = user.id;
    return true;
  }
}
