import { DIFFICULTY_IDS, STAGES_PER_DIFFICULTY } from "./gameSettings";
import type { DifficultyId } from "./gameSettings";

// ---------------------------------------------------------------------------
// Game progression: how far the player has got on each difficulty, shown on
// the menu's PROGRESS screen. It is the player's best -- the most stages of
// that difficulty they have cleared in one run -- so a later, shorter run
// never lowers it. Clearing all STAGES_PER_DIFFICULTY is finishing the game
// on that difficulty.
//
// Saved in this browser's localStorage, so it is still there next visit, next
// to the achievements (achievements.ts); the menu settings are not saved. Several tabs
// share the one save, so a tab applies each new clear to the save as it
// stands now, never to its own possibly stale copy (see App.tsx).
// ---------------------------------------------------------------------------

/** Stages cleared on each difficulty, at best: 0 to STAGES_PER_DIFFICULTY. */
export type Progress = Record<DifficultyId, number>;

export const NO_PROGRESS: Progress = { easy: 0, normal: 0, hard: 0 };

export const PROGRESS_STORAGE_KEY = "bomber-grid:progress";

/**
 * Progress after clearing `stage` of `difficulty`. Stages are played in order,
 * so clearing stage n means n stages cleared. Never goes down, and never past
 * the last stage. Hands back the same object when nothing changed, so a caller
 * can skip saving.
 */
export function recordStageCleared(progress: Progress, difficulty: DifficultyId, stage: number): Progress {
  const best = Math.min(STAGES_PER_DIFFICULTY, Math.max(progress[difficulty], stage));
  return best === progress[difficulty] ? progress : { ...progress, [difficulty]: best };
}

/** Whether two progress records say the same thing, difficulty by difficulty. */
export const isSameProgress = (a: Progress, b: Progress) => DIFFICULTY_IDS.every((id) => a[id] === b[id]);

/** Whether every stage of `difficulty` has been cleared: the game finished on it. */
export const isDifficultyComplete = (progress: Progress, difficulty: DifficultyId) =>
  progress[difficulty] >= STAGES_PER_DIFFICULTY;

/** localStorage, or null where there is none or it refuses access (private windows, blocked storage). */
export function browserStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/**
 * The saved progress. Anything missing, unreadable or out of range counts as
 * none -- a corrupt save must never stop the game from starting.
 */
export function loadProgress(storage: Pick<Storage, "getItem"> | null = browserStorage()): Progress {
  try {
    const raw = storage?.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return NO_PROGRESS;
    const saved: unknown = JSON.parse(raw);
    if (typeof saved !== "object" || saved === null) return NO_PROGRESS;
    const progress = { ...NO_PROGRESS };
    for (const id of DIFFICULTY_IDS) {
      const n = (saved as Record<string, unknown>)[id];
      if (Number.isInteger(n)) progress[id] = Math.min(STAGES_PER_DIFFICULTY, Math.max(0, n as number));
    }
    return progress;
  } catch {
    return NO_PROGRESS;
  }
}

/** Saves progress for next time. A browser that refuses storage just doesn't remember it. */
export function saveProgress(progress: Progress, storage: Pick<Storage, "setItem"> | null = browserStorage()): void {
  try {
    storage?.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // storage full or blocked: progress lasts until the tab closes, which is fine
  }
}
