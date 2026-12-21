import { memo } from "react";
import {
  FIN_IN,
  FIN_OUT,
  FLOOR_DROP,
  HUB_H,
  HUB_R,
  RIM_IN,
  SLOTS,
  STEP,
  TRAY_R,
  WALL_FACETS,
  WALL_H,
  discPoint,
} from "./geometry";

const D = TRAY_R * 2;

/**
 * Everything about the carousel that never changes: the fluted wall, the
 * dividers, the slot floor under them, the numbered rim and the recessed
 * centre well. Memoised — it is ~40 3D faces plus a few hundred static SVG
 * nodes that only ever get moved by the parent's single `rotateZ`.
 *
 * The discs are annuli rather than filled circles on purpose: the hole is
 * what lets you see down into the well, and that is where the depth reads
 * from at this camera angle.
 */
const TrayShell = memo(function TrayShell() {
  const facets = Array.from({ length: WALL_FACETS }, (_, i) => {
    const a = i * (360 / WALL_FACETS);
    return (
      <div
        key={i}
        className="tray__facet"
        style={{ transform: `rotateZ(${a}deg) translateY(${TRAY_R}px) rotateX(-90deg)` }}
      >
        {/* the slot numbers run round the base ring, every other slot, as
            on the real tray */}
        <span className="tray__num">{((i * 2 + 1) % SLOTS) + 1}</span>
      </div>
    );
  });

  /**
   * Each divider is a lit top edge with its own shadow cast into the slot
   * behind it. Two offset strokes is enough to turn a printed sunburst into
   * something with thickness.
   */
  const vaneShadows: React.ReactNode[] = [];
  const vaneEdges: React.ReactNode[] = [];
  for (let i = 0; i < SLOTS; i++) {
    const a = i * STEP;
    const s1 = discPoint(a + 1.5, FIN_IN);
    const s2 = discPoint(a + 1.5, FIN_OUT);
    vaneShadows.push(<line key={i} x1={s1.x} y1={s1.y} x2={s2.x} y2={s2.y} />);
    const e1 = discPoint(a, FIN_IN);
    const e2 = discPoint(a, FIN_OUT);
    vaneEdges.push(<line key={i} x1={e1.x} y1={e1.y} x2={e2.x} y2={e2.y} />);
  }

  return (
    <>
      {/* fluted outer wall */}
      <div className="tray__wall">{facets}</div>

      {/* floor of the centre well. Its wall is painted rather than built: a
          ring of 3D facets here sorts against the top disc they touch and
          tears into wedges, and at this size a gradient is indistinguishable. */}
      <svg
        className="tray__disc"
        viewBox={`0 0 ${D} ${D}`}
        style={{ transform: `translateZ(${WALL_H - HUB_H}px)` }}
        aria-hidden="true"
      >
        <defs>
          {/* barely graded: this is a flat matte stamping, and a strong
              radial falloff here turns the tray centre into a camera lens */}
          <radialGradient id="tray-hubfloor" cx="50%" cy="30%" r="82%">
            <stop offset="0" stopColor="#24231f" />
            <stop offset="0.7" stopColor="#1a1917" />
            <stop offset="1" stopColor="#101010" />
          </radialGradient>
        </defs>
        <circle cx={TRAY_R} cy={TRAY_R} r={HUB_R} fill="url(#tray-hubfloor)" />
        {/* raised lip round the plate */}
        <circle cx={TRAY_R} cy={TRAY_R} r={HUB_R - 3} className="tray__hub-lip" />
        {/* slotted retaining ring */}
        <circle cx={TRAY_R} cy={TRAY_R} r={Math.round(HUB_R * 0.36)} className="tray__hub-ring" />
        <circle cx={TRAY_R} cy={TRAY_R} r={13} className="tray__spindle" />
        <rect
          x={TRAY_R - 11}
          y={TRAY_R - 1.4}
          width={22}
          height={2.8}
          rx={1.2}
          className="tray__hub-slot"
        />
        {/* fasteners */}
        {[0, 120, 240].map((d) => {
          const q = discPoint(d + 30, Math.round(HUB_R * 0.62));
          return <circle key={d} cx={q.x} cy={q.y} r={2.6} className="tray__hub-screw" />;
        })}
      </svg>

      {/* slot floor, a little below the mouths */}
      <svg
        className="tray__disc"
        viewBox={`0 0 ${D} ${D}`}
        style={{ transform: `translateZ(${WALL_H - FLOOR_DROP}px)` }}
        aria-hidden="true"
      >
        <defs>
          <mask id="tray-band">
            <circle cx={TRAY_R} cy={TRAY_R} r={FIN_OUT} fill="#fff" />
            <circle cx={TRAY_R} cy={TRAY_R} r={FIN_IN} fill="#000" />
          </mask>
        </defs>
        <circle cx={TRAY_R} cy={TRAY_R} r={FIN_OUT} fill="#0b0b0a" mask="url(#tray-band)" />
      </svg>

      {/* top plane: slot mouths, dividers, numbered rim */}
      <svg
        className="tray__disc"
        viewBox={`0 0 ${D} ${D}`}
        style={{ transform: `translateZ(${WALL_H}px)` }}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="tray-slots" cx="50%" cy="50%" r="50%">
            <stop offset="0.48" stopColor="#1d1c1a" />
            <stop offset="0.82" stopColor="#141412" />
            <stop offset="1" stopColor="#0a0a09" />
          </radialGradient>
          <linearGradient id="tray-rim" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0e0f10" />
            <stop offset="0.42" stopColor="#17181a" />
            <stop offset="1" stopColor="#222427" />
          </linearGradient>
          <mask id="tray-rim-mask">
            <circle cx={TRAY_R} cy={TRAY_R} r={TRAY_R} fill="#fff" />
            <circle cx={TRAY_R} cy={TRAY_R} r={RIM_IN} fill="#000" />
          </mask>
          <mask id="tray-fin-mask">
            <circle cx={TRAY_R} cy={TRAY_R} r={FIN_OUT} fill="#fff" />
            <circle cx={TRAY_R} cy={TRAY_R} r={FIN_IN} fill="#000" />
          </mask>
        </defs>

        {/* band of slot mouths — open in the middle so the well shows through */}
        <g mask="url(#tray-fin-mask)">
          <circle cx={TRAY_R} cy={TRAY_R} r={FIN_OUT} fill="url(#tray-slots)" />
          <g className="tray__vane-shadow">{vaneShadows}</g>
          <g className="tray__vane-edge">{vaneEdges}</g>
        </g>
        <circle cx={TRAY_R} cy={TRAY_R} r={FIN_IN} className="tray__well-edge" />

        {/* numbered rim */}
        <circle cx={TRAY_R} cy={TRAY_R} r={TRAY_R} fill="url(#tray-rim)" mask="url(#tray-rim-mask)" />
        <circle cx={TRAY_R} cy={TRAY_R} r={RIM_IN + 0.75} className="tray__rim-edge" />
      </svg>
    </>
  );
});

export default TrayShell;
