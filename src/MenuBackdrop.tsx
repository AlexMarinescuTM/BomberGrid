import { MENU_FLOOR_TOP, MENU_TILE, SCREEN_HEIGHT, SCREEN_WIDTH } from "./layout";
import { menuFloorImage } from "./pixelArt";

// ---------------------------------------------------------------------------
// The menu's background: the board's own stone floor, tinted to the menu's
// indigo ("the menu's floor" in pixelArt.ts). It is still -- nothing on it
// moves -- and it is one image on one element, built once, so it costs nothing
// to show. Decoration only: hidden from screen readers, it ignores the mouse
// and sits under the title and the buttons.
// ---------------------------------------------------------------------------

const FLOOR = menuFloorImage(SCREEN_WIDTH, SCREEN_HEIGHT, MENU_TILE, MENU_FLOOR_TOP);

export default function MenuBackdrop() {
  return (
    <div
      aria-hidden="true"
      data-testid="menu-backdrop"
      style={{
        position: "absolute",
        inset: 0,
        width: SCREEN_WIDTH,
        height: SCREEN_HEIGHT,
        pointerEvents: "none",
        zIndex: 0,
        backgroundImage: FLOOR,
        backgroundSize: `${SCREEN_WIDTH}px ${SCREEN_HEIGHT}px`,
      }}
    />
  );
}
