import { BRANDS } from '@platform/shared';
import { BRAND_CODES } from '@platform/types';
import { Reveal, Words } from '../../components/motion';
import { emblem } from '../../lib/media';
import { BRAND_COPY } from '../../lib/sections';

export default function AboutPage() {
  return (
    <>
      <section className="cutting-mat px-4 py-28 text-center">
        <h1 className="display text-4xl !uppercase md:text-7xl"><Words text="One house. Two identities." /></h1>
      </section>
      {BRAND_CODES.map((c) => (
        <section key={c} data-brand={c} className="thread px-4 py-24 text-center">
          <Reveal className="mx-auto max-w-xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={emblem(c)} alt={`${BRANDS[c].name} emblem`} className="mx-auto h-28 w-auto" />
            <h2 className="display mt-8 text-3xl md:text-5xl">{BRANDS[c].name}</h2>
            <p className="mt-5 text-muted">{BRAND_COPY[c].story}</p>
          </Reveal>
        </section>
      ))}
    </>
  );
}
