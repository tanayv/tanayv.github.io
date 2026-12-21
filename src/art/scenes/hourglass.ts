import * as THREE from "three";
import { castShadow, type SceneSetup } from "../engine";
import { glass, tinted, tone, type Tint } from "../materials";
import { lathe, rng, smooth } from "../geo";

// PayPal (Pay Later): an hourglass that runs on coins instead of sand —
// paying over time. Coins drop through the neck one by one; when the top
// empties it turns over. Hover turns it over right away.

const N = 6;
const COIN_R = 0.33;
const COIN_H = 0.09;

export default function build(): SceneSetup {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 4, 16);
  camera.position.set(0, 3.2, 7.2);
  camera.lookAt(0, -0.05, 0);

  const root = new THREE.Group();
  scene.add(root);
  const turn = new THREE.Group(); // the flip
  root.add(turn);

  // ---- glass profile: radius as a function of height
  const H = 1.08; // half height of the glass
  const neck = 0.1;
  const bulb = 0.56;
  const rAt = (y: number) => {
    const a = Math.min(1, Math.abs(y) / H);
    // swell from the neck, round off into the cap
    const s = Math.sin(Math.PI * Math.pow(a, 0.85));
    return neck + (bulb - neck) * Math.pow(Math.max(0, s), 0.75) * (a > 0.92 ? 1 - (a - 0.92) * 6 : 1) + (a > 0.92 ? 0 : 0);
  };
  const prof: [number, number][] = [];
  for (let i = 0; i <= 60; i++) {
    const y = -H + (2 * H * i) / 60;
    prof.push([Math.max(0.02, rAt(y)), y]);
  }
  const glassMesh = new THREE.Mesh(lathe(prof, 48), glass(0.85));
  glassMesh.renderOrder = 2;
  turn.add(glassMesh);

  // ---- turned wooden frame
  // on hover the frame turns PayPal blue and the coins gold
  const BLUE: Tint = { ink: "#3a7fae", paper: "#60cdff" };
  const wood = tinted(tone({ base: 0.7, key: 0.95, ambient: 0.2, spec: 0.3, shine: 18 }), BLUE);
  const capProf: [number, number][] = [[0, 0], [0.66, 0], [0.71, 0.035], [0.71, 0.09], [0.64, 0.12], [0.62, 0.15], [0.0, 0.15]];
  for (const s of [-1, 1]) {
    const cap = new THREE.Mesh(lathe(capProf, 48), wood);
    cap.position.y = s * (H + 0.01);
    if (s < 0) cap.rotation.x = Math.PI;
    turn.add(cap);
  }
  const postProf: [number, number][] = [
    [0, -H], [0.045, -H], [0.045, -H + 0.08], [0.065, -H + 0.15], [0.03, -H + 0.28], [0.028, -0.16],
    [0.05, -0.06], [0.05, 0.06], [0.028, 0.16], [0.03, H - 0.28], [0.065, H - 0.15], [0.045, H - 0.08], [0.045, H], [0, H],
  ];
  // Two posts, both on the near side: a third one behind the glass only
  // printed as a stray bar through the bulbs.
  const postMat = tinted(tone({ base: 0.7, key: 0.95, ambient: 0.18, spec: 0.35, shine: 20 }), BLUE);
  const postGeo = lathe(postProf, 14);
  for (const a of [0.3, 0.3 + (2 * Math.PI) / 3]) {
    const p = new THREE.Mesh(postGeo, postMat);
    p.position.set(Math.cos(a) * 0.61, 0, Math.sin(a) * 0.61);
    turn.add(p);
  }
  const cp = new THREE.Vector3();

  // ---- coin slots, in the "gravity frame" (upper bulb is +y): one neat
  // stack per bulb, which reads as "coins" even at a few cells across
  const rand = rng(11);
  const fits = (y: number) => rAt(y) >= COIN_R + 0.03;
  const stack = (lower: boolean) => {
    const out: { p: THREE.Vector3; rx: number; rz: number; ry: number }[] = [];
    let y = lower ? -H + 0.02 : 0.02;
    while (!fits(y) || !fits(y + COIN_H)) y += 0.01;
    for (let i = 0; i < N; i++) {
      out.push({
        p: new THREE.Vector3((rand() - 0.5) * 0.05, y + COIN_H / 2, (rand() - 0.5) * 0.05),
        rx: (rand() - 0.5) * 0.1,
        rz: (rand() - 0.5) * 0.1,
        ry: rand() * 6.28,
      });
      y += COIN_H + 0.006;
    }
    return out;
  };
  const lowerSlots = stack(true);
  const upperSlots = stack(false);

  // a bright face and a dark milled edge
  const coinGeo = new THREE.CylinderGeometry(COIN_R, COIN_R, COIN_H, 28);
  const faceMat = tone({ base: 0.9, key: 0.7, ambient: 0.35, spec: 0.6, shine: 18 });
  const edgeMat = tone({ base: 0.2, key: 0.8, ambient: 0.12, spec: 0.5, ridges: 0.5, ridgeFreq: 44, ridgeAxis: 3 });
  const coinRoot = new THREE.Group();
  turn.add(coinRoot);

  type Coin = {
    mesh: THREE.Mesh;
    where: "upper" | "lower" | "falling";
    slot: number;
    from: THREE.Vector3;
    fromRot: THREE.Euler;
    t: number;      // animation clock
    dur: number;
  };
  const coins: Coin[] = [];
  for (let i = 0; i < N; i++) {
    const face = tinted(faceMat, { ink: "#7a5208", paper: "#f0c24a" });
    const edge = edgeMat.clone();
    edge.uniforms.uTime = face.uniforms.uTime;
    edge.uniforms.uId = face.uniforms.uId; // one object: no halo between edge and face
    const m = new THREE.Mesh(coinGeo, [edge, face, face]);
    coinRoot.add(m);
    const startLower = i < 2;
    coins.push({ mesh: m, where: startLower ? "lower" : "upper", slot: startLower ? i : i - 2, from: new THREE.Vector3(), fromRot: new THREE.Euler(), t: 1, dur: 0 });
  }
  const slotOf = (c: Coin) => (c.where === "lower" ? lowerSlots[c.slot] : upperSlots[c.slot]);
  const place = (c: Coin) => {
    const s = slotOf(c);
    c.mesh.position.copy(s.p);
    c.mesh.rotation.set(s.rx, s.ry, s.rz);
  };
  coins.forEach(place);

  let flipping = -1;     // seconds into a flip, -1 when still
  let wait = 0;
  let spawnClock = 0;
  const count = (w: Coin["where"]) => coins.filter((c) => c.where === w).length;

  function startFlip() {
    if (flipping >= 0) return;
    flipping = 0;
  }
  function finishFlip() {
    // reflect everything through the centre; the old lower pile is now on top
    const ups = coins.filter((c) => c.where === "lower").sort((a, b) => b.slot - a.slot);
    const downs = coins.filter((c) => c.where !== "lower").sort((a, b) => (b.where === "falling" ? -1 : b.slot) - (a.where === "falling" ? -1 : a.slot));
    let ui = 0, di = 0;
    for (const c of coins) {
      c.from.set(-c.mesh.position.x, -c.mesh.position.y, c.mesh.position.z);
      c.fromRot.copy(c.mesh.rotation);
      c.t = 0;
      c.dur = 0.45;
    }
    // highest old-lower coins land lowest in the funnel
    for (const c of ups) { c.where = "upper"; c.slot = ui++; }
    for (const c of downs) { c.where = "lower"; c.slot = di++; }
  }

  let spin = 0;

  return {
    scene,
    camera,
    bg: "ledger",
    bgA: [0, 0, 0, 1.0],
    contrast: 1.12,
    edge: 1,
    onEnter() {
      if (flipping < 0) startFlip();
    },
    update(f, u) {
      castShadow(u, f, camera, new THREE.Vector3(0, -H - 0.2, 0), 0.95, 0.95);
      // the guilloché turns round the glass's centre
      cp.set(0, 0, 0).project(camera);
      u.uBgB.value.set((cp.x * 0.5 + 0.5) * f.gridW, (1 - (cp.y * 0.5 + 0.5)) * f.gridH, 1, 0);
      // rock rather than spin, so no post ever stands in front of the coins
      // (the two posts then sit at 30° and 150°, either side of the glass)
      spin += f.dt;
      root.rotation.y = -0.2236 + Math.sin(spin * 0.35) * 0.3 + f.px * 0.2;
      root.rotation.x = 0.05 + f.py * 0.05;
      root.position.y = Math.sin(f.t * 0.7) * 0.03;

      if (flipping >= 0) {
        flipping += f.dt;
        const k = smooth(0, 0.9, flipping);
        turn.rotation.z = k * Math.PI;
        if (flipping >= 0.9) {
          turn.rotation.z = 0;
          flipping = -1;
          finishFlip();
          wait = 0.35;
        }
      } else {
        // trickle
        const uppers = count("upper");
        if (uppers === 0 && count("falling") === 0) {
          wait += f.dt;
          if (wait > 1.6) startFlip();
        } else if (wait > 0) {
          wait -= f.dt;
        } else {
          spawnClock -= f.dt;
          if (spawnClock <= 0 && uppers > 0) {
            spawnClock = f.hovering ? 0.45 : 0.9;
            // the bottom coin drops through the neck; the stack settles
            const c = coins.find((c) => c.where === "upper" && c.slot === 0)!;
            for (const o of coins) {
              if (o.where !== "upper" || o === c) continue;
              o.slot--;
              o.from.copy(o.mesh.position);
              o.fromRot.copy(o.mesh.rotation);
              o.t = 0;
              o.dur = 0.5; // slow enough that the striped stack doesn't strobe
            }
            const target = count("lower") + count("falling");
            c.from.copy(c.mesh.position);
            c.fromRot.copy(c.mesh.rotation);
            c.where = "falling";
            c.slot = target;
            c.t = 0;
            const drop = c.from.y - lowerSlots[target].p.y;
            c.dur = 0.25 + Math.sqrt(drop / 4.5);
          }
        }
      }

      for (const c of coins) {
        if (c.t >= 1) continue;
        c.t = Math.min(1, c.t + f.dt / c.dur);
        if (c.where === "falling") {
          const tgt = lowerSlots[c.slot];
          // slide to the neck, then fall and tumble
          const k1 = smooth(0, 0.3, c.t);
          const k2 = Math.pow(Math.max(0, (c.t - 0.3) / 0.7), 2);
          const neckP = new THREE.Vector3(0, neck * 0.2, 0);
          const p = c.from.clone().lerp(neckP, k1);
          p.lerp(tgt.p, k2);
          c.mesh.position.copy(p);
          // tip and wobble down rather than tumble: a coin flipping face to
          // edge every frame only reads as flicker
          const tip = Math.sin(c.t * Math.PI);
          c.mesh.rotation.set(c.fromRot.x + tip * 0.55, c.fromRot.y + c.t * 0.8, c.fromRot.z + tip * 0.3);
          if (c.t >= 1) {
            c.where = "lower";
            place(c);
          }
        } else {
          const s = slotOf(c);
          const k = smooth(0, 1, c.t);
          c.mesh.position.copy(c.from).lerp(s.p, k);
          c.mesh.rotation.set(
            THREE.MathUtils.lerp(c.fromRot.x, s.rx, k),
            THREE.MathUtils.lerp(c.fromRot.y, s.ry, k),
            THREE.MathUtils.lerp(c.fromRot.z, s.rz, k),
          );
        }
      }
    },
  };
}
