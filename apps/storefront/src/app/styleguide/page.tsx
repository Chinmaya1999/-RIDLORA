import { GARMENT_COLOURS, BRANDS, embroideryThreadFor, formatINR } from '@platform/shared';
import { BRAND_CODES, COLOUR_CODES } from '@platform/types';
import { Button } from '@platform/ui';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Design system' };

export default function StyleguidePage() {
  return (
    <main>
      {BRAND_CODES.map((code) => (
        <section key={code} data-brand={code} className="px-6 py-20">
          <div className="mx-auto max-w-5xl space-y-10">
            <header>
              <p className="text-xs uppercase tracking-[0.3em] text-muted">{BRANDS[code].audience}</p>
              <h1 className="display mt-3 text-4xl break-words md:text-7xl">{BRANDS[code].name}</h1>
              <p className="mt-4 max-w-prose text-muted">{BRANDS[code].tagline} Prices read as {formatINR(149900)}.</p>
            </header>
            <ul className="grid grid-cols-2 gap-4 md:grid-cols-5">
              {COLOUR_CODES.map((colour) => (
                <li key={colour}>
                  <div
                    className="flex aspect-[3/4] items-end p-3 text-xs"
                    style={{ background: GARMENT_COLOURS[colour].hex, color: embroideryThreadFor(colour) }}
                  >
                    {GARMENT_COLOURS[colour].hex}
                  </div>
                  <p className="mt-2 text-sm">{GARMENT_COLOURS[colour].name}</p>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-3">
              <Button>Primary action</Button>
              <Button variant="outline">Secondary action</Button>
              <Button disabled>Unavailable</Button>
            </div>
          </div>
        </section>
      ))}
    </main>
  );
}
