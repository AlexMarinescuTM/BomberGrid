import type { CellType, Pos } from "./bomberman.types";
import { POWERUP_KINDS, pickPowerUpKind } from "./powerUps";
import type { PowerUpDrop, PowerUpKind } from "./powerUps";
import { pickRandom } from "./randomPick";

// ---------------------------------------------------------------------------
// Roaming power-ups.
//
// Independently of anything dropped by crates or enemies, a single power-up
// wanders the board on a fixed clock: one appears ten seconds into the round,
// and every ten seconds after that it vanishes and a different one turns up
// somewhere else. Exactly one is ever in play at a time. (Ten seconds is
// normal's clock; the difficulty's roamingEveryMs sets it: 8s easy, 15s hard.)
//
// It can only sit on open floor -- never inside a wall or a crate -- and never
// on a tile something else already occupies, since a tile holds one thing.
// ---------------------------------------------------------------------------

/**
 * How long each roaming power-up stays put before it is replaced, and equally
 * the delay before the first one appears, so a round opens with a clean board.
 * Normal's value: each difficulty sets its own (roamingEveryMs).
 */
export const ROAMING_POWERUP_MS = 10000;

/**
 * Every tile a roaming power-up may legally appear on: open floor with nothing
 * standing on it. Walls and crates are excluded by the `"empty"` test -- that
 * is the whole of rule (a).
 */
export function roamingSpawnTiles(
  grid: readonly CellType[][],
  blocked: readonly Pos[]
): Pos[] {
  const tiles: Pos[] = [];
  for (let y = 0; y < grid.length; y++) {
    const row = grid[y];
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== "empty") continue;
      if (blocked.some((b) => b.x === x && b.y === y)) continue;
      tiles.push({ x, y });
    }
  }
  return tiles;
}

/**
 * Picks where the next roaming power-up appears.
 *
 * `avoid` is where the outgoing one was standing, so the replacement genuinely
 * turns up somewhere else. It is a preference rather than a hard rule: on a
 * board whittled down to a single free tile, reusing that tile beats not
 * spawning at all.
 *
 * Returns null only when there is nowhere at all to put one, in which case the
 * caller should simply try again on the next tick.
 */
export function chooseRoamingTile({
  grid,
  blocked,
  avoid,
  roll = Math.random,
}: {
  grid: readonly CellType[][];
  blocked: readonly Pos[];
  avoid?: Pos | null;
  roll?: () => number;
}): Pos | null {
  const tiles = roamingSpawnTiles(grid, blocked);
  if (tiles.length === 0) return null;
  const elsewhere = avoid
    ? tiles.filter((t) => t.x !== avoid.x || t.y !== avoid.y)
    : tiles;
  const pool = elsewhere.length > 0 ? elsewhere : tiles;
  return pickRandom(pool, roll);
}

/**
 * Swaps the roaming power-up: the outgoing one disappears in the same update
 * that the incoming one appears, so the board is never briefly empty and never
 * briefly holding two.
 *
 * Only the roaming drop is touched -- anything crates or enemies left lying
 * around is passed through untouched, since those live on their own 30s clock.
 *
 * This is deliberately a pure function rather than inline logic: the roaming
 * drop's own expiry lands on exactly the same tick as its replacement, so the
 * expiry sweep would mask a broken swap. Isolating it here is what makes rule
 * (c) actually testable.
 */
export function swapRoamingDrop(
  drops: readonly PowerUpDrop[],
  outgoingId: number | null,
  incoming: PowerUpDrop
): PowerUpDrop[] {
  return [...drops.filter((d) => d.id !== outgoingId), incoming];
}

/**
 * Picks which power-up appears next -- never the same kind twice running, so
 * every swap is a visible change rather than a silent teleport.
 *
 * `shieldFactor` is the difficulty's shieldDropFactor: over a round, shields
 * make up that factor times an even share of the roaming power-ups, the same
 * as crate and enemy drops.
 */
export function nextRoamingKind(
  previous: PowerUpKind | null,
  roll: () => number = Math.random,
  shieldFactor: number = 1
): PowerUpKind {
  const others = previous
    ? POWERUP_KINDS.filter((k) => k !== previous)
    : POWERUP_KINDS;
  // guards the degenerate single-kind roster, where "different" is impossible
  const pool = others.length > 0 ? others : POWERUP_KINDS;
  // The no-repeat rule tilts the long run back towards shields: after a
  // shield the next pick cannot be one, so the picks that can be are fewer,
  // and scaling each of them by shieldFactor alone would land well short of
  // the target (0.7 would cut shields by about 22%, not 30%). This per-pick
  // factor is the one whose long-run share comes out at exactly shieldFactor
  // times an even share. It is 1 when shieldFactor is 1.
  const n = POWERUP_KINDS.length;
  const perPick = previous === null ? shieldFactor : (shieldFactor * (n - 1)) / (n - shieldFactor);
  return pickPowerUpKind({ pool, shieldFactor: perPick, roll });
}
