import type { Bomb, CellType } from "./bomberman.types";

// ---------------------------------------------------------------------------
// The three enemy types.
//
// Every type is defined relative to Type 1 on the current difficulty: the
// difficulty sets Type 1's step time (enemyMoveMs) and chase chance, and the
// other types are scaled from those. So each difficulty keeps its own pace,
// and the types keep the same relationship to each other on every one.
//
//   Type 1  slime  -- the slowest and the least likely to hunt you.
//   Type 2  imp    -- 10% faster than Type 1, and 5 points more likely to hunt.
//   Type 3  ghost  -- 20% faster than Type 1, 10 points more likely to hunt,
//                     and it can pass through crates. While it does it slows
//                     to 20% *slower* than Type 1, and once it is back out on
//                     open floor it is back to its full speed.
// ---------------------------------------------------------------------------

export type EnemyKind = "slime" | "imp" | "ghost";

export const ENEMY_KIND_IDS: readonly EnemyKind[] = ["slime", "imp", "ghost"];

export type EnemyKindConfig = {
  /** Which of the owner's numbered types this is. */
  type: 1 | 2 | 3;
  /** Speed relative to Type 1: 1.1 is 10% faster, so each step takes 1/1.1 as long. */
  speed: number;
  /** Added to the difficulty's chase chance: how much more often it hunts the player. */
  smarts: number;
  /** Whether it can walk into a crate's tile. */
  passesCrates: boolean;
  /** Speed relative to Type 1 for a step into or out of a crate. */
  crateSpeed: number;
};

export const ENEMY_KINDS: Record<EnemyKind, EnemyKindConfig> = {
  slime: { type: 1, speed: 1, smarts: 0, passesCrates: false, crateSpeed: 1 },
  imp: { type: 2, speed: 1.1, smarts: 0.05, passesCrates: false, crateSpeed: 1.1 },
  ghost: { type: 3, speed: 1.2, smarts: 0.1, passesCrates: true, crateSpeed: 0.8 },
};

/**
 * How long one step takes this enemy, given Type 1's step time on the current
 * difficulty. `throughCrate` is a step into or out of a crate's tile -- the
 * ghost slows for the whole of passing through, and is only back to full
 * speed once a step starts and ends on open floor.
 */
export function enemyStepMs(kind: EnemyKind, type1Ms: number, throughCrate: boolean): number {
  const k = ENEMY_KINDS[kind];
  return Math.round(type1Ms / (throughCrate && k.passesCrates ? k.crateSpeed : k.speed));
}

/** How likely this enemy is to hunt the player on a given step, given Type 1's chance. */
export function enemyChaseChance(kind: EnemyKind, type1Chance: number): number {
  // capped short of certainty, so even the smartest still wanders now and then
  return Math.min(0.95, type1Chance + ENEMY_KINDS[kind].smarts);
}

/**
 * Whether an enemy of this kind may step onto a tile: open floor for anyone,
 * a crate only for a kind that passes through them, and never a wall or a
 * live bomb -- nothing ever stands on a bomb.
 */
export function canEnemyEnter(
  kind: EnemyKind,
  grid: CellType[][],
  bombs: readonly Bomb[],
  x: number,
  y: number
): boolean {
  const cell = grid[y]?.[x];
  if (cell === undefined || cell === "wall") return false;
  if (bombs.some((b) => b.x === x && b.y === y)) return false;
  return cell === "empty" || (cell === "brick" && ENEMY_KINDS[kind].passesCrates);
}

/**
 * When the next step is due (an enemy's, or the player's while a direction key
 * is held), carried on from the previous deadline so the cadence does not
 * drift by however late the frame that noticed it was.
 * If it is a whole step or more behind -- a backgrounded tab stops the frame
 * loop while the clock runs on -- it takes one step and starts again from now,
 * rather than replaying the backlog and teleporting across the board.
 */
export function nextStepDue(previousDue: number, now: number, stepMs: number): number {
  return now - previousDue > stepMs ? now + stepMs : previousDue + stepMs;
}
