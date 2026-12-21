import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FC,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ROLLS, type Roll } from "../../lib/rolls";
import { flySlide } from "./fly";
import SlideBoxes, { keyOf, type SlideRef } from "./SlideBoxes";
import TrayShell from "./TrayShell";
import Controls from "./Controls";
import { isLit, TIMERS, type Power } from "./power";
import {
  BODY_D,
  BODY_H,
  BODY_W,
  DECK_D,
  DECK_TILT,
  DECK_Y,
  FIN_IN,
  FIN_OUT,
  FLOOR_DROP,
  HUB_H,
  LENS_OUT,
  LENS_R,
  LENS_Z,
  PANEL_LEN,
  PANEL_TILT,
  PANEL_Y,
  PANEL_Z,
  SKIRT_H,
  SLIDE_H,
  SLIDE_R,
  SLIDE_W,
  SLOTS,
  STEP,
  TRAY_R,
  TRAY_Y,
  WALL_FACETS,
  WALL_H,
  clamp,
  pad,
  wallShade,
} from "./geometry";
import "./projector.css";

type Phase = "idle" | "lift" | "spin" | "drop";

const rollById = (id: string) => ROLLS.find((r) => r.id === id);
const frameOf = (s: SlideRef) => rollById(s.rollId)?.frames[s.frame];

/** Geometry handed to CSS so the stylesheet and the maths agree. */
const RIG_VARS = {
  "--body-w": `${BODY_W}px`,
  "--body-d": `${BODY_D}px`,
  "--body-h": `${BODY_H}px`,
  "--deck-d": `${DECK_D}px`,
  "--deck-y": `${DECK_Y}px`,
  "--panel-len": `${PANEL_LEN}px`,
  "--panel-y": `${PANEL_Y}px`,
  "--panel-z": `${PANEL_Z}px`,
  "--panel-tilt": `${PANEL_TILT}deg`,
  "--skirt-h": `${SKIRT_H}px`,
  "--tray-r": `${TRAY_R}px`,
  "--fin-in": `${(FIN_IN / TRAY_R) * 50}%`,
  "--fin-out": `${(FIN_OUT / TRAY_R) * 50}%`,
  "--tray-y": `${TRAY_Y}px`,
  "--wall-h": `${WALL_H}px`,
  "--floor-drop": `${FLOOR_DROP}px`,
  "--hub-h": `${HUB_H}px`,
  "--slide-w": `${SLIDE_W}px`,
  "--slide-h": `${SLIDE_H}px`,
  "--lens-r": `${LENS_R}px`,
  "--lens-out": `${LENS_OUT}px`,
  "--lens-z": `${LENS_Z}px`,
  "--tilt": `${DECK_TILT}deg`,
} as CSSProperties;

const Projector: FC = () => {
  /* ---------- state ---------- */
  const [ready, setReady] = useState(false);
  const [slots, setSlots] = useState<(SlideRef | null)[]>(() =>
    Array.from({ length: SLOTS }, () => null),
  );
  const [inflight, setInflight] = useState<Set<string>>(() => new Set());
  const [gate, setGate] = useState(-1);
  const [rotation, setRotation] = useState(0);
  const [spinMs, setSpinMs] = useState(420);
  const [power, setPower] = useState<Power>("off");
  const [phase, setPhase] = useState<Phase>("idle");
  const [dropped, setDropped] = useState(false);
  const [knob, setKnob] = useState(0);
  // the Medalist II has no autofocus switch: it always re-finds focus
  const auto = true;
  const [timer, setTimer] = useState(0);
  const [hunt, setHunt] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(ROLLS[0]?.id ?? null);
  const [shelfOpen, setShelfOpen] = useState(true);
  const [pressed, setPressed] = useState<"rev" | "fwd" | null>(null);
  const [beam, setBeam] = useState<CSSProperties | null>(null);

  /* ---------- refs ---------- */
  const timers = useRef<number[]>([]);
  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
    return id;
  }, []);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const stageRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const discRef = useRef<SVGSVGElement>(null);
  const shelfRef = useRef<HTMLElement>(null);
  const slotsRef = useRef(slots);
  slotsRef.current = slots;
  const rotRef = useRef(rotation);
  rotRef.current = rotation;

  /* ---------- derived ---------- */
  const lampOn = isLit(power);
  const current = gate >= 0 ? (slots[gate] ?? null) : null;
  const currentFrame = current ? frameOf(current) : undefined;
  const currentRoll = current ? rollById(current.rollId) : undefined;
  const showing = lampOn && dropped && phase === "idle" && !!currentFrame;
  const loadedKeys = useMemo(() => {
    const s = new Set<string>();
    slots.forEach((x) => x && s.add(keyOf(x)));
    inflight.forEach((k) => s.add(k));
    return s;
  }, [slots, inflight]);
  const loadedCount = useMemo(() => slots.filter(Boolean).length, [slots]);
  const busy = phase !== "idle" || inflight.size > 0;
  const blur = hunt + Math.pow(Math.abs(knob) / 70, 1.5) * 10;

  /* ---------- mount: entrance + deep link ---------- */
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roll = rollById(params.get("roll") ?? "");
    if (roll) {
      setExpanded(roll.id);
      setSlots((prev) => {
        const next = [...prev];
        roll.frames.forEach((_, i) => {
          next[i] = { rollId: roll.id, frame: i };
        });
        return next;
      });
      setGate(0);
      setRotation(0);
      setDropped(true);
      setPower("hi");
    }
    if (window.matchMedia("(max-width: 900px)").matches) setShelfOpen(false);
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  /* ---------- autofocus pulls the knob back to sharp ---------- */
  useEffect(() => {
    if (!auto || knob === 0) return;
    const start = window.setTimeout(() => {
      const step = () => {
        setKnob((k) => {
          if (Math.abs(k) < 0.6) return 0;
          const next = k * 0.86;
          raf = requestAnimationFrame(step);
          return next;
        });
      };
      let raf = requestAnimationFrame(step);
      cancel = () => cancelAnimationFrame(raf);
    }, 620);
    let cancel = () => {};
    return () => {
      window.clearTimeout(start);
      cancel();
    };
  }, [auto, knob]);

  /* ---------- projected position of a tray slot ---------- */
  const slotPoint = useCallback((slot: number) => {
    const disc = discRef.current;
    const angle = slot * STEP + rotRef.current;
    if (!disc) return { x: 0, y: 0, w: 18, h: 26, angle: 0 };
    const r = disc.getBoundingClientRect();
    const k = r.width / (TRAY_R * 2);
    const rx = (r.width / 2) * (SLIDE_R / TRAY_R);
    const ry = (r.height / 2) * (SLIDE_R / TRAY_R);
    const rad = (angle * Math.PI) / 180;
    return {
      x: r.left + r.width / 2 - Math.sin(rad) * rx,
      y: r.top + r.height / 2 + Math.cos(rad) * ry - SLIDE_H * 0.4 * k,
      // a slide in the tray is seen close to edge-on across most of the circle
      w: Math.max(3, Math.abs(Math.cos(rad)) * SLIDE_W * k + 3),
      h: SLIDE_H * k * 0.82,
      angle: 0,
    };
  }, []);

  const mountRect = useCallback(
    (ref: SlideRef) => {
      const shelf = shelfRef.current;
      if (!shelf) return { x: window.innerWidth - 60, y: window.innerHeight / 2, w: 56, h: 56 };
      const el = shelf.querySelector<HTMLElement>(`[data-slide-key="${keyOf(ref)}"]`);
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.width > 0) return { x: r.left, y: r.top, w: r.width, h: r.height };
      }
      const head = shelf.querySelector<HTMLElement>(`[data-box="${ref.rollId}"]`);
      if (head) {
        const r = head.getBoundingClientRect();
        return { x: r.left + 12, y: r.top + r.height / 2 - 22, w: 44, h: 44 };
      }
      const r = shelf.getBoundingClientRect();
      return { x: r.left + 20, y: r.top + 60, w: 56, h: 56 };
    },
    [],
  );

  /* ---------- loading / ejecting ---------- */
  const insert = useCallback(
    (refs: SlideRef[]) => {
      if (busy) return;
      const free: number[] = [];
      slotsRef.current.forEach((s, i) => {
        if (!s) free.push(i);
      });
      const toAdd = refs.filter((r) => !loadedKeys.has(keyOf(r))).slice(0, free.length);
      if (!toAdd.length) return;
      setInflight((prev) => {
        const s = new Set(prev);
        toAdd.forEach((r) => s.add(keyOf(r)));
        return s;
      });
      toAdd.forEach((ref, k) => {
        const slot = free[k]!;
        const frame = frameOf(ref)!;
        new Image().src = frame.src; // warm the cache for projection
        flySlide({
          src: frame.thumb,
          mount: mountRect(ref),
          tray: slotPoint(slot),
          direction: "in",
          delay: k * 70,
          onDone: () => {
            setSlots((prev) => {
              const n = [...prev];
              n[slot] = ref;
              return n;
            });
            setInflight((prev) => {
              const s = new Set(prev);
              s.delete(keyOf(ref));
              return s;
            });
          },
        });
      });
      if (window.matchMedia("(max-width: 900px)").matches) later(() => setShelfOpen(false), 120);
    },
    [busy, loadedKeys, mountRect, slotPoint, later],
  );

  const eject = useCallback(
    (refs: SlideRef[]) => {
      if (busy) return;
      const entries = refs
        .map((ref) => ({
          ref,
          slot: slotsRef.current.findIndex((s) => s && keyOf(s) === keyOf(ref)),
        }))
        .filter((e) => e.slot >= 0);
      if (!entries.length) return;
      if (entries.some((e) => e.slot === gate)) setDropped(false);
      const points = entries.map((e) => slotPoint(e.slot));
      setInflight((prev) => {
        const s = new Set(prev);
        entries.forEach((e) => s.add(keyOf(e.ref)));
        return s;
      });
      setSlots((prev) => {
        const n = [...prev];
        entries.forEach((e) => {
          n[e.slot] = null;
        });
        return n;
      });
      entries.forEach((e, k) => {
        flySlide({
          src: frameOf(e.ref)!.thumb,
          mount: mountRect(e.ref),
          tray: points[k]!,
          direction: "out",
          delay: k * 60,
          duration: 600,
          onDone: () =>
            setInflight((prev) => {
              const s = new Set(prev);
              s.delete(keyOf(e.ref));
              return s;
            }),
        });
      });
    },
    [busy, gate, mountRect, slotPoint],
  );

  const loadRoll = (roll: Roll) =>
    insert(roll.frames.map((_, i) => ({ rollId: roll.id, frame: i })));
  const ejectRoll = (roll: Roll) =>
    eject(roll.frames.map((_, i) => ({ rollId: roll.id, frame: i })));
  const toggleSlide = (ref: SlideRef) =>
    loadedKeys.has(keyOf(ref)) ? eject([ref]) : insert([ref]);

  /* ---------- advancing the tray ---------- */
  const advance = useCallback(
    (dir: 1 | -1) => {
      if (busy) return;
      const s = slotsRef.current;
      let target = -1;
      let i = gate;
      for (let n = 0; n < SLOTS; n++) {
        i = (i + dir + SLOTS) % SLOTS;
        if (s[i]) {
          target = i;
          break;
        }
      }
      if (target < 0) target = (gate + dir + SLOTS) % SLOTS;
      let steps = dir === 1 ? (target - gate + SLOTS) % SLOTS : (gate - target + SLOTS) % SLOTS;
      if (steps === 0) steps = SLOTS;
      const ms = Math.min(1400, 320 + steps * 26);

      setPressed(dir === 1 ? "fwd" : "rev");
      later(() => setPressed(null), 170);

      // the outgoing slide lifts clear of the gate before the tray turns
      setPhase("lift");
      setDropped(false);
      later(() => {
        setPhase("spin");
        setSpinMs(ms);
        setRotation((r) => r - dir * steps * STEP);
        later(() => {
          setGate(target);
          setPhase("drop");
          setDropped(true);
          if (slotsRef.current[target]) setHunt(auto ? 9 : 4);
          later(() => {
            setPhase("idle");
            if (auto) {
              setHunt(2.2);
              later(() => setHunt(0.7), 130);
              later(() => setHunt(0), 260);
            } else {
              setHunt(0);
            }
          }, 240);
        }, ms + 70);
      }, 190);
    },
    [busy, gate, later, auto],
  );

  const advanceRef = useRef(advance);
  advanceRef.current = advance;
  const powerRef = useRef(power);
  powerRef.current = power;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && /INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
      if (t && t.getAttribute("role") === "slider") return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        advanceRef.current(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        advanceRef.current(-1);
      } else if (e.key === "l" || e.key === "L") {
        setPower(isLit(powerRef.current) ? "fan" : "hi");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* ---------- timer: advance on its own while the lamp is up ---------- */
  useEffect(() => {
    if (!timer || !lampOn || busy || loadedCount === 0) return;
    const t = window.setTimeout(() => advanceRef.current(1), TIMERS[timer]! * 1000);
    return () => window.clearTimeout(t);
  }, [timer, lampOn, busy, loadedCount, gate]);

  /* ---------- focus knob ---------- */
  const drag = useRef<{ y: number; start: number } | null>(null);
  const onKnobDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { y: e.clientY, start: knob };
  };
  const onKnobMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!drag.current) return;
    setKnob(clamp(drag.current.start + (drag.current.y - e.clientY) * 1.1, -70, 70));
  };
  const onKnobUp = () => {
    drag.current = null;
  };
  const onKnobKey = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowUp" || e.key === "ArrowRight") {
      e.preventDefault();
      setKnob((k) => clamp(k + 7, -70, 70));
    } else if (e.key === "ArrowDown" || e.key === "ArrowLeft") {
      e.preventDefault();
      setKnob((k) => clamp(k - 7, -70, 70));
    } else if (e.key === "Home" || e.key === "0") {
      setKnob(0);
    }
  };

  /* ---------- beam geometry ---------- */
  useLayoutEffect(() => {
    const measure = () => {
      const st = stageRef.current;
      const sc = screenRef.current;
      const ln = lensRef.current;
      if (!st || !sc || !ln) return;
      const a = st.getBoundingClientRect();
      const s = sc.getBoundingClientRect();
      const l = ln.getBoundingClientRect();
      const top = s.bottom - a.top;
      const height = Math.max(0, l.top + l.height * 0.45 - s.bottom);
      const lensCx = l.left + l.width / 2 - s.left;
      const half = l.width * 0.26;
      setBeam({
        top,
        left: s.left - a.left,
        width: s.width,
        height,
        ["--cone" as string]: `polygon(0 0, 100% 0, ${lensCx + half}px 100%, ${lensCx - half}px 100%)`,
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (stageRef.current) ro.observe(stageRef.current);
    if (screenRef.current) ro.observe(screenRef.current);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [ready, shelfOpen]);

  /* ---------- caption ---------- */
  let caption: React.ReactNode = null;
  if (!lampOn)
    caption =
      loadedCount === 0
        ? "Load a box of slides into the tray."
        : "Slide POWER across to LO or HI.";
  else if (!dropped)
    caption = loadedCount === 0 ? "The tray is empty." : "Press FORWARD to drop the first slide.";
  else if (!currentFrame) caption = `Slot ${pad(gate + 1)} is empty.`;
  else
    caption = (
      <>
        <b>{currentRoll?.name}</b>
        <span>
          {pad(current!.frame + 1)} / {pad(currentRoll?.frames.length ?? 0)}
        </span>
        {(currentFrame.location || currentRoll?.location) && (
          <span>{currentFrame.location || currentRoll?.location}</span>
        )}
        <span>
          {currentRoll?.film} · {currentRoll?.date}
        </span>
      </>
    );

  /**
   * A second, stationary ring of facets sitting a hair outside the wall.
   * The wall itself turns, so any shading baked into it would carry the
   * light source around with the tray — the most artificial thing a
   * rotating part can do. This ring holds the terminator still.
   */
  const wallShading = useMemo(
    () =>
      Array.from({ length: WALL_FACETS }, (_, i) => {
        const a = i * (360 / WALL_FACETS);
        // darkening only: a white wash over the flutes flattens them, and
        // the terminator reads just as well as a falloff into shadow
        const shade = clamp(0.42 - wallShade(a) * 0.5, 0, 0.6);
        const tint = `rgba(0, 0, 0, ${shade.toFixed(3)})`;
        return (
          <div
            key={i}
            className="tray__facet tray__facet--shade"
            style={{
              transform: `rotateZ(${a}deg) translateY(${TRAY_R + 1.5}px) rotateX(-90deg)`,
              background: tint,
            }}
          />
        );
      }),
    [],
  );

  /* ---------- slides standing in the tray ---------- */
  const traySlides = slots.map((s, i) => {
    if (!s) return null;
    const f = frameOf(s);
    const roll = rollById(s.rollId);
    const isGate = i === gate;
    return (
      <button
        key={`${i}-${keyOf(s)}`}
        type="button"
        className={`slide${isGate ? " slide--gate" : ""}${isGate && dropped ? " slide--down" : ""}`}
        style={{
          // seated on the divider pitch, with a hair of play — not a fan
          transform: `translateZ(${WALL_H + SLIDE_H / 2}px) rotateZ(${
            i * STEP
          }deg) translateY(${SLIDE_R}px) rotateX(-90deg) rotateY(90deg) rotateZ(${
            (((i * 53) % 7) - 3) * 0.16
          }deg)`,
        }}
        disabled={busy}
        onClick={() => eject([s])}
        aria-label={`Eject ${roll?.name} slide ${pad(s.frame + 1)} from slot ${pad(i + 1)}`}
        title="Eject from tray"
      >
        <span className="slide__mount">
          {f && <img src={f.thumb} alt="" loading="lazy" decoding="async" />}
        </span>
      </button>
    );
  });

  const rigClass = [
    "rig",
    ready ? "rig--in" : "",
    power !== "off" ? "rig--fan" : "",
    lampOn ? "rig--lamp" : "",
    power === "lo" ? "rig--lo" : "",
  ].join(" ");

  return (
    <div
      className={`room${lampOn ? " room--dark" : ""}${power === "lo" ? " room--lo" : ""}${
        shelfOpen ? " room--shelf" : ""
      }`}
    >
      <header className="room__bar">
        <a href="/">Tanay Vardhan</a>
        <nav>
          <a href="/projects/">Projects</a>
          <a href="/slides/" aria-current="page">
            Slides
          </a>
        </nav>
      </header>

      <div className="room__main">
        <div className="stage" ref={stageRef}>
          {/* ---- screen ---- */}
          <div className={`screen${ready ? " screen--in" : ""}`} ref={screenRef}>
            <div className="screen__roller" />
            <div
              className={[
                "screen__sheet",
                lampOn ? "screen__sheet--lit" : "",
                showing ? "screen__sheet--showing" : "",
              ].join(" ")}
            >
              <div className="screen__hot" />
              {currentFrame && (
                <img
                  key={currentFrame.src}
                  className={`screen__img${showing ? " screen__img--on" : ""}`}
                  src={currentFrame.src}
                  alt={
                    currentFrame.description ||
                    `${currentRoll?.name} — frame ${pad(current!.frame + 1)}${
                      currentFrame.location ? `, ${currentFrame.location}` : ""
                    }`
                  }
                  style={{ filter: `blur(${blur.toFixed(2)}px)` }}
                  decoding="async"
                />
              )}
              <div className="screen__grain" />
              <div className="screen__vig" />
              <div className="screen__dim" />
            </div>
          </div>

          {/* ---- beam ---- */}
          {beam && (
            <div className={`beam${lampOn ? " beam--on" : ""}`} style={beam} aria-hidden="true">
              <span className="beam__cone" />
              <span className="beam__dust" />
            </div>
          )}

          <p className="caption" aria-live="polite">
            {caption}
          </p>

          {/* ---- the projector ---- */}
          <div className="rig-wrap">
            <div className={rigClass} style={RIG_VARS}>
              <div className="rig__shadow" aria-hidden="true" />
              <div className="rig__contact" aria-hidden="true" />
              {[
                [-1, -1],
                [1, -1],
                [-1, 1],
                [1, 1],
              ].map(([fx, fy]) => (
                <div
                  key={`${fx}${fy}`}
                  className="rig__foot"
                  aria-hidden="true"
                  style={{ ["--fx" as string]: fx, ["--fy" as string]: fy }}
                />
              ))}
              <div className="rig__spill" aria-hidden="true" />

              <div className="body">
                <div className="face face--deck">
                  <span className="deck__vent deck__vent--l" aria-hidden="true" />
                  <span className="deck__vent deck__vent--r" aria-hidden="true" />
                  <span className="deck__seam" aria-hidden="true" />
                  <span className="deck__index" aria-hidden="true" />
                </div>
                <div className="face face--back" />
                <div className="face face--side face--left" />
                <div className="face face--side face--right" />

                {/* the control panel: the upper front face */}
                <div className="face face--panel">
                  <Controls
                    power={power}
                    onPower={setPower}
                    timer={timer}
                    onTimer={setTimer}
                    onAdvance={advance}
                    pressed={pressed}
                    busy={busy}
                    gate={gate}
                    loaded={loadedCount}
                    knob={knob}
                    onKnobDown={onKnobDown}
                    onKnobMove={onKnobMove}
                    onKnobUp={onKnobUp}
                    onKnobKey={onKnobKey}
                    onKnobReset={() => setKnob(0)}
                  />
                </div>

                {/* the black base, with the carry recess moulded into it */}
                <div className="face face--skirt">
                  <span className="skirt__grip" aria-hidden="true" />
                </div>

                {/* lens barrel, pointing away at the screen */}
                <div className="lens" ref={lensRef}>
                  <span className="lens__barrel" />
                  <span className="lens__ring" />
                  <span className="lens__glass" />
                </div>
              </div>

              {/* ---- carousel ---- */}
              <div className="tray">
                <div
                  className="tray__rot"
                  style={{ transform: `rotateZ(${rotation}deg)`, ["--spin" as string]: `${spinMs}ms` }}
                >
                  <TrayShell />
                  <svg
                    ref={discRef}
                    className="tray__probe"
                    viewBox="0 0 10 10"
                    style={{ transform: `translateZ(${WALL_H}px)` }}
                    aria-hidden="true"
                  />
                  {traySlides}
                </div>
                <div className={`tray__gate${dropped && currentFrame ? " tray__gate--on" : ""}`} />
                <div className="tray__shade" aria-hidden="true">{wallShading}</div>
                <div className="tray__slotlight" aria-hidden="true" />
                <div className="tray__sheen" aria-hidden="true" />
              </div>
            </div>
          </div>
        </div>

        {/* ---- shelf ---- */}
        <aside
          className={`shelf${shelfOpen ? " shelf--open" : ""}${ready ? " shelf--in" : ""}`}
          ref={shelfRef}
          aria-label="Slide boxes"
          aria-hidden={!shelfOpen}
        >
          <SlideBoxes
            rolls={ROLLS}
            loaded={loadedKeys}
            expanded={expanded}
            busy={busy}
            onToggle={(id) => setExpanded((e) => (e === id ? null : id))}
            onLoadRoll={loadRoll}
            onEjectRoll={ejectRoll}
            onToggleSlide={toggleSlide}
          />
        </aside>

        <button
          type="button"
          className="shelf-tab"
          onClick={() => setShelfOpen((o) => !o)}
          aria-expanded={shelfOpen}
          aria-controls="shelf"
        >
          <span className="shelf-tab__chev" aria-hidden="true" />
          <span className="shelf-tab__text">
            Slides<i>{loadedCount > 0 ? ` · ${loadedCount} in tray` : ""}</i>
          </span>
        </button>
      </div>
    </div>
  );
};

export default Projector;
