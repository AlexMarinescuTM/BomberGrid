import type { CSSProperties } from "react";
import { SCREEN_HEIGHT, SCREEN_WIDTH } from "./layout";
import {
  BLAST_FILL,
  BOMB_COLORS,
  BOMB_SPRITE,
  ENEMY_ART,
  PAL,
  PLAYER_COLORS,
  PLAYER_IDLE_FRAMES,
  PLAYER_IDLE_MS,
  crateImage,
} from "./pixelArt";
import { AnimatedPixelSprite, PixelSprite, SPRITE_STRIP_KEYFRAMES } from "./PixelSprite";
import { crateShards } from "./crateBreaks";
import {
  CRATE_SHARD_END,
  MENU_BACKGROUND,
  MENU_BOOMS,
  MENU_CRATES,
  MENU_CRATE_BREAK_AT,
  MENU_CRATE_CHIPS,
  MENU_FLYERS,
  MENU_SPARKS,
  MENU_TILE as TILE,
  blastTiles,
  crateFlight,
} from "./menuBackdropScene";
import type { MenuFlyer } from "./menuBackdropScene";

// ---------------------------------------------------------------------------
// The menu's living background: a coloured sky with the board's grid faintly
// in it, bombs going off around the edges, the hero and the monsters drifting
// across behind the buttons, and crates floating in and blowing apart the way
// they do in the game. What goes where is menuBackdropScene.ts.
//
// All of it is CSS animation -- no timers, no state, no frame loop -- so it
// costs nothing in React and never re-renders. It is decoration only: hidden
// from screen readers, ignores the mouse, and sits under everything else on
// the menu (the buttons and panels are opaque, so things pass behind them).
// Players who ask their system for less motion get the colour and the grid
// without the movement.
// ---------------------------------------------------------------------------

const art = (who: MenuFlyer["who"]) =>
  who === "player"
    ? { frames: PLAYER_IDLE_FRAMES, palette: PLAYER_COLORS, idleMs: PLAYER_IDLE_MS }
    : ENEMY_ART[who];

const layer: CSSProperties = { position: "absolute", left: 0, top: 0 };

/** The crates' break point, as a keyframe percentage. */
// rounded, since some fractions don't come out whole: 0.55 * 100 is 55.00000000000001
const BREAK = Math.round(MENU_CRATE_BREAK_AT * 1000) / 10;

export default function MenuBackdrop() {
  return (
    <div
      className="px-menu-backdrop"
      aria-hidden="true"
      data-testid="menu-backdrop"
      style={{
        position: "absolute",
        inset: 0,
        width: SCREEN_WIDTH,
        height: SCREEN_HEIGHT,
        overflow: "hidden",
        pointerEvents: "none",
        zIndex: 0,
        background: MENU_BACKGROUND,
      }}
    >
      <style>{`
        ${SPRITE_STRIP_KEYFRAMES}
        @keyframes px-menu-bomb {
          0%    { opacity: 0; transform: scale(0.6); }
          3%    { opacity: 1; transform: scale(1); }
          9%    { transform: scale(1.1); }
          14%   { transform: scale(1); }
          19%   { transform: scale(1.14); }
          21.9% { opacity: 1; }
          22%   { opacity: 0; transform: scale(1); }
          100%  { opacity: 0; }
        }
        @keyframes px-menu-blast {
          0%, 21.9% { opacity: 0; transform: scale(0.35); }
          22%       { opacity: 1; transform: scale(0.35); }
          27%       { opacity: 1; transform: scale(1); }
          34%       { opacity: 0; transform: scale(1.2); }
          100%      { opacity: 0; transform: scale(1.2); }
        }
        @keyframes px-menu-spark {
          0%, 21.9% { opacity: 0; transform: translate(0, 0); }
          22%       { opacity: 1; transform: translate(0, 0); }
          36%       { opacity: 0; transform: translate(var(--tx), var(--ty)); }
          100%      { opacity: 0; transform: translate(var(--tx), var(--ty)); }
        }
        @keyframes px-menu-fly-right {
          from { transform: translateX(-${TILE * 2}px); }
          to   { transform: translateX(${SCREEN_WIDTH + TILE}px); }
        }
        @keyframes px-menu-fly-left {
          from { transform: translateX(${SCREEN_WIDTH + TILE}px); }
          to   { transform: translateX(-${TILE * 2}px); }
        }
        @keyframes px-menu-bob {
          from { transform: translateY(-8px); }
          to   { transform: translateY(8px); }
        }
        /* crates: drift in from the edge, then break at BREAK% (see MENU_CRATE_BREAK_AT) */
        @keyframes px-menu-crate-fly {
          0%                   { opacity: 1; transform: translateX(var(--from)); }
          ${BREAK - 0.1}%      { opacity: 1; transform: translateX(var(--to)); }
          ${BREAK}%, 100%      { opacity: 0; transform: translateX(var(--to)); }
        }
        @keyframes px-menu-crate-bob {
          from { transform: translateY(-4px); }
          to   { transform: translateY(4px); }
        }
        @keyframes px-menu-crate-blast {
          0%, ${BREAK - 0.1}%  { opacity: 0; transform: scale(0.35); }
          ${BREAK}%            { opacity: 1; transform: scale(0.35); }
          ${BREAK + 3}%        { opacity: 1; transform: scale(1); }
          ${BREAK + 7}%, 100%  { opacity: 0; transform: scale(1.2); }
        }
        /* the game's crate break, squeezed into a few percent of the period:
           each quarter flies off along its path and ends as its style ends (--end) */
        @keyframes px-menu-crate-shard {
          0%, ${BREAK - 0.1}%  { opacity: 0; transform: translate(0, 0) rotate(0deg); }
          ${BREAK}%            { opacity: 1; transform: translate(0, 0) rotate(0deg); }
          ${BREAK + 6}%, 100%  { opacity: 0; transform: translate(var(--sx), var(--sy)) rotate(var(--sr)) var(--end); }
        }
        @keyframes px-menu-crate-chip {
          0%, ${BREAK - 0.1}%  { opacity: 0; transform: translate(0, 0); }
          ${BREAK}%            { opacity: 1; transform: translate(0, 0); }
          ${BREAK + 9}%, 100%  { opacity: 0; transform: translate(var(--tx), var(--ty)); }
        }
        @media (prefers-reduced-motion: reduce) {
          .px-menu-backdrop .px-menu-moving { display: none; }
        }
      `}</style>

      {MENU_BOOMS.map((boom, i) => (
        <div key={`boom-${i}`} className="px-menu-moving" data-boom={i}>
          {blastTiles(boom).map((t, j) => (
            <div
              key={j}
              data-blast-tile
              style={{
                ...layer,
                left: t.left,
                top: t.top,
                width: TILE,
                height: TILE,
                background: BLAST_FILL,
                // the arms catch fire a beat after the centre, like the game's
                animation: `px-menu-blast ${boom.periodMs}ms steps(3) ${boom.delayMs + t.step * 50}ms infinite both`,
              }}
            />
          ))}
          {MENU_SPARKS.map((s, j) => (
            <div
              key={`spark-${j}`}
              data-spark
              style={
                {
                  ...layer,
                  left: boom.x - 2,
                  top: boom.y - 2,
                  width: 4,
                  height: 4,
                  background: s.color,
                  "--tx": `${s.tx}px`,
                  "--ty": `${s.ty}px`,
                  animation: `px-menu-spark ${boom.periodMs}ms steps(5) ${boom.delayMs}ms infinite both`,
                } as CSSProperties
              }
            />
          ))}
          <PixelSprite
            rows={BOMB_SPRITE}
            palette={BOMB_COLORS}
            size={TILE}
            style={{
              ...layer,
              left: boom.x - TILE / 2,
              top: boom.y - TILE / 2,
              animation: `px-menu-bomb ${boom.periodMs}ms linear ${boom.delayMs}ms infinite both`,
            }}
          />
        </div>
      ))}

      {MENU_CRATES.map((c, i) => {
        const { from, to } = crateFlight(c);
        const image = crateImage(c.look, 0);
        const half = TILE / 2;
        const top = c.y - half;
        const timing = (name: string, steps: string) => `${name} ${c.periodMs}ms ${steps} ${c.delayMs}ms infinite both`;
        return (
          <div key={`crate-${i}`} className="px-menu-moving" data-crate={i}>
            {/* the crate itself, drifting in */}
            <div
              style={
                {
                  ...layer,
                  top,
                  "--from": `${from}px`,
                  "--to": `${to}px`,
                  animation: timing("px-menu-crate-fly", "linear"),
                } as CSSProperties
              }
            >
              <div
                data-crate-whole
                style={{
                  width: TILE,
                  height: TILE,
                  backgroundImage: image,
                  backgroundSize: `${TILE}px ${TILE}px`,
                  animation: `px-menu-crate-bob ${c.bobMs}ms ease-in-out infinite alternate`,
                }}
              />
            </div>

            {/* where it blows up: the fireball, its four quarters, and chips of wood */}
            <div style={{ ...layer, left: to, top, width: TILE, height: TILE }}>
              {crateShards(c.variant).map((s, j) => (
                <div
                  key={`shard-${j}`}
                  data-crate-shard
                  style={
                    {
                      ...layer,
                      // each quarter carries its own corner of the crate's art, as in the game
                      left: s.qx * half,
                      top: s.qy * half,
                      width: half,
                      height: half,
                      backgroundImage: image,
                      backgroundSize: `${TILE}px ${TILE}px`,
                      backgroundPosition: `${-s.qx * half}px ${-s.qy * half}px`,
                      boxShadow: `inset 0 0 0 1px ${PAL.brickInk}`,
                      "--sx": `${s.sx}px`,
                      "--sy": `${s.sy}px`,
                      "--sr": `${s.sr}deg`,
                      "--end": CRATE_SHARD_END[c.variant],
                      animation: timing("px-menu-crate-shard", "steps(6)"),
                    } as CSSProperties
                  }
                />
              ))}
              {MENU_CRATE_CHIPS.map((chip, j) => (
                <div
                  key={`chip-${j}`}
                  data-crate-chip
                  style={
                    {
                      ...layer,
                      left: half - chip.size / 2,
                      top: half - chip.size / 2,
                      width: chip.size,
                      height: chip.size,
                      background: chip.color,
                      "--tx": `${chip.tx}px`,
                      "--ty": `${chip.ty}px`,
                      animation: timing("px-menu-crate-chip", "steps(5)"),
                    } as CSSProperties
                  }
                />
              ))}
              {/* on top of the pieces, as the game draws its blast over a breaking crate */}
              <div
                data-crate-blast
                style={{
                  ...layer,
                  width: TILE,
                  height: TILE,
                  background: BLAST_FILL,
                  animation: timing("px-menu-crate-blast", "steps(3)"),
                }}
              />
            </div>
          </div>
        );
      })}

      {MENU_FLYERS.map((f, i) => {
        const { frames, palette, idleMs } = art(f.who);
        return (
          <div
            key={`flyer-${i}`}
            className="px-menu-moving"
            data-flyer={f.who}
            style={{
              ...layer,
              top: f.y,
              animation: `${f.leftward ? "px-menu-fly-left" : "px-menu-fly-right"} ${f.durationMs}ms linear ${f.delayMs}ms infinite`,
            }}
          >
            <div style={{ animation: `px-menu-bob ${f.bobMs}ms ease-in-out infinite alternate` }}>
              <AnimatedPixelSprite
                frames={frames}
                palette={palette}
                size={TILE}
                durationMs={idleMs}
                style={{
                  // facing the way they're going
                  transform: f.leftward ? "scaleX(-1)" : undefined,
                  // the ghost is see-through, as it is in the game passing through a crate
                  opacity: f.who === "ghost" ? 0.75 : 1,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
