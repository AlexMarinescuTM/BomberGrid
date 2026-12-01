import {
  BLAST_CRATES,
  BLAST_RANGE,
  MAX_LIVES,
  PIERCE_BLAST_CRATES,
  PIERCE_BLAST_RANGE,
} from "./bomberman.types";
import type { Pos } from "./bomberman.types";
import { pickRandom } from "./randomPick";

// ---------------------------------------------------------------------------
// Power-ups dropped by dying enemies and by destroyed crates.
//   invincible -- nothing can kill the player
//   pierce     -- blasts reach further and punch through a second crate
//   kick       -- walking into a live bomb sends it sliding (see bombKick.ts)
//   heart      -- hands a life back; see rollHeartDrop below
// The first three run on the same 30 second clock whether lying on the floor
// or once collected, and they stack: holding all three is fine.
//
// The heart is the odd one out on both counts. It is consumed the instant it
// is walked over rather than becoming a timed effect, and it is *not* in
// POWERUP_KINDS, which is the pool crates, roaming spawns and the ordinary
// enemy roll all draw from -- a heart can only ever come from killing an
// enemy, through rollHeartDrop.
// ---------------------------------------------------------------------------

export type PowerUpKind = "invincible" | "pierce" | "kick" | "heart";

/** The timed power-ups, and the only ones anything rolls at random. */
export const POWERUP_KINDS: readonly PowerUpKind[] = [
  "invincible",
  "pierce",
  "kick",
];

/**
 * How long a drop waits to be collected, on every difficulty. Once collected,
 * its effect lasts the difficulty's powerUpMs, which is this on normal.
 */
export const POWERUP_MS = 30000;

export const POWERUP_LABEL: Record<PowerUpKind, string> = {
  invincible: "SHIELD",
  pierce: "BLAST",
  kick: "KICK",
  // Never actually rendered -- the header only labels *active* effects, and a
  // heart is spent on contact rather than held. Here so the record stays total.
  heart: "LIFE",
};

/** A power-up sitting on the floor waiting to be walked over. */
export type PowerUpDrop = {
  id: number;
  x: number;
  y: number;
  kind: PowerUpKind;
  expiresAt: number;
};

/** A power-up the player is currently carrying. */
export type ActivePowerUp = { kind: PowerUpKind; expiresAt: number };

/**
 * Picks one of `pool`'s power-ups with a single roll. They are equally likely
 * except for the shield, which comes up `shieldFactor` times as often as an
 * even share would give it (0.7 is 30% fewer); the others split what it gives
 * up evenly. At the default factor of 1 it is an even pick, roll for roll.
 *
 * The factor is the difficulty's shieldDropFactor. `pool` defaults to every
 * timed kind; the roaming spawn passes a smaller one so the same kind never
 * comes twice running.
 */
export function pickPowerUpKind({
  pool = POWERUP_KINDS,
  shieldFactor = 1,
  roll = Math.random,
}: {
  pool?: readonly PowerUpKind[];
  shieldFactor?: number;
  roll?: () => number;
} = {}): PowerUpKind {
  if (!pool.includes("invincible") || pool.length === 1) return pickRandom(pool, roll);
  const shieldShare = shieldFactor / pool.length;
  const otherShare = (1 - shieldShare) / (pool.length - 1);
  const r = roll();
  let edge = 0;
  for (const kind of pool) {
    edge += kind === "invincible" ? shieldShare : otherShare;
    if (r < edge) return kind;
  }
  return pool[pool.length - 1]; // a roll on (or a hair past) 1
}

/**
 * Picks the power-up a killed enemy leaves behind. Every kill drops one --
 * there is no miss -- picked between the timed kinds, with the shield scaled
 * by `shieldFactor` (see pickPowerUpKind). (A heart, when it lands, replaces
 * this; see rollHeartDrop.) `roll` is injectable for testing.
 */
export function rollEnemyDrop(
  roll: () => number = Math.random,
  shieldFactor: number = 1
): PowerUpKind {
  return pickPowerUpKind({ shieldFactor, roll });
}

/**
 * Where a drop goes instead when the tile its enemy fell on is taken: the
 * neighbouring tiles, tried in this order -- left, right, up, down.
 */
const DROP_SIDESTEPS: readonly { dx: number; dy: number }[] = [
  { dx: -1, dy: 0 },
  { dx: 1, dy: 0 },
  { dx: 0, dy: -1 },
  { dx: 0, dy: 1 },
];

/**
 * Decides where each enemy that has just finished dying leaves its drop.
 *
 * A tile holds one thing, so nothing is ever stacked: a drop goes on the tile
 * its enemy fell on if that is free, and otherwise on the first free tile
 * beside it (left, right, up, down). That tile can be taken by a power-up, a
 * bomb pickup, a bomb, or the drop of another enemy placed earlier in this same
 * sweep -- enemies can share a tile, and one blast kills them together, so the
 * first one listed drops where they fell and the next one beside it.
 *
 * Free means open floor (`isOpenFloor`: no wall, no crate) with nothing on it.
 * Only when the enemy's own tile and all four beside it are taken does a drop
 * go missing, since a tile further away would no longer read as that enemy's.
 */
export function placeDeathDrops<T extends Pos>(
  fallen: readonly T[],
  occupied: readonly Pos[],
  isOpenFloor: (x: number, y: number) => boolean
): { enemy: T; x: number; y: number }[] {
  const taken = new Set(occupied.map((p) => `${p.x},${p.y}`));
  const isFree = (p: Pos) => isOpenFloor(p.x, p.y) && !taken.has(`${p.x},${p.y}`);
  const placed: { enemy: T; x: number; y: number }[] = [];
  for (const enemy of fallen) {
    const candidates = [
      { x: enemy.x, y: enemy.y },
      ...DROP_SIDESTEPS.map((s) => ({ x: enemy.x + s.dx, y: enemy.y + s.dy })),
    ];
    const spot = candidates.find(isFree);
    if (!spot) continue;
    taken.add(`${spot.x},${spot.y}`);
    placed.push({ enemy, x: spot.x, y: spot.y });
  }
  return placed;
}

/**
 * Rolls whether a killed enemy leaves a heart behind.
 *
 * Two gates, both deliberate. It only ever comes off a kill -- crates and
 * roaming spawns draw from POWERUP_KINDS, which excludes it -- and it only
 * appears while the player is actually short of lives. At full health it is
 * not a rarer drop, it is not in the pool at all, so the odds the caller does
 * roll are never diluted by outcomes that would be wasted anyway.
 *
 * `chance` is the difficulty's heartDropChance; `roll` is injectable for tests.
 */
export function rollHeartDrop({
  lives,
  chance,
  roll = Math.random,
}: {
  lives: number;
  chance: number;
  roll?: () => number;
}): boolean {
  if (lives >= MAX_LIVES) return false;
  return roll() < chance;
}

/** Blast dimensions for the current loadout. */
export function blastShapeFor(hasPierce: boolean): { range: number; crates: number } {
  return hasPierce
    ? { range: PIERCE_BLAST_RANGE, crates: PIERCE_BLAST_CRATES }
    : { range: BLAST_RANGE, crates: BLAST_CRATES };
}

/**
 * Adds or refreshes a power-up, so re-collecting one tops its timer back up.
 * It lasts `durationMs`: the difficulty's powerUpMs (40s easy, 30s normal,
 * 20s hard).
 */
export function applyPowerUp(
  active: readonly ActivePowerUp[],
  kind: PowerUpKind,
  now: number,
  durationMs: number = POWERUP_MS
): ActivePowerUp[] {
  const expiresAt = now + durationMs;
  const existing = active.find((a) => a.kind === kind);
  if (!existing) return [...active, { kind, expiresAt }];
  return active.map((a) => (a.kind === kind ? { ...a, expiresAt } : a));
}

export const hasPowerUp = (active: readonly ActivePowerUp[], kind: PowerUpKind) =>
  active.some((a) => a.kind === kind);

/** Whole seconds left on a timer, floored at 0 -- what the header counts down. */
export const secondsLeft = (expiresAt: number, now: number) =>
  Math.max(0, Math.ceil((expiresAt - now) / 1000));
