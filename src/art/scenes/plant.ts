import * as THREE from "three";
import type { SceneSetup } from "../engine";
import { tinted, tone, type Tint } from "../materials";
import { LiveTube, frameRing, leafGeometry, rng, smooth, tubeThrough } from "../geo";

// The centrepiece: a pothos in a mirror-mosaic planter, hung on three cords
// in front of an empty gilt frame on a tiled wall. Vines sway at rest; on
// hover they grow, unfurling new leaves as their tips pass.

type Vine = {
  az: number;      // azimuth on the rim
  elev: number;    // launch angle above horizontal
  len: number;     // full length
  rest: number;    // fraction shown at rest
  sag: number;     // gravity
  curl: number;    // lateral turn per unit length
  phase: number;
  tube: LiveTube;
  mesh: THREE.Mesh;
  leaves: { s: number; side: number; size: number; roll: number; mesh: THREE.Mesh; spin: number }[];
  pts: THREE.Vector3[];
};

export default function build(): SceneSetup {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 3, 14);
  camera.position.set(0, -0.55, 7.2);
  camera.lookAt(0, 0.12, 0);

  const root = new THREE.Group();
  scene.add(root);

  // ---- the frame: dark moulding, a gilt slip, a thin dark sight edge (it
  // warms to brown on hover, with the leaves)
  // hover colours: each leaf lands between a deep emerald and a sappy
  // yellow-green, the vines follow, and the frame warms to brown
  const LEAF: Tint = { ink: ["#1c5e2e", "#4c8a1c"], paper: ["#d9ebd1", "#e8f0c6"], stagger: true };
  const VINE: Tint = { ink: "#2f5a22", paper: "#d6e6c8", stagger: true };
  const BROWN: Tint = { ink: "#5c3a1c", paper: "#eadcc6" };
  const frame = new THREE.Group();
  frame.position.set(0, 0.12, -0.55);
  const wood = tone({ base: 0.26, key: 0.95, ambient: 0.12, spec: 0.25, shine: 16 });
  const gilt = tone({ base: 0.95, key: 0.85, ambient: 0.4, spec: 0.7, shine: 30 });
  const W = 3.1, H = 2.4;
  const outer = new THREE.Mesh(frameRing(W, H, 0.16, 0.12, 0.04), tinted(wood, BROWN));
  const slip = new THREE.Mesh(frameRing(W - 0.36, H - 0.36, 0.07, 0.06, 0.018), tinted(gilt, BROWN));
  slip.position.z = 0.05;
  const sight = new THREE.Mesh(frameRing(W - 0.5, H - 0.5, 0.03, 0.05, 0.0), tinted(tone({ base: 0.2 }), BROWN));
  sight.position.z = 0.02;
  frame.add(outer, slip, sight);
  scene.add(frame); // the frame is on the wall: it never moves

  // ---- the hanging planter, pivoting on its hook
  const hookY = 2.12;
  const pivot = new THREE.Group();
  pivot.position.set(0, hookY, 0.45);
  root.add(pivot);
  const hang = new THREE.Group();
  hang.position.set(0, -hookY, -0.45); // children are placed in root space
  pivot.add(hang);

  const potC = new THREE.Vector3(0, -0.36, 0.45);
  const R = 0.5;
  const open = 0.98; // polar angle where the bowl is cut open
  const rimY = potC.y + R * Math.cos(open);
  const rimR = R * Math.sin(open);

  const bowlGeo = new THREE.SphereGeometry(R, 48, 28, 0, Math.PI * 2, open, Math.PI - open);
  const mirror = tone({ base: 0.9, key: 0.5, ambient: 0.55, spec: 0.6, shine: 30, mosaic: 24, side: THREE.DoubleSide });
  const bowl = new THREE.Mesh(bowlGeo, mirror);
  bowl.position.copy(potC);
  hang.add(bowl);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(rimR, 0.018, 6, 40), tone({ base: 0.9, spec: 0.5 }));
  lip.rotation.x = Math.PI / 2;
  lip.position.set(potC.x, rimY, potC.z);
  hang.add(lip);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(rimR * 0.97, 32), tone({ base: 0.16, grain: 0.6, grainScale: 60 }));
  soil.rotation.x = -Math.PI / 2;
  soil.position.set(potC.x, rimY - 0.04, potC.z);
  hang.add(soil);

  // three twisted cords from the hook to the rim
  const cordMat = tone({ base: 0.88, ambient: 0.35, ridges: 0.45, ridgeFreq: 60, ridgeAxis: 1 });
  const hookP = new THREE.Vector3(0, hookY - 0.04, 0.45);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const end = new THREE.Vector3(potC.x + Math.cos(a) * rimR * 1.02, rimY - 0.02, potC.z + Math.sin(a) * rimR * 1.02);
    const mid = hookP.clone().lerp(end, 0.55);
    hang.add(new THREE.Mesh(tubeThrough([hookP, mid, end], 0.017, 24, 5), cordMat));
  }
  // knot and hook
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), cordMat);
  knot.position.copy(hookP);
  hang.add(knot);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 16, Math.PI * 1.6), tone({ base: 0.3, spec: 0.6 }));
  hook.position.set(0, hookY + 0.03, 0.45);
  hook.rotation.z = -0.4;
  scene.add(hook);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 6), tone({ base: 0.3 }));
  stem.position.set(0, hookY + 0.27, 0.45);
  scene.add(stem);

  // ---- vines
  const leafGeo = leafGeometry(9, 12, 0.08, 0.1, 0, 0.68);
  // Leaves are shaded nearly flat, each at one of three values, so in 1-bit
  // every blade reads as its own heart-shaped patch with a pale midrib.
  const leafMat = tone({ base: 0.6, key: 0.4, ambient: 0.5, spec: 0.06, shine: 18, vein: 0.3, edgeInk: 0.85, side: THREE.DoubleSide });
  const LEAF_TONES = [0.38, 0.58, 0.8];
  let leafN = 0;
  const vineMat = tone({ base: 0.42, ambient: 0.3 });
  const rand = rng(7);
  // az: 0 = right, π/2 = toward the viewer, π = left, 3π/2 = back
  const specs: Omit<Vine, "tube" | "mesh" | "leaves" | "pts" | "phase">[] = [
    // as in the photo: a compact crown of upright leaves round the rim,
    // and two uneven strands falling from the front
    { az: 0.75, elev: -0.1, len: 1.65, rest: 0.8, sag: 3.6, curl: 0.1 },
    { az: 2.45, elev: -0.1, len: 1.25, rest: 0.85, sag: 3.6, curl: -0.15 },
    { az: 0.3, elev: 1.1, len: 0.75, rest: 0.9, sag: 1.6, curl: 0.2 },
    { az: 2.8, elev: 1.15, len: 0.8, rest: 0.9, sag: 1.6, curl: -0.2 },
    { az: 4.4, elev: 1.35, len: 0.6, rest: 0.95, sag: 1.4, curl: 0.15 },
    { az: 5.4, elev: 1.3, len: 0.65, rest: 0.92, sag: 1.5, curl: -0.15 },
    { az: 3.6, elev: 0.9, len: 0.9, rest: 0.88, sag: 2.0, curl: -0.2 },
    { az: 0.15, elev: 0.6, len: 0.7, rest: 0.88, sag: 2.2, curl: 0.2 },
    // new shoots that only appear on hover
    { az: 2.2, elev: 0.2, len: 1.35, rest: 0.0, sag: 3.2, curl: -0.3 },
    { az: 0.05, elev: 0.4, len: 1.3, rest: 0.0, sag: 2.8, curl: 0.3 },
    { az: 4.9, elev: 1.4, len: 0.9, rest: 0.0, sag: 1.4, curl: 0.2 },
  ];
  const STEPS = 40;
  const vines: Vine[] = specs.map((sp, i) => {
    const tube = new LiveTube(STEPS, 5);
    // the vines go green with the leaves
    const mesh = new THREE.Mesh(tube.geometry, tinted(vineMat, VINE));
    mesh.frustumCulled = false;
    hang.add(mesh);
    const leaves: Vine["leaves"] = [];
    let s = 0.06 + rand() * 0.05;
    let side = rand() > 0.5 ? 1 : -1;
    while (s < sp.len - 0.02) {
      const lm = tinted(leafMat, LEAF);
      lm.uniforms.base.value = LEAF_TONES[(leafN++ * 2 + i) % 3];
      const m = new THREE.Mesh(leafGeo, lm);
      m.matrixAutoUpdate = false;
      m.frustumCulled = false;
      hang.add(m);
      const nearPot = 1 - Math.min(1, s / 1.2);
      leaves.push({ s, side, size: (0.4 + 0.22 * nearPot) * (0.9 + rand() * 0.2), roll: (rand() - 0.5) * 1.1, mesh: m, spin: rand() * 6 });
      side = -side;
      s += 0.34 + rand() * 0.12;
    }
    return { ...sp, phase: rand() * 6.28, tube, mesh, leaves, pts: Array.from({ length: STEPS + 1 }, () => new THREE.Vector3()) };
  });

  const up = new THREE.Vector3(0, 1, 0);
  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  const drawn: THREE.Vector3[] = Array.from({ length: STEPS + 1 }, () => new THREE.Vector3());
  const potCenter = potC.clone();
  let grow = 0;

  function growVine(v: Vine, t: number, shown: number, sway: number) {
    // a turtle that launches outward from the rim and is pulled down
    const p = new THREE.Vector3(potC.x + Math.cos(v.az) * rimR * 0.85, rimY - 0.01, potC.z + Math.sin(v.az) * rimR * 0.85);
    const out = new THREE.Vector3(Math.cos(v.az), 0, Math.sin(v.az));
    const dir = out.clone().multiplyScalar(Math.cos(v.elev)).addScaledVector(up, Math.sin(v.elev)).normalize();
    const L = Math.max(0.001, v.len * shown);
    const ds = L / STEPS;
    v.pts[0].copy(p);
    for (let i = 1; i <= STEPS; i++) {
      const s = i * ds;
      // gravity grows with distance from the pot
      dir.addScaledVector(up, -v.sag * ds * (0.35 + Math.min(1.2, s)));
      // lateral curl and wind
      const w = sway * (0.5 + s) * Math.sin(t * 0.9 + v.phase + s * 2.2);
      dir.applyAxisAngle(up, (v.curl + w * 0.6) * ds);
      dir.x += w * ds * 0.8;
      dir.normalize();
      p.addScaledVector(dir, ds);
      // keep clear of the bowl
      tmp.subVectors(p, potCenter);
      const d = tmp.length();
      if (d < R + 0.035) p.copy(potCenter).addScaledVector(tmp.normalize(), R + 0.035);
      v.pts[i].copy(p);
    }
    // Draw the vine only as far as its last leaf (plus a short tip), so a
    // growing shoot never trails a bare straight stem ahead of its leaves.
    let reach = 0.08;
    for (const lf of v.leaves) if (lf.s <= L) reach = Math.max(reach, lf.s + 0.05);
    const f = Math.min(STEPS, (Math.min(L, reach) / L) * STEPS);
    const n = Math.max(1, Math.ceil(f));
    for (let i = 0; i < n; i++) drawn[i].copy(v.pts[i]);
    drawn[n].copy(v.pts[n - 1]).lerp(v.pts[Math.min(STEPS, n)], f - (n - 1));
    v.tube.set(drawn.slice(0, n + 1), (u) => 0.013 * (1 - 0.45 * u));
    v.mesh.visible = shown > 0.01;

    // leaves along the path
    for (const lf of v.leaves) {
      const behind = L - lf.s;
      const k = smooth(0.0, 0.16, behind); // unfurl after the tip passes
      if (k <= 0.001) {
        lf.mesh.visible = false;
        continue;
      }
      lf.mesh.visible = true;
      const f = Math.min(STEPS - 1, (lf.s / L) * STEPS);
      const i0 = Math.floor(f);
      const at = tmp.copy(v.pts[i0]).lerp(v.pts[i0 + 1], f - i0);
      const tan = tmp2.subVectors(v.pts[i0 + 1], v.pts[i0]).normalize();
      // petiole points sideways off the vine and a little up/out
      const side = new THREE.Vector3().crossVectors(tan, up);
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
      side.normalize().multiplyScalar(lf.side);
      const outward = new THREE.Vector3(at.x - potC.x, 0, at.z - potC.z).normalize();
      const flutter = Math.sin(t * 1.6 + lf.spin) * (0.06 + 0.1 * sway);
      // blade axis: out to its side of the pot (in the picture plane) and
      // drooping; blades turn their faces to the viewer like a real pothos
      // turns to the window
      const sx = Math.sign(at.x - potC.x + 1e-3);
      // follow the vine (up in the crown, down on the trailers), splayed
      // out to its side and drooping a little
      const yAx = new THREE.Vector3(sx * 0.5 + side.x * 0.35, -0.45 + 0.35 * (1 - k), 0.18)
        .addScaledVector(tan, 0.55)
        .addScaledVector(outward, 0.15)
        .normalize();
      yAx.applyAxisAngle(new THREE.Vector3(0, 0, 1), lf.roll * 0.6 + flutter);
      const face = new THREE.Vector3(-0.1, 0.35, 1).normalize();
      let zAx = face.clone().addScaledVector(yAx, -face.dot(yAx)).normalize();
      zAx.applyAxisAngle(yAx, lf.roll * 0.5);
      const xAx = new THREE.Vector3().crossVectors(yAx, zAx).normalize();
      zAx = new THREE.Vector3().crossVectors(xAx, yAx);
      const sc = lf.size * (0.25 + 0.75 * k);
      const base = at.clone().addScaledVector(yAx, 0.03);
      lf.mesh.matrix.makeBasis(xAx.multiplyScalar(sc), yAx.multiplyScalar(sc), zAx.multiplyScalar(sc)).setPosition(base);
    }
  }

  return {
    scene,
    camera,
    bg: "tiles",
    bgA: [44, 10, 6, 0],
    contrast: 1.2,
    lift: 0.02,
    edge: 1,
    update(f, u) {
      const target = f.hover;
      grow += (target - grow) * Math.min(1, f.dt * 0.9);
      const sway = 0.12 + 0.18 * f.hover;
      for (const v of vines) {
        const shown = Math.min(1, v.rest + (1 - v.rest) * smooth(0, 1, grow) + 0.015 * Math.sin(f.t * 0.4 + v.phase));
        growVine(v, f.t, Math.max(0, shown), sway);
      }
      // the whole planter swings on its hook
      pivot.rotation.z = Math.sin(f.t * 0.55) * (0.018 + 0.03 * f.hover);
      pivot.rotation.x = Math.sin(f.t * 0.43 + 1) * 0.012;
      // it also turns on its cord toward the pointer; the frame stays put
      pivot.rotation.y = Math.sin(f.t * 0.2) * 0.18 + f.px * 0.25;
    },
  };
}
