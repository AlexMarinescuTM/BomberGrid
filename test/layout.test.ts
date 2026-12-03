import { describe, expect, it } from "vitest";
import {
  ACHIEVEMENT_LIST_H,
  BACKGROUND_ROW_H,
  BOARD_MAX_H,
  BOARD_MAX_W,
  FOOTER_H,
  FRAME_GAP,
  FRAME_PADDING,
  HUD_H,
  MENU_TITLE_DROP,
  POWERUP_STRIP_H,
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  TITLE_H,
  UI_LINE_HEIGHT,
  boardSizeFor,
  cellSizeFor,
  displayScale,
  spritePxFor,
} from "../src/layout";
import { GRID_SIZES, GRID_SIZE_IDS } from "../src/gameSettings";

describe("the fixed screen", () => {
  it("is 800x600", () => {
    expect([SCREEN_WIDTH, SCREEN_HEIGHT]).toEqual([800, 600]);
  });

  // The whole point of declaring each row's height rather than letting it grow:
  // the arithmetic has to actually add up, or the board silently overflows the
  // screen it is supposed to fit inside.
  it("budgets every row of chrome without overflowing", () => {
    const chrome =
      FRAME_PADDING * 2 + TITLE_H + HUD_H + POWERUP_STRIP_H + FOOTER_H + FRAME_GAP * 4;
    expect(chrome + BOARD_MAX_H).toBe(SCREEN_HEIGHT);
    expect(BOARD_MAX_W).toBe(SCREEN_WIDTH - FRAME_PADDING * 2);
    expect(BOARD_MAX_H).toBeGreaterThan(0);
  });

  // The menu's tallest screen. Its sizes are Menu.tsx's: the heading (12px text
  // with 4px under it), the unlocked count (9px text), the list, and BACK (12px
  // text on 16px of padding above and below), 14px apart.
  it("fits the ACHIEVEMENTS screen under the menu's lowered title, with some slack", () => {
    const line = (px: number) => px * UI_LINE_HEIGHT;
    const achievements = line(12) + 4 + line(9) + ACHIEVEMENT_LIST_H + (line(12) + 32) + 14 * 3;
    const column = SCREEN_HEIGHT - FRAME_PADDING * 2 - MENU_TITLE_DROP - TITLE_H - FRAME_GAP;
    expect(column - achievements).toBeGreaterThanOrEqual(10);
  });

  // Its sizes are Menu.tsx's too: the heading, four background rows and BACK.
  it("fits the BACKGROUNDS screen under the title, with some slack", () => {
    const line = (px: number) => px * UI_LINE_HEIGHT;
    const backgrounds = line(12) + 4 + BACKGROUND_ROW_H * 4 + (line(12) + 32) + 14 * 5;
    const column = SCREEN_HEIGHT - FRAME_PADDING * 2 - MENU_TITLE_DROP - TITLE_H - FRAME_GAP;
    expect(column - backgrounds).toBeGreaterThanOrEqual(10);
  });

  // A row holds a strip of four 32px sprites (4px apart, 4px of floor round
  // them), beside the name (10px text) over two lines of 8px text, 6px apart.
  it("gives a BACKGROUNDS row room for its art and its words", () => {
    const line = (px: number) => px * UI_LINE_HEIGHT;
    expect(BACKGROUND_ROW_H).toBeGreaterThanOrEqual(32 + 4 * 2 + 8);
    expect(BACKGROUND_ROW_H).toBeGreaterThanOrEqual(line(10) + 6 + line(8) * 2 + 8);
  });
});

describe("tile sizing", () => {
  // This is the requirement the whole module exists for: the window is fixed,
  // so a bigger grid has to mean smaller tiles rather than a bigger screen.
  it.each(GRID_SIZE_IDS)("fits the %s board inside the fixed screen", (gridSize) => {
    const board = boardSizeFor(gridSize);
    expect(board.width).toBeLessThanOrEqual(BOARD_MAX_W);
    expect(board.height).toBeLessThanOrEqual(BOARD_MAX_H);
  });

  it("uses as much of the board area as a whole tile size allows", () => {
    // One tile larger would not fit -- i.e. nothing is being left on the table.
    for (const gridSize of GRID_SIZE_IDS) {
      const { cols, rows } = GRID_SIZES[gridSize];
      const cell = cellSizeFor(gridSize);
      const bigger = cell + 2; // the next size up, tiles being kept even
      expect(cols * bigger > BOARD_MAX_W || rows * bigger > BOARD_MAX_H).toBe(true);
    }
  });

  it("keeps tiles even, so a centred sprite lands on a whole pixel", () => {
    for (const gridSize of GRID_SIZE_IDS) {
      expect(cellSizeFor(gridSize) % 2).toBe(0);
    }
  });

  it("gives a bigger grid smaller tiles, never a bigger board area", () => {
    const cells = GRID_SIZE_IDS.map(cellSizeFor);
    const areas = GRID_SIZE_IDS.map((id) => {
      const { cols, rows } = GRID_SIZES[id];
      return cols * rows;
    });
    // GRID_SIZE_IDS runs small -> large, so tile size runs the other way
    for (let i = 1; i < cells.length; i++) {
      expect(areas[i]).toBeGreaterThan(areas[i - 1]);
      expect(cells[i]).toBeLessThanOrEqual(cells[i - 1]);
    }
  });
});

describe("sprite sizing", () => {
  // Everything on the board is 32x32 art, so only a multiple of 32 keeps every
  // pixel square.
  it("draws sprites at a whole multiple of 32, a whole-number scale of the 32px art", () => {
    for (const cell of [16, 20, 32, 38, 46, 60, 64, 100]) {
      const px = spritePxFor(cell);
      expect(px % 32).toBe(0);
      expect(px).toBeGreaterThanOrEqual(32);
    }
  });

  it("every grid size draws its sprites at a whole multiple of 32", () => {
    for (const gridSize of GRID_SIZE_IDS) {
      expect(boardSizeFor(gridSize).spritePx % 32).toBe(0);
    }
  });

  it("never draws a sprite larger than the tile holding it", () => {
    for (const gridSize of GRID_SIZE_IDS) {
      const { cell, spritePx } = boardSizeFor(gridSize);
      expect(spritePx).toBeLessThanOrEqual(cell);
      // and the leftover splits evenly into a whole-pixel inset on each side
      expect((cell - spritePx) % 2).toBe(0);
    }
  });

  it("keeps a sprite visible even in a tile smaller than the art", () => {
    expect(spritePxFor(8)).toBe(32);
  });
});

describe("display scale", () => {
  it("shows the screen at 1x on a window that fits it exactly", () => {
    expect(displayScale(SCREEN_WIDTH, SCREEN_HEIGHT)).toBe(1);
  });

  it("scales up only in whole steps, so upscaled pixel art stays crisp", () => {
    expect(displayScale(1920, 1080)).toBe(1); // 2x would need 1200px of height
    expect(displayScale(1600, 1200)).toBe(2);
    expect(displayScale(3840, 2160)).toBe(3);
    expect(displayScale(2000, 1500)).toBe(2); // 2.5x rounds down, never blurs
  });

  it("is bound by whichever axis runs out first", () => {
    expect(displayScale(4000, 600)).toBe(1); // wide but short
    expect(displayScale(800, 4000)).toBe(1); // tall but narrow
  });

  it("shrinks to fit a window too small for the screen, rather than cropping it", () => {
    expect(displayScale(400, 600)).toBeCloseTo(0.5);
    expect(displayScale(800, 300)).toBeCloseTo(0.5);
  });

  it("survives a viewport it cannot measure yet", () => {
    expect(displayScale(0, 0)).toBe(1);
  });
});
