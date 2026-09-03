import { CELL } from "./bomberman.types";
import { GRID_SIZES } from "./gameSettings";
import type { GridSizeId } from "./gameSettings";

// ---------------------------------------------------------------------------
// Frame sizing.
//
// Every top-level screen -- menu, game, exit -- renders into a frame of
// exactly the same size, so switching between them never resizes the window.
// The size is driven by the board, since that is the one thing whose
// dimensions are genuinely fixed by gameplay; everything else is chrome that
// gets laid out around it.
// ---------------------------------------------------------------------------

export const FRAME_PADDING = 24;
export const FRAME_GAP = 16;

// Measured heights of the fixed chrome rows stacked above and below the board.
// Each is content-height plus its own padding, at the current font sizes.
const TITLE_H = 23; // 16px font at 1.4 line-height
const HUD_H = 38; // 18px sprite + 10px padding top and bottom
const FOOTER_H = 32; // 8px font at 2.0 line-height, two lines

/**
 * The power-up strip's height is *always* reserved, even with nothing to show.
 * Otherwise collecting or losing a power-up would resize the frame and shunt
 * the board up and down mid-round.
 */
export const POWERUP_STRIP_H = 32; // 14px icon + 3px chip padding + 6px strip padding

/**
 * A few pixels of slack so the board is never squeezed if a font renders a
 * hair taller than the measurements above. The board sits in a flex-grow
 * wrapper, so any surplus simply centres it rather than leaving a visible gap.
 */
const SLACK = 4;

export type FrameSize = { width: number; height: number };

export function frameSize(gridSize: GridSizeId): FrameSize {
  const { cols, rows } = GRID_SIZES[gridSize];
  return {
    width: cols * CELL + FRAME_PADDING * 2,
    height:
      FRAME_PADDING * 2 +
      TITLE_H +
      FRAME_GAP +
      HUD_H +
      FRAME_GAP +
      POWERUP_STRIP_H +
      FRAME_GAP +
      rows * CELL +
      FRAME_GAP +
      FOOTER_H +
      SLACK,
  };
}
