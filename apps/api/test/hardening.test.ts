import { describe, expect, it } from 'vitest';
import { owns } from '../src/auth/ownership';
import { weakPassword } from '../src/auth/password';
import { PermissionsGuard } from '../src/auth/permissions.guard';
import { Budget } from '../src/common/limits';
import { OriginGuard } from '../src/common/origin.guard';

const context = (request: object, handler = () => {}) =>
  ({ switchToHttp: () => ({ getRequest: () => request }), getHandler: () => handler }) as never;

describe('private files and designs', () => {
  const record = { userId: 'u1', guestHash: 'g1' };
  it('allow only the account or browser that made them', () => {
    expect(owns({ userId: 'u1' }, record)).toBe(true);
    expect(owns({ guest: 'g1' }, record)).toBe(true);
    expect(owns({ userId: 'u2', guest: 'g2' }, record)).toBe(false);
    expect(owns({}, { userId: null, guestHash: null })).toBe(false);
  });
});

describe('limits', () => {
  it('refuses past the limit and forgets after the window', () => {
    const budget = new Budget(2, 1000);
    budget.add('a', 1, 0);
    budget.add('a', 1, 0);
    expect(() => budget.check('a', 1, 'stop', 500)).toThrow('stop');
    expect(() => budget.check('b', 1, 'stop', 500)).not.toThrow();
    expect(() => budget.check('a', 1, 'stop', 1500)).not.toThrow();
  });
});

describe('new passwords', () => {
  it('rejects easy ones', () => {
    for (const bad of ['password1', 'aaaaaaaa', '98765432', 'chinmaya2024']) expect(weakPassword(bad, 'chinmaya@example.com')).not.toBeNull();
    expect(weakPassword('blue-Kettle-47', 'chinmaya@example.com')).toBeNull();
  });
});

describe('admin access', () => {
  const guard = (user: object | null, needed?: string) =>
    new PermissionsGuard({ get: () => needed } as never, { user: async () => user } as never).canActivate(context({}));
  it('is denied by default', async () => {
    await expect(guard(null, 'orders:read')).rejects.toThrow('Sign in required');
    await expect(guard({ id: '1', permissions: [] }, 'orders:read')).rejects.toThrow('access');
    await expect(guard({ id: '1', permissions: ['orders:read'] })).rejects.toThrow('access');
    await expect(guard({ id: '1', permissions: ['orders:read'] }, 'orders:read')).resolves.toBe(true);
  });
});

describe('cross-site requests', () => {
  it('blocks writes from other websites', () => {
    process.env.CORS_ORIGINS = 'http://shop.test';
    const guard = new OriginGuard();
    expect(() => guard.canActivate(context({ method: 'POST', headers: { origin: 'http://evil.test' } }))).toThrow();
    expect(guard.canActivate(context({ method: 'POST', headers: { origin: 'http://shop.test' } }))).toBe(true);
  });
});
