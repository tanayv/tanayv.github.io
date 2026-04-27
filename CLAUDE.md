# CLAUDE.md

Guidance for Claude when working in this repo. Full design guide lives in `.impeccable.md`.

## Project

Personal site for Tanay Vardhan (full-stack engineer, 35mm film photographer). Built with Astro. Three pages: home (`/`), writing (`/writing`), photos (`/photos`). Content lives in `src/data/content.ts`. Photos live in `public/<roll>/`.

Package manager: **pnpm**. Always `pnpm install` / `pnpm dev` / `pnpm build`.

## Design Context

### Users

Design-inclined engineering peers — developers, designers, creative technologists arriving from GitHub, Twitter, VSCO, or word of mouth. High taste, judge craft as much as credentials. They want to form a mental picture of who Tanay is in ~60 seconds, then optionally explore photos and writing, and leave with one specific thing they'd tell a friend about.

### Brand Personality

**Warm, analog, opinionated.**

- Warm — tinted neutrals, never clinical. Afternoon-light palette, not fluorescent-office.
- Analog — references film/radio/print/paper without cosplaying as them.
- Opinionated — specific choices over safe ones. Copy has a voice.

Emotional target: the calm of flipping through a vintage magazine at 2am with a warm lamp on. Unhurried, moody, tactile.

### Aesthetic Direction

**References:** Poolsuite.net (palette + motion + type), Plaza.one (pacing + analog feel), Henry.codes (typographic hierarchy).

**Anti-references:** generic dev-minimalism (Vercel/Linear clones), cliché vaporwave (neon-on-black + palm trees), corporate Webflow templates, designer-portfolio-baroque (custom cursors, over-animated).

**Theme:** one voice, no toggle. Light palette — warm cream, not dark mode. "Late-night" comes from pacing, not color.

**Palette (OKLCH):** sun-faded warm neutrals + inked warm near-black + ONE hot accent (Kodak-red / scorched-orange) used rarely. Neutrals tinted toward brand hue.

**Typography:** distinctive display face + refined warm body sans + monospace kept to chrome/metadata only. 5-step modular scale, ≥1.25 ratio. Do NOT use fonts from the impeccable reflex-reject list (Fraunces, Instrument, Plus Jakarta, Space Grotesk, Inter, Cormorant, Playfair, DM Sans/Serif, Outfit, etc).

**Signature moment:** the photo reel — a physical horizontal unraveling of 35mm film (scroll-driven, sprocket-paced, optional click, subtle grain). This is what visitors remember.

### Design Principles

1. Warmth over coolness. No pure hex. No cool grays.
2. One hot accent, used rarely.
3. Analog references, not analog cosplay.
4. The reel is the headline. Work/writing sit quietly around it.
5. Type does the heavy lifting. Mono stays in its lane.
6. Quiet by default, loud where it counts.
7. Craft shows in the details (tinted neutrals, focus states, reduced-motion, grain, click).

### Scope Guardrails

- Single theme only. No dark mode, no modern/retro toggle.
- Home, Writing, Photos. No more pages unless content justifies it.
- All photos must go through Astro's `<Image>` with AVIF/WebP.
- Accessibility is table stakes: focus states, `prefers-reduced-motion`, alt text, keyboard support.

## Technical Notes

- Astro 5, no frameworks layered on top. Keep it that way.
- Never use `npm` in commands — this repo is pnpm.
- CSS lives in `src/styles/global.css` plus scoped `<style>` blocks in `.astro` files.
- Tokens go in `:root` in `global.css`. Hard-coded colors in component `<style>` blocks are a smell.

## Before Shipping Design Changes

Re-run `/impeccable:audit` to verify the score improves. Target: 16+/20.
