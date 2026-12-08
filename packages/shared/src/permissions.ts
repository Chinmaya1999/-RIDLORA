import type { RoleCode } from '@platform/types';

export const PERMISSIONS = [
  'products:read', 'products:write', 'inventory:write', 'orders:read', 'orders:write', 'refunds:write',
  'shipping:write', 'designs:review', 'designs:library', 'marketing:write', 'customers:read', 'reports:read',
  'staff:manage', 'settings:manage', 'audit:read',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Record<RoleCode, readonly Permission[]> = {
  SUPER_ADMIN: PERMISSIONS,
  PRODUCT_MANAGER: ['products:read', 'products:write', 'inventory:write', 'reports:read'],
  ORDER_MANAGER: ['products:read', 'orders:read', 'orders:write', 'refunds:write', 'shipping:write', 'customers:read'],
  DESIGN_MANAGER: ['orders:read', 'designs:review', 'designs:library'],
  MARKETING_MANAGER: ['products:read', 'marketing:write', 'reports:read'],
  CUSTOMER: [],
};
