import {
  BLAST_CRATES,
  BLAST_RANGE,
  MAX_LIVES,
  PIERCE_BLAST_CRATES,
  PIERCE_BLAST_RANGE,
} from "./bomberman.types";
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

/** How long a drop waits to be collected, and how long its effect then lasts. */
export const POWERUP_MS = 30000;

/** Odds that a dead enemy leaves something behind. */
export const ENEMY_DROP_CHANCE = 1 / 3;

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
 * Rolls for what (if anything) a dying enemy leaves behind: a 1-in-3 chance of a
 * drop, then an even pick between the kinds. `roll` is injectable for testing.
 */
export function rollEnemyDrop(roll: () => number = Math.random): PowerUpKind | null {
  if (roll() >= ENEMY_DROP_CHANCE) return null;
  return pickRandom(POWERUP_KINDS, roll);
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

/** Adds or refreshes a power-up, so re-collecting one tops its timer back up. */
export function applyPowerUp(
  active: readonly ActivePowerUp[],
  kind: PowerUpKind,
  now: number
): ActivePowerUp[] {
  const expiresAt = now + POWERUP_MS;
  const existing = active.find((a) => a.kind === kind);
  if (!existing) return [...active, { kind, expiresAt }];
  return active.map((a) => (a.kind === kind ? { ...a, expiresAt } : a));
}

export const hasPowerUp = (active: readonly ActivePowerUp[], kind: PowerUpKind) =>
  active.some((a) => a.kind === kind);

/** Whole seconds left on a timer, floored at 0 -- what the header counts down. */
export const secondsLeft = (expiresAt: number, now: number) =>
  Math.max(0, Math.ceil((expiresAt - now) / 1000));
