import { GRID_SIZES } from "./gameSettings";
import type { GridSizeId } from "./gameSettings";

// ---------------------------------------------------------------------------
// The screen.
//
// The game renders at a fixed 800x600 -- a real resolution, not a size that
// follows its content. Every top-level screen (menu, game, exit) is exactly
// this, and the grid-size setting changes the *tiles inside* the board, never
// the frame around it: pick LARGE and you get more, smaller tiles in the same
// window rather than a bigger window.
//
// Nothing here is measured from rendered text or read off the viewport, so the
// same arithmetic lands on the same pixels on every machine. GameShell then
// scales this one fixed screen to fit whatever monitor it is being played on.
// ---------------------------------------------------------------------------

export const SCREEN_WIDTH = 800;
export const SCREEN_HEIGHT = 600;

export const FRAME_PADDING = 14;
/** Also clears the board's 8px outer bezel, which is drawn outside its box. */
export const FRAME_GAP = 12;

// Declared heights for the chrome stacked above and below the board -- each row
// is given its height rather than growing to fit, so the space left over for
// the board is exact arithmetic instead of a guess at font metrics that some
// other platform might render a few pixels taller.
export const TITLE_H = 22;
export const HUD_H = 34;
/**
 * The power-up strip's height is *always* reserved, even with nothing to show.
 * Otherwise collecting or losing a power-up would resize the row and shunt the
 * board up and down mid-round.
 */
export const POWERUP_STRIP_H = 26;
/** Two 12px lines of 8px text. */
export const FOOTER_H = 24;
/**
 * The menu's floor: the board's slabs drawn at 32px (their 16px art at 2x).
 * 600px is 18.75 rows, so the rows start a little above the screen and are cut
 * evenly at the top and the bottom.
 */
export const MENU_TILE = 32;
export const MENU_FLOOR_TOP = -(Math.ceil(SCREEN_HEIGHT / MENU_TILE) * MENU_TILE - SCREEN_HEIGHT) / 2;

/**
 * How far the menu's title sits below the frame's padding: just enough to centre
 * it on the floor's second row of slabs, rather than squeezed against the top.
 */
export const MENU_TITLE_DROP = MENU_FLOOR_TOP + MENU_TILE * 1.5 - TITLE_H / 2 - FRAME_PADDING;

/**
 * The menu's ACHIEVEMENTS list. Eleven rows don't fit the frame at a readable
 * size, so the list scrolls inside this height: under the lowered title, the
 * menu's column leaves about 400px once the heading, the unlocked count and
 * BACK are in, and this keeps a little slack.
 */
export const ACHIEVEMENT_LIST_H = 380;

/**
 * One row of the menu's BACKGROUNDS screen: the background's crate, rock, bomb
 * and player at 32px on a strip of floor (40px with its frame), with room above
 * and below. Four of them, the heading and BACK fit the column with plenty to
 * spare.
 */
export const BACKGROUND_ROW_H = 56;

/**
 * A fixed line-height for the whole UI. Unitless, so each element gets a
 * multiple of its own font-size, and explicit so no stylesheet outside the game
 * -- or difference in how a platform reads the pixel font's metrics -- can
 * change how tall a row of text is.
 */
export const UI_LINE_HEIGHT = 1.2;

/** What is left for the board once the chrome above and below has had its share. */
export const BOARD_MAX_W = SCREEN_WIDTH - FRAME_PADDING * 2;
export const BOARD_MAX_H =
  SCREEN_HEIGHT -
  FRAME_PADDING * 2 -
  TITLE_H -
  HUD_H -
  POWERUP_STRIP_H -
  FOOTER_H -
  // title | hud | strip | board | footer -- four gaps between the five rows
  FRAME_GAP * 4;

/**
 * Sprites are drawn at a whole multiple of 32px, because everything that stands
 * on the board is 32x32 art: at a whole multiple every pixel stays square.
 * (Every grid size today lands on exactly 32, so the art is shown 1:1.)
 */
const SPRITE_UNIT = 32;

/**
 * Tile size for a grid, chosen so the whole board fits the fixed board area.
 * Height is what binds in practice -- the boards are all roughly square while
 * the area left for them is wide -- so a bigger grid buys smaller tiles.
 *
 * Even, so that centring a sprite in a tile lands on a whole pixel.
 */
export function cellSizeFor(gridSize: GridSizeId): number {
  const { cols, rows } = GRID_SIZES[gridSize];
  const fit = Math.min(BOARD_MAX_W / cols, BOARD_MAX_H / rows);
  return Math.max(SPRITE_UNIT, Math.floor(fit / 2) * 2);
}

/**
 * How large to draw a sprite in a tile of `cell` pixels: the biggest whole
 * multiple of SPRITE_UNIT that still fits. Whole multiples only -- a sprite
 * drawn at 1.4x would resample the pixel art into mush.
 */
export function spritePxFor(cell: number): number {
  return Math.max(SPRITE_UNIT, Math.floor(cell / SPRITE_UNIT) * SPRITE_UNIT);
}

export type BoardSize = { cell: number; spritePx: number; width: number; height: number };

export function boardSizeFor(gridSize: GridSizeId): BoardSize {
  const { cols, rows } = GRID_SIZES[gridSize];
  const cell = cellSizeFor(gridSize);
  return {
    cell,
    spritePx: spritePxFor(cell),
    width: cols * cell,
    height: rows * cell,
  };
}

/**
 * How far to scale the fixed 800x600 screen to suit the window it is being
 * played in.
 *
 * Whole numbers when scaling up, so that upscaled pixel art stays exactly as
 * crisp as it was drawn -- a 2.6x screen would smear every hand-placed pixel.
 * Below 1x there is nothing to preserve and the alternative is a cropped
 * screen, so a window too small to hold 800x600 gets a fractional shrink.
 */
export function displayScale(viewportWidth: number, viewportHeight: number): number {
  const fit = Math.min(viewportWidth / SCREEN_WIDTH, viewportHeight / SCREEN_HEIGHT);
  if (!Number.isFinite(fit) || fit <= 0) return 1; // 0x0 viewport: nothing to fit to yet
  return fit >= 1 ? Math.floor(fit) : fit;
}
