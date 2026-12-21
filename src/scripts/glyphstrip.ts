// A small 2D cousin of the 3D glyph renderer (src/art): a scalar field is
// sampled once per 4x4 cell and printed with the same glyph ramp, ink on
// paper. Cheap enough to run inside UI (the Work menu) on a 2D canvas.

// 4x4 glyph bitmaps, darkest first, and the lightness each one prints at
const RAMP = [0xffff, 0xfffe, 0xfafa, 0xeaea, 0xeee0, 0xeae0, 0x4e40, 0x0a40, 0x8020, 0x0400, 0x0000];
const LUM = [16, 15, 12, 10, 9, 8, 5, 3, 2, 1, 0].map((n) => 1 - n / 16);
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

/** tone at a cell centre: 0 = ink .. 1 = paper. x, y in art px; t in seconds;
 *  k is the eased "excitement" (0..1, e.g. while an item is hovered) */
export type Field = (x: number, y: number, w: number, h: number, t: number, k: number) => number;

function glyphFor(tone: number, cx: number, cy: number) {
  let i = 0;
  for (let n = 0; n < RAMP.length - 1; n++) if (tone >= LUM[n]) i = n;
  if (i >= RAMP.length - 1) return 0;
  const a = LUM[i], b = LUM[i + 1];
  // dither only near the boundary between two glyphs, as the 3D pass does
  let f = (tone - a) / Math.max(1e-4, b - a);
  f = Math.min(1, Math.max(0, (f - 0.5) / 0.36 + 0.5));
  const j = f > BAYER[(cy & 3) * 4 + (cx & 3)] ? i + 1 : i;
  if (j === 6) return (cx + cy) & 1 ? 0xa4a0 : 0x4e40; // + and × alternate
  return RAMP[j];
}

const rgb = (c: string) => {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
};
// ImageData is RGBA in memory; a Uint32 view is little-endian ABGR
const pack = ([r, g, b]: number[]) => ((0xff << 24) | (b << 16) | (g << 8) | r) >>> 0;
const hex = (c: string) => pack(rgb(c));

export function glyphStrip(canvas: HTMLCanvasElement, field: Field, { ink = "#161514", paper = "#fbfaf8" } = {}) {
  const ctx = canvas.getContext("2d")!;
  const PAPER = hex(paper);
  const base = rgb(ink);
  let INK = pack(base);
  // a hovered item can lend the ink its colour, eased in and out
  let tintTo = base, tint = 0, tintOn = 0;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  let raf = 0, t = 0, last = 0, k = 0, excite = 0;
  let img: ImageData | null = null, buf: Uint32Array | null = null;
  let unit = 1, cols = 0, rows = 0;

  function size() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    unit = Math.max(1, Math.round(dpr));
    const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    cols = Math.floor(W / (unit * 4));
    rows = Math.floor(H / (unit * 4));
    img = ctx.createImageData(W, H);
    buf = new Uint32Array(img.data.buffer);
  }

  function draw() {
    if (!img || !buf) size();
    const W = canvas.width;
    buf!.fill(PAPER);
    const aw = cols * 4, ah = rows * 4;
    for (let cy = 0; cy < rows; cy++) {
      for (let cx = 0; cx < cols; cx++) {
        const g = glyphFor(field(cx * 4 + 2, cy * 4 + 2, aw, ah, t, k), cx, cy);
        if (!g) continue;
        for (let sy = 0; sy < 4; sy++) {
          for (let sx = 0; sx < 4; sx++) {
            if (!((g >> (15 - (sy * 4 + sx))) & 1)) continue;
            const x0 = (cx * 4 + sx) * unit, y0 = (cy * 4 + sy) * unit;
            for (let yy = 0; yy < unit; yy++) buf!.fill(INK, (y0 + yy) * W + x0, (y0 + yy) * W + x0 + unit);
          }
        }
      }
    }
    ctx.putImageData(img!, 0, 0);
  }

  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    k += (excite - k) * (1 - Math.exp(-dt * 6));
    tint += (tintOn - tint) * (1 - Math.exp(-dt * 6));
    INK = pack(base.map((v, i) => Math.round(v + (tintTo[i] - v) * tint)));
    draw();
    raf = requestAnimationFrame(frame);
  }

  return {
    start() {
      size();
      if (reduce.matches) return draw();
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    },
    stop() {
      cancelAnimationFrame(raf);
      raf = 0;
    },
    /** 0..1: e.g. 1 while a menu item is hovered; a colour tints the ink */
    excite(v: number, color?: string) {
      excite = v;
      if (color) tintTo = rgb(color);
      tintOn = v > 0 && color ? 1 : 0;
      if (reduce.matches) {
        tint = tintOn;
        INK = pack(base.map((c, i) => Math.round(c + (tintTo[i] - c) * tint)));
        if (raf === 0 && img) draw();
      }
    },
  };
}

// ---------------------------------------------------------------- fields

const fract = (v: number) => v - Math.floor(v);
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** After the reference: a column of nested rounded squares, stacked like a
 *  totem, flowing down the strip while their rings pulse inward. */
export const totem: Field = (x, y, w, h, t, k) => {
  const P = w * 0.9; // one unit per strip width
  const yy = y - t * (6 + 22 * k);
  const cy = Math.round(yy / P) * P;
  const dx = Math.abs(x - w / 2) / (w * 0.46);
  const dy = Math.abs(yy - cy) / (P * 0.5);
  const r = Math.pow(dx ** 4 + dy ** 4, 0.25); // superellipse: a rounded square
  if (r > 1) return 1;
  const rings = r * 4 + t * (0.5 + 1.5 * k);
  const line = fract(rings) < 0.24;
  // between the rings, a soft shade that deepens toward each unit's centre
  return line ? 0.04 : clamp(0.7 + 0.28 * r);
};

/** Interference: two sets of rings from points drifting up and down the
 *  strip, printing a moiré that the glyph ramp turns into texture. */
export const moire: Field = (x, y, w, h, t, k) => {
  const a = { x: w * 0.2, y: h * (0.5 + 0.4 * Math.sin(t * 0.7)) };
  const b = { x: w * 0.8, y: h * (0.5 + 0.4 * Math.sin(t * 0.7 + 2.4)) };
  const s = 0.3 + 0.1 * k;
  const v = Math.sin(Math.hypot(x - a.x, y - a.y) * s - t * 3) + Math.sin(Math.hypot(x - b.x, y - b.y) * s - t * 3);
  return clamp(0.72 + v * 0.22);
};

/** A dithered swell: bands of tone rolling down the strip like a slow
 *  wave, sharpening into ink at the crests. */
export const swell: Field = (x, y, w, h, t, k) => {
  const v = Math.sin(y * 0.16 - t * (2 + 4 * k) + Math.sin(x * 0.12 + t) * 1.4);
  return clamp(0.62 - v * 0.55);
};

export const FIELDS = { totem, moire, swell };
