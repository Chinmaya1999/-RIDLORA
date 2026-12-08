// Cuts product photos out of the lookbook sheets: node scripts/prepare-photos.mjs
// Writes brand-assets/catalogue/<brand>/<garment>/<colour>-<n>.jpg. Colours are not altered.
import { mkdirSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import sharp from 'sharp';

const SRC = 'brand-assets/lookbook';
const OUT = 'brand-assets/catalogue';
rmSync(OUT, { recursive: true, force: true });

async function save(file, region, path, { pad = false } = {}) {
  let image = sharp(`${SRC}/${file}`).extract(region);
  if (pad) {
    // Widen a tall cell to 4:5 without cutting the model: a blurred backdrop, with the cell's edges faded into it.
    const extra = Math.max(0, Math.round(region.height * 0.8) - region.width);
    const left = Math.floor(extra / 2);
    const cellImage = await image.png().toBuffer();
    const wide = await sharp(cellImage).extend({ left, right: extra - left, extendWith: 'copy' }).png().toBuffer();
    const fade = Buffer.from(`<svg width="${region.width}" height="${region.height}"><defs><linearGradient id="g"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.1" stop-color="#fff"/><stop offset="0.9" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`);
    const feathered = await sharp(cellImage).ensureAlpha().composite([{ input: fade, blend: 'dest-in' }]).png().toBuffer();
    const backdrop = await sharp(wide).blur(24).png().toBuffer();
    image = sharp(backdrop).composite([{ input: feathered, left, top: 0 }]);
  }
  mkdirSync(dirname(path), { recursive: true });
  await sharp(await image.png().toBuffer())
    .resize(1000, 1250, { fit: 'cover', position: 'top', kernel: 'lanczos3' })
    .sharpen({ sigma: 0.9 })
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(path);
}
// A box centred on a point, kept inside the 1536 x 1024 sheet.
const within = (v, max) => Math.max(0, Math.min(max, Math.round(v)));
const around = (x, y, width, height) => ({ left: within(x - width / 2, 1536 - width), top: within(y - height / 2, 1024 - height), width, height });

// Ten-cell sheets: full view on top, portrait below.
const columns = [2, 309, 616, 923, 1230];
const sheets = [
  { brand: 'ridlora', file: 'ridlora-models.png', top: [2, 536], bottom: [542, 478], emblems: [[205, 850], [519, 855], [828, 866], [1150, 865], [1458, 862]], items: ['round-neck/jet-black', 'polo/off-white', 'pullover-hoodies/charcoal-grey', 'zip-hoodies/forest-green', 'polo/navy-blue'] },
  { brand: 'morvikafashion', file: 'morvikafashion-models.png', top: [2, 508], bottom: [515, 506], emblems: [[205, 838], [513, 845], [818, 840], [1135, 843], [1438, 845]], items: ['round-neck/jet-black', 'polo/off-white', 'pullover-hoodies/charcoal-grey', 'zip-hoodies/forest-green', 'round-neck/navy-blue'] },
];
let count = 0;
for (const s of sheets) {
  for (const [i, item] of s.items.entries()) {
    const base = `${OUT}/${s.brand}/${item}`;
    const cell = (row) => ({ left: columns[i], top: row[0], width: 304, height: row[1] });
    await save(s.file, cell(s.top), `${base}-1.jpg`, { pad: true });
    await save(s.file, cell(s.bottom), `${base}-2.jpg`);
    await save(s.file, around(...s.emblems[i], 160, 200), `${base}-3.jpg`);
    count += 3;
  }
}

// The two-brand grid adds six more colours: [item, model centre x, row top, row height, emblem].
const grid = [
  ['ridlora/pullover-hoodies/forest-green', 205, 544, 340, [248, 690]],
  ['ridlora/zip-hoodies/navy-blue', 585, 544, 340, [626, 690]],
  ['morvikafashion/round-neck/charcoal-grey', 953, 193, 345, [995, 342]],
  ['morvikafashion/polo/forest-green', 1335, 193, 345, [1373, 343]],
  ['morvikafashion/pullover-hoodies/off-white', 953, 544, 340, [995, 690]],
  ['morvikafashion/zip-hoodies/jet-black', 1325, 544, 340, [1380, 692]],
];
for (const [item, centre, top, height, [ex, ey]] of grid) {
  const file = 'both-brands-grid.png';
  await save(file, { left: centre - 138, top, width: 276, height }, `${OUT}/${item}-1.jpg`);
  await save(file, around((centre + ex) / 2, ey, 184, 230), `${OUT}/${item}-2.jpg`);
  await save(file, around(ex, ey, 128, 160), `${OUT}/${item}-3.jpg`);
  count += 3;
}
console.log(`${count} photos written to ${OUT}`);
