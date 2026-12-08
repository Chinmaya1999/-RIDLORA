// Renders garment mockups (not photographs) with the official logos.
//   node scripts/render-mockups.mjs
// Reads brand-assets/, writes apps/storefront/public/{brand,products}/.
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';

const K = 1.6; // render scale over the 1000x1250 design space
const W = 1000 * K;
const H = 1250 * K;
const OUT = 'apps/storefront/public';

const COLOURS = { 'jet-black': '#111111', 'off-white': '#F0EDE5', 'charcoal-grey': '#777B7D', 'forest-green': '#263C32', 'navy-blue': '#243A59' };
const BRANDS = {
  ridlora: { women: false, backdrop: [[236, 234, 229], [212, 209, 201]] },
  morvikafashion: { women: true, backdrop: [[243, 237, 233], [222, 210, 204]] },
};
const GARMENTS = ['round-neck', 'polo', 'pullover-hoodies', 'zip-hoodies'];
const HERO = { ridlora: 'pullover-hoodies/forest-green/front', morvikafashion: 'round-neck/off-white/front' };

// ---------- geometry ----------
const mx = (x) => 1000 - x;
/** Mirrors a left-hand path (absolute M/L/C/Q commands only) to the right side. */
const mirror = (d) => d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (_, x, y) => `${mx(Number(x))},${y}`);

function teeShapes(women, back) {
  const s = women
    ? { nx: 408, ny: 232, sx: 312, sy: 270, ax: 322, ay: 462, wx: 352, hx: 316, hy: 1050, ox: 208, oy: 438, ix: 284, iy: 478 }
    : { nx: 404, ny: 222, sx: 272, sy: 268, ax: 290, ay: 478, wx: 298, hx: 296, hy: 1082, ox: 156, oy: 482, ix: 256, iy: 532 };
  const dip = back ? s.ny + 34 : s.ny + (women ? 128 : 98);
  const neck = `C ${s.nx + 12},${dip - 18} 450,${dip} 500,${dip} C 550,${dip} ${mx(s.nx + 12)},${dip - 18} ${mx(s.nx)},${s.ny}`;
  const torso = `M ${s.nx},${s.ny} ${neck} L ${mx(s.sx)},${s.sy} C ${mx(s.ax - 14)},330 ${mx(s.ax - 4)},400 ${mx(s.ax)},${s.ay}
    C ${mx(s.ax)},600 ${mx(s.wx)},650 ${mx(s.wx)},750 C ${mx(s.wx)},860 ${mx(s.hx)},930 ${mx(s.hx)},${s.hy}
    C 620,${s.hy + 16} 380,${s.hy + 16} ${s.hx},${s.hy}
    C ${s.hx},930 ${s.wx},860 ${s.wx},750 C ${s.wx},650 ${s.ax},600 ${s.ax},${s.ay}
    C ${s.ax - 4},400 ${s.ax - 14},330 ${s.sx},${s.sy} Z`;
  const sleeve = `M ${s.sx + 6},${s.sy - 2} C ${s.sx - 50},${s.sy + 28} ${s.ox + 30},${s.oy - 90} ${s.ox},${s.oy}
    C ${s.ox + 30},${s.oy + 30} ${s.ix - 36},${s.iy + 2} ${s.ix},${s.iy} L ${s.ax + 6},${s.ay} C ${s.ax + 8},390 ${s.sx + 20},320 ${s.sx + 6},${s.sy - 2} Z`;
  const cuffStitch = `M ${s.ox + 10},${s.oy - 16} C ${s.ox + 44},${s.oy + 14} ${s.ix - 24},${s.iy - 16} ${s.ix + 6},${s.iy - 18}`;
  const hem = `M ${s.hx + 2},${s.hy - 24} C 380,${s.hy - 8} 620,${s.hy - 8} ${mx(s.hx + 2)},${s.hy - 24}`;
  const armhole = `M ${s.sx + 4},${s.sy} C ${s.sx + 22},330 ${s.ax + 8},390 ${s.ax + 2},${s.ay}`;
  return { s, dip, neck, torso, sleeve, cuffStitch, hem, armhole };
}

function describe(women, garment, back) {
  const layers = []; // { d, amp, blur, base, texture }
  const seams = [];
  const stitches = [];
  const folds = []; // [path, width, light(+)/dark(-)]
  const extras = []; // raw svg drawn over the finished garment
  const hoodie = garment.includes('hoodies');
  const add = (d, o = {}) => layers.push({ d, amp: 46, blur: 34, base: 0, texture: 'jersey', ...o });
  let logo;
  let label;

  if (!hoodie) {
    const t = teeShapes(women, back);
    const texture = garment === 'polo' ? 'pique' : 'jersey';
    if (!back) {
      // inside of the back neck, seen through the neckline
      add(`M ${t.s.nx},${t.s.ny} Q 500,${t.s.ny - 30} ${mx(t.s.nx)},${t.s.ny} ${t.neck.replace(/^C/, 'C')} Z`
        .replace(t.neck, `C ${mx(t.s.nx + 12)},${t.dip - 18} 550,${t.dip} 500,${t.dip} C 450,${t.dip} ${t.s.nx + 12},${t.dip - 18} ${t.s.nx},${t.s.ny}`),
        { amp: 4, blur: 10, base: -14, shade: 0.6 });
      label = { x: 500, y: t.s.ny + 14 };
    }
    add(t.torso, { texture });
    add(t.sleeve, { texture, amp: 30, blur: 18, base: 4 });
    add(mirror(t.sleeve), { texture, amp: 30, blur: 18, base: 4 });
    seams.push(t.armhole, mirror(t.armhole));
    stitches.push(t.hem, t.cuffStitch, mirror(t.cuffStitch));

    if (garment === 'round-neck') {
      add(`M ${t.s.nx},${t.s.ny} ${t.neck} L ${mx(t.s.nx - 17)},${t.s.ny + 5}
        C ${mx(t.s.nx - 3)},${t.dip + 6} 560,${t.dip + 24} 500,${t.dip + 24} C 440,${t.dip + 24} ${t.s.nx - 3},${t.dip + 6} ${t.s.nx - 17},${t.s.ny + 5} Z`,
        { amp: 9, blur: 4, base: 40, texture: 'rib' });
    } else {
      const n = t.s.nx;
      const y = t.s.ny;
      if (back) {
        add(`M ${n - 14},${y + 8} Q 500,${y - 34} ${mx(n - 14)},${y + 8} L ${mx(n - 8)},${y + 52} Q 500,${y + 20} ${n - 8},${y + 52} Z`, { amp: 10, blur: 5, base: 46, texture: 'rib' });
      } else {
        const end = t.dip + 112;
        add(`M 478,${t.dip - 4} L 522,${t.dip - 4} L 522,${end} L 478,${end} Z`, { amp: 7, blur: 3, base: 44, texture });
        const point = `M ${n},${y - 4} C ${n + 20},${y + 44} 462,${t.dip - 8} 500,${t.dip + 2} L 440,${t.dip + 46} C 420,${t.dip} ${n - 34},${y + 62} ${n - 36},${y + 22} Z`;
        add(point, { amp: 10, blur: 5, base: 52, texture: 'rib' });
        add(mirror(point), { amp: 10, blur: 5, base: 52, texture: 'rib' });
        extras.push([t.dip + 38, t.dip + 86].map((cy) => `<circle cx="500" cy="${cy}" r="7" fill="#222" stroke="#777" stroke-width="1.5"/><circle cx="500" cy="${cy}" r="2" fill="#888"/>`).join(''));
        stitches.push(`M 486,${t.dip + 8} L 486,${end - 8} L 514,${end - 8} L 514,${t.dip + 8}`);
      }
    }
    const a = t.s.ax;
    folds.push(
      [`M ${a + 2},${t.s.ay} Q ${a + 80},${t.s.ay + 40} ${a + 118},${t.s.ay + 120}`, 22, -1],
      [`M ${a + 8},${t.s.ay + 24} Q ${a + 60},${t.s.ay + 90} ${a + 70},${t.s.ay + 170}`, 18, 1],
      [`M ${mx(a + 4)},${t.s.ay + 6} Q ${mx(a + 70)},${t.s.ay + 30} ${mx(a + 130)},${t.s.ay + 96}`, 20, -1],
      [`M ${t.s.wx + 6},760 Q 410,790 470,770`, 26, 1], [`M ${t.s.wx + 4},800 Q 400,850 500,846`, 24, -1],
      [`M ${mx(t.s.wx + 6)},700 Q 590,760 540,860`, 28, -0.7], [`M 360,960 Q 450,935 560,975`, 30, 0.7],
      [`M 430,600 Q 450,760 425,1010`, 46, -0.45], [`M 590,640 Q 560,820 600,1040`, 52, 0.45],
    );
    logo = { x: women ? 590 : 605, y: women ? 492 : 478 };
  } else {
    const side = women ? 322 : 296;
    const waist = women ? 346 : 300;
    const shoulder = women ? 340 : 310;
    const torso = `M 415,292 C 450,322 550,322 585,292 L ${mx(shoulder)},330 C ${mx(side)},380 ${mx(side)},450 ${mx(side)},540
      C ${mx(waist)},680 ${mx(waist)},760 ${mx(side)},1070 C 620,1088 380,1088 ${side},1070 C ${waist},760 ${waist},680 ${side},540 C ${side},450 ${side},380 ${shoulder},330 Z`;
    const sleeve = `M ${shoulder + 8},328 C ${shoulder - 80},350 ${side - 78},470 ${side - 104},640 C ${side - 128},780 ${side - 148},880 ${side - 154},972
      L ${side - 62},994 C ${side - 38},880 ${side - 8},700 ${side + 14},548 C ${side + 20},450 ${shoulder + 30},370 ${shoulder + 8},328 Z`;
    const cuff = `M ${side - 154},968 L ${side - 62},990 L ${side - 72},1044 L ${side - 154},1024 Z`;
    const band = `M ${side},1062 C 380,1080 620,1080 ${mx(side)},1062 L ${mx(side + 8)},1122 C 620,1138 380,1138 ${side + 8},1122 Z`;

    if (!back) {
      add('M 398,306 C 372,190 420,112 500,112 C 580,112 628,190 602,306 C 560,346 440,346 398,306 Z', { amp: 52, blur: 26, base: -8 });
      add('M 432,296 C 424,200 456,160 500,160 C 544,160 576,200 568,296 C 540,330 460,330 432,296 Z', { amp: -20, blur: 16, base: -6, shade: 0.55 });
      label = { x: 500, y: 296 };
    }
    add(torso, { amp: 52, blur: 40 });
    add(sleeve, { amp: 40, blur: 22, base: 6 });
    add(mirror(sleeve), { amp: 40, blur: 22, base: 6 });
    for (const d of [cuff, mirror(cuff), band]) add(d, { amp: 14, blur: 8, base: 14, texture: 'rib' });

    if (back) {
      add('M 410,296 C 450,270 550,270 590,296 C 622,388 566,486 500,498 C 434,486 378,388 410,296 Z', { amp: 30, blur: 20, base: 48 });
      seams.push('M 500,284 L 500,492');
    } else {
      const lip = 'M 398,300 C 392,214 424,150 500,150 L 500,164 C 446,166 424,214 434,296 C 450,318 480,328 500,330 L 500,350 C 456,348 416,330 398,300 Z';
      add(lip, { amp: 12, blur: 7, base: 40 });
      add(mirror(lip), { amp: 12, blur: 7, base: 40 });
      if (garment === 'pullover-hoodies') {
        add('M 392,800 L 608,800 C 624,870 648,920 668,946 L 668,1040 L 332,1040 L 332,946 C 352,920 376,870 392,800 Z', { amp: 14, blur: 9, base: 50 });
        stitches.push('M 392,812 L 608,812', 'M 380,806 C 366,872 344,920 324,946', 'M 620,806 C 634,872 656,920 676,946');
        for (const x of [466, 534]) {
          const bend = x < 500 ? -12 : 12;
          extras.push(`<path d="M ${x},322 C ${x + bend},400 ${x - bend},450 ${x + bend / 2},530" fill="none" stroke="{ink}" stroke-width="6" stroke-linecap="round"/><rect x="${x + bend / 2 - 4}" y="526" width="8" height="30" rx="3" fill="#8d8d8b"/>`);
        }
      } else {
        extras.push(`<path d="M 500,332 L 500,1124" stroke="#1b1b1b" stroke-opacity=".7" stroke-width="13"/><path d="M 500,332 L 500,1124" stroke="#b9bab8" stroke-width="7" stroke-dasharray="3 3"/><rect x="494" y="346" width="12" height="36" rx="5" fill="#a9aaa8" stroke="#555"/>`);
        stitches.push('M 486,336 L 486,1064', 'M 514,336 L 514,1064');
        seams.push('M 392,820 L 350,970', 'M 608,820 L 650,970');
      }
    }
    seams.push(`M ${shoulder + 8},330 C ${shoulder + 30},400 ${side + 22},450 ${side + 14},548`, mirror(`M ${shoulder + 8},330 C ${shoulder + 30},400 ${side + 22},450 ${side + 14},548`));
    for (const [d, w, v] of [
      [`M ${side - 70},640 Q ${side - 40},690 ${side - 6},676`, 20, -1], [`M ${side - 96},700 Q ${side - 60},720 ${side - 34},760`, 22, 1],
      [`M ${side - 140},900 Q ${side - 100},880 ${side - 56},930`, 20, -1], [`M ${side - 130},935 Q ${side - 100},925 ${side - 66},962`, 14, 1],
      [`M ${side + 14},548 Q ${side + 90},590 ${side + 116},660`, 26, -0.8],
    ]) folds.push([d, w, v], [mirror(d), w, v * 0.8]);
    folds.push([`M ${side + 10},1000 Q 420,975 490,1030`, 24, -0.8], [`M ${mx(side + 10)},990 Q 590,1010 540,1040`, 24, 0.8], [`M 420,600 Q 400,700 430,780`, 40, 0.4]);
    logo = { x: women ? 592 : 600, y: 540 };
  }
  return { layers, seams, stitches, folds, extras: extras.join(''), logo: back ? undefined : logo, label };
}

// ---------- raster helpers ----------
const svg = (body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 1000 1250">${body}</svg>`);

async function grey(body, blur = 0, background = '#000') {
  let image = sharp(svg(`<rect width="1000" height="1250" fill="${background}"/>${body}`)).removeAlpha().toColourspace('b-w');
  if (blur) image = sharp(await image.png().toBuffer()).blur(blur * K).toColourspace('b-w');
  const { data } = await image.raw().toBuffer({ resolveWithObject: true });
  if (data.length !== W * H) throw new Error('expected a single channel');
  return data;
}

const hash = (x, y) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

/** Colour-independent work: height field, coverage, texture. */
async function sculpt(spec) {
  const height = new Float32Array(W * H);
  const cover = new Float32Array(W * H);
  const tone = new Float32Array(W * H).fill(1);
  const grain = new Float32Array(W * H);

  for (const layer of spec.layers) {
    const body = `<path d="${layer.d}" fill="#fff"/>`;
    const mask = await grey(body);
    const soft = await grey(body, layer.blur);
    for (let i = 0; i < mask.length; i++) {
      const m = mask[i] / 255;
      if (!m) continue;
      const x = i % W;
      const y = (i / W) | 0;
      const volume = Math.sqrt(Math.max(0, (soft[i] / 255 - 0.45) / 0.55));
      height[i] = height[i] * (1 - m) + (layer.base + layer.amp * volume) * m;
      cover[i] = Math.max(cover[i], m);
      tone[i] = tone[i] * (1 - m) + (layer.shade ?? 1) * m;
      let g = (hash(x, y) - 0.5) * 0.07 + (hash(x >> 2, y >> 1) - 0.5) * 0.035;
      if (layer.texture === 'rib') g += Math.sin((x / K) * 1.35) * 0.06;
      else if (layer.texture === 'pique') g += Math.sin((x / K) * 1.25) * Math.sin((y / K) * 1.25) * 0.075;
      else g += Math.sin((x / K) * 1.7) * 0.014;
      grain[i] = grain[i] * (1 - m) + g * m;
    }
  }

  const strokes = (sign) => spec.folds.filter((f) => Math.sign(f[2]) === sign)
    .map(([d, w, v]) => `<path d="${d}" fill="none" stroke="#fff" stroke-opacity="${Math.abs(v)}" stroke-width="${w}" stroke-linecap="round"/>`).join('');
  const up = await grey(strokes(1), 11);
  const down = await grey(strokes(-1), 11);
  const line = (d, w, extra = '') => `<path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" ${extra}/>`;
  const seam = await grey(spec.seams.map((d) => line(d, 2.4)).join(''), 0.7);
  const stitch = await grey(spec.stitches.map((d) => line(d, 1.3, 'stroke-dasharray="5 3"') + `<g transform="translate(0 5)">${line(d, 1.3, 'stroke-dasharray="5 3"')}</g>`).join(''), 0.35);
  const ripple = await grey(
    Array.from({ length: 90 }, (_, n) => `<ellipse cx="${150 + hash(n, 1) * 700}" cy="${200 + hash(n, 2) * 930}" rx="${14 + hash(n, 3) * 40}" ry="${30 + hash(n, 4) * 90}" transform="rotate(${hash(n, 5) * 80 - 40} ${150 + hash(n, 1) * 700} ${200 + hash(n, 2) * 930})" fill="${hash(n, 6) > 0.5 ? '#fff' : '#000'}" opacity=".5"/>`).join(''),
    14,
  );

  for (let i = 0; i < height.length; i++) {
    height[i] += (up[i] / 255) * 9 - (down[i] / 255) * 9 + (ripple[i] / 255) * 3.5 - (seam[i] / 255) * 3;
  }
  const silhouette = spec.layers.map((l) => `<path d="${l.d}" fill="#fff"/>`).join('');
  const shadow = await grey(`<g transform="translate(14 22)">${silhouette}</g>`, 24);
  return { height, cover, tone, grain, seam, stitch, shadow };
}

function paint(model, hex, backdrop) {
  const { height, cover, tone, grain, seam, stitch, shadow } = model;
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const luma = (rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722) / 255;
  const light = [-0.5, -0.5, 0.707];
  const out = Buffer.alloc(W * H * 3);
  const shading = new Float32Array(W * H);

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const t = Math.min(1, Math.hypot((x / W - 0.38) * 1.1, y / H - 0.3));
      const noise = (hash(x, y + 7) - 0.5) * 2.4;
      const bg = [0, 1, 2].map((c) => (backdrop[0][c] * (1 - t) + backdrop[1][c] * t) * (1 - (shadow[i] / 255) * 0.24) + noise);
      const a = cover[i];
      let pixel = bg;
      if (a) {
        const dx = x > 1 && x < W - 2 ? (height[i + 2] - height[i - 2]) * (K / 4) : 0;
        const dy = y > 1 && y < H - 2 ? (height[i + 2 * W] - height[i - 2 * W]) * (K / 4) : 0;
        const len = Math.hypot(dx, dy, 1);
        const lambert = (-dx * light[0] - dy * light[1] + light[2]) / len;
        const delta = Math.max(-0.75, Math.min(0.4, lambert - light[2])); // zero on flat cloth, so the colour stays true
        shading[i] = delta;
        const multiply = (1 + delta * (0.62 - luma * 0.28)) * tone[i] * (1 + grain[i] * (1.15 - luma * 0.7)) * (1 - (seam[i] / 255) * 0.3);
        const sheen = delta * 40 * (1 - luma) + grain[i] * 40 * (1 - luma) + (stitch[i] / 255) * (luma > 0.6 ? -38 : 34) - (seam[i] / 255) * 5;
        pixel = rgb.map((v, c) => v * multiply + sheen * tone[i] + noise * 0.4 + bg[c] * 0);
        if (a < 1) pixel = pixel.map((v, c) => v * a + bg[c] * (1 - a));
      }
      for (let c = 0; c < 3; c++) out[i * 3 + c] = Math.max(0, Math.min(255, pixel[c]));
    }
  }
  return { data: out, shading };
}

// ---------- logos ----------
async function trimmed(input) {
  return sharp(input).trim({ threshold: 12 }).png().toBuffer();
}

/** Black-on-white master to a transparent single-colour version; the shapes are untouched. */
async function singleColour(file, hex) {
  const { data, info } = await sharp(file).flatten({ background: '#fff' }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const out = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0; i < info.width * info.height; i++) {
    const alpha = Math.max(0, Math.min(255, (240 - data[i * info.channels]) * 1.15));
    out.set([...rgb, alpha], i * 4);
  }
  return trimmed(await sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer());
}

/** Lays the logo onto the cloth with a stitched edge shadow and the garment's own light. */
async function embroider(canvas, shading, logo, at, width, threadTexture) {
  const { data, info } = await sharp(logo).resize({ width: Math.round(width * K) }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const left = Math.round(at.x * K - info.width / 2);
  const top = Math.round(at.y * K - info.height / 2);
  const alphaAt = (x, y) => (x < 0 || y < 0 || x >= info.width || y >= info.height ? 0 : data[(y * info.width + x) * 4 + 3] / 255);

  for (let y = -2; y < info.height + 4; y++) {
    for (let x = -2; x < info.width + 4; x++) {
      const i = (top + y) * W + left + x;
      const a = alphaAt(x, y);
      const cast = alphaAt(x - 2, y - 3) * (1 - a) * 0.35;
      const relief = threadTexture ? (a - alphaAt(x - 2, y - 2)) * 28 + Math.sin((x + y * 1.6) * 1.05) * 11 : 0;
      for (let c = 0; c < 3; c++) {
        let v = canvas[i * 3 + c] * (1 - cast);
        if (a) {
          const thread = data[(y * info.width + x) * 4 + c] * (1 + shading[i] * 0.35) + relief;
          v = v * (1 - a) + thread * a;
        }
        canvas[i * 3 + c] = Math.max(0, Math.min(255, v));
      }
    }
  }
}

// ---------- main ----------
mkdirSync(`${OUT}/brand`, { recursive: true });
const turtle = await trimmed('brand-assets/ridlora-turtle-master.png');
const peacockMaster = 'brand-assets/morvikafashion-peacock-master.jpg';
const peacockInk = await singleColour(peacockMaster, '#111111');
const peacockIvory = await singleColour(peacockMaster, '#F0EDE5');
for (const [name, logo] of [['ridlora', turtle], ['morvikafashion', peacockInk], ['morvikafashion-ivory', peacockIvory]]) {
  await sharp(logo).resize({ width: 640 }).png().toFile(`${OUT}/brand/${name}.png`);
}

let count = 0;
for (const [brand, { women, backdrop }] of Object.entries(BRANDS)) {
  for (const garment of GARMENTS) {
    const dir = `${OUT}/products/${brand}/${garment}`;
    mkdirSync(dir, { recursive: true });
    for (const view of ['front', 'back']) {
      const spec = describe(women, garment, view === 'back');
      const model = await sculpt(spec);
      for (const [colour, hex] of Object.entries(COLOURS)) {
        const { data, shading } = paint(model, hex, backdrop);
        const dark = !['off-white', 'charcoal-grey'].includes(colour);
        const ink = colour === 'off-white' ? '#d8d4c9' : colour === 'jet-black' ? '#262626' : '#e6e2d8';
        const overlays = spec.extras.replaceAll('{ink}', ink)
          + (spec.label ? `<rect x="${spec.label.x - 56}" y="${spec.label.y - 11}" width="112" height="23" fill="#f4f1ea"/><text x="${spec.label.x}" y="${spec.label.y + 4}" text-anchor="middle" font-family="Helvetica, Arial" font-size="${brand === 'ridlora' ? 12 : 8}" letter-spacing="1" fill="#1a1a1a">${brand.toUpperCase()}</text>` : '');
        const base = await sharp(data, { raw: { width: W, height: H, channels: 3 } })
          .composite(overlays ? [{ input: svg(overlays) }] : [])
          .removeAlpha().raw().toBuffer();
        if (spec.logo) {
          // The turtle is used exactly as supplied. The peacock changes thread colour for contrast.
          if (brand === 'ridlora') await embroider(base, shading, turtle, spec.logo, 124, false);
          else await embroider(base, shading, dark ? peacockIvory : peacockInk, spec.logo, 100, true);
        }
        const full = () => sharp(base, { raw: { width: W, height: H, channels: 3 } });
        await full().resize(1000, 1250).webp({ quality: 84 }).toFile(`${dir}/${colour}-${view}.webp`);
        count += 1;
        // Background-free cut-outs for the homepage. The tightened edge avoids a pale fringe on dark pages.
        {
          const edge = Buffer.from(Uint8Array.from(model.cover, (a) => Math.round(Math.max(0, Math.min(1, (a - 0.5) * 2)) * 255)));
          const rgba = await full().joinChannel(edge, { raw: { width: W, height: H, channels: 1 } }).png().toBuffer();
          await sharp(rgba).resize(800, 1000).webp({ quality: 86 }).toFile(`${dir}/${colour}-cut${view === 'back' ? '-back' : ''}.webp`);
          count += 1;
        }
        // Transparent cut-out for the homepage campaign panels.
        if (HERO[brand] === `${garment}/${colour}/${view}`) {
          const alpha = Buffer.from(Uint8Array.from(model.cover, (a) => Math.round(a * 255)));
          await full().joinChannel(alpha, { raw: { width: W, height: H, channels: 1 } })
            .png().toBuffer()
            .then((png) => sharp(png).resize(1000, 1250).webp({ quality: 88 }).toFile(`${OUT}/products/${brand}/hero.webp`));
        }
        if (spec.logo) {
          await full()
            .extract({ left: Math.round((spec.logo.x - 120) * K), top: Math.round((spec.logo.y - 150) * K), width: 240 * K, height: 300 * K })
            .resize(800, 1000).webp({ quality: 86 }).toFile(`${dir}/${colour}-detail.webp`);
          count += 1;
        }
      }
    }
    console.log(brand, garment);
  }
}
console.log(`${count} images written`);
