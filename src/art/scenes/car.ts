import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { castShadow, type SceneSetup } from "../engine";
import { tone } from "../materials";
import { lathe, loftX, pw, strut } from "../geo";

// Playground: a ground-effect-era Formula 1 car. It idles on a slow
// turntable with the wheels creeping; on hover it swings side-on, the
// wheels spin up, and the track streaks past.

export default function build(): SceneSetup {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(22, 2, 6, 30);
  camera.position.set(0, 2.3, 9.1);
  camera.lookAt(-0.05, 0.8, 0);

  const car = new THREE.Group();
  scene.add(car);
  const chassisRig = new THREE.Group();
  car.add(chassisRig);

  const paint = tone({ base: 0.9, key: 0.85, ambient: 0.3, spec: 0.6, shine: 34 });
  const paint2 = tone({ base: 0.62, key: 0.9, ambient: 0.22, spec: 0.5, shine: 30 });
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
  const flap = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.035, 1.3, 2, 0.015), carbon);
  flap.position.set(-0.1, 1.1, 0);
  flap.rotation.z = -0.55;
  const beam = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.03, 1.0, 2, 0.012), carbon);
  beam.position.set(0.05, 0.5, 0);
  rw.add(main, flap, beam);
  for (const s of [-1, 1]) {
    const ep = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.78, 0.03, 2, 0.012), carbon);
    ep.position.set(-0.02, 0.78, s * 0.66);
    rw.add(ep);
  }
  rw.add(strut(new THREE.Vector3(0.1, 0.42, 0), new THREE.Vector3(-0.02, 0.95, 0), 0.03, carbon));
  chassisRig.add(rw);

  // ---- wheels, with covers whose stripes show the spin
  const tyreMat = tone({ base: 0.03, key: 0.6, ambient: 0.02, spec: 0.25, shine: 10, side: THREE.DoubleSide });
  const coverMat = tone({ base: 0.62, key: 0.5, ambient: 0.45, spec: 0.3, shine: 28, ridges: 0.3, ridgeFreq: 5, ridgeAxis: 3 });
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
    const band = new THREE.Mesh(new THREE.TorusGeometry(r * 0.86, 0.02, 4, 48), bandMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = Math.sign(z) * (w / 2 + 0.002);
    spin.add(tyre, cover, band);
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

  let yaw = -0.5;
  let spinRate = 2;

  return {
    scene,
    camera,
    bg: "track",
    rush: 7,
    bgA: [0, 0, 0, 0.8],
    contrast: 1.15,
    edge: 1,
    update(f, u) {
      castShadow(u, f, camera, new THREE.Vector3(-0.1, 0, 0), 2.9, 1.15);
      const idle = -0.62 + Math.sin(f.t * 0.3) * 0.32;
      const target = f.hovering ? -0.16 : idle;
      yaw += (target - yaw) * Math.min(1, f.dt * 2.2);
      car.rotation.y = yaw + f.px * 0.08;
      const rate = 2 + f.hover * 34;
      spinRate += (rate - spinRate) * Math.min(1, f.dt * 2);
      for (const w of wheels) w.rotation.y -= spinRate * f.dt;
      // at speed: a little squat and chatter
      const buzz = f.hover * 0.012 * Math.sin(f.t * 47);
      chassisRig.position.y = -0.025 * f.hover + buzz;
      chassisRig.rotation.z = -0.012 * f.hover;
    },
  };
}
