import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import type { Request } from 'express';

/** CSRF defence for cookie-authenticated writes: a browser's Origin must be one of ours. */
@Injectable()
export class OriginGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return true;
    const origin = request.headers.origin;
    const allowed = (process.env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim());
    if (origin && !allowed.includes(origin)) throw new ForbiddenException('Origin not allowed');
    return true;
  }
}
