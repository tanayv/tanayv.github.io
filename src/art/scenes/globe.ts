import * as THREE from "three";
import type { SceneSetup } from "../engine";
import { tone, withId } from "../materials";

// Photography: a glyph-printed globe with a pin for every roll. Drag to turn
// it; it drifts on its own otherwise. The page's stepper calls `select` to
// turn a roll to the front; clicking a pin's label reports it via `onPick`.

export type Site = { id: string; name: string; count: number; lat: number; lon: number };

const R = 1;
const TILT_MAX = 1.05;
const DEG = Math.PI / 180;

/** unit vector for a latitude/longitude, in the sphere's own (uv) frame */
function ll(lat: number, lon: number, r = R) {
  const phi = (lon + 180) * DEG;
  const th = lat * DEG;
  return new THREE.Vector3(-Math.cos(phi) * Math.cos(th) * r, Math.sin(th) * r, Math.sin(phi) * Math.cos(th) * r);
}
/** the yaw/tilt that bring a place to the middle of the view */
function facing(lat: number, lon: number) {
  const p = ll(lat, lon);
  return { yaw: Math.atan2(-p.x, p.z), tilt: Math.min(TILT_MAX, Math.max(-TILT_MAX, lat * DEG)) };
}
/** shortest signed angle from a to b */
const dAng = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

type Box = { x: number; y: number; w: number; h: number };
type Spot = { chip: Box; leader: Box; left: boolean; down: boolean; lift: number };
/** a chip hangs this far to one side of its pin, and at least this far off it */
const ASIDE = 12;
/** the stylesheet's top margin on a chip */
const MARGIN = 34;
/** a spot costing this much touches something; only the chosen roll takes one */
const BLOCKED = 300;
const hits = (a: Box, b: Box, gap = 0) =>
  a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;

/** Where a chip should hang: above or below its pin, to either side, as close
 *  as it can while clear of the frame, the other pins, and the chips and
 *  leaders already placed. */
function place(x: number, y: number, cw: number, ch: number, w: number, h: number, was: { left: boolean; down: boolean }, placed: Spot[], pins: { x: number; y: number }[]) {
  let best: Spot | null = null;
  let least = Infinity;
  for (const down of [false, true]) {
    for (const left of [false, true]) {
      for (let lift = 0; lift <= 88; lift += 4) {
        // up and to the right is home; moving costs a little, so chips don't flicker
        let cost = lift + (left ? 10 : 0) + (down ? 16 : 0) + (left !== was.left || down !== was.down ? 14 : 0);
        if (cost >= least) break;
        const lead = ASIDE + lift;
        const chip = { x: left ? x - ASIDE - cw : x + ASIDE, y: down ? y + lead : y - lead - ch, w: cw, h: ch };
        const leader = { x: left ? x - ASIDE : x, y: down ? y : y - lead, w: ASIDE, h: lead };
        if (chip.x < 4 || chip.x + cw > w - 4 || chip.y < 4 || chip.y + ch > h - 4) cost += 2 * BLOCKED;
        for (const o of placed) {
          if (hits(chip, o.chip, 4)) cost += 3 * BLOCKED;
          if (hits(chip, o.leader, 2) || hits(leader, o.chip, 2)) cost += BLOCKED;
          if (hits(leader, o.leader)) cost += 24;
        }
        for (const o of pins) {
          const pin = { x: o.x - 7, y: o.y - 7, w: 14, h: 18 };
          if (hits(chip, pin)) cost += BLOCKED;
          else if (hits(leader, pin)) cost += 24;
        }
        if (cost < least) {
          least = cost;
          best = { chip, leader, left, down, lift };
        }
      }
    }
  }
  return { spot: best!, clear: least < BLOCKED };
}

export function makeGlobe(sites: Site[], { onPick }: { onPick?: (id: string) => void } = {}) {
  // selection lives outside the scene so the page can set it before the
  // scene is built
  let target: { yaw: number; tilt: number } | null = null;
  let active: string | null = null;
  let wakeUp: (() => void) | null = null;
  function select(id: string, turn = true) {
    const s = sites.find((x) => x.id === id);
    if (!s) return;
    active = id;
    // tilt a little less than the latitude, so high places aren't seen
    // straight down from above
    if (turn) target = facing(s.lat * 0.75, s.lon);
    wakeUp?.();
  }

  function build(): SceneSetup {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 2, 8);
    camera.position.set(0, 0, 4.6);
    camera.lookAt(0, 0, 0);

    const globe = new THREE.Group();
    scene.add(globe);

    const tex = new THREE.TextureLoader().load("/globe/earth.png", () => wakeUp?.()); // a paused scene needs the redraw
    tex.anisotropy = 8;
    const earth = new THREE.Mesh(
      new THREE.SphereGeometry(R, 160, 80),
      tone({ map: tex, base: 1.0, key: 0.32, ambient: 0.72, spec: 0.08, shine: 18 }),
    );
    globe.add(earth);

    // pins: an ink stem and head standing off the surface
    const headMat = tone({ base: 0.12, key: 0.6, ambient: 0.2, spec: 0.6, shine: 30 });
    const stemGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.07, 6);
    stemGeo.translate(0, 0.035, 0);
    const headGeo = new THREE.SphereGeometry(0.028, 14, 10);
    const pins = sites.map((s) => {
      const g = new THREE.Group();
      const n = ll(s.lat, s.lon).normalize();
      g.position.copy(n).multiplyScalar(R);
      g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
      const m = withId(headMat);
      const stem = new THREE.Mesh(stemGeo, m);
      const head = new THREE.Mesh(headGeo, m);
      head.position.y = 0.08;
      g.add(stem, head);
      globe.add(g);
      return { site: s, group: g, head, label: null as HTMLAnchorElement | null, left: false, down: false, lift: 0, show: 0 };
    });

    // ---- view state
    const home = facing(34, 18); // over the Mediterranean, until a roll is chosen
    let yaw = home.yaw;
    let tilt = 0.5;
    let vYaw = 0;
    let vTilt = 0;
    let dragging = false;
    // a label under the pointer (or keyboard focus) holds the globe still,
    // so the label doesn't slide away from the cursor
    let held = 0;
    let drift = 1;
    let hostEl: HTMLElement | null = null;

    const tmp = new THREE.Vector3();
    const camDir = new THREE.Vector3();

    return {
      scene,
      camera,
      bg: "orbit",
      unit: 0.5,
      bgA: [0, 0, 0, 0],
      contrast: 1.12,
      edge: 1,
      mount(host, wake) {
        hostEl = host;
        wakeUp = wake;
        // labels, one per roll
        for (const p of pins) {
          const a = document.createElement("a");
          a.className = "pin mono";
          a.href = `#${p.site.id}`;
          a.innerHTML = `<span class="pin__name"></span><span class="pin__n"></span>`;
          a.querySelector(".pin__name")!.textContent = p.site.name;
          a.querySelector(".pin__n")!.textContent = String(p.site.count).padStart(2, "0");
          const hold = () => {
            held++;
            wake();
          };
          const release = () => {
            held = Math.max(0, held - 1);
          };
          a.addEventListener("pointerenter", hold);
          a.addEventListener("pointerleave", release);
          a.addEventListener("focus", hold);
          a.addEventListener("blur", release);
          a.addEventListener("pointerdown", (e) => e.stopPropagation());
          a.addEventListener("click", (e) => {
            e.preventDefault();
            onPick?.(p.site.id);
          });
          host.appendChild(a);
          p.label = a;
        }

        // drag to turn
        let lx = 0, ly = 0, lt = 0;
        host.addEventListener("pointerdown", (e) => {
          if (e.button !== 0) return;
          dragging = true;
          target = null; // the reader takes over
          lx = e.clientX;
          ly = e.clientY;
          lt = performance.now();
          vYaw = vTilt = 0;
          host.setPointerCapture(e.pointerId);
          host.classList.add("is-dragging");
          wake();
        });
        host.addEventListener("pointermove", (e) => {
          if (!dragging) return;
          const now = performance.now();
          const dt = Math.max(1, now - lt) / 1000;
          const k = 2.6 / host.clientHeight; // a full drag across ≈ a quarter turn
          const dy = (e.clientX - lx) * k;
          const dx = (e.clientY - ly) * k;
          yaw += dy;
          tilt = Math.min(TILT_MAX, Math.max(-TILT_MAX, tilt + dx));
          vYaw = dy / dt;
          vTilt = dx / dt;
          lx = e.clientX;
          ly = e.clientY;
          lt = now;
          wake();
        });
        const end = () => {
          if (!dragging) return;
          dragging = false;
          host.classList.remove("is-dragging");
          if (performance.now() - lt > 80) vYaw = vTilt = 0; // released while still
        };
        host.addEventListener("pointerup", end);
        host.addEventListener("pointercancel", end);
      },
      update(f, u) {
        if (!dragging && target) {
          // turn the chosen roll to the front and stay there
          const k = f.dt ? 1 - Math.exp(-f.dt * 3) : 1; // reduced motion: straight there
          yaw += dAng(yaw, target.yaw) * k;
          tilt += (target.tilt - tilt) * k;
          vYaw = vTilt = 0;
          drift = 0;
        } else if (!dragging) {
          // coast, then settle into a slow drift (eased to a stop while a
          // label is held)
          drift += ((held ? 0 : 1) - drift) * Math.min(1, f.dt * 6);
          const decay = Math.exp(-f.dt * 2.2);
          vYaw *= decay;
          vTilt *= decay;
          yaw += (vYaw - (0.05 + 0.1 * f.hover) * drift) * f.dt;
          tilt = Math.min(TILT_MAX, Math.max(-TILT_MAX, tilt + vTilt * f.dt));
        }
        globe.rotation.set(tilt, yaw, 0, "XYZ");
        globe.updateMatrixWorld(true);

        // the atmosphere ring and starfield sit around the projected disc
        tmp.set(0, 0, 0).project(camera);
        const cx = (tmp.x * 0.5 + 0.5) * f.gridW;
        const cy = (1 - (tmp.y * 0.5 + 0.5)) * f.gridH;
        const d = camera.position.length();
        const rPx = (Math.tan(Math.asin(R / d)) / Math.tan((camera.fov * DEG) / 2)) * (f.gridH / 2);
        u.uBgB.value.set(cx, cy, rPx, 0);

        // labels follow their pins and fade as they turn away
        if (!hostEl) return;
        const w = hostEl.clientWidth, h = hostEl.clientHeight;
        const placed: Spot[] = [];
        const items = pins
          .filter((p) => p.label)
          .map((p) => {
            p.head.getWorldPosition(tmp);
            camDir.copy(camera.position).sub(tmp).normalize();
            const n = p.group.position.clone().applyMatrix4(globe.matrixWorld).normalize();
            const facingAmt = n.dot(camDir);
            tmp.project(camera);
            return { p, x: (tmp.x * 0.5 + 0.5) * w, y: (1 - (tmp.y * 0.5 + 0.5)) * h, facingAmt };
          })
          // the chosen roll picks its spot first, then the lowest pin
          .sort((a, b) => Number(b.p.site.id === active) - Number(a.p.site.id === active) || b.y - a.y);
        const heads = items.filter((i) => i.facingAmt > 0.1);
        for (const { p, x, y, facingAmt } of items) {
          const el = p.label!;
          el.classList.toggle("pin--on", p.site.id === active);
          if (p.site.id === active) el.setAttribute("aria-current", "true");
          else el.removeAttribute("aria-current");
          const vis = Math.min(1, Math.max(0, (facingAmt - 0.22) * 8));
          // a pin past the horizon would float off the limb
          p.group.visible = facingAmt > 0.02;
          const lw = el.offsetWidth, lh = el.offsetHeight;
          let fits = false;
          if (vis > 0.01) {
            const others = heads.filter((i) => i.p !== p);
            const { spot, clear } = place(x, y, lw, lh, w, h, p, placed, others);
            // no clear spot: the pin stands without its label
            fits = clear || p.site.id === active;
            if (fits) {
              placed.push(spot);
              // slide to a new height; a fresh label or a still scene goes straight there
              const jump = p.show < 0.02 || f.dt === 0 || p.left !== spot.left || p.down !== spot.down;
              p.lift += (spot.lift - p.lift) * (jump ? 1 : 1 - Math.exp(-f.dt * 10));
              p.left = spot.left;
              p.down = spot.down;
            }
          }
          p.show += (Number(fits) - p.show) * (f.dt ? 1 - Math.exp(-f.dt * 12) : 1);
          const shown = vis * p.show;
          const lead = ASIDE + p.lift;
          el.classList.toggle("pin--left", p.left);
          el.classList.toggle("pin--down", p.down);
          el.style.setProperty("--lead", `${lead}px`);
          el.style.transform = `translate(${x.toFixed(1)}px, ${(MARGIN + (p.down ? y + lead : y - lead - lh)).toFixed(1)}px)`;
          el.style.opacity = shown.toFixed(2);
          el.style.visibility = shown > 0.01 ? "visible" : "hidden";
          el.tabIndex = shown > 0.3 ? 0 : -1;
        }
      },
    };
  }

  return { build, select };
}
