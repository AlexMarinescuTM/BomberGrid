import type { CSSProperties } from "react";
import { SCREEN_HEIGHT, SCREEN_WIDTH } from "./layout";
import {
  BLAST_FILL,
  BOMB_COLORS,
  BOMB_SPRITE,
  ENEMY_ART,
  PLAYER_COLORS,
  PLAYER_IDLE_FRAMES,
  PLAYER_IDLE_MS,
} from "./pixelArt";
import { AnimatedPixelSprite, PixelSprite, SPRITE_STRIP_KEYFRAMES } from "./PixelSprite";
import {
  MENU_BACKGROUND,
  MENU_BOOMS,
  MENU_FLYERS,
  MENU_SPARKS,
  MENU_TILE as TILE,
  blastTiles,
} from "./menuBackdropScene";
import type { MenuFlyer } from "./menuBackdropScene";

// ---------------------------------------------------------------------------
// The menu's living background: a coloured sky with the board's grid faintly
// in it, bombs going off around the edges, and the hero and the monsters
// drifting across behind the buttons. What goes where is menuBackdropScene.ts.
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
