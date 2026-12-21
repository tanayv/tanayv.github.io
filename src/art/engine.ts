import * as THREE from "three";
import { CELL_FRAG, POST_FRAG, POST_VERT } from "./post.glsl";
import { sharedTime, takeTints, type Tint } from "./materials";

// Tones are authored as plain 0..1 numbers and printed as-is.
THREE.ColorManagement.enabled = false;

export type Bg = "paper" | "sea" | "film" | "track" | "tiles" | "ledger" | "orbit" | "halftone";
const BG_ID: Record<Bg, number> = { paper: 0, sea: 1, film: 2, track: 3, tiles: 4, ledger: 5, orbit: 6, halftone: 7 };

export type Frame = {
  t: number;
  dt: number;
  /** eased 0..1 */
  hover: number;
  /** raw hover state */
  hovering: boolean;
  /** pointer in card space, -1..1, eased */
  px: number;
  py: number;
  /** card size in background pixels, for scenes that place background effects */
  gridW: number;
  gridH: number;
};

export type SceneSetup = {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  bg: Bg;
  /** knobs passed to the background shader */
  bgA?: [number, number, number, number];
  update: (f: Frame, u: PostUniforms) => void;
  contrast?: number;
  lift?: number;
  edge?: number;
  /** 1 (default) = dither only near the boundary between two glyphs, so
   *  surfaces read as flat zones; 0 = plain ordered dither */
  bands?: number;
  /** width of that boundary zone, 0..0.5 */
  bandSoft?: number;
  /** CSS px per art pixel (rounded to whole device px) */
  unit?: number;
  onEnter?: () => void;
  /** how much faster the background drifts on hover */
  rush?: number;
  /** tone change a cell absorbs before its glyph moves (anti-flicker); 0 = off */
  hold?: number;
  /** overrides rush: the background's drift rate this frame (1 = idle) */
  speed?: () => number;
  /** attach scene-owned DOM (labels) and input; `wake` restarts a paused loop */
  mount?: (host: HTMLElement, wake: () => void) => void;
};

export type PostUniforms = {
  uShadow: { value: THREE.Vector4 };
  uBgA: { value: THREE.Vector4 };
  uBgB: { value: THREE.Vector4 };
  /** CFD: the car's height above the ground at 32 points along it (px) */
  uProf: { value: number[] };
  /** CFD: x of the first and last profile point, ground y, tallest point */
  uProfX: { value: THREE.Vector4 };
  uProfG: { value: number };
  uFlash: { value: number };
  /** 0..1: how far tinted objects (see `tinted()`) have turned colour */
  uTint: { value: number };
};

const PALETTE = {
  cPaper: "#f3f2ee",
  cWhite: "#fdfdfb",
  cInk: "#161514",
  cFaint: "#e3e2dd",
  cMid: "#c3c1bb",
  cDeep: "#8f8d87",
};

const RAW = typeof location !== "undefined" && location.search.includes("raw");
/** debug: ?nohold turns the anti-flicker cell memory off, for comparison */
const NOHOLD = typeof location !== "undefined" && location.search.includes("nohold");
const SS = RAW ? 8 : 3;
/** CSS px per art pixel */
const UNIT_CSS = 1;
/** below this viewport width the art pixel halves */
const PHONE = 640;
/** background pixel art is drawn this many art pixels per pixel */
const BG_PIX = 1;
/** tone target clear: paper, a flat normal, and alpha 1 = "no object" */
const CLEAR = new THREE.Color(1, 0.5, 0.5);

export function mountArt(
  canvas: HTMLCanvasElement,
  host: HTMLElement,
  build: (aspect: number) => SceneSetup,
) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.autoClear = true;

  const rect0 = host.getBoundingClientRect();
  const setup = build(rect0.width / Math.max(1, rect0.height));

  // ---- hover colours: a 256×2 table indexed by object id (row 0: ink and,
  // in alpha, whether it staggers; row 1: paper and, in alpha, speed). Colours go through
  // THREE.Color like the palette uniforms, so they print the same way.
  const tintData = new Uint8Array(256 * 2 * 4);
  const tintLUT = new THREE.DataTexture(tintData, 256, 2, THREE.RGBAFormat);
  tintLUT.magFilter = tintLUT.minFilter = THREE.NearestFilter;
  const WHITE = new THREE.Color("#fdfdfb");
  const pick = (c: string | [string, string], h: number) =>
    typeof c === "string" ? new THREE.Color(c) : new THREE.Color(c[0]).lerp(new THREE.Color(c[1]), h);
  const writeTints = (list: { id: number; tint: Tint }[]) => {
    if (!list.length) return;
    for (const { id, tint } of list) {
      const i = Math.round(id * 255);
      const h = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const ink = pick(tint.ink, Math.abs(h));
      const paper = tint.paper ? pick(tint.paper, Math.abs(h)) : WHITE.clone().lerp(ink, 0.14);
      tintData.set([ink.r * 255, ink.g * 255, ink.b * 255, tint.stagger ? 255 : 0], i * 4);
      // paper alpha carries the speed (1–4), as speed/4
      const speed = Math.min(4, Math.max(1, tint.speed ?? 1));
      tintData.set([paper.r * 255, paper.g * 255, paper.b * 255, (speed / 4) * 255], (256 + i) * 4);
    }
    tintLUT.needsUpdate = true;
  };
  writeTints(takeTints());
  let tint = 0;
  const { scene, camera } = setup;
  renderer.localClippingEnabled = true;

  const rt = new THREE.WebGLRenderTarget(4, 4, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthBuffer: true,
  });
  rt.depthTexture = new THREE.DepthTexture(4, 4);
  rt.depthTexture.type = THREE.UnsignedIntType;

  // per-cell held tone, ping-ponged (see CELL_FRAG)
  const cellRT = () =>
    new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  let cellA = cellRT();
  let cellB = cellRT();
  const cellMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: POST_VERT,
    fragmentShader: CELL_FRAG,
    uniforms: {
      tTone: { value: rt.texture },
      tDepth: { value: rt.depthTexture },
      tPrev: { value: cellB.texture },
      uSS: { value: SS },
      uReset: { value: 1 },
      uHold: { value: NOHOLD ? 0 : (setup.hold ?? 0.05) },
    },
    depthTest: false,
    depthWrite: false,
  });
  const cellScene = new THREE.Scene();
  const cellQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), cellMat);
  cellQuad.frustumCulled = false;
  cellScene.add(cellQuad);
  let resetFrames = 2;

  const uniforms: Record<string, { value: unknown }> & PostUniforms = {
    tTone: { value: rt.texture },
    tCell: { value: cellA.texture },
    tDepth: { value: rt.depthTexture },
    uRes: { value: new THREE.Vector2() },
    uUnit: { value: 1 },
    uGrid: { value: new THREE.Vector2(1, 1) },
    uOrigin: { value: new THREE.Vector2() },
    uSS: { value: SS },
    uNear: { value: camera.near },
    uFar: { value: camera.far },
    uTime: { value: 0 },
    uHover: { value: 0 },
    uFlash: { value: 0 },
    uTint: { value: 0 },
    tTintLUT: { value: tintLUT },
    uBg: { value: BG_ID[setup.bg] },
    uBgA: { value: new THREE.Vector4(...(setup.bgA ?? [0, 0, 0, 1.5])) },
    uBgB: { value: new THREE.Vector4() },
    uProf: { value: new Array(32).fill(0) },
    uProfX: { value: new THREE.Vector4() },
    uProfG: { value: 0 },
    uContrast: { value: setup.contrast ?? 1.15 },
    uLift: { value: setup.lift ?? 0 },
    uEdge: { value: setup.edge ?? 1 },
    uBgPix: { value: BG_PIX },
    uPhase: { value: 0 },
    uShadow: { value: new THREE.Vector4() },
    uBands: { value: setup.bands ?? 1 },
    uBandSoft: { value: setup.bandSoft ?? 0.18 },
    uRaw: { value: RAW ? 1 : 0 },
    ...Object.fromEntries(Object.entries(PALETTE).map(([k, v]) => [k, { value: new THREE.Color(v) }])),
  } as never;
  // ivec2 uniform
  (uniforms.uGrid as { value: unknown }).value = [1, 1];

  const post = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: POST_VERT,
    fragmentShader: POST_FRAG,
    uniforms,
    depthTest: false,
    depthWrite: false,
  });
  const quadScene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post);
  quad.frustumCulled = false;
  quadScene.add(quad);
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  let cols = 1, rows = 1;
  function resize() {
    const r = host.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    // One art pixel is about `unit` CSS px, rounded to whole device pixels
    // so glyphs stay crisp (1 device px on a 2x screen).
    // Phones drop to finer pixels so the cards keep enough cells to read.
    const fit = window.innerWidth < PHONE ? 0.5 : 1;
    const unit = Math.max(1, Math.round((setup.unit ?? UNIT_CSS) * fit * dpr));
    const W = Math.max(1, Math.round(r.width * dpr));
    const H = Math.max(1, Math.round(r.height * dpr));
    renderer.setSize(W, H, false);
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    const cell = unit * 4;
    cols = Math.floor(W / cell);
    rows = Math.floor(H / cell);
    const ox = Math.floor((W - cols * cell) / 2);
    const oy = Math.floor((H - rows * cell) / 2);
    rt.setSize(cols * SS, rows * SS);
    cellA.setSize(cols, rows);
    cellB.setSize(cols, rows);
    resetFrames = 2;
    uniforms.uRes.value = new THREE.Vector2(W, H);
    (uniforms.uUnit as { value: number }).value = unit;
    (uniforms.uGrid as { value: unknown }).value = [cols, rows];
    (uniforms.uOrigin as { value: THREE.Vector2 }).value.set(ox, oy);
    camera.aspect = cols / rows;
    camera.updateProjectionMatrix();
  }

  // ---- interaction
  let hovering = false;
  let hover = 0;
  let tpx = 0, tpy = 0, px = 0, py = 0;
  const onEnter = () => {
    hovering = true;
    setup.onEnter?.();
    wake();
  };
  const onLeave = () => {
    hovering = false;
    tpx = 0;
    tpy = 0;
  };
  const onMove = (e: PointerEvent) => {
    const r = host.getBoundingClientRect();
    tpx = ((e.clientX - r.left) / r.width) * 2 - 1;
    tpy = ((e.clientY - r.top) / r.height) * 2 - 1;
  };
  host.addEventListener("pointerenter", onEnter);
  host.addEventListener("pointerleave", onLeave);
  host.addEventListener("pointermove", onMove);
  host.addEventListener("focusin", onEnter);
  host.addEventListener("focusout", onLeave);

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  // ---- loop
  let visible = false;
  let raf = 0;
  let last = performance.now();
  let t = 0;
  let phase = 0;
  const io = new IntersectionObserver(
    (es) => {
      visible = es.some((e) => e.isIntersecting);
      if (visible) wake();
    },
    { rootMargin: "120px" },
  );
  io.observe(host);
  const ro = new ResizeObserver(() => {
    resize();
    wake();
  });
  ro.observe(host);
  resize();

  function frame(now: number) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const still = reduce.matches;
    if (!still) t += dt;
    const k = 1 - Math.exp(-dt * (hovering ? 3.2 : 2.2));
    hover += ((hovering ? 1 : 0) - hover) * (still ? 1 : k);
    const kp = 1 - Math.exp(-dt * 4);
    px += (tpx - px) * kp;
    py += (tpy - py) * kp;

    if (!still) phase += dt * (setup.speed ? setup.speed() : 1 + hover * (setup.rush ?? 0));
    (uniforms.uPhase as { value: number }).value = phase;
    sharedTime.value = t;
    (uniforms.uTime as { value: number }).value = t;
    (uniforms.uHover as { value: number }).value = hover;
    // hover colour comes in a little slower than it goes
    tint += ((hovering ? 1 : 0) - tint) * (still ? 1 : Math.min(1, dt * (hovering ? 1.1 : 1.6)));
    uniforms.uTint.value = tint;
    setup.update({ t, dt: still ? 0 : dt, hover, hovering, px, py, gridW: (cols * 4) / BG_PIX, gridH: (rows * 4) / BG_PIX }, uniforms);
    writeTints(takeTints());

    renderer.setRenderTarget(rt);
    renderer.setClearColor(CLEAR, 1);
    renderer.clear();
    renderer.render(scene, camera);
    // hold each cell's tone against last frame's, then print
    cellMat.uniforms.tPrev.value = cellB.texture;
    cellMat.uniforms.uReset.value = resetFrames > 0 ? 1 : 0;
    if (resetFrames > 0) resetFrames--;
    renderer.setRenderTarget(cellA);
    renderer.render(cellScene, quadCam);
    (uniforms.tCell as { value: THREE.Texture }).value = cellA.texture;
    [cellA, cellB] = [cellB, cellA];
    renderer.setRenderTarget(null);
    renderer.render(quadScene, quadCam);

    if (visible && !still) raf = requestAnimationFrame(frame);
  }
  function wake() {
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }
  setup.mount?.(host, wake);
  wake();

  return () => {
    cancelAnimationFrame(raf);
    io.disconnect();
    ro.disconnect();
    rt.dispose();
    cellA.dispose();
    cellB.dispose();
    renderer.dispose();
    tintLUT.dispose();
  };
}

const _p = new THREE.Vector3();
/** Place the contact shadow: a ground ellipse at `c` (world) with radii rx, rz. */
export function castShadow(u: PostUniforms, f: Frame, camera: THREE.Camera, c: THREE.Vector3, rx: number, rz: number) {
  const toPx = (v: THREE.Vector3) => {
    _p.copy(v).project(camera);
    return [(_p.x * 0.5 + 0.5) * f.gridW, (1 - (_p.y * 0.5 + 0.5)) * f.gridH];
  };
  const [cx, cy] = toPx(c);
  const [ax] = toPx(_p.copy(c).add(new THREE.Vector3(rx, 0, 0)));
  const [, bz] = toPx(new THREE.Vector3(c.x, c.y, c.z + rz));
  u.uShadow.value.set(cx, cy, Math.abs(ax - cx), Math.max(2, Math.abs(bz - cy)));
}
