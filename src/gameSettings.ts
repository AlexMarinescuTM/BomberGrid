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
  /**
   * Starting (and restart) life total. Never above MAX_LIVES: the HUD draws
   * exactly that many hearts and a heart pickup only tops up to it, so a life
   * above it would be invisible. Easy and normal start with a full row of
   * three; hard starts a heart down, with two.
   */
  lives: number;
  /**
   * Odds a killed enemy leaves a heart behind, checked before the ordinary
   * power-up roll and only while the player is below MAX_LIVES.
   *
   * This one runs *backwards* against the rest of the table: hard is the most
   * generous. It is compensation rather than mercy -- hard starts with the
   * fewest lives and kills the fastest, so hearts have to come back faster for
   * a run to survive its own difficulty.
   */
  heartDropChance: number;
};

/**
 * `normal` is the original balance except for enemy speed, which was slowed
 * across easy and normal: enemies stepping every half second were quick enough
 * to walk back out of a blast they were already standing in, which read as
 * them being suspiciously good at dodging rather than as a fair loss. Hard is
 * left at its original pace deliberately -- that reflex is the point there.
 */
export const DIFFICULTIES: Record<DifficultyId, DifficultyConfig> = {
  easy: { label: "EASY", enemyCount: 2, enemyMoveMs: 750, chaseChance: 0.15, lives: 3, heartDropChance: 0.25 },
  normal: { label: "NORMAL", enemyCount: 3, enemyMoveMs: 620, chaseChance: 0.25, lives: 3, heartDropChance: 0.5 },
  hard: { label: "HARD", enemyCount: 4, enemyMoveMs: 380, chaseChance: 0.4, lives: 2, heartDropChance: 0.75 },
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
 * in would force every GameSettings-shaped value in the codebase to carry a
 * field that is only ever read by the menu.
 */
export type AudioSettings = {
  soundEnabled: boolean;
};

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  soundEnabled: true,
};
