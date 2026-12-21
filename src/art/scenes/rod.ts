import * as THREE from "three";
import type { SceneSetup } from "../engine";
import { tone } from "../materials";
import { LiveTube, smooth } from "../geo";

// Turkbox: a fishing rod reeling a mouse cursor out of the sea. At rest
// the cursor bobs half-submerged with rings spreading round the line; on
// hover the reel spins, the rod loads up, and the cursor swings clear,
// dripping.

const HORIZON = 0.6; // fraction of the card height, from the top

export default function build(): SceneSetup {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 3, 20);
  camera.position.set(0, 0.5, 8);
  camera.lookAt(0, 0.1, 0);
  camera.updateMatrixWorld();

  // world height of the waterline in the z = 0 plane
  const ray = new THREE.Vector3(0, 1 - 2 * HORIZON, 0.5).unproject(camera).sub(camera.position).normalize();
  const waterY = camera.position.y + ray.y * (-camera.position.z / ray.z);
  const water = new THREE.Plane(new THREE.Vector3(0, 1, 0), -waterY);

  // ---- rod
  const corkMat = tone({ base: 0.72, key: 0.9, ambient: 0.25, grain: 0.75, grainScale: 30 });
  const blankMat = tone({ base: 0.22, key: 0.9, ambient: 0.12, spec: 0.6, shine: 30 });
  const metal = tone({ base: 0.85, key: 0.8, ambient: 0.3, spec: 0.8, shine: 40 });
  const darkMetal = tone({ base: 0.25, key: 0.9, ambient: 0.12, spec: 0.6, shine: 30 });

  const grip = new LiveTube(16, 10);
  const blank = new LiveTube(48, 8);
  const gripMesh = new THREE.Mesh(grip.geometry, corkMat);
  const blankMesh = new THREE.Mesh(blank.geometry, blankMat);
  gripMesh.frustumCulled = blankMesh.frustumCulled = false;
  scene.add(gripMesh, blankMesh);

  const butt = new THREE.Vector3(1.6, -0.55, 0.9);
  const tipRest = new THREE.Vector3(-1.3, 2.08, 0);
  const curve = new THREE.QuadraticBezierCurve3(butt.clone(), new THREE.Vector3(), tipRest.clone());

  // reel, hung under the rod near the grip
  const reel = new THREE.Group();
  scene.add(reel);
  // a classic fly reel: a drum facing us, a spoked face and a handle
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.06), darkMetal);
  foot.position.y = -0.08;
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.13, 32), darkMetal);
  drum.rotation.x = Math.PI / 2;
  drum.position.y = -0.36;
  const crank = new THREE.Group();
  crank.position.set(0, -0.36, 0.07);
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.02, 32), tone({ base: 0.95, key: 0.6, ambient: 0.5, spec: 0.4 }));
  face.rotation.x = Math.PI / 2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.03, 6, 32), darkMetal);
  const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 12), darkMetal);
  hubCap.rotation.x = Math.PI / 2;
  hubCap.position.z = 0.02;
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.13, 10), tone({ base: 0.2, spec: 0.5 }));
  knob.rotation.x = Math.PI / 2;
  knob.position.set(0.14, 0, 0.08);
  crank.add(face, rim, hubCap, knob);
  reel.add(foot, drum, crank);
  reel.scale.setScalar(1.15);

  // guides
  const guideUs = [0.38, 0.52, 0.65, 0.77, 0.88, 0.97];
  const guides = guideUs.map((u, i) => {
    const g = new THREE.Mesh(new THREE.TorusGeometry(0.07 - i * 0.008, 0.012, 6, 16), metal);
    scene.add(g);
    return g;
  });

  // line
  const line = new LiveTube(2, 4);
  const lineMesh = new THREE.Mesh(line.geometry, tone({ base: 0.05, ambient: 0.2, key: 0.3 }));
  lineMesh.frustumCulled = false;
  scene.add(lineMesh);

  // ---- the cursor: a classic arrow pointer, white with a dark rim
  const s = 1 / 17;
  const pts: [number, number][] = [[0, 0], [0, -16.5], [4, -12.6], [6.9, -19.4], [9.5, -18.3], [6.7, -11.7], [11.9, -11.7]];
  const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * s, y * s)));
  // the pointer's 1px black outline, as a slightly larger plate behind it
  const off = offsetPolygon(pts, 1.1).map(([x, y]) => new THREE.Vector2(x * s, y * s));
  const outlineGeo = new THREE.ExtrudeGeometry(new THREE.Shape(off), { depth: 0.06, bevelEnabled: false });
  outlineGeo.translate(0, 0, -0.1);
  const cursorGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 2 });
  cursorGeo.translate(0, 0, -0.05);
  const cursorMat = tone({ base: 0.97, key: 0.75, ambient: 0.4, spec: 0.35, shine: 20, clip: [water] });
  const cursor = new THREE.Group();
  const cursorMesh = new THREE.Mesh(cursorGeo, cursorMat);
  cursorMesh.scale.setScalar(1.3);
  const outlineMat = tone({ base: 0.08, key: 0.3, ambient: 0.3, clip: [water] });
  // same object id as the face, so the rim prints as ink rather than a halo
  outlineMat.uniforms.uId = cursorMat.uniforms.uId;
  const outlineMesh = new THREE.Mesh(outlineGeo, outlineMat);
  outlineMesh.scale.setScalar(1.3);
  cursor.add(cursorMesh, outlineMesh);
  // the hook through the tip
  const hookMat = tone({ base: 0.3, spec: 0.8, clip: [water] });
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 6, 16, Math.PI * 1.3), hookMat);
  hook.position.set(0.03, -0.02, 0.06);
  hook.rotation.z = Math.PI * 0.9;
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.18, 6), hookMat);
  shank.position.set(-0.04, 0.09, 0.06);
  cursor.add(hook, shank);
  scene.add(cursor);

  // drips
  const dripMat = tone({ base: 0.35, ambient: 0.5, clip: [water] });
  const drips = Array.from({ length: 5 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), dripMat);
    scene.add(m);
    return { m, t: i * 0.27, x: 0, y: 0, vy: 0 };
  });

  const tmp = new THREE.Vector3();
  let lift = 0;
  let crankAngle = 0;
  const path: THREE.Vector3[] = Array.from({ length: 41 }, () => new THREE.Vector3());

  return {
    scene,
    camera,
    bg: "sea",
    bgA: [HORIZON, 0, 0, 0.9],
    contrast: 1.1,
    edge: 1,
    update(f, u) {
      // reel in on hover, let it sink back after
      const want = f.hovering ? 1 : 0;
      const prev = lift;
      lift += (want - lift) * Math.min(1, f.dt * (f.hovering ? 1.1 : 0.7));
      const reeling = Math.max(0, lift - prev) / Math.max(1e-4, f.dt);
      crankAngle += f.dt * (0.4 + reeling * 18);
      crank.rotation.z = -crankAngle;

      // rod: loaded while reeling, relaxed otherwise
      const load = 0.25 + 0.25 * smooth(0, 0.6, reeling) + 0.05 * Math.sin(f.t * 1.3);
      const tip = tipRest.clone();
      tip.y -= load * 0.55;
      tip.x -= load * 0.12;
      const mid = butt.clone().lerp(tipRest, 0.55);
      mid.y += 0.45 - load * 0.9;
      mid.x += 0.15;
      curve.v1.copy(mid);
      curve.v2.copy(tip);
      curve.getPoints(40).forEach((p, i) => path[i].copy(p));
      grip.set(path.slice(0, 10), (k) => (k < 0.1 ? 0.15 : 0.13));
      blank.set(path.slice(9), (k) => 0.085 * (1 - k) + 0.026);

      // reel and guides ride the rod
      const pr = curve.getPoint(0.3);
      const tr = curve.getTangent(0.3);
      reel.position.copy(pr);
      // keep the reel's face toward the viewer; only roll it to sit under the rod
      reel.rotation.set(0, 0, Math.atan2(tr.y, tr.x) - Math.PI);
      guides.forEach((g, i) => {
        const p = curve.getPoint(guideUs[i]);
        const t = curve.getTangent(guideUs[i]);
        const nrm = new THREE.Vector3(-t.y, t.x, 0).normalize(); // under the rod
        g.position.copy(p).addScaledVector(nrm, 0.07 - i * 0.006);
        g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), t);
      });

      // cursor swings beneath the tip; its tip sits on the hook
      const hang = THREE.MathUtils.lerp(waterY + 1.42, waterY + 1.8, smooth(0, 1, lift));
      const swing = Math.sin(f.t * 1.7) * (0.06 + 0.14 * lift) + Math.sin(f.t * 0.6) * 0.05;
      const bob = (1 - lift) * Math.sin(f.t * 1.4) * 0.05;
      const anchor = new THREE.Vector3(tip.x - 0.12 + swing * 0.4, hang + bob, 0);
      cursor.position.copy(anchor);
      // tipped a little toward how it would really hang, so the line and
      // the pointer's vertical edge don't merge
      cursor.rotation.z = swing * 0.5 + 0.2;
      cursor.rotation.y = Math.sin(f.t * 0.5) * 0.22;
      line.set([tip.clone(), anchor.clone().add(new THREE.Vector3(-0.04, 0.17, 0.06))], () => 0.026);

      // rings where the line meets the water
      const sub = 1 - smooth(0.15, 0.55, lift);
      tmp.set(anchor.x, waterY, 0).project(camera);
      u.uBgB.value.set((tmp.x * 0.5 + 0.5) * f.gridW, (1 - (tmp.y * 0.5 + 0.5)) * f.gridH, sub, 0);

      // drips fall off the cursor when it is out of the water
      for (const d of drips) {
        d.t += f.dt;
        if (d.t > 1.3) {
          d.t = 0;
          d.x = anchor.x + 0.3 + (Math.random() - 0.5) * 0.3;
          d.y = anchor.y - 1.15;
          d.vy = 0;
        }
        d.vy -= 9 * f.dt;
        d.y += d.vy * f.dt;
        d.m.position.set(d.x, d.y, 0.05);
        d.m.visible = lift > 0.6 && d.y > waterY;
      }
    },
  };
}

/** Miter-offset a simple CCW-or-CW polygon outward by d (units of the input). */
function offsetPolygon(pts: [number, number][], d: number): [number, number][] {
  const n = pts.length;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % n];
    area += x0 * y1 - x1 * y0;
  }
  const sgn = area > 0 ? 1 : -1; // outward normal is (dy, -dx) * sgn
  return pts.map((p, i) => {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    const n1 = norm(p[1] - a[1], a[0] - p[0]);
    const n2 = norm(b[1] - p[1], p[0] - b[0]);
    const m = norm(n1[0] + n2[0], n1[1] + n2[1]);
    const cos = Math.max(0.35, m[0] * n1[0] + m[1] * n1[1]);
    const k = (d / cos) * sgn;
    return [p[0] + m[0] * k, p[1] + m[1] * k];
  });
}
function norm(x: number, y: number): [number, number] {
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
}
