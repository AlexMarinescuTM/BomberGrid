import type { EnemyKind } from "./enemyKinds";

// ---- Config ----
export const COLS = 13;
export const ROWS = 11;
// NB: there is deliberately no CELL here any more. The screen is a fixed
// 800x600, so tile size is whatever makes the chosen grid fit inside it --
// see cellSizeFor in layout.ts, which is the single place that decides it.
export const BOMB_FUSE_MS = 1500;
export const EXPLOSION_MS = 500;
export const ENEMY_MOVE_MS = 500;
export const PLAYER_MOVE_MS = 120;
/**
 * Odds each free tile starts the round as a crate: the original density, which
 * the small board still uses. The medium and large boards scatter fewer -- see
 * `crateChance` in GRID_SIZES (gameSettings.ts).
 */
export const CRATE_CHANCE = 0.62;
/** A regular blast reaches one tile out in each direction... */
export const BLAST_RANGE = 1;
/** ...and chews through at most one crate per arm. */
export const BLAST_CRATES = 1;
/** The "pierce" power-up doubles both: two tiles out, two crates deep. */
export const PIERCE_BLAST_RANGE = 2;
export const PIERCE_BLAST_CRATES = 2;
/**
 * Bomb capacity is how many bombs the player may have on the board at once --
 * not ammo. Bombs are never spent: one comes back the moment it detonates, so
 * the player can always bomb again once the last one has gone off.
 *
 * Every round starts at one, and each bomb pickup raises it by one up to the
 * cap. It is kept through a death, the same as the power-ups in hand.
 */
export const START_BOMBS = 1;
export const MAX_BOMBS = 5;
/**
 * Ceiling a heart pickup can top the player back up to, and equally the number
 * of hearts the HUD draws -- which is why no difficulty starts above it (see
 * `lives` in gameSettings.ts).
 */
export const MAX_LIVES = 3;
/**
 * Odds a destroyed crate leaves *anything* behind while bomb capacity can
 * still be raised, on normal. Each difficulty sets its own (crateDropChance in
 * gameSettings.ts): a half on easy, a quarter on hard. The numbers below are
 * normal's. This is the rate for the whole set of drops, not per item:
 * bomb pickups and every power-up share this one roll, so adding another
 * power-up kind can never push a crate's drop rate up.
 *
 * Once capacity is maxed (or enough bomb pickups to max it are already lying
 * around), the bomb share yields nothing rather than passing to the power-ups,
 * so the real rate drops to just the power-up share: 1 in 6 at the current
 * even CRATE_BOMB_SHARE -- see chooseCrateDrops.
 */
export const CRATE_DROP_CHANCE = 1 / 3;
/** How much of that roll goes to a bomb pickup rather than a power-up. */
export const CRATE_BOMB_SHARE = 0.5;
/** Derived, so the two can never drift apart: bomb pickups are half of the one drop roll. */
export const BOMB_PICKUP_CHANCE = CRATE_DROP_CHANCE * CRATE_BOMB_SHARE;
/** How long a death animation plays before the player respawns / an enemy vanishes. */
export const DEATH_ANIM_MS = 2000;
/**
 * Grace period after respawning, during which nothing can kill the player --
 * normal's length. Each difficulty sets its own (respawnGraceMs in
 * gameSettings.ts): 4s on easy, 2s on hard.
 *
 * Spawn is a fixed corner, so an enemy that wandered over to it is still
 * standing there when the player reappears -- without this, the respawn frame
 * and the next contact check could take a second life before the player has
 * had a chance to move at all.
 */
export const RESPAWN_INVULN_MS = 3000;
export const PLAYER_SPAWN: Pos = { x: 1, y: 1 };

export type CellType = "empty" | "wall" | "brick";
export type Pos = { x: number; y: number };
export type Bomb = {
  x: number;
  y: number;
  id: number;
  /** when the fuse was lit -- a kick never touches this, so kicking cannot buy time */
  placedAt: number;
  /**
   * Direction it is sliding after being kicked; null when it is sitting still.
   * There is deliberately no from/movedAt pair here as there is on Enemy: a
   * bomb's slide is drawn purely by a CSS transition on left/top and nothing
   * ever needs its interpolated position, so carrying one would be dead state.
   */
  dir: { dx: number; dy: number } | null;
  /**
   * The enemies that saw it laid and keep out of its blast until it goes off
   * (rolled once, against the difficulty's dodgeChance -- see "Dodging" in
   * enemyAI.ts). Empty on easy, where no enemy ever dodges.
   */
  noticedBy: readonly number[];
};
export type ExplosionCell = { x: number; y: number; delay: number; wasBrick: boolean };
export type Explosion = { cells: ExplosionCell[]; id: number };
/** "dying" enemies are mid-incineration: still drawn, but harmless and frozen. */
export type EnemyState = "alive" | "dying" | "dead";
export type Enemy = {
  x: number;
  y: number;
  id: number;
  /** which of the three types it is -- see enemyKinds.ts */
  kind: EnemyKind;
  state: EnemyState;
  dyingSince: number | null;
  /** last direction travelled, so the AI can keep its momentum */
  facing: { dx: number; dy: number } | null;
  /** tile it is sliding out of, and when that slide began -- used for contact tests */
  fromX: number;
  fromY: number;
  movedAt: number;
  /**
   * How long its current slide takes. Each type walks at its own pace, and a
   * ghost slows while passing through a crate, so this is per enemy and per
   * step -- the contact test and the render both tween over it.
   */
  moveMs: number;
  /**
   * When it takes its next step. Absolute, like every other deadline in the
   * game: pausing shifts it and a restart re-arms it.
   */
  nextMoveAt: number;
};
export type Pickup = { x: number; y: number; id: number };

/** "burn" = caught in a blast (incineration), "hit" = caught by an enemy. */
export type DeathCause = "burn" | "hit";
export type PlayerDeath = { cause: DeathCause; startedAt: number } | null;
export type Particle = {
  id: number;
  x: number; // pixel origin
  y: number;
  tx: number; // travel offset
  ty: number;
  size: number;
  color: string;
  delay: number;
  duration: number;
  /**
   * How it is drawn. "splinter" (a thin sliver of a crate's wood, spinning by
   * `rotation` degrees as it flies) and "cinder" (an ember drifting up off a
   * broken crate) are the crate's own; see crateBreakExtras.
   */
  shape: "circle" | "chunk" | "spark" | "ember" | "smoke" | "splinter" | "cinder";
  rotation: number;
};

export const DIR_KEYS: Record<string, { dx: number; dy: number }> = {
  ArrowUp: { dx: 0, dy: -1 },
  w: { dx: 0, dy: -1 },
  W: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 },
  s: { dx: 0, dy: 1 },
  S: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 },
  a: { dx: -1, dy: 0 },
  A: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 },
  d: { dx: 1, dy: 0 },
  D: { dx: 1, dy: 0 },
};
