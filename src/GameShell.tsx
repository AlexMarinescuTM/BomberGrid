import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { SCREEN_HEIGHT, SCREEN_WIDTH, displayScale } from "./layout";
import { PAL } from "./pixelArt";

/**
 * Reports how far the fixed screen should be scaled to suit the window,
 * recomputed whenever the window changes size (which is also what fires when
 * the page is dragged to a second monitor of a different resolution).
 */
function useDisplayScale(): number {
  const [scale, setScale] = useState(() =>
    typeof window === "undefined"
      ? 1
      : displayScale(window.innerWidth, window.innerHeight)
  );
  useEffect(() => {
    const measure = () => setScale(displayScale(window.innerWidth, window.innerHeight));
    measure(); // the first paint may have measured before layout settled
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  return scale;
}

/**
 * The cabinet the game sits in.
 *
 * Inside it, the game is always exactly SCREEN_WIDTH x SCREEN_HEIGHT and every
 * element is laid out in fixed pixels of that screen -- nothing reflows, resizes
 * or repositions itself for the monitor it lands on. A 4K panel and a laptop
 * show the same screen with the same elements in the same places; all that
 * differs is how large that one screen is drawn, which is a single scale on
 * this wrapper (whole-numbered, so the pixel art stays crisp).
 */
export default function GameShell({ children }: { children: ReactNode }) {
  const scale = useDisplayScale();
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden", // letterboxing, rather than a scrollbar, on a short window
        background: PAL.void,
      }}
    >
      <div
        style={{
          width: SCREEN_WIDTH,
          height: SCREEN_HEIGHT,
          // flex-shrink would squash the screen out of its 4:3 shape on a
          // window too small for it; the scale above is what handles that case.
          flex: "none",
          // overlays such as the achievement pop-up position themselves on the screen
          position: "relative",
          transform: `scale(${scale})`,
          transformOrigin: "center",
          // Upscaled art is enlarged, never smoothed -- a 2x screen should look
          // like bigger pixels, not blurrier ones.
          imageRendering: "pixelated",
        }}
      >
        {children}
      </div>
    </div>
  );
}
