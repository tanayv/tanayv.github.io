import type { FC } from "react";
import type { Roll } from "../../lib/rolls";

export type SlideRef = { rollId: string; frame: number };
export const keyOf = (s: SlideRef) => `${s.rollId}:${s.frame}`;

type Props = {
  rolls: Roll[];
  loaded: Set<string>;
  expanded: string | null;
  busy: boolean;
  onToggle: (id: string) => void;
  onLoadRoll: (roll: Roll) => void;
  onEjectRoll: (roll: Roll) => void;
  onToggleSlide: (ref: SlideRef) => void;
};

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The shelf of slide boxes. Each roll is a box: click the lid to open it,
 * then load the whole box into the tray or pick individual slides.
 */
const SlideBoxes: FC<Props> = ({
  rolls,
  loaded,
  expanded,
  busy,
  onToggle,
  onLoadRoll,
  onEjectRoll,
  onToggleSlide,
}) => {
  return (
    <div className="shelf__inner">
      <h2 className="shelf__title">Slide boxes</h2>
      <p className="shelf__sub">
        Open a box and load it into the tray. Click a slide in the tray to take it back out.
      </p>
      <ul className="boxes">
        {rolls.map((roll) => {
          const open = expanded === roll.id;
          const inTray = roll.frames.filter((_, i) => loaded.has(keyOf({ rollId: roll.id, frame: i }))).length;
          const all = inTray === roll.frames.length;
          return (
            <li key={roll.id} className={`box${open ? " box--open" : ""}`}>
              <button
                type="button"
                className="box__head"
                aria-expanded={open}
                aria-controls={`box-${roll.id}`}
                data-box={roll.id}
                onClick={() => onToggle(roll.id)}
              >
                <span className="box__stack" aria-hidden="true">
                  {roll.frames.slice(0, 3).map((f, i) => (
                    <span key={f.src} className="box__stack-mount" style={{ ["--i" as any]: i }}>
                      <img src={f.thumb} alt="" loading="lazy" />
                    </span>
                  ))}
                </span>
                <span className="box__text">
                  <span className="box__title">
                    {roll.name}
                    {inTray > 0 && (
                      <span className="box__badge" aria-label={`${inTray} in tray`}>
                        {inTray} in tray
                      </span>
                    )}
                  </span>
                  <span className="box__meta">
                    {roll.date} · {roll.film} · {roll.frames.length} slides
                  </span>
                </span>
                <span className="box__chev" aria-hidden="true" />
              </button>

              <div className="box__body" id={`box-${roll.id}`} aria-hidden={!open}>
                <div className="box__body-inner">
                  <p className="box__loc">
                    <span aria-hidden="true">{roll.flag} </span>
                    {roll.location}
                  </p>
                  {roll.blurb && <p className="box__blurb">{roll.blurb}</p>}
                  <div className="box__actions">
                    {!all ? (
                      <button
                        type="button"
                        className="btn"
                        disabled={busy}
                        onClick={() => onLoadRoll(roll)}
                      >
                        Load {roll.frames.length - inTray === roll.frames.length ? "all" : "remaining"} into tray
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn--ghost"
                        disabled={busy}
                        onClick={() => onEjectRoll(roll)}
                      >
                        Eject all
                      </button>
                    )}
                  </div>
                  <ul className="box__grid">
                    {roll.frames.map((f, i) => {
                      const ref = { rollId: roll.id, frame: i };
                      const k = keyOf(ref);
                      const out = loaded.has(k);
                      return (
                        <li key={f.src}>
                          <button
                            type="button"
                            className={`mount${out ? " mount--out" : ""}`}
                            data-slide-key={k}
                            disabled={busy}
                            onClick={() => onToggleSlide(ref)}
                            aria-label={`${out ? "Eject" : "Load"} ${roll.name} slide ${pad(i + 1)}${
                              f.location ? `, ${f.location}` : ""
                            }`}
                            title={out ? "Eject from tray" : "Load into tray"}
                          >
                            <img src={f.thumb} alt="" loading="lazy" decoding="async" />
                            <span className="mount__num" aria-hidden="true">
                              {pad(i + 1)}
                            </span>
                            <span className="mount__state" aria-hidden="true">
                              {out ? "in tray" : ""}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default SlideBoxes;
