// ---------------------------------------------------------------------------
// Menu-selectable settings: how big the board is, and how dangerous the
// enemies are. Chosen before a round starts and held fixed for its duration --
// changing either means returning to the menu, not a mid-round toggle.
// ---------------------------------------------------------------------------

export type GridSizeId = "small" | "medium" | "large";
export type DifficultyId = "easy" | "normal" | "hard";

export type GridSizeConfig = { label: string; cols: number; rows: number };

/**
 * The screen is a fixed size, so it is the tiles that give: a bigger grid is
 * drawn with smaller ones in the same window. See cellSizeFor in layout.ts.
 */
export const GRID_SIZES: Record<GridSizeId, GridSizeConfig> = {
  small: { label: "SMALL", cols: 11, rows: 9 },
  medium: { label: "MEDIUM", cols: 13, rows: 11 },
  large: { label: "LARGE", cols: 17, rows: 13 },
};

export const GRID_SIZE_IDS: readonly GridSizeId[] = ["small", "medium", "large"];

export type DifficultyConfig = {
  label: string;
  /** How many enemies spawn -- normal is today's original 3. */
  enemyCount: number;
  /** How often the enemy-move tick fires; lower is faster. */
  enemyMoveMs: number;
  /** Odds a given enemy step is a deliberate hunt rather than a wander. */
  chaseChance: number;
  /** Starting (and restart) life total. */
  lives: number;
};

/** `normal` reproduces the game's original, unmodified balance exactly. */
export const DIFFICULTIES: Record<DifficultyId, DifficultyConfig> = {
  easy: { label: "EASY", enemyCount: 2, enemyMoveMs: 600, chaseChance: 0.15, lives: 4 },
  normal: { label: "NORMAL", enemyCount: 3, enemyMoveMs: 500, chaseChance: 0.25, lives: 3 },
  hard: { label: "HARD", enemyCount: 4, enemyMoveMs: 380, chaseChance: 0.4, lives: 2 },
};

export const DIFFICULTY_IDS: readonly DifficultyId[] = ["easy", "normal", "hard"];

export type GameSettings = {
  gridSize: GridSizeId;
  difficulty: DifficultyId;
};

export const DEFAULT_SETTINGS: GameSettings = {
  gridSize: "medium",
  difficulty: "normal",
};

/**
 * Audio preferences -- separate from GameSettings because nothing about them
 * is a round setting: they can change mid-game, useBombermanGame has no need
 * to know about them (muting happens inside sfx.ts itself), and folding them
 * in would force every GameSettings-shaped value in the codebase to carry two
 * fields that are only ever read by the menu.
 */
export type AudioSettings = {
  musicEnabled: boolean;
  soundEnabled: boolean;
};

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  musicEnabled: true,
  soundEnabled: true,
};
