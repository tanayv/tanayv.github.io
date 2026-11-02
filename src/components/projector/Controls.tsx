import type { FC, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import { pad } from "./geometry";
import { POWERS, POWER_LABEL, TIMERS, TIMER_LABEL, type Power } from "./power";

type Props = {
  power: Power;
  onPower: (p: Power) => void;
  timer: number;
  onTimer: (t: number) => void;
  onAdvance: (dir: 1 | -1) => void;
  pressed: "rev" | "fwd" | null;
  busy: boolean;
  gate: number;
  loaded: number;
  knob: number;
  onKnobDown: (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onKnobMove: (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onKnobUp: () => void;
  onKnobKey: (e: ReactKeyboardEvent<HTMLButtonElement>) => void;
  onKnobReset: () => void;
};

/**
 * The control panel, laid out as on a Kodak Carousel Medalist II: a raised
 * bezel with the FORWARD/REVERSE keys and the POWER and TIMER slides on the
 * left, the slide-gate well with its SELECT lever in the middle, the focus
 * knob on the right, and the model line along the bottom. It sits on a plane
 * the rig tilts into perspective, so everything here is ordinary 2D.
 */
const Controls: FC<Props> = ({
  power,
  onPower,
  timer,
  onTimer,
  onAdvance,
  pressed,
  busy,
  gate,
  loaded,
  knob,
  onKnobDown,
  onKnobMove,
  onKnobUp,
  onKnobKey,
  onKnobReset,
}) => (
  <div className="panel__deck">
    {/* the raised bezel: keys and slides */}
    <div className="bezel">
      <div className="bezel__key">
        <span className="silk">forward</span>
        <button
          type="button"
          className={`key key--fwd${pressed === "fwd" ? " key--down" : ""}`}
          onClick={() => onAdvance(1)}
          disabled={busy}
          aria-label="Forward — next slide"
          title="Forward (→)"
        >
          <span className="key__cap">
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3.5 2.5 L13.5 8 L3.5 13.5 Z" />
            </svg>
          </span>
        </button>
      </div>

      <div className="bezel__slide">
        <span className="silk">power</span>
        <div className={`slider slider--4 slider--at-${POWERS.indexOf(power)}`} role="radiogroup" aria-label="Power">
          <span className="slider__thumb" aria-hidden="true" />
          {POWERS.map((p) => (
            <button
              key={p}
              type="button"
              className="slider__hit"
              role="radio"
              aria-checked={power === p}
              aria-label={POWER_LABEL[p]}
              onClick={() => onPower(p)}
            />
          ))}
        </div>
        {/* printed legend — deliberately static: real silkscreen doesn't
            change with the switch, the lever position is the indicator */}
        <span className="slider__legend" aria-hidden="true">
          <i>off</i>
          <i>fan</i>
          <i>lo</i>
          <i>hi</i>
        </span>
      </div>

      <div className="bezel__key">
        <span className="silk">reverse</span>
        <button
          type="button"
          className={`key key--rev${pressed === "rev" ? " key--down" : ""}`}
          onClick={() => onAdvance(-1)}
          disabled={busy}
          aria-label="Reverse — previous slide"
          title="Reverse (←)"
        >
          <span className="key__cap">
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M12.5 2.5 L2.5 8 L12.5 13.5 Z" />
            </svg>
          </span>
        </button>
      </div>

      <div className="bezel__slide">
        <span className="silk">timer</span>
        <div className={`slider slider--6 slider--at-${timer}`} role="radiogroup" aria-label="Timer">
          <span className="slider__thumb" aria-hidden="true" />
          {TIMERS.map((t, i) => (
            <button
              key={t}
              type="button"
              className="slider__hit"
              role="radio"
              aria-checked={timer === i}
              aria-label={TIMER_LABEL[i]}
              onClick={() => onTimer(i)}
            />
          ))}
        </div>
        <span className="slider__legend" aria-hidden="true">
          <i>off</i>
          <i>f</i>
          <i>•</i>
          <i>•</i>
          <i>•</i>
          <i>s</i>
        </span>
      </div>
    </div>

    {/* the well the slide drops through, and the SELECT lever standing in it */}
    <div className="well" aria-hidden="true">
      <span className="well__lever">
        <span className="well__cap" />
        <span className="well__face">
          <span>select</span>
          <svg viewBox="0 0 10 7">
            <path d="M0.5 0.5 H9.5 L5 6.5 Z" />
          </svg>
        </span>
      </span>
    </div>
    <span className="visually-hidden" aria-live="polite">
      {gate >= 0 ? `Tray at slot ${pad(gate + 1)} of ${pad(loaded)} loaded` : "Tray at home"}
    </span>

    {/* focus: a ridged knob with the warning printed round it */}
    <div className="focus-wrap">
      <svg className="focus__ring" viewBox="0 0 120 120" aria-hidden="true">
        <defs>
          <path id="focus-arc" d="M 18.5 67.3 A 42 42 0 1 0 98.1 42.3" />
        </defs>
        <text>
          <textPath href="#focus-arc" startOffset="50%" textAnchor="middle">
            REMOVE LENS BEFORE USING VIEWER
          </textPath>
        </text>
      </svg>
      <button
        type="button"
        className="focus"
        onPointerDown={onKnobDown}
        onPointerMove={onKnobMove}
        onPointerUp={onKnobUp}
        onPointerCancel={onKnobUp}
        onDoubleClick={onKnobReset}
        onKeyDown={onKnobKey}
        role="slider"
        aria-label="Focus"
        aria-valuemin={-70}
        aria-valuemax={70}
        aria-valuenow={Math.round(knob)}
        aria-valuetext={Math.abs(knob) < 5 ? "sharp" : "soft"}
        title="Drag to focus · double-click to reset"
      >
        <span className="focus__skirt" />
        <span className="focus__body" style={{ transform: `rotate(${knob - 32}deg)` }}>
          <span className="focus__ridge" />
        </span>
      </button>
      <span className="silk silk--focus">focus</span>
    </div>

    {/* the model line, silkscreened under the well */}
    <span className="badge" aria-hidden="true">
      <span className="badge__dimple" />
      <b>KODAK</b>
      <em>Medalist II</em>
      <b>CAROUSEL</b>
      <span>Projector</span>
    </span>
  </div>
);

export default Controls;
