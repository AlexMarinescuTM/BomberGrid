import { useEffect, useRef } from "react";
import { ACHIEVEMENT_BY_ID } from "./achievements";
import type { AchievementId } from "./achievements";
import { PixelSprite } from "./PixelSprite";
import { PAL, PIXEL_FONT, TROPHY_COLORS, TROPHY_ICON_SPRITE, panelStyle } from "./pixelArt";
import { playSfx } from "./sfx";

/** How long one pop-up stays, sliding in and out included. */
export const ACHIEVEMENT_TOAST_MS = 3500;

/**
 * The unlock pop-up: a small panel that drops into the screen's top-right
 * corner with the chime, holds for a few seconds and slides away again.
 *
 * Kept discreet on purpose. That corner is empty on every screen (the title is
 * centred, and the game's HUD starts below it), the panel ignores the mouse,
 * and nothing pauses for it. App shows one at a time and the next one once
 * this calls onDone, so several unlocking together queue up rather than
 * stacking. It sits outside the game screen's .px-frozen, so it keeps going
 * while the game is paused.
 *
 * App keys it by achievement, so each pop-up is a fresh mount: the chime plays
 * once per mount (the ref stops StrictMode's re-run of the effect playing it
 * twice), and onDone must be stable, or every App render would restart the
 * timer.
 */
export default function AchievementToast({ id, onDone }: { id: AchievementId; onDone: () => void }) {
  const chimed = useRef(false);
  useEffect(() => {
    if (!chimed.current) {
      chimed.current = true;
      playSfx("achievement");
    }
    const timer = setTimeout(onDone, ACHIEVEMENT_TOAST_MS);
    return () => clearTimeout(timer);
  }, [onDone]);

  const { name } = ACHIEVEMENT_BY_ID[id];
  return (
    <div
      role="status"
      aria-label={`Achievement unlocked: ${name}`}
      style={{
        ...panelStyle(),
        position: "absolute",
        top: 6,
        right: 8,
        zIndex: 50,
        pointerEvents: "none",
        display: "flex",
        alignItems: "center",
        gap: 8,
        height: 40,
        padding: "0 12px 0 6px",
        boxSizing: "border-box",
        fontFamily: PIXEL_FONT,
        lineHeight: 1.2,
        outline: `1px solid ${PAL.gold}`,
        animation: `px-toast ${ACHIEVEMENT_TOAST_MS}ms ease-out both`,
      }}
    >
      <style>{`
        @keyframes px-toast {
          0% { transform: translateY(-60px); }
          8% { transform: translateY(0); }
          90% { transform: translateY(0); opacity: 1; }
          100% { transform: translateY(-60px); opacity: 0; }
        }
      `}</style>
      {/* 16x16 art at 32px: a whole multiple, so every pixel stays square */}
      <PixelSprite rows={TROPHY_ICON_SPRITE} palette={TROPHY_COLORS} size={32} />
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <span style={{ fontSize: 7, letterSpacing: 1, color: PAL.uiDim }}>ACHIEVEMENT UNLOCKED</span>
        <span style={{ fontSize: 10, letterSpacing: 1, color: PAL.gold }}>{name}</span>
      </div>
    </div>
  );
}
