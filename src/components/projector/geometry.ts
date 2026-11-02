/**
 * Geometry for the 3D projector rig, in "design pixels".
 *
 * Everything lives in a right-handed rig space that is created by tilting a
 * plain DOM plane back with `rotateX(DECK_TILT)`:
 *
 *   +X → right          +Y → toward the viewer (front)        +Z → up
 *
 * So a bare `<div>` inside the rig is a horizontal surface facing the sky,
 * and its own top edge points away from the camera. Faces are centred on the
 * rig origin (floor level, middle of the body) and then pushed into place
 * with `translate3d`, which keeps every number here readable as a real
 * measurement rather than a pile of offsets.
 */

/** How far the camera looks down at the rig — about 20° above the table,
 * where you stand to run it, so the front panel faces you. */
export const DECK_TILT = 74;

/**
 * The camera sits on the centreline, so a side wall — being parallel to the
 * view axis — never faces us and never renders. The body's mass has to come
 * entirely from the silhouette and the roll along its top edge; there is no
 * amount of shading that can conjure a side face here.
 */

/* ---------- body ---------- */
export const BODY_W = 560;
export const BODY_D = 460;
export const BODY_H = 192;

/** The control panel: the upper front face, raked back a few degrees as on
 * the Medalist II. The black base below it is the "skirt". */
export const PANEL_RUN = 20; // horizontal depth it covers
export const PANEL_DROP = 130; // how far its front edge sits below the deck
// rounded: these are serialised into inline styles, and a last-digit
// difference between Node and the browser trips React's hydration check
export const PANEL_LEN = Math.round(Math.hypot(PANEL_RUN, PANEL_DROP) * 100) / 100;
export const PANEL_TILT = Math.round((Math.atan2(PANEL_DROP, PANEL_RUN) * 18000) / Math.PI) / 100;

/** The flat rear deck the carousel sits on. */
export const DECK_D = BODY_D - PANEL_RUN;
export const DECK_Y = -BODY_D / 2 + DECK_D / 2;
export const DECK_FRONT_Y = -BODY_D / 2 + DECK_D;

export const PANEL_Y = (DECK_FRONT_Y + BODY_D / 2) / 2;
export const PANEL_Z = BODY_H - PANEL_DROP / 2;

/** Vertical skirt below the control shelf, where the badge goes. */
export const SKIRT_H = BODY_H - PANEL_DROP;

/* ---------- carousel tray ---------- */
export const SLOTS = 80;
export const STEP = 360 / SLOTS;

export const TRAY_R = 180; // outer radius of the fluted wall
export const TRAY_Y = DECK_Y; // centred on the rear deck
export const WALL_H = 74;
export const WALL_FACETS = 40; // each facet draws two flutes

/** Z of the tray's top surface — the plane the slot mouths sit in. */
export const TRAY_TOP = BODY_H + WALL_H;

export const RIM_IN = 160; // numbered band runs from here to TRAY_R
export const FIN_IN = 92; // radial dividers
export const FIN_OUT = 162;
export const FLOOR_DROP = 26; // slot floor, below the top plane

export const HUB_R = FIN_IN; // the centre well starts where the dividers stop
export const HUB_H = 30; // how deep it is

/** Where a slide sits: radial span and how far it stands proud of the rim. */
export const SLIDE_R = (FIN_IN + FIN_OUT) / 2;
export const SLIDE_W = FIN_OUT - FIN_IN - 4;
export const SLIDE_H = 46;

/* ---------- lens ---------- */
export const LENS_R = 30;
export const LENS_Z = 96; // axis height above the floor
export const LENS_OUT = 76; // how far the barrel pokes out the back

/** Fixed index mark — the gate sits at the front of the tray, angle 0. */
export const GATE_ANGLE = 0;

/**
 * Lambert term for a point on the tray wall, used to bake a fixed terminator
 * over the rotating cylinder. Key light sits up, forward and to the left; the
 * outward normal of the facet at `angle` is (-sin a, cos a, 0) in rig space.
 */
export const wallShade = (angleDeg: number) => {
  const a = (angleDeg * Math.PI) / 180;
  return 0.55 * Math.sin(a) + 0.45 * Math.cos(a);
};

export const pad = (n: number) => String(n).padStart(2, "0");
export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/**
 * Position of a tray angle in the flat SVG discs, whose viewBox is
 * `0 0 2*TRAY_R 2*TRAY_R`. Mirrors the rig mapping: +Y (front) is +y in SVG.
 */
export const discPoint = (angleDeg: number, radius: number) => {
  const a = (angleDeg * Math.PI) / 180;
  // rounded so SSR and hydration agree on the markup
  const r3 = (n: number) => Math.round(n * 1000) / 1000;
  return { x: r3(TRAY_R - Math.sin(a) * radius), y: r3(TRAY_R + Math.cos(a) * radius) };
};
