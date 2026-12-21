import * as THREE from "three";

// Every object renders to the same "tone" target: R = lightness that the
// glyph pass prints (0 = solid ink, 1 = bare paper), GB = view-space normal
// for outline detection. Lighting is a fixed studio rig defined in view
// space, so turning an object never drags its highlights around with it.

export type ToneOpts = {
  /** albedo lightness 0..1 */
  base?: number;
  /** strength of the key light */
  key?: number;
  /** ambient floor */
  ambient?: number;
  /** specular strength and tightness */
  spec?: number;
  shine?: number;
  /** rim light off the silhouette */
  rim?: number;
  /** object-space procedural grain (leatherette, cork, etc.) */
  grain?: number;
  grainScale?: number;
  /** stripe pattern along local Y (knurling, rope twists) */
  ridges?: number;
  ridgeFreq?: number;
  /** 0/1/2 = along x/y/z; 3 = around the local Y axis (knurling) */
  ridgeAxis?: 0 | 1 | 2 | 3;
  flat?: boolean;
  side?: THREE.Side;
  /** per-facet random brightness, for mirror mosaics */
  facets?: number;
  clip?: THREE.Plane[];
  /** leaf veins (leaf space: x across, y base→tip) */
  vein?: number;
  /** grout lines on a sphere centred at the object origin: count around */
  mosaic?: number;
  /** ink the rim of geometry that carries an aEdge attribute (0 centre, 1 edge) */
  edgeInk?: number;
  /** albedo multiplier texture (red channel), sampled by uv */
  map?: THREE.Texture;
};

const VERT = /* glsl */ `
#include <clipping_planes_pars_vertex>
varying vec3 vN;
varying vec3 vV;
varying vec3 vObj;
varying float vEdge;
varying vec2 vUv;
attribute float aEdge;
void main() {
  vObj = position;
  vEdge = aEdge;
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec4 mvPosition = mv;
  #include <clipping_planes_vertex>
  vV = -mv.xyz;
  vN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}
`;

const FRAG = /* glsl */ `
#include <clipping_planes_pars_fragment>
uniform float uId;
uniform float base, key, ambient, spec, shine, rim, grain, grainScale, ridges, ridgeFreq, facets, uTime, flatShade, vein, mosaic, edgeInk;
varying float vEdge;
varying vec2 vUv;
#ifdef USE_TMAP
uniform sampler2D tMap;
#endif
uniform int ridgeAxis;
varying vec3 vN;
varying vec3 vV;
varying vec3 vObj;

float h3(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float vnoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
}

void main() {
  #include <clipping_planes_fragment>
  vec3 N = normalize(vN);
  if (flatShade > 0.5) N = normalize(cross(dFdx(-vV), dFdy(-vV)));
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(vV);

  // studio rig, view space: key from upper-left-front, fill from the right
  vec3 L1 = normalize(vec3(-0.55, 0.75, 0.6));
  vec3 L2 = normalize(vec3(0.8, 0.1, 0.4));
  float d1 = max(dot(N, L1), 0.0);
  float d2 = max(dot(N, L2), 0.0);
  float alb = base;
  #ifdef USE_TMAP
  alb *= texture2D(tMap, vUv).r;
  #endif
  if (grain > 0.0) alb *= 1.0 - grain * vnoise(vObj * grainScale);
  if (ridges > 0.0) {
    float c = ridgeAxis == 0 ? vObj.x : (ridgeAxis == 1 ? vObj.y : (ridgeAxis == 2 ? vObj.z : atan(vObj.z, vObj.x) / 6.2831853));
    alb *= 1.0 - ridges * step(0.5, fract(c * ridgeFreq));
  }
  if (facets > 0.0) {
    float r = h3(floor(N * 7.0) + floor(vObj * 9.0));
    alb = mix(alb, r, facets);
    // a few tiles catch the light and wink
    float wink = step(0.965, fract(r * 13.0 + uTime * 0.25));
    alb += wink * 0.9;
  }
  if (mosaic > 0.0) {
    vec3 q = normalize(vObj);
    float lat = acos(clamp(q.y, -1.0, 1.0)) / 3.14159265 * mosaic * 0.5;
    float lon = (atan(q.z, q.x) / 6.2831853 + 0.5) * mosaic;
    vec2 cellId = floor(vec2(lon, lat));
    vec2 f = fract(vec2(lon, lat));
    float r = h3(vec3(cellId, 3.0));
    // each tile tilts a little, so it catches the light on its own schedule
    alb = r < 0.25 ? 0.2 : (r > 0.82 ? 1.4 : mix(0.62, 0.95, r));
    alb += step(0.93, fract(r * 7.0 + uTime * 0.18)) * 0.8;
    if (f.x < 0.12 || f.y < 0.12) alb = 0.35;
  }
  if (vein != 0.0) {
    float ax = abs(vObj.x);
    float mid = 1.0 - smoothstep(0.03, 0.07, ax);
    alb += vein * mid * step(0.05, vObj.y) * (1.0 - smoothstep(0.7, 0.95, vObj.y));
  }
  float lit = ambient + key * d1 + 0.35 * key * d2;
  float l = alb * lit;
  vec3 H = normalize(L1 + V);
  l += spec * pow(max(dot(N, H), 0.0), shine);
  l += rim * pow(1.0 - max(dot(N, V), 0.0), 3.0);
  if (edgeInk > 0.0) l *= 1.0 - edgeInk * smoothstep(0.8, 0.88, vEdge);
  gl_FragColor = vec4(clamp(l, 0.0, 1.0), N.xy * 0.5 + 0.5, uId);
}
`;

export const sharedTime = { value: 0 };

// Every material gets its own id, written to alpha, so the glyph pass can
// outline the boundary between two touching objects even when their depth
// and tone are nearly the same (overlapping leaves). Clone a material to
// give a mesh its own id.
// Ids up to ~0.72 are plain; 0.78..0.98 are reserved for objects that the
// glyph pass may print in colour (see `tinted`).
let nextId = 1;
export const newId = () => ((nextId++ * 37) % 181 + 2) / 255;
// Tint ids sit above the plain ids (≤ 182/255): 186..252, stepped by 13 so
// neighbours in a scene get well-separated hashes (13 is coprime with 67).
let nextTint = 0;
const newTintId = () => (186 + ((nextTint++ * 13) % 67)) / 255;

export function tone(o: ToneOpts = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: o.side ?? THREE.FrontSide,
    clipping: !!o.clip,
    clippingPlanes: o.clip ?? null,
    defines: o.map ? { USE_TMAP: "" } : {},
    uniforms: {
      base: { value: o.base ?? 0.8 },
      key: { value: o.key ?? 0.85 },
      ambient: { value: o.ambient ?? 0.28 },
      spec: { value: o.spec ?? 0 },
      shine: { value: o.shine ?? 24 },
      rim: { value: o.rim ?? 0 },
      grain: { value: o.grain ?? 0 },
      grainScale: { value: o.grainScale ?? 40 },
      ridges: { value: o.ridges ?? 0 },
      ridgeFreq: { value: o.ridgeFreq ?? 20 },
      ridgeAxis: { value: o.ridgeAxis ?? 1 },
      facets: { value: o.facets ?? 0 },
      vein: { value: o.vein ?? 0 },
      mosaic: { value: o.mosaic ?? 0 },
      edgeInk: { value: o.edgeInk ?? 0 },
      tMap: { value: o.map ?? null },
      flatShade: { value: o.flat ? 1 : 0 },
      uTime: sharedTime,
      uId: { value: newId() },
    },
  });
}

/** A hover colour. `ink` prints the glyph strokes and `paper` the cell
 *  ground; give a pair to have each object land somewhere between the two.
 *  `stagger` turns objects on one after another (leaves); otherwise they
 *  all turn together. Paper defaults to a pale wash of the ink. */
export type Tint = {
  ink: string | [string, string];
  paper?: string | [string, string];
  stagger?: boolean;
  /** how much faster than usual it comes in (1–4); for things on screen only
   *  briefly after hover starts */
  speed?: number;
};

const tintQueue: { id: number; tint: Tint }[] = [];
/** The engine drains this after building (and updating) its scene, and
 *  writes each id's colours into the scene's tint table. */
export const takeTints = () => tintQueue.splice(0);

/** Same look, new id in the tint range: the glyph pass prints it in `tint`
 *  as `uTint` rises on hover. */
export function tinted(m: THREE.ShaderMaterial, tint: Tint) {
  const c = withId(m);
  const id = newTintId();
  c.uniforms.uId = { value: id };
  tintQueue.push({ id, tint });
  return c;
}

/** Same look, new id. */
export function withId(m: THREE.ShaderMaterial) {
  const c = m.clone();
  c.uniforms.uTime = sharedTime;
  c.uniforms.uId = { value: newId() };
  return c;
}

// Glass multiplies the tone already in the target by a fresnel term (only
// the R channel; G/B pass through ×1). It does write depth, so its outline
// still prints against the background; draw it after everything inside it.
const GLASS_FRAG = /* glsl */ `
uniform float strength;
varying vec3 vN;
varying vec3 vV;
varying vec3 vObj;
void main() {
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(vV);
  float f = pow(1.0 - abs(dot(N, V)), 2.2);
  float m = clamp(1.0 - f * strength, 0.0, 1.0);
  gl_FragColor = vec4(m, 1.0, 1.0, 1.0);
}
`;

export function glass(strength = 0.85): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: GLASS_FRAG,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: true,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.ZeroFactor,
    blendDst: THREE.SrcColorFactor,
    uniforms: { strength: { value: strength } },
  });
}
