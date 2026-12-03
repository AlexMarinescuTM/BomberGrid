import { CLASSIC_ART, RUINS_ART, WAREHOUSE_ART, WORKSITE_ART } from "./backgroundArt";
import type { BackgroundArt } from "./backgroundArt";
import { DIFFICULTY_IDS, GRID_SIZE_IDS } from "./gameSettings";
import type { DifficultyId, GridSizeId } from "./gameSettings";
import { spriteDataUri } from "./pixelArt";
import { browserStorage } from "./progress";

// ---------------------------------------------------------------------------
// Backgrounds: the look of the board -- its crates and rock, the bomb and the
// player -- picked on the menu's BACKGROUNDS screen (under OPTIONS).
//
// CLASSIC is there from the start. Each of the others is unlocked by beating
// one difficulty on every grid size: EASY unlocks WORKSITE, NORMAL WAREHOUSE
// and HARD RUINS. Beating a difficulty means clearing all its stages in one
// run, the same as its achievement; doing that on SMALL, MEDIUM and LARGE is
// what counts here.
//
// So the save is which grid sizes each difficulty has been beaten on. Like the
// achievements it only ever grows: RESET PROGRESS leaves it alone, and once a
// background is unlocked it stays unlocked. It is saved in localStorage next to
// the progress, and several tabs share it the same way (see App.tsx). Which
// background is picked is a setting, and like the other settings it isn't saved.
// ---------------------------------------------------------------------------

export type BackgroundId = "classic" | "worksite" | "warehouse" | "ruins";

/** In the order the BACKGROUNDS screen lists them. */
export const BACKGROUND_IDS: readonly BackgroundId[] = ["classic", "worksite", "warehouse", "ruins"];

export const DEFAULT_BACKGROUND: BackgroundId = "classic";

export type Background = {
  id: BackgroundId;
  label: string;
  /** The difficulty to beat on every grid size to unlock it; null for one there from the start. */
  unlockedBy: DifficultyId | null;
  art: BackgroundArt;
  /** The crate's and the rock's builds as CSS background images, made once. */
  crateImages: readonly string[];
  rockImages: readonly string[];
};

function background(id: BackgroundId, label: string, unlockedBy: DifficultyId | null, art: BackgroundArt): Background {
  return {
    id,
    label,
    unlockedBy,
    art,
    crateImages: art.crates.map((rows) => spriteDataUri(rows, art.crateColors)),
    rockImages: art.rocks.map((rows) => spriteDataUri(rows, art.rockColors)),
  };
}

export const BACKGROUNDS: Record<BackgroundId, Background> = {
  classic: background("classic", "CLASSIC", null, CLASSIC_ART),
  worksite: background("worksite", "WORKSITE", "easy", WORKSITE_ART),
  warehouse: background("warehouse", "WAREHOUSE", "normal", WAREHOUSE_ART),
  ruins: background("ruins", "RUINS", "hard", RUINS_ART),
};

/**
 * Which build of a tile stands at (x, y): the same alternation the classic
 * crates and rock have always used (pixelArt.ts), so a field of them reads as
 * separate blocks rather than wallpaper.
 */
export function tileImage(images: readonly string[], x: number, y: number): string {
  const n = images.length;
  return images[(((x + 3 * y) % n) + n) % n];
}

// --- the save ----------------------------------------------------------------

/** For each difficulty, the grid sizes it has been beaten on, in GRID_SIZE_IDS order. */
export type BeatenBoards = Record<DifficultyId, readonly GridSizeId[]>;

export const NO_BEATEN_BOARDS: BeatenBoards = { easy: [], normal: [], hard: [] };

export const BEATEN_BOARDS_STORAGE_KEY = "bomber-grid:beaten-boards";

/**
 * The save after beating `difficulty` on `gridSize`. Hands back the same object
 * when that was already in it, so a caller can skip saving.
 */
export function recordDifficultyBeaten(
  beaten: BeatenBoards,
  difficulty: DifficultyId,
  gridSize: GridSizeId
): BeatenBoards {
  if (beaten[difficulty].includes(gridSize)) return beaten;
  return {
    ...beaten,
    [difficulty]: GRID_SIZE_IDS.filter((id) => id === gridSize || beaten[difficulty].includes(id)),
  };
}

/** Whether two saves say the same thing. Both keep GRID_SIZE_IDS order, so this compares in order. */
export const isSameBeatenBoards = (a: BeatenBoards, b: BeatenBoards) =>
  DIFFICULTY_IDS.every((id) => a[id].length === b[id].length && a[id].every((size, i) => size === b[id][i]));

/** Whether `id` can be picked: there from the start, or its difficulty beaten on every grid size. */
export function isBackgroundUnlocked(beaten: BeatenBoards, id: BackgroundId): boolean {
  const { unlockedBy } = BACKGROUNDS[id];
  return unlockedBy === null || GRID_SIZE_IDS.every((size) => beaten[unlockedBy].includes(size));
}

/**
 * How far along `id` is: the grid sizes its difficulty has been beaten on, out
 * of all of them. Null for one there from the start.
 */
export function backgroundProgress(beaten: BeatenBoards, id: BackgroundId): { have: number; need: number } | null {
  const { unlockedBy } = BACKGROUNDS[id];
  if (unlockedBy === null) return null;
  return { have: beaten[unlockedBy].length, need: GRID_SIZE_IDS.length };
}

/**
 * The saved boards. Anything missing or unreadable counts as none, and a grid
 * size the game doesn't have is dropped -- a corrupt save must never stop the
 * game from starting.
 */
export function loadBeatenBoards(storage: Pick<Storage, "getItem"> | null = browserStorage()): BeatenBoards {
  try {
    const raw = storage?.getItem(BEATEN_BOARDS_STORAGE_KEY);
    if (!raw) return NO_BEATEN_BOARDS;
    const saved: unknown = JSON.parse(raw);
    if (typeof saved !== "object" || saved === null) return NO_BEATEN_BOARDS;
    const beaten = { ...NO_BEATEN_BOARDS };
    for (const id of DIFFICULTY_IDS) {
      const sizes = (saved as Record<string, unknown>)[id];
      if (Array.isArray(sizes)) beaten[id] = GRID_SIZE_IDS.filter((size) => sizes.includes(size));
    }
    return beaten;
  } catch {
    return NO_BEATEN_BOARDS;
  }
}

/** Saves the boards for next time. A browser that refuses storage just doesn't remember them. */
export function saveBeatenBoards(
  beaten: BeatenBoards,
  storage: Pick<Storage, "setItem"> | null = browserStorage()
): void {
  try {
    storage?.setItem(BEATEN_BOARDS_STORAGE_KEY, JSON.stringify(beaten));
  } catch {
    // storage full or blocked: the boards last until the tab closes, which is fine
  }
}
