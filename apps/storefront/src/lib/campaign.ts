import 'server-only';
import type { BrandCode } from '@platform/types';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

export interface Campaign {
  video: string | null;
  image: string | null;
}

/** Real campaign media appears automatically once files are placed in public/campaign/. */
export function campaignFor(brand: BrandCode): Campaign {
  const find = (extensions: string[]) =>
    extensions.map((e) => `${brand.toLowerCase()}.${e}`).find((f) => existsSync(join(process.cwd(), 'public', 'campaign', f)));
  const video = find(['mp4', 'webm']);
  const image = find(['jpg', 'jpeg', 'webp', 'png']);
  return { video: video ? `/campaign/${video}` : null, image: image ? `/campaign/${image}` : null };
}
