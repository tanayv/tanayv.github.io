import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { castShadow, type SceneSetup } from "../engine";
import { tinted, tone } from "../materials";
import { lathe, smooth } from "../geo";

// Photography: a 1970s 35mm SLR — chrome top plate, leatherette body, a fast
// prime. It idles on a slow turntable; on hover it squares up to you,
// winds on, and fires (the paper flashes white).

export default function build(): SceneSetup {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 4, 16);
  camera.position.set(0, 2.0, 7.4);
  camera.lookAt(0, 0.05, 0);

  const rig = new THREE.Group();
  scene.add(rig);
  const body = new THREE.Group();
  body.position.y = -0.1;
  rig.add(body);

  const chrome = tone({ base: 0.92, key: 0.75, ambient: 0.4, spec: 0.75, shine: 40 });
  const chromeDim = tone({ base: 0.78, key: 0.75, ambient: 0.35, spec: 0.5, shine: 30 });
  // on hover the leatherette deepens to a cool charcoal (still black, just
  // richer) and the lens shows its coating
  const leather = tinted(tone({ base: 0.5, key: 0.95, ambient: 0.12, spec: 0.08, grain: 0.65, grainScale: 44 }), {
    ink: "#0c0e12",
    paper: "#3a3e45",
  });
  const black = tone({ base: 0.14, key: 0.9, ambient: 0.1, spec: 0.35, shine: 26 });
  const knurl = tone({ base: 0.2, key: 0.9, ambient: 0.1, spec: 0.3, shine: 20, ridges: 0.7, ridgeFreq: 36, ridgeAxis: 3 });
  const knurlChrome = tone({ base: 0.9, key: 0.75, ambient: 0.35, spec: 0.5, shine: 30, ridges: 0.45, ridgeFreq: 40, ridgeAxis: 3 });

  const BW = 2.5, BH = 1.3, BD = 0.62;
  // top plate (chrome) and bottom plate, leatherette band between
  const top = new THREE.Mesh(new RoundedBoxGeometry(BW, 0.36, BD, 3, 0.1), chrome);
  top.position.y = BH / 2 - 0.18;
  const bottom = new THREE.Mesh(new RoundedBoxGeometry(BW, 0.18, BD, 3, 0.07), chromeDim);
  bottom.position.y = -BH / 2 + 0.09;
  const band = new THREE.Mesh(new RoundedBoxGeometry(BW - 0.02, BH - 0.5, BD + 0.03, 3, 0.08), leather);
  band.position.y = -0.04;
  body.add(top, bottom, band);

  // pentaprism: a square frustum with a slanted nameplate
  const prism = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.62, 0.5, 4, 1), chrome);
  prism.rotation.y = Math.PI / 4;
  prism.scale.set(1.05, 1, 0.68);
  prism.position.set(0, BH / 2 + 0.25, -0.02);
  const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.36), black);
  shoe.position.set(0, BH / 2 + 0.53, -0.02);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.17, 0.02), black);
  plate.position.set(0, BH / 2 + 0.2, 0.3);
  plate.rotation.x = -0.5;
  body.add(prism, shoe, plate);

  // right: shutter-speed dial, release, wind lever
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.13, 28), knurlChrome);
  dial.position.set(0.68, BH / 2 + 0.07, 0.02);
  const release = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 16), chrome);
  release.position.set(0.98, BH / 2 + 0.05, 0.12);
  body.add(dial, release);
  const lever = new THREE.Group();
  lever.position.set(0.95, BH / 2 + 0.12, -0.08);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 20), chrome);
  const arm = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.035, 0.1, 2, 0.015), chrome);
  arm.position.set(0.18, 0.02, 0.12);
  arm.rotation.y = -0.55;
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.07, 12), black);
  tip.position.set(0.44, 0.04, 0.3);
  lever.add(hub, arm, tip);
  body.add(lever);

  // left: rewind knob with its crank
  const rewind = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.16, 24), knurlChrome);
  rewind.position.set(-0.78, BH / 2 + 0.08, 0.0);
  const crank = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.22), chrome);
  crank.position.set(-0.78, BH / 2 + 0.17, 0.06);
  body.add(rewind, crank);

  // strap lugs, self-timer, and the front lens mount
  for (const sx of [-1, 1]) {
    const lug = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 6, 12), chrome);
    lug.position.set(sx * (BW / 2 + 0.02), BH / 2 - 0.2, 0);
    lug.rotation.y = Math.PI / 2;
    body.add(lug);
  }
  const timer = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.24, 0.07, 2, 0.03), black);
  timer.position.set(-0.78, 0.02, BD / 2 + 0.04);
  timer.rotation.z = 0.3;
  body.add(timer);

  // the lens, built along +Z from a turned profile
  const lens = new THREE.Group();
  lens.position.set(0, -0.02, BD / 2);
  body.add(lens);
  const mount = new THREE.Mesh(lathe([[0.0, 0], [0.56, 0], [0.56, 0.08], [0.52, 0.12], [0.0, 0.12]], 40), chrome);
  const barrel = new THREE.Mesh(lathe([[0.0, 0.12], [0.5, 0.12], [0.5, 0.3], [0.47, 0.32], [0.0, 0.32]], 40), black);
  const focus = new THREE.Mesh(lathe([[0.0, 0.32], [0.53, 0.34], [0.53, 0.62], [0.0, 0.62]], 48), knurl);
  const nose = new THREE.Mesh(lathe([[0.0, 0.62], [0.48, 0.62], [0.47, 0.82], [0.5, 0.84], [0.5, 0.9], [0.0, 0.9]], 40), black);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.03, 8, 40), chromeDim);
  ring.position.y = 0.9;
  ring.rotation.x = Math.PI / 2;
  // front element: dark glass with a lit coating ring and a window reflection
  const glassMat = tinted(tone({ base: 0.06, key: 0.4, ambient: 0.05, spec: 1.0, shine: 70, rim: 0.4 }), {
    ink: "#2e1656",
    paper: "#d8a03c",
  });
  const element = new THREE.Mesh(new THREE.SphereGeometry(0.4, 32, 16, 0, Math.PI * 2, 0, 0.6), glassMat);
  element.position.y = 0.92 - 0.4 * Math.cos(0.6) - 0.04;
  for (const m of [mount, barrel, focus, nose, ring, element]) lens.add(m);
  lens.rotation.x = Math.PI / 2;
  const glint = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.035, 6, 24, 1.3), tone({ base: 1, ambient: 1, key: 0 }));
  glint.position.set(0, 0, BD / 2 + 0.94);
  glint.rotation.z = 1.9;
  body.add(glint);

  // ---- hover sequence: square up, wind, fire, flash
  let seq = -1; // seconds since the shot started; -1 = idle
  let yaw = -0.55;
  let flash = 0;

  return {
    scene,
    camera,
    bg: "film",
    bgA: [0, 0, 0, 1.2],
    contrast: 1.15,
    edge: 1,
    onEnter() {
      if (seq < 0 || seq > 2.4) seq = 0;
    },
    update(f, u) {
      const idleYaw = -0.75 + Math.sin(f.t * 0.35) * 0.3;
      const target = f.hovering ? -0.4 : idleYaw;
      yaw += (target - yaw) * Math.min(1, f.dt * 2.6);
      rig.rotation.y = yaw + f.px * 0.1;
      rig.rotation.x = 0.06 + f.py * 0.05;
      body.position.y = -0.1 + Math.sin(f.t * 0.9) * 0.025;

      let wind = 0, press = 0;
      if (seq >= 0) {
        seq += f.dt;
        // wind on 0.15–0.75s, release 0.95s, flash on the press
        wind = smooth(0.15, 0.45, seq) * (1 - smooth(0.5, 0.8, seq));
        press = smooth(0.9, 0.98, seq) * (1 - smooth(1.1, 1.25, seq));
        if (seq > 0.98 && seq < 1.02 && flash < 0.5) flash = 1;
        if (seq > 3.4) seq = f.hovering ? 0 : -1;
      }
      lever.rotation.y = -wind * 1.9;
      release.position.y = BH / 2 + 0.05 - press * 0.04;
      // the focus ring creeps as it hunts
      focus.rotation.y = Math.sin(f.t * 0.6) * 0.25 + (seq >= 0 ? smooth(0, 0.9, seq) * 0.8 : 0);
      flash = Math.max(0, flash - f.dt * 3.2);
      u.uFlash.value = flash;
      castShadow(u, f, camera, new THREE.Vector3(0, -0.86, 0.1), 1.55, 0.75);
    },
  };
}
