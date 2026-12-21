import * as THREE from "three";

/** A tube whose path can be rewritten every frame without reallocating. */
export class LiveTube {
  geometry: THREE.BufferGeometry;
  private pos: Float32Array;
  private nrm: Float32Array;
  constructor(
    public segs: number,
    public radial = 5,
  ) {
    const g = new THREE.BufferGeometry();
    const n = (segs + 1) * (radial + 1);
    this.pos = new Float32Array(n * 3);
    this.nrm = new Float32Array(n * 3);
    const idx: number[] = [];
    for (let i = 0; i < segs; i++)
      for (let j = 0; j < radial; j++) {
        const a = i * (radial + 1) + j;
        const b = (i + 1) * (radial + 1) + j;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    g.setIndex(idx);
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(this.nrm, 3));
    this.geometry = g;
  }
  /** pts: path samples (at least 2). radius(i01) tapers along the tube. */
  set(pts: THREE.Vector3[], radius: (u: number) => number) {
    const { segs, radial } = this;
    const m = pts.length - 1;
    const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3();
    const p = new THREE.Vector3(), q = new THREE.Vector3();
    const sample = (u: number, out: THREE.Vector3) => {
      const f = u * m;
      const i = Math.min(m - 1, Math.floor(f));
      return out.copy(pts[i]).lerp(pts[i + 1], f - i);
    };
    // initial frame
    sample(0, p);
    sample(Math.min(1, 1 / segs), q);
    T.subVectors(q, p).normalize();
    N.set(0, 0, 1);
    if (Math.abs(T.dot(N)) > 0.9) N.set(1, 0, 0);
    B.crossVectors(T, N).normalize();
    N.crossVectors(B, T).normalize();
    const prevT = T.clone();
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      sample(u, p);
      sample(Math.min(1, u + 1 / segs), q);
      if (i === segs) sample(u - 1 / segs, q).sub(p).negate().add(p);
      T.subVectors(q, p);
      if (T.lengthSq() < 1e-12) T.copy(prevT);
      T.normalize();
      // parallel transport
      const axis = new THREE.Vector3().crossVectors(prevT, T);
      const s = axis.length();
      if (s > 1e-6) {
        const ang = Math.asin(Math.min(1, s));
        axis.multiplyScalar(1 / s);
        N.applyAxisAngle(axis, ang);
        B.applyAxisAngle(axis, ang);
      }
      prevT.copy(T);
      const r = radius(u);
      for (let j = 0; j <= radial; j++) {
        const a = (j / radial) * Math.PI * 2;
        const c = Math.cos(a), sn = Math.sin(a);
        const k = (i * (radial + 1) + j) * 3;
        const nx = N.x * c + B.x * sn, ny = N.y * c + B.y * sn, nz = N.z * c + B.z * sn;
        this.nrm[k] = nx;
        this.nrm[k + 1] = ny;
        this.nrm[k + 2] = nz;
        this.pos[k] = p.x + nx * r;
        this.pos[k + 1] = p.y + ny * r;
        this.pos[k + 2] = p.z + nz * r;
      }
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.normal.needsUpdate = true;
    this.geometry.computeBoundingSphere();
  }
}

/** Static tube through points. */
export function tubeThrough(pts: THREE.Vector3[], r: number | ((u: number) => number), segs = 32, radial = 6) {
  const t = new LiveTube(segs, radial);
  const curve = new THREE.CatmullRomCurve3(pts);
  t.set(curve.getPoints(segs * 2), typeof r === "number" ? () => r : r);
  return t.geometry;
}

/**
 * A pothos leaf: cordate base, pointed tip, folded along the midrib and
 * drooping toward the tip. Base (petiole) at the origin, tip at +Y = 1.
 */
export function leafGeometry(cols = 9, rows = 12, fold = 0.22, droop = 0.18, twist = 0, width = 1) {
  const pos: number[] = [];
  const edge: number[] = [];
  const idx: number[] = [];
  const lobe = 0.16;
  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    for (let c = 0; c <= cols; c++) {
      const u = (c / cols) * 2 - 1; // -1..1 across
      const au = Math.abs(u);
      // lobes dip behind the petiole at mid-width, notch at the centre
      const y0 = -lobe * Math.pow(Math.sin(Math.PI * Math.min(1, au * 1.05)), 0.7) * (au > 0.02 ? 1 : 0);
      const y = y0 + (1 - y0) * v;
      // half-width along the blade
      const tt = Math.min(1, Math.max(0, (y + lobe) / (1 + lobe)));
      const hw = 0.5 * width * Math.pow(Math.sin(Math.PI * Math.pow(tt, 0.62)), 0.85);
      const x = u * hw;
      const z = fold * Math.abs(x) - droop * y * y + twist * x * y;
      pos.push(x, y, z);
      // 0 on the midrib, 1 on the margin (and along the base and tip rows)
      edge.push(Math.max(au, r === 0 ? 1 : 0));
    }
  }
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c;
      const b = a + cols + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aEdge", new THREE.Float32BufferAttribute(edge, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Rectangular moulding: a rect ring extruded along Z with a bevel. */
export function frameRing(w: number, h: number, band: number, depth: number, bevel = 0.03) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, -h / 2);
  s.lineTo(w / 2, -h / 2);
  s.lineTo(w / 2, h / 2);
  s.lineTo(-w / 2, h / 2);
  s.lineTo(-w / 2, -h / 2);
  const iw = w / 2 - band, ih = h / 2 - band;
  const hole = new THREE.Path();
  hole.moveTo(-iw, -ih);
  hole.lineTo(-iw, ih);
  hole.lineTo(iw, ih);
  hole.lineTo(iw, -ih);
  hole.lineTo(-iw, -ih);
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 1,
  });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** Lathe from a (radius, y) profile. */
export function lathe(profile: [number, number][], segs = 32) {
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segs,
  );
}

export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Section = { top: number; bottom: number; w: number; n?: number; zc?: number };

/**
 * Loft superellipse cross-sections along X. Sections are evaluated at
 * `steps` stations between x0 and x1; ends are capped.
 */
export function loftX(x0: number, x1: number, sec: (x: number) => Section, steps = 48, around = 28) {
  const pos: number[] = [];
  const idx: number[] = [];
  const ring = around + 1;
  for (let i = 0; i <= steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps;
    const s = sec(x);
    const yc = (s.top + s.bottom) / 2, hh = Math.max(1e-4, (s.top - s.bottom) / 2);
    const e = 2 / (s.n ?? 2.6);
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * Math.PI * 2;
      const c = Math.cos(a), sn = Math.sin(a);
      const y = yc + hh * Math.sign(sn) * Math.pow(Math.abs(sn), e);
      const z = (s.zc ?? 0) + Math.max(1e-4, s.w) * Math.sign(c) * Math.pow(Math.abs(c), e);
      pos.push(x, y, z);
    }
  }
  for (let i = 0; i < steps; i++)
    for (let j = 0; j < around; j++) {
      const a = i * ring + j, b = a + ring;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  // caps
  for (const [i, flip] of [[0, true], [steps, false]] as const) {
    const s = sec(i === 0 ? x0 : x1);
    const cIdx = pos.length / 3;
    pos.push(i === 0 ? x0 : x1, (s.top + s.bottom) / 2, s.zc ?? 0);
    for (let j = 0; j < around; j++) {
      const a = i * ring + j;
      if (flip) idx.push(cIdx, a + 1, a);
      else idx.push(cIdx, a, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Piecewise-linear lookup through sorted [x, y] knots. */
export function pw(knots: [number, number][]) {
  return (x: number) => {
    if (x <= knots[0][0]) return knots[0][1];
    for (let i = 1; i < knots.length; i++) {
      const [xa, ya] = knots[i - 1], [xb, yb] = knots[i];
      if (x <= xb) {
        const t = (x - xa) / (xb - xa);
        const s = t * t * (3 - 2 * t);
        return ya + (yb - ya) * s;
      }
    }
    return knots[knots.length - 1][1];
  };
}

/** A box between two points (for struts and arms). */
export function strut(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material) {
  const d = new THREE.Vector3().subVectors(b, a);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 6), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}
