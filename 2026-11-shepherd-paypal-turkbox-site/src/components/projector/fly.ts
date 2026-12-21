/**
 * Animates a slide between the shelf (a square cardboard mount) and the
 * carousel tray (where it's seen close to edge-on as a thin sliver). Uses a
 * detached clone driven by the Web Animations API so React state only has to
 * change once, on landing.
 */

export type MountRect = { x: number; y: number; w: number; h: number };
export type TrayPoint = { x: number; y: number; w: number; h: number; angle: number };

type Opts = {
  src: string;
  mount: MountRect; // shelf position (page coords, top-left + size)
  tray: TrayPoint; // tray position (page coords, centre + size + rotation)
  direction: "in" | "out";
  delay?: number;
  duration?: number;
  onDone: () => void;
};

const EASE = "cubic-bezier(.35,.65,.2,1)";

export function flySlide({ src, mount, tray, direction, delay = 0, duration = 720, onDone }: Opts) {
  if (typeof document === "undefined") {
    onDone();
    return;
  }
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) {
    onDone();
    return;
  }

  const el = document.createElement("div");
  el.className = "fly";
  el.style.width = `${mount.w}px`;
  el.style.height = `${mount.h}px`;
  el.style.left = `${-mount.w / 2}px`;
  el.style.top = `${-mount.h / 2}px`;
  // fixed-position elements resolve % padding against the viewport, so use px
  el.style.padding = `${mount.h * 0.26}px ${mount.w * 0.14}px`;
  const img = document.createElement("img");
  img.src = src;
  img.alt = "";
  el.appendChild(img);
  document.body.appendChild(el);

  const mx = mount.x + mount.w / 2;
  const my = mount.y + mount.h / 2;
  const sx = tray.w / mount.w;
  const sy = tray.h / mount.h;

  const atMount = `translate(${mx}px, ${my}px) rotate(0deg) scale(1, 1)`;
  const atTray = `translate(${tray.x}px, ${tray.y}px) rotate(${tray.angle}deg) scale(${sx}, ${sy})`;
  // Arc through a lifted midpoint so the slide feels picked up, not slid.
  const midX = (mx + tray.x) / 2;
  const midY = Math.min(my, tray.y) - 70;
  const midRot = tray.angle / 2 + (direction === "in" ? -12 : 12);
  const atMid = `translate(${midX}px, ${midY}px) rotate(${midRot}deg) scale(${(1 + sx) / 2}, ${(1 + sy) / 2})`;

  const frames =
    direction === "in"
      ? [
          { transform: atMount, opacity: 1, offset: 0 },
          { transform: atMid, opacity: 1, offset: 0.55 },
          { transform: atTray, opacity: 1, offset: 1 },
        ]
      : [
          { transform: atTray, opacity: 1, offset: 0 },
          { transform: atMid, opacity: 1, offset: 0.45 },
          { transform: atMount, opacity: 1, offset: 1 },
        ];

  const anim = el.animate(frames, { duration, delay, easing: EASE, fill: "both" });
  const finish = () => {
    el.remove();
    onDone();
  };
  anim.addEventListener("finish", finish);
  anim.addEventListener("cancel", finish);
}
