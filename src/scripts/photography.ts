import { ROLLS, type Frame } from "../data/rolls";

// Photography: photos never appear in the page as <img> or as links to the files.
// Each frame is fetched as a blob, decoded, and painted into a canvas a few
// wrappers deep under a transparent shield, and the context menu and drag
// are switched off over them. A determined visitor can still screenshot or
// dig through devtools; this only removes the one-click "Save image as".

type Flat = { r: number; f: number };
const FLAT: Flat[] = ROLLS.flatMap((roll, r) => roll.frames.map((_, f) => ({ r, f })));
const indexOf = (r: number, f: number) => FLAT.findIndex((x) => x.r === r && x.f === f);

const cache = new Map<string, Promise<ImageBitmap>>();
function bitmap(url: string) {
  let p = cache.get(url);
  if (!p) {
    p = fetch(url, { credentials: "same-origin" })
      .then((r) => {
        if (!r.ok) throw new Error(`${r.status}`);
        return r.blob();
      })
      .then((b) => createImageBitmap(b));
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p;
}

const dpr = () => Math.min(window.devicePixelRatio || 1, 2);

/** paint a bitmap into a canvas at the canvas's displayed size */
function paint(canvas: HTMLCanvasElement, bmp: ImageBitmap, cssW: number, cssH: number) {
  const w = Math.max(1, Math.round(cssW * dpr()));
  const h = Math.max(1, Math.round(cssH * dpr()));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, 0, 0, w, h);
}

const block = (e: Event) => e.preventDefault();

// ---------------------------------------------------------------- grid

export function initFrames() {
  const figs = [...document.querySelectorAll<HTMLElement>(".ph")];
  const draw = async (fig: HTMLElement) => {
    const canvas = fig.querySelector("canvas")!;
    const frame = ROLLS[+fig.dataset.r!].frames[+fig.dataset.f!];
    const box = fig.getBoundingClientRect();
    const url = box.width * dpr() > 440 ? frame.src : frame.thumb;
    try {
      const bmp = await bitmap(url);
      const b = fig.getBoundingClientRect();
      paint(canvas, bmp, b.width, b.width / frame.ar);
      canvas.classList.add("is-in");
      fig.dataset.drawn = url;
    } catch {
      /* leave the paper placeholder */
    }
  };

  const io = new IntersectionObserver(
    (es) => {
      for (const e of es) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        draw(e.target as HTMLElement);
      }
    },
    { rootMargin: "400px 0px" },
  );
  figs.forEach((f) => io.observe(f));

  // repaint drawn frames if the column width changes
  let rt = 0;
  window.addEventListener("resize", () => {
    clearTimeout(rt);
    rt = window.setTimeout(() => figs.filter((f) => f.dataset.drawn).forEach(draw), 200);
  });

  for (const fig of figs) {
    fig.addEventListener("contextmenu", block);
    fig.addEventListener("dragstart", block);
    const open = () => viewer().open(indexOf(+fig.dataset.r!, +fig.dataset.f!), fig);
    fig.addEventListener("click", open);
    fig.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open();
      }
    });
  }
}

// ---------------------------------------------------------------- viewer

let _viewer: ReturnType<typeof makeViewer> | null = null;
const viewer = () => (_viewer ??= makeViewer());

function makeViewer() {
  const root = document.createElement("div");
  root.className = "vw";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", "Photo viewer");
  root.hidden = true;
  root.innerHTML = `
    <div class="vw__stage">
      <div class="vw__a"><div class="vw__b"><div class="vw__c"><canvas role="img"></canvas></div></div></div>
      <span class="vw__s"></span>
    </div>
    <div class="vw__bar">
      <p class="vw__where"><span class="vw__roll"></span><span class="vw__loc"></span></p>
      <div class="vw__nav">
        <button class="vw__btn vw__prev" type="button" aria-label="Previous photo">←</button>
        <span class="vw__count" aria-live="polite"></span>
        <button class="vw__btn vw__next" type="button" aria-label="Next photo">→</button>
      </div>
      <button class="vw__btn vw__close" type="button" aria-label="Close viewer">Close</button>
    </div>`;
  document.body.appendChild(root);

  const $ = <T extends Element>(s: string) => root.querySelector<T>(s)!;
  const stage = $<HTMLElement>(".vw__stage");
  const frameBox = $<HTMLElement>(".vw__a");
  const canvas = $<HTMLCanvasElement>("canvas");
  const rollEl = $<HTMLElement>(".vw__roll");
  const locEl = $<HTMLElement>(".vw__loc");
  const countEl = $<HTMLElement>(".vw__count");
  const closeBtn = $<HTMLButtonElement>(".vw__close");

  let at = 0;
  let token = 0;
  let opener: HTMLElement | null = null;
  let shown: ImageBitmap | null = null;

  root.addEventListener("contextmenu", block);
  root.addEventListener("dragstart", block);

  /** largest box of the frame's aspect that fits the stage */
  function fit(ar: number) {
    const sw = stage.clientWidth, sh = stage.clientHeight;
    let w = sw, h = sw / ar;
    if (h > sh) {
      h = sh;
      w = sh * ar;
    }
    return { w: Math.floor(w), h: Math.floor(h) };
  }
  /** the 2400px file only where the screen has the pixels to show it */
  const best = (frame: Frame) => (fit(frame.ar).w * dpr() > 1600 ? frame.full : frame.src);
  function layout() {
    const { r, f } = FLAT[at];
    const frame = ROLLS[r].frames[f];
    const { w, h } = fit(frame.ar);
    frameBox.style.width = `${w}px`;
    frameBox.style.height = `${h}px`;
    if (shown) paint(canvas, shown, w, h);
  }

  // stepping stays inside the roll that's open: the page shows one roll at
  // a time (the stepper), so the viewer does too
  function step(d: number) {
    const { r, f } = FLAT[at];
    const n = ROLLS[r].frames.length;
    show(indexOf(r, (f + d + n) % n));
  }

  async function show(i: number) {
    at = (i + FLAT.length) % FLAT.length;
    const { r, f } = FLAT[at];
    const roll = ROLLS[r];
    const frame = roll.frames[f];
    const my = ++token;
    rollEl.textContent = roll.name;
    locEl.textContent = frame.location ?? roll.location;
    countEl.textContent = `${String(f + 1).padStart(2, "0")} / ${String(roll.frames.length).padStart(2, "0")}`;
    canvas.setAttribute("aria-label", `${roll.name}, frame ${f + 1}${frame.location ? `, ${frame.location}` : ""}`);
    shown = null;
    canvas.classList.remove("is-in");
    layout();

    // whatever the grid already decoded first, then the full frame
    const early = cache.get(frame.src) ?? cache.get(frame.thumb);
    if (early) {
      early.then((b) => {
        if (my !== token || shown) return;
        shown = b;
        layout();
        canvas.classList.add("is-in", "is-soft");
      }, () => {});
    }
    try {
      const b = await bitmap(best(frame));
      if (my !== token) return;
      shown = b;
      layout();
      canvas.classList.remove("is-soft");
      canvas.classList.add("is-in");
    } catch {
      /* keep whatever is showing */
    }
    // warm the neighbours
    for (const d of [1, -1]) {
      const n = ROLLS[r].frames.length;
      bitmap(best(ROLLS[r].frames[(f + d + n) % n])).catch(() => {});
    }
  }

  function open(i: number, from?: HTMLElement) {
    opener = from ?? (document.activeElement as HTMLElement | null);
    root.hidden = false;
    document.documentElement.classList.add("vw-open");
    requestAnimationFrame(() => root.classList.add("is-open"));
    show(i);
    closeBtn.focus({ preventScroll: true });
  }
  function close() {
    root.classList.remove("is-open");
    document.documentElement.classList.remove("vw-open");
    token++;
    root.hidden = true;
    opener?.focus({ preventScroll: true });
  }

  $(".vw__prev").addEventListener("click", () => step(-1));
  $(".vw__next").addEventListener("click", () => step(1));
  closeBtn.addEventListener("click", close);

  // click the left or right part of the photo to step; the margins close
  stage.addEventListener("click", (e) => {
    if (moved) return;
    const b = frameBox.getBoundingClientRect();
    const inside = e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom;
    if (!inside) return close();
    step(e.clientX < b.left + b.width / 2 ? -1 : 1);
  });

  // swipe
  let sx = 0, sy = 0, moved = false, down = false;
  stage.addEventListener("pointerdown", (e) => {
    down = true;
    moved = false;
    sx = e.clientX;
    sy = e.clientY;
  });
  stage.addEventListener("pointermove", (e) => {
    if (down && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) moved = true;
  });
  stage.addEventListener("pointerup", (e) => {
    if (!down) return;
    down = false;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
    else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) close();
  });

  document.addEventListener("keydown", (e) => {
    if (root.hidden) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowRight") step(1);
    else if (e.key === "ArrowLeft") step(-1);
    else if (e.key === "Tab") {
      // keep focus inside the dialog
      const items = [...root.querySelectorAll<HTMLElement>("button")];
      const i = items.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      items[(i + (e.shiftKey ? -1 : 1) + items.length) % items.length].focus();
    }
  });
  window.addEventListener("resize", () => {
    if (!root.hidden) layout();
  });

  return { open, close };
}
