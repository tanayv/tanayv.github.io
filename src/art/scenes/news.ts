import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { castShadow, type SceneSetup } from "../engine";
import { tinted, tone, type Tint } from "../materials";
import { smooth } from "../geo";

// Turkbox: the news behind a paywall. A folded newspaper hangs shut on a
// padlock; on hover the lock springs, falls away, and the paper opens out.

const PW = 2.0; // page width
const PH = 1.35; // half-page height (the paper is folded in half)
const PHOTO = { x: 0.06, y: 0.42, w: 0.56, h: 0.5 }; // photo rect in the top half (fractions, y down)

/** front page artwork */
function pageTexture() {
  const c = document.createElement("canvas");
  c.width = 1000;
  c.height = 1350;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f2f1ec";
  g.fillRect(0, 0, c.width, c.height);
  const ink = (v: number) => `rgb(${v},${v},${v})`;
  const rule = (y: number, h: number, v = 30) => {
    g.fillStyle = ink(v);
    g.fillRect(40, y, 920, h);
  };
  // column text: grey bars with ragged ends and paragraph breaks
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const column = (x: number, y0: number, w: number, y1: number) => {
    g.fillStyle = ink(150);
    for (let y = y0; y < y1; y += 15) {
      if (rnd() < 0.1) continue;
      const end = rnd() < 0.18 ? w * (0.35 + rnd() * 0.5) : w;
      g.fillRect(x, y, end, 6);
    }
  };
  const headline = (x: number, y: number, w: number, lines: number, h = 30) => {
    g.fillStyle = ink(25);
    for (let i = 0; i < lines; i++) g.fillRect(x, y + i * (h + 14), w * (i === lines - 1 ? 0.62 : 1), h);
  };

  // ---- top half (0..675): masthead, headline, photo + column
  rule(36, 4);
  g.fillStyle = ink(18);
  g.font = "bold 112px Georgia, 'Times New Roman', serif";
  g.textAlign = "center";
  g.fillText("The Daily Ledger", 500, 146);
  rule(162, 3);
  rule(171, 10);
  headline(40, 205, 920, 2, 34);
  // the lead photo, caption under it
  const px = PHOTO.x * 1000, py = PHOTO.y * 675, pw = PHOTO.w * 1000, ph = PHOTO.h * 675;
  g.drawImage(photoCanvas(), px, py, pw, ph);
  g.fillStyle = ink(150);
  g.fillRect(px, py + ph + 10, pw * 0.7, 5);
  column(px + pw + 30, py, 960 - (px + pw + 30), 660);
  g.fillStyle = ink(60);
  g.fillRect(px + pw + 14, py, 3, 660 - py);
  // ---- bottom half (675..1350): a second story, three columns, a small photo
  rule(700, 3);
  headline(40, 726, 600, 2, 24);
  column(40, 820, 280, 1310);
  column(350, 820, 280, 1080);
  g.fillStyle = ink(60);
  g.fillRect(334, 820, 3, 490);
  g.fillRect(644, 730, 3, 580);
  g.fillStyle = ink(205);
  g.fillRect(350, 1100, 280, 200);
  g.fillStyle = ink(120);
  g.fillRect(350, 1220, 280, 80);
  column(660, 730, 300, 1310);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}

/** the lead photo: a coast, a lighthouse, the sun */
function photoCanvas() {
  const c = document.createElement("canvas");
  c.width = 600;
  c.height = 400;
  const g = c.getContext("2d")!;
  const sky = g.createLinearGradient(0, 0, 0, 260);
  sky.addColorStop(0, "#d8d6d0");
  sky.addColorStop(1, "#f4f3ef");
  g.fillStyle = sky;
  g.fillRect(0, 0, 600, 400);
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.arc(430, 120, 48, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#8d8b86";
  g.beginPath();
  g.moveTo(0, 250);
  g.bezierCurveTo(140, 170, 260, 230, 380, 200);
  g.lineTo(600, 240);
  g.lineTo(600, 400);
  g.lineTo(0, 400);
  g.fill();
  g.fillStyle = "#3a3936";
  g.beginPath();
  g.moveTo(0, 300);
  g.bezierCurveTo(160, 260, 300, 330, 600, 290);
  g.lineTo(600, 400);
  g.lineTo(0, 400);
  g.fill();
  // lighthouse
  g.fillStyle = "#fafaf7";
  g.fillRect(150, 150, 34, 120);
  g.fillStyle = "#26252a";
  g.fillRect(150, 185, 34, 18);
  g.fillRect(146, 132, 42, 20);
  return c;
}

/** a plane with its uvs cut to a sub-rectangle, gently bowed */
function sheet(w: number, h: number, u0: number, v0: number, u1: number, v1: number, bow = 0) {
  const g = new THREE.PlaneGeometry(w, h, 24, 6);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / (w / 2);
    pos.setZ(i, bow * (1 - x * x));
    uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i));
  }
  g.computeVertexNormals();
  return g;
}

export default function build(): SceneSetup {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 3, 14);
  camera.position.set(0, 1.1, 5.6);
  camera.lookAt(0, -0.05, 0);

  const root = new THREE.Group();
  scene.add(root);
  const paper = new THREE.Group();
  root.add(paper);

  const page = pageTexture();
  // on hover the print turns Turkbox green and the lock gold
  const paperMat = tinted(tone({ map: page, base: 1.0, key: 0.55, ambient: 0.5, spec: 0.05, side: THREE.DoubleSide }), {
    ink: "#24704a",
    paper: "#fbfaf3",
  });
  // the lock is gone a second into the hover, so its gold comes in at once
  const GOLD: Tint = { ink: "#7d5410", paper: "#ebbd4f", speed: 4 };

  // top half: y from 0 (the fold) up to PH; uv v runs bottom-up, so the
  // top half is v 0.5..1 of the canvas
  const BOW = 0.12;
  const top = new THREE.Mesh(sheet(PW, PH, 0, 0.5, 1, 1, BOW), paperMat);
  top.position.y = PH / 2;
  paper.add(top);
  // bottom half hangs from the fold; folded, it is tucked behind the top
  const hinge = new THREE.Group();
  paper.add(hinge);
  const bottom = new THREE.Mesh(sheet(PW, PH, 0, 0, 1, 0.5, BOW), paperMat);
  bottom.position.y = -PH / 2;
  hinge.add(bottom);

  // ---- the paywall: a padlock hooked through the fold
  const SX = 0.55;
  const wall = new THREE.Group();
  paper.add(wall);

  const lock = new THREE.Group();
  lock.position.set(SX, -0.24, BOW * (1 - (SX / (PW / 2)) ** 2) + 0.1);
  wall.add(lock);
  const body = new THREE.Mesh(
    new RoundedBoxGeometry(0.6, 0.48, 0.18, 3, 0.07),
    tinted(tone({ base: 0.2, key: 0.9, ambient: 0.12, spec: 0.7, shine: 26 }), GOLD),
  );
  lock.add(body);
  const holeMat = tone({ base: 0.97, key: 0.2, ambient: 0.9 });
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 14), holeMat);
  hole.rotation.x = Math.PI / 2;
  hole.position.set(0, 0.04, 0.09);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.1, 0.02), holeMat);
  slot.position.set(0, -0.04, 0.09);
  lock.add(hole, slot);
  // shackle: an arch on two legs; the left leg is the pivot
  const shackleMat = tinted(tone({ base: 0.16, key: 0.9, ambient: 0.1, spec: 0.9, shine: 40 }), GOLD);
  const shackle = new THREE.Group();
  shackle.position.set(-0.17, 0.22, 0);
  shackle.scale.setScalar(1.3);
  lock.add(shackle);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.042, 8, 24, Math.PI), shackleMat);
  arch.position.set(0.13, 0.14, 0);
  const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.16, 10), shackleMat);
  legL.position.set(0, 0.07, 0);
  const legR = legL.clone();
  legR.position.x = 0.26;
  shackle.add(arch, legL, legR);

  // ---- motion
  let p = 0; // story clock: 0 = sealed; runs forward while hovered
  const END = 1.75;
  const lockHome = lock.position.clone();

  return {
    scene,
    camera,
    bg: "halftone",
    bgA: [0, 0, 0, 1.2],
    contrast: 1.1,
    edge: 1,
    update(f, u) {
      p = f.hovering ? Math.min(END, p + f.dt) : Math.max(0, p - f.dt * 1.6);

      // the lock springs, then it drops away
      const open = smooth(0.25, 0.45, p);
      shackle.position.y = 0.22 + 0.14 * open;
      shackle.rotation.y = -1.3 * smooth(0.33, 0.55, p);
      const drop = smooth(0.6, 1.15, p);
      wall.position.y = -3.2 * drop * drop;
      wall.rotation.z = -0.5 * drop;
      wall.visible = drop < 0.99;
      lock.position.copy(lockHome);
      // the paper opens out
      const unfold = smooth(0.7, 1.7, p);
      hinge.rotation.x = Math.PI * (1 - unfold) * 0.995;
      paper.position.y = -PH / 2 + (PH / 2) * unfold * 0.9;

      // idle drift: a slow turn and float
      root.rotation.y = -0.4 + Math.sin(f.t * 0.35) * 0.08 + f.px * 0.12 + 0.25 * unfold;
      root.rotation.x = -0.32 + f.py * 0.06;
      root.position.y = Math.sin(f.t * 0.8) * 0.03 - 0.05;
      castShadow(u, f, camera, new THREE.Vector3(0, -0.95 - 0.55 * unfold, 0.3), 0.95, 0.35);
      // pull back as the paper opens so the whole page fits
      camera.position.set(0, 1.1 + 0.2 * unfold, 5.6 + 1.5 * unfold);
      camera.lookAt(0, -0.05 - 0.1 * unfold, 0);
    },
  };
}
