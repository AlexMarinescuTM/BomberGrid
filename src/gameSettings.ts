import { CRATE_CHANCE } from "./bomberman.types";
import { ENEMY_KIND_IDS } from "./enemyKinds";
import type { EnemyKind } from "./enemyKinds";

// ---------------------------------------------------------------------------
// Menu-selectable settings: how big the board is, and how dangerous the
// enemies are. Chosen before a round starts and held fixed for its duration --
// changing either means returning to the menu, not a mid-round toggle.
// ---------------------------------------------------------------------------

export type GridSizeId = "small" | "medium" | "large";
export type DifficultyId = "easy" | "normal" | "hard";

export type GridSizeConfig = {
  label: string;
  cols: number;
  rows: number;
  /** Odds each free tile starts the round as a crate. */
  crateChance: number;
};

/** The medium and large boards scatter 30% fewer crates than the small one, at the owner's request. */
const FEWER_CRATES = 0.7;

/**
 * The screen is a fixed size, so it is the tiles that give: a bigger grid is
 * drawn with smaller ones in the same window. See cellSizeFor in layout.ts.
 */
export const GRID_SIZES: Record<GridSizeId, GridSizeConfig> = {
  small: { label: "SMALL", cols: 11, rows: 9, crateChance: CRATE_CHANCE },
  medium: { label: "MEDIUM", cols: 13, rows: 11, crateChance: CRATE_CHANCE * FEWER_CRATES },
  large: { label: "LARGE", cols: 17, rows: 13, crateChance: CRATE_CHANCE * FEWER_CRATES },
};

export const GRID_SIZE_IDS: readonly GridSizeId[] = ["small", "medium", "large"];

/**
 * A lineup in spawn order, from how many of each type. The types are dealt out
 * in turn (slime, imp, ghost, slime, imp, ...) until each count runs out, so
 * every part of the board gets a mix rather than one corner getting all the
 * ghosts. The slime comes first, so the first corners filled get the slowest.
 */
export function lineup(counts: Partial<Record<EnemyKind, number>>): EnemyKind[] {
  const left = ENEMY_KIND_IDS.map((kind) => ({ kind, n: counts[kind] ?? 0 }));
  const out: EnemyKind[] = [];
  while (left.some((k) => k.n > 0)) {
    for (const k of left) {
      if (k.n > 0) {
        out.push(k.kind);
        k.n--;
      }
    }
  }
  return out;
}

export type DifficultyConfig = {
  label: string;
  /**
   * The enemies that spawn on each grid size, one per spawn point in order
   * (the far corners, the centre, then the edges -- see enemySpawnPoints), so
   * a lineup's length is its enemy count. At most MAX_ENEMIES (8), one per
   * spawn point. Bigger boards get more, at the owner's request.
   */
  enemies: Record<GridSizeId, readonly EnemyKind[]>;
  /**
   * How long one step takes a Type 1 enemy; lower is faster. The other types
   * are scaled from it (see enemyKinds.ts), so it sets the pace for them all.
   */
  enemyMoveMs: number;
  /**
   * Odds a Type 1 enemy's step is a deliberate hunt rather than a wander. The
   * smarter types add to it.
   */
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
  /**
   * How often the shield power-up comes up, against an even share of the
   * power-ups: 1 is an even share, 0.7 is 30% fewer shields. Blast and kick
   * split the difference, so a drop is never lost. It applies everywhere a
   * power-up kind is rolled: crates, enemy kills and the roaming power-up.
   * Easy and normal see fewer shields; hard keeps the even share.
   *
   * Between 0 and 1: it can only make shields rarer, never more common. The
   * odds behind it (pickPowerUpKind, and nextRoamingKind's correction for its
   * no-repeat rule) break above 1 -- the roaming share passes 100% at 1.5 --
   * and a test holds every difficulty to that range.
   */
  shieldDropFactor: number;
};

/**
 * Enemy speed was slowed across easy and normal: enemies stepping every half
 * second were quick enough to walk back out of a blast they were already
 * standing in, which read as them being suspiciously good at dodging rather
 * than as a fair loss. Hard is left at its original pace deliberately -- that
 * reflex is the point there.
 *
 * The lineups are the owner's table, by difficulty and grid size: the bigger
 * the board, the more enemies.
 */
export const DIFFICULTIES: Record<DifficultyId, DifficultyConfig> = {
  easy: {
    label: "EASY",
    enemies: {
      small: lineup({ slime: 2, imp: 1 }),
      medium: lineup({ slime: 3, imp: 2 }),
      large: lineup({ slime: 3, imp: 3, ghost: 1 }),
    },
    enemyMoveMs: 750,
    chaseChance: 0.15,
    lives: 3,
    heartDropChance: 0.25,
    shieldDropFactor: 0.7,
  },
  // Normal and hard share their lineups (the owner's table): hard is harder
  // through its pace, its chase chance and one life fewer.
  normal: {
    label: "NORMAL",
    enemies: {
      small: lineup({ slime: 1, imp: 1, ghost: 1 }),
      medium: lineup({ slime: 3, imp: 2, ghost: 2 }),
      large: lineup({ slime: 3, imp: 3, ghost: 2 }),
    },
    enemyMoveMs: 620,
    chaseChance: 0.25,
    lives: 3,
    heartDropChance: 0.5,
    shieldDropFactor: 0.7,
  },
  hard: {
    label: "HARD",
    enemies: {
      small: lineup({ slime: 1, imp: 1, ghost: 1 }),
      medium: lineup({ slime: 3, imp: 2, ghost: 2 }),
      large: lineup({ slime: 3, imp: 3, ghost: 2 }),
    },
    enemyMoveMs: 380,
    chaseChance: 0.4,
    lives: 2,
    heartDropChance: 0.75,
    shieldDropFactor: 1,
  },
};

export const DIFFICULTY_IDS: readonly DifficultyId[] = ["easy", "normal", "hard"];

/**
 * How many stages make up a difficulty. Clearing the last one is finishing the
 * game on it. Every stage is a fresh round on a new board -- the same lineup
 * for the grid size, full lives, one bomb -- and a game over goes back to
 * stage 1.
 */
export const STAGES_PER_DIFFICULTY = 3;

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
