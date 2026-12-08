import { z } from 'zod';
import { COLOUR_CODES } from '@platform/types';

export const MIN_PHOTOS = 2;
export const MAX_PHOTOS = 20;

export const photoSchema = z.object({ key: z.string().regex(/^[A-Za-z0-9_-]{20,64}$/), colour: z.enum(COLOUR_CODES).nullable() });
export const newPhotosSchema = z
  .array(photoSchema)
  .min(MIN_PHOTOS, `Add at least ${MIN_PHOTOS} photos`)
  .max(MAX_PHOTOS)
  .refine((photos) => new Set(photos.map((p) => p.key)).size === photos.length, 'The same photo was added twice');
