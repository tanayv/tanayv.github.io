import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { castShadow, type SceneSetup } from "../engine";
import { tinted, tone } from "../materials";
import { lathe, loftX, pw, smooth, strut } from "../geo";

// Playground: a ground-effect-era Formula 1 car. It idles on a slow
// turntable with the wheels creeping; on hover it swings side-on, the
// rear wing's DRS flap opens, and the car winds up: wheels and the airflow
// round it (streamlines, as in a CFD plot) build speed over a few seconds.

export default function build(): SceneSetup {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(22, 2, 6, 30);
  camera.position.set(0, 2.3, 9.1);
  camera.lookAt(-0.05, 0.8, 0);

  const car = new THREE.Group();
  scene.add(car);
  const chassisRig = new THREE.Group();
  car.add(chassisRig);

  // the bodywork turns racing red on hover (sidepods a shade deeper)
  const paint = tinted(tone({ base: 0.9, key: 0.85, ambient: 0.3, spec: 0.6, shine: 34 }), { ink: "#5a0a0a", paper: "#d8261c" });
  const paint2 = tinted(tone({ base: 0.62, key: 0.9, ambient: 0.22, spec: 0.5, shine: 30 }), { ink: "#4a0707", paper: "#b81d15" });
  const carbon = tone({ base: 0.34, key: 0.9, ambient: 0.14, spec: 0.4, shine: 26 });
  const dark = tone({ base: 0.1, key: 0.8, ambient: 0.06, spec: 0.2 });

  // ---- bodywork (x forward, y up, z across)
  const top = pw([[-2.05, 0.42], [-1.6, 0.5], [-0.9, 0.56], [0.0, 0.6], [0.75, 0.56], [1.4, 0.42], [2.2, 0.3], [2.62, 0.22]]);
  const bot = pw([[-2.05, 0.14], [1.8, 0.14], [2.62, 0.17]]);
  const half = pw([[-2.05, 0.16], [-0.9, 0.36], [0.6, 0.36], [1.6, 0.18], [2.62, 0.07]]);
  const chassis = new THREE.Mesh(loftX(-2.05, 2.62, (x) => ({ top: top(x), bottom: bot(x), w: half(x), n: 2.4 }), 64, 28), paint);
  chassisRig.add(chassis);

  // engine cover spine and airbox
  const sTop = pw([[-1.95, 0.48], [-1.0, 0.82], [-0.55, 1.0], [-0.2, 0.98], [0.06, 0.62]]);
  const sHalf = pw([[-1.95, 0.06], [-1.0, 0.16], [-0.3, 0.2], [0.06, 0.16]]);
  const spine = new THREE.Mesh(loftX(-1.95, 0.06, (x) => ({ top: sTop(x), bottom: 0.4, w: sHalf(x), n: 2.2 }), 40, 22), paint);
  chassisRig.add(spine);
  const intake = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), dark);
  intake.scale.set(0.5, 1, 1);
  intake.position.set(-0.17, 0.88, 0);
  chassisRig.add(intake);

  // sidepods, with dark inlets
  const pTop = pw([[-1.55, 0.3], [-0.8, 0.46], [0.1, 0.55], [0.5, 0.55]]);
  const pHalf = pw([[-1.55, 0.42], [-0.6, 0.72], [0.3, 0.8], [0.52, 0.78]]);
  const pods = new THREE.Mesh(loftX(-1.55, 0.52, (x) => ({ top: pTop(x), bottom: 0.13, w: pHalf(x), n: 3.2 }), 40, 28), paint2);
  chassisRig.add(pods);
  for (const s of [-1, 1]) {
    const inlet = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.2, 0.34, 2, 0.03), dark);
    inlet.position.set(0.53, 0.42, s * 0.56);
    chassisRig.add(inlet);
    const mirror = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.08, 0.16, 2, 0.02), carbon);
    mirror.position.set(0.72, 0.74, s * 0.5);
    chassisRig.add(mirror, strut(new THREE.Vector3(0.75, 0.58, s * 0.3), new THREE.Vector3(0.72, 0.72, s * 0.46), 0.012, carbon));
  }

  // floor and plank
  const floor = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.025, 1.25), carbon);
  floor.position.set(-0.2, 0.09, 0);
  chassisRig.add(floor);

  // cockpit, driver, halo
  const tub = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 12), dark);
  tub.scale.set(1.5, 0.3, 0.9);
  tub.position.set(0.32, 0.6, 0);
  chassisRig.add(tub);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), tone({ base: 0.95, key: 0.8, ambient: 0.35, spec: 0.8, shine: 40 }));
  helmet.position.set(0.18, 0.74, 0);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.152, 20, 8, -0.9, 1.8, 1.15, 0.45), dark);
  visor.position.copy(helmet.position);
  visor.rotation.y = Math.PI / 2;
  chassisRig.add(helmet, visor);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.032, 8, 32, Math.PI), carbon);
  halo.rotation.set(Math.PI / 2, 0, Math.PI / 2);
  halo.position.set(0.32, 0.88, 0);
  halo.scale.set(1, 1.45, 1);
  chassisRig.add(halo, strut(new THREE.Vector3(0.82, 0.56, 0), new THREE.Vector3(0.73, 0.88, 0), 0.03, carbon));

  // front wing: a main plane and one flap, light, with dark endplates
  for (let k = 0; k < 2; k++) {
    const el = new THREE.Mesh(new RoundedBoxGeometry(0.34 - k * 0.1, 0.03, 2.0 - k * 0.12, 2, 0.012), paint);
    el.position.set(2.42 - k * 0.2, 0.1 + k * 0.1, 0);
    el.rotation.z = 0.08 + k * 0.3;
    chassisRig.add(el);
  }
  for (const s of [-1, 1]) {
    const ep = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.22, 0.03, 2, 0.012), carbon);
    ep.position.set(2.36, 0.17, s * 1.02);
    chassisRig.add(ep);
  }
  // rear wing
  const rw = new THREE.Group();
  rw.position.set(-2.18, 0, 0);
  const main = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.05, 1.3, 2, 0.02), paint);
  main.position.set(0, 0.96, 0);
  main.rotation.z = -0.15;
  // DRS: the flap hinges at its trailing edge; opening it lifts the leading
  // edge and opens the slot above the main plane
  const FLAP_SHUT = -0.6, FLAP_OPEN = 0.02;
  const flapHinge = new THREE.Group();
  flapHinge.position.set(-0.1 - 0.13 * Math.cos(FLAP_SHUT), 1.1 - 0.13 * Math.sin(FLAP_SHUT), 0);
  flapHinge.rotation.z = FLAP_SHUT;
  const flap = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.035, 1.3, 2, 0.015), carbon);
  flap.position.set(0.13, 0, 0);
  flapHinge.add(flap);
  const beam = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.03, 1.0, 2, 0.012), carbon);
  beam.position.set(0.05, 0.5, 0);
  rw.add(main, flapHinge, beam);
  for (const s of [-1, 1]) {
    // stop short of the flap so the DRS reads side-on
    const ep = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.6, 0.03, 2, 0.012), carbon);
    ep.position.set(-0.02, 0.7, s * 0.66);
    rw.add(ep);
  }
  rw.add(strut(new THREE.Vector3(0.1, 0.42, 0), new THREE.Vector3(-0.02, 0.95, 0), 0.03, carbon));
  chassisRig.add(rw);

  // ---- wheels: three dark spokes and a broken white ring on each rim show
  // the spin
  const tyreMat = tone({ base: 0.03, key: 0.6, ambient: 0.02, spec: 0.25, shine: 10, side: THREE.DoubleSide });
  const coverMat = tone({ base: 0.62, key: 0.5, ambient: 0.45, spec: 0.3, shine: 28, ridges: 0, ridgeFreq: 5, ridgeAxis: 3 });
  const spokeMat = tone({ base: 0.1, key: 0.6, ambient: 0.08, spec: 0.3, shine: 20 });
  spokeMat.uniforms.uId = coverMat.uniforms.uId; // printed on the cover: no halo
  const bandMat = tone({ base: 1.0, ambient: 1.0, key: 0.0 });
  bandMat.uniforms.uId = tyreMat.uniforms.uId; // part of the tyre: no halo round the stripe
  const wheels: THREE.Group[] = [];
  const mk = (x: number, z: number, r: number, w: number) => {
    const g = new THREE.Group();
    g.position.set(x, r, z);
    const spin = new THREE.Group();
    g.add(spin);
    const tyre = new THREE.Mesh(
      lathe([[r * 0.68, -w / 2], [r * 0.93, -w / 2], [r, -w / 2 + 0.05], [r, w / 2 - 0.05], [r * 0.93, w / 2], [r * 0.68, w / 2]], 40),
      tyreMat,
    );
    const cover = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.68, r * 0.68, w * 0.96, 32), coverMat);
    spin.add(tyre, cover);
    // both faces: the far-side wheels show their inner face to the camera
    for (const face of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const arm = new THREE.Group();
        arm.rotation.y = (k * 2 * Math.PI) / 3;
        // a third of the ring each, with gaps, so the ring itself turns visibly
        const arc = new THREE.Mesh(new THREE.TorusGeometry(r * 0.84, 0.022, 4, 16, 1.25), bandMat);
        arc.rotation.x = Math.PI / 2;
        arc.position.y = face * (w / 2 + 0.002);
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(r * 0.6, 0.01, 0.07), spokeMat);
        spoke.position.set(r * 0.3, face * (w * 0.48 + 0.004), 0);
        arm.add(arc, spoke);
        spin.add(arm);
      }
    }
    spin.rotation.x = Math.PI / 2;
    car.add(g);
    wheels.push(spin as THREE.Group);
    return g;
  };
  const FX = 1.72, RX = -1.62;
  for (const s of [-1, 1]) {
    mk(FX, s * 0.86, 0.36, 0.32);
    mk(RX, s * 0.8, 0.37, 0.42);
    // wishbones
    for (const [y1, y2] of [[0.26, 0.3], [0.45, 0.44]]) {
      chassisRig.add(strut(new THREE.Vector3(FX - 0.25, y1, s * 0.18), new THREE.Vector3(FX, y2, s * 0.68), 0.014, carbon));
      chassisRig.add(strut(new THREE.Vector3(FX + 0.25, y1, s * 0.12), new THREE.Vector3(FX, y2, s * 0.68), 0.014, carbon));
      chassisRig.add(strut(new THREE.Vector3(RX + 0.35, y1, s * 0.25), new THREE.Vector3(RX, y2, s * 0.58), 0.014, carbon));
    }
  }

  // the box the flow is bent round: wheels, wings and airbox
  const hull = [-2.45, 2.7].flatMap((x) => [0, 1.15].flatMap((y) => [-1.05, 1.05].map((z) => new THREE.Vector3(x, y, z))));
  const hp = new THREE.Vector3();
  const flow = new THREE.Vector4();
  let fitW = 0, fitH = 0;
  let yaw = -0.5;
  let spinRate = 2;
  let drs = 0;      // flap, 0 shut .. 1 open
  let throttle = 0; // winds up slowly once DRS is open

  return {
    scene,
    camera,
    bg: "track",
    speed: () => 1 + throttle * 7,
    bgA: [0, 0, 0, 0.8],
    contrast: 1.15,
    edge: 1,
    update(f, u) {
      castShadow(u, f, camera, new THREE.Vector3(-0.1, 0, 0), 2.9, 1.15);
      // the flow field: a half-ellipse round the car's screen-space box,
      // sitting on the ground line under its middle. It's fitted once, to a
      // fixed reference pose, so the streamlines don't shimmer as the car turns.
      if (f.gridW !== fitW || f.gridH !== fitH) {
        fitW = f.gridW;
        fitH = f.gridH;
        const keep = car.rotation.y;
        car.rotation.y = -0.4;
        car.updateMatrixWorld();
        camera.updateMatrixWorld(); // on the first frame it hasn't been rendered yet
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity;
        for (const v of hull) {
          hp.copy(v).applyMatrix4(car.matrixWorld).project(camera);
          const sx = (hp.x * 0.5 + 0.5) * f.gridW, sy = (1 - (hp.y * 0.5 + 0.5)) * f.gridH;
          x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy);
        }
        car.rotation.y = keep;
        hp.set(-0.1, 0, 0).project(camera);
        const gy = (1 - (hp.y * 0.5 + 0.5)) * f.gridH;
        flow.set(Math.round((x0 + x1) / 2), Math.round(gy), ((x1 - x0) / 2) * 0.86, Math.max(4, gy - y0) * 0.82);
      }
      u.uBgB.value.copy(flow);
      const idle = -0.62 + Math.sin(f.t * 0.3) * 0.32;
      const target = f.hovering ? -0.16 : idle;
      yaw += (target - yaw) * Math.min(1, f.dt * 2.2);
      car.rotation.y = yaw + f.px * 0.08;
      // DRS snaps open, then the car builds speed; both close quicker
      drs += ((f.hovering ? 1 : 0) - drs) * Math.min(1, f.dt * (f.hovering ? 5 : 7));
      flapHinge.rotation.z = FLAP_SHUT + (FLAP_OPEN - FLAP_SHUT) * smooth(0, 1, drs);
      const pull = f.hovering && drs > 0.6 ? 1 : 0;
      throttle += (pull - throttle) * Math.min(1, f.dt * (pull ? 0.45 : 1.2));
      const rate = 2 + throttle * 40;
      spinRate += (rate - spinRate) * Math.min(1, f.dt * 3);
      // The rims turn at the real rate up to ~8 rad/s and no faster: beyond
      // that a three-spoke rim moves far enough per frame to strobe (or seem
      // to run backwards), so a capped, steady spin reads as speed.
      const shown = Math.min(spinRate, 8);
      for (const w of wheels) w.rotation.y -= shown * f.dt;
      // at speed: a little squat (no chatter: a shake that fast only flickers)
      chassisRig.position.y = -0.025 * throttle;
      chassisRig.rotation.z = -0.012 * throttle;
    },
  };
}
