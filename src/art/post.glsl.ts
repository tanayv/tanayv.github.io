// The glyph pass. Each output pixel belongs to a "unit" (one art pixel, uUnit
// device px square); units group into 4x4 cells and every cell prints one
// glyph. The scene arrives pre-rendered at SS samples per cell edge: R = tone
// (0 ink … 1 paper), GB = view-space normal, plus a depth texture.
//
// Backgrounds are drawn in the same pass on the same unit grid so the pixel
// art and the glyphs line up exactly.

export const POST_VERT = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const POST_FRAG = /* glsl */ `
precision highp float;
precision highp int;

uniform sampler2D tTone;
uniform sampler2D tDepth;
uniform vec2 uRes;        // canvas, device px
uniform float uUnit;      // device px per art pixel
uniform ivec2 uGrid;      // cells
uniform vec2 uOrigin;     // device px offset of the cell grid (top-left)
uniform int uSS;          // samples per cell edge
uniform float uNear;
uniform float uFar;
uniform float uTime;
uniform float uHover;
uniform float uFlash;
uniform int uBg;
uniform vec4 uBgA;        // per-background knobs
uniform vec4 uBgB;
uniform float uContrast;
uniform float uLift;
uniform float uEdge;      // 0 = no drawn outlines
uniform int uRaw;
uniform float uBands;
uniform float uBgPix;
uniform float uPhase;     // integrated drift clock (speeds up on hover for some cards)
uniform vec4 uShadow;     // contact shadow: centre and radii in background px
uniform float uBandSoft;         // debug: show the tone buffer

uniform vec3 cPaper;      // background paper
uniform vec3 cWhite;      // paper inside the object
uniform vec3 cInk;
uniform vec3 cFaint;
uniform vec3 cMid;
uniform vec3 cDeep;

out vec4 fragColor;

// ---------------------------------------------------------------- glyphs
// 4x4 bitmaps, row-major from the top-left, MSB first. The fourth row and
// column are the gutter, so lighter glyphs read as separate marks and the
// darkest ones fuse into solid ink.
// Ordered by ink coverage; LUM is the printed lightness of each glyph, so a
// tone maps to the pair of glyphs that bracket it and dithers between them.
const int RAMP_N = 11;
int rampGlyph(int i, ivec2 cell) {
  if (i <= 0) return 0xFFFF;          // █        16
  if (i == 1) return 0xFFFE;          // pinholes 15
  if (i == 2) return 0xFAFA;          // ▦ grid   12
  if (i == 3) return 0xEAEA;          // ▥        10
  if (i == 4) return 0xEEE0;          // ▪ 3x3     9
  if (i == 5) return 0xEAE0;          // ◦ ring    8
  if (i == 6) return ((cell.x + cell.y) & 1) == 0 ? 0x4E40 : 0xA4A0; // + ×  5
  if (i == 7) return 0x0A40;          // ˅         3
  if (i == 8) return 0x8020;          // ⁚         2
  if (i == 9) return 0x0400;          // .         1
  return 0x0000;
}
float rampLum(int i) {
  float ink[11] = float[11](16.0, 15.0, 12.0, 10.0, 9.0, 8.0, 5.0, 3.0, 2.0, 1.0, 0.0);
  return 1.0 - ink[clamp(i, 0, 10)] / 16.0;
}
// Dithering between the two bracketing glyphs is confined to a narrow zone
// at their boundary, so surfaces read as flat, distinct textures.
int pickGlyph(float tone, float b) {
  int i = 0;
  for (int k = 0; k < RAMP_N - 1; k++) {
    if (tone >= rampLum(k)) i = k;
  }
  int j = min(RAMP_N - 1, i + 1);
  if (i >= RAMP_N - 1) return RAMP_N - 1;
  float a = rampLum(i), c = rampLum(j);
  float f = (tone - a) / max(1e-4, c - a);
  if (uBands > 0.5) f = smoothstep(0.5 - uBandSoft, 0.5 + uBandSoft, f);
  return f > b ? j : i;
}
bool bitAt(int mask, ivec2 s) {
  int i = s.y * 4 + s.x;
  return ((mask >> (15 - i)) & 1) == 1;
}

float bayer4(ivec2 p) {
  int x = p.x & 3; int y = p.y & 3;
  int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(m[y * 4 + x]) + 0.5) / 16.0;
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float linDepth(float d) {
  float z = d * 2.0 - 1.0;
  return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
}

// Object id at a cell centre (alpha of the tone target; 1.0 = background).
float cellId(ivec2 c) {
  c = clamp(c, ivec2(0), uGrid - 1);
  ivec2 t = ivec2(c.x * uSS + uSS / 2, (uGrid.y - 1 - c.y) * uSS + uSS / 2);
  return texelFetch(tTone, t, 0).a;
}

// One depth sample at a cell centre (RT is bottom-up).
float cellDepth(ivec2 c) {
  c = clamp(c, ivec2(0), uGrid - 1);
  ivec2 t = ivec2(c.x * uSS + uSS / 2, (uGrid.y - 1 - c.y) * uSS + uSS / 2);
  float d = texelFetch(tDepth, t, 0).r;
  return d >= 0.99999 ? 1e4 : linDepth(d);
}

// ---------------------------------------------------------------- backgrounds
// All coordinates are in art pixels (units), y down, origin top-left.

// A stepped pixel "mountain" cloud, like the ones drifting behind
// structure.so's ship: a flat base with stair-stepped flanks.
float pixelCloud(vec2 p, vec2 at, float w, float h) {
  vec2 q = p - at;
  if (q.y > 0.0 || q.y < -h) return 0.0;
  float half_ = w * 0.5;
  float dx = abs(q.x);
  float lim = half_ * (1.0 + floor(q.y / 2.0) * 2.0 / h); // shrinks toward the peak, 2px risers
  lim = floor(lim / 6.0) * 6.0 + 2.0;            // stair-steps 6 px wide
  float edge = step(dx, lim);
  // a 2px darker baseline lip
  return edge * (q.y > -2.0 ? 2.0 : 1.0);
}

// Faint rows of tiny tildes — the paper texture behind everything.
float tildeTexture(vec2 p, float t, float speed) {
  float row = floor(p.y / 7.0);
  float y = mod(p.y, 7.0);
  float x = p.x + t * speed * (mod(row, 2.0) == 0.0 ? 1.0 : -0.6) + row * 13.0;
  float seg = floor(x / 9.0);
  float lx = mod(x, 9.0);
  if (hash12(vec2(seg, row)) < 0.45) return 0.0;
  // ~ : two pixel humps
  float on = 0.0;
  if (y == 2.0 && (lx == 1.0 || lx == 2.0 || lx == 5.0 || lx == 6.0)) on = 1.0;
  if (y == 3.0 && (lx == 0.0 || lx == 3.0 || lx == 4.0 || lx == 7.0)) on = 1.0;
  return on;
}

// Stepped gray clouds drifting across the top of a card: the shared sky
// that every card but the hero sits under. They stay above limitY.
vec3 clouds(vec2 p, vec2 size, float limitY, vec3 col) {
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float w = 30.0 + hash12(vec2(fi, 3.1)) * 46.0;
    float h = 6.0 + hash12(vec2(fi, 7.7)) * 8.0;
    float sp = 1.5 + hash12(vec2(fi, 1.3)) * 2.5;
    float span = size.x + w * 2.0;
    float x = mod(hash12(vec2(fi, 9.2)) * span + uPhase * sp, span) - w;
    float y = floor(h + 6.0 + hash12(vec2(fi, 5.5)) * max(1.0, limitY - h - 12.0));
    float c = pixelCloud(p, vec2(floor(x), y), w, h);
    if (c > 1.5) col = cMid; else if (c > 0.5) col = mix(cMid, cPaper, 0.5);
  }
  return col;
}

vec3 background(vec2 p, vec2 size) {
  vec3 col = cPaper;
  float t = uTime;
  if (tildeTexture(p, t, uBgA.w) > 0.5) col = cFaint;

  if (uBg == 4) {
    // ---- tiled wall (hero): grout lines, a slow patch of sun, dust motes
    float tile = uBgA.x;
    vec2 q = p - uBgA.yz;
    bool grout = mod(q.x, tile) < 1.0 || mod(q.y, tile) < 1.0;
    vec2 sc = vec2(size.x * (0.30 + 0.06 * sin(t * 0.07)), size.y * 0.22);
    float sun = length((p - sc) * vec2(0.55, 1.0)) / (size.y * 0.42);
    float lit = 1.0 - smoothstep(0.0, 1.0, sun);
    if (grout) col = lit > 0.55 ? mix(cFaint, cPaper, 0.35) : cFaint;
    else if (lit > 0.35 && bayer4(ivec2(p)) < lit * 0.4) col = vec3(1.0);
    for (int i = 0; i < 16; i++) {
      float fi = float(i);
      vec2 base = vec2(hash12(vec2(fi, 1.0)), hash12(vec2(fi, 2.0))) * size;
      vec2 drift = vec2(sin(t * 0.21 + fi) * 9.0, mod(t * (1.0 + hash12(vec2(fi, 3.0)) * 1.5) + base.y, size.y) - base.y);
      vec2 dp = floor(base + drift);
      vec2 dd = p - dp;
      if (dd.x >= 0.0 && dd.y >= 0.0 && dd.x < 2.0 && dd.y < 2.0 && lit > 0.12) col = cMid;
    }
    return col;
  }

  if (uBg == 1) {
    // ---- sea (Turkbox): clouds over a banded swell, rings round the line
    float horizon = floor(size.y * uBgA.x);
    col = clouds(p, size, horizon, col);
    if (p.y > horizon) {
      float d = p.y - horizon;
      float band = floor(d / 5.0);
      float speed = 6.0 + band * 3.0;
      float x = floor(p.x + t * speed * (mod(band, 2.0) == 0.0 ? 1.0 : -1.0) + band * 17.0);
      float y = mod(d, 5.0);
      float wv = mod(x, 14.0);
      bool crest = (y == 1.0 && wv > 3.0 && wv < 9.0) || (y == 2.0 && (wv == 2.0 || wv == 3.0 || wv == 9.0 || wv == 10.0));
      if (crest && hash12(vec2(floor(x / 14.0), band)) > 0.35) col = band < 1.0 ? cDeep : cMid;
      if (d < 1.0) col = cMid;
    }
    if (uBgB.z > 0.0) {
      vec2 q = (p - uBgB.xy) * vec2(1.0, 3.2);
      for (int k = 0; k < 3; k++) {
        float r = mod(t * 9.0 + float(k) * 9.0, 27.0);
        float fade = 1.0 - r / 27.0;
        if (abs(length(q) - r) < 0.9 && fade * uBgB.z > 0.25 && p.y > uBgB.y - 6.0) col = cDeep;
      }
    }
    return col;
  }

  col = clouds(p, size, size.y * 0.55, col);

  if (uBg == 2) {
    // ---- darkroom: dust drifting through the air
    for (int i = 0; i < 12; i++) {
      float fi = float(i);
      vec2 base = vec2(hash12(vec2(fi, 4.0)), hash12(vec2(fi, 8.0))) * size;
      vec2 dp = floor(vec2(mod(base.x + t * (1.0 + fi * 0.2), size.x), mod(base.y - t * 2.0, size.y)));
      if (floor(p) == dp) col = cMid;
    }
  } else if (uBg == 3) {
    // ---- track (Playground): streaming speed lines
    float row = floor(p.y / 3.0);
    float r = hash12(vec2(row, 4.0));
    if (r > 0.72 && mod(p.y, 3.0) == 0.0) {
      float len = 10.0 + r * 60.0;
      float period = len + 40.0 + hash12(vec2(row, 9.0)) * 120.0;
      float x = mod(p.x + uPhase * 26.0 * (0.6 + r), period);
      if (x < len) col = r > 0.9 ? cMid : mix(cMid, cPaper, 0.5);
    }
  }

  // a dithered contact shadow under grounded objects
  if (uShadow.z > 0.0) {
    vec2 q = (p - uShadow.xy) / uShadow.zw;
    float d = dot(q, q);
    if (d < 1.0 && bayer4(ivec2(p)) < (1.0 - d) * 0.55) col = d < 0.18 ? cDeep : cMid;
  }
  return col;
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) - uOrigin;
  vec2 unitF = floor(px / uUnit);
  ivec2 u = ivec2(unitF);
  ivec2 cell = ivec2(floor(unitF / 4.0));
  ivec2 sub = u - cell * 4;
  vec2 sizeUnits = vec2(uGrid * 4);

  vec3 bg = background(floor(unitF / uBgPix), floor(sizeUnits / uBgPix));

  if (px.x < 0.0 || px.y < 0.0 || cell.x >= uGrid.x || cell.y >= uGrid.y) {
    fragColor = vec4(uFlash > 0.5 ? cInk + cWhite - bg : bg, 1.0);
    return;
  }

  // ---- gather the cell
  float tone = 0.0;
  float cover = 0.0;
  vec2 nrm = vec2(0.0);
  int n = uSS * uSS;
  for (int j = 0; j < 4; j++) {
    if (j >= uSS) break;
    for (int i = 0; i < 4; i++) {
      if (i >= uSS) break;
      ivec2 t = ivec2(cell.x * uSS + i, (uGrid.y - 1 - cell.y) * uSS + j);
      float d = texelFetch(tDepth, t, 0).r;
      if (d < 0.99999) {
        vec4 s = texelFetch(tTone, t, 0);
        tone += s.r;
        nrm += s.gb * 2.0 - 1.0;
        cover += 1.0;
      }
    }
  }

  if (uRaw == 1) {
    vec2 rp = px / (vec2(uGrid) * 4.0 * uUnit);
    ivec2 t = ivec2(rp.x * float(uGrid.x * uSS), (1.0 - rp.y) * float(uGrid.y * uSS));
    float d = texelFetch(tDepth, t, 0).r;
    fragColor = d < 0.99999 ? vec4(vec3(texelFetch(tTone, t, 0).r), 1.0) : vec4(bg, 1.0);
    return;
  }
  if (cover == 0.0) {
    // A whole-frame flash (camera) washes the paper out.
    fragColor = vec4(uFlash > 0.5 ? cInk + cWhite - bg : bg, 1.0);
    return;
  }
  tone /= cover;
  nrm /= cover;
  float cov = cover / float(n);

  // ---- tone curve
  tone = clamp((tone - 0.5) * uContrast + 0.5 + uLift, 0.0, 1.0);

  // ---- outlines
  int glyph;
  float dC = cellDepth(cell);
  float dL = cellDepth(cell + ivec2(-1, 0));
  float dR = cellDepth(cell + ivec2(1, 0));
  float dU = cellDepth(cell + ivec2(0, -1));
  float dD = cellDepth(cell + ivec2(0, 1));
  float nearest = min(min(dL, dR), min(dU, dD));
  bool silhouette = cov < 1.0;
  bool occluded = dC < 1e3 && nearest < dC * (1.0 - 0.035 * uEdge) && uEdge > 0.0;
  // a different object in front of us, however close
  float iC = cellId(cell);
  ivec2 nb[4] = ivec2[4](ivec2(-1, 0), ivec2(1, 0), ivec2(0, -1), ivec2(0, 1));
  float dn[4] = float[4](dL, dR, dU, dD);
  for (int k = 0; k < 4; k++) {
    float iN = cellId(cell + nb[k]);
    if (dn[k] < 1e3 && abs(iN - iC) > 0.002 && iN < 0.999 && dn[k] < dC) occluded = true;
  }

  float b = bayer4(cell);
  int idx = pickGlyph(tone, b);
  glyph = rampGlyph(idx, cell);

  if (uEdge > 0.0 && silhouette) {
    // Silhouettes print as solid 3x3 blocks: the gutter keeps the grid
    // rhythm, but the stroke is heavy enough to hold a shape on the paper.
    glyph = 0xEEE0;
  } else if (uEdge > 0.0 && occluded) {
    // Where one thing passes in front of another, the far side breaks to
    // paper — a white halo, as in an ink drawing of overlapping shapes.
    glyph = tone < 0.55 ? 0x0400 : 0xEEE0;
  }

  vec3 paperIn = mix(bg, cWhite, smoothstep(0.0, 0.5, cov));
  vec3 col = bitAt(glyph, sub) ? cInk : paperIn;
  // the camera's flash: one hard beat of film negative
  if (uFlash > 0.5) col = cInk + cWhite - col;
  fragColor = vec4(col, 1.0);
}
`;
