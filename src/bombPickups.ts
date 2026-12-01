import { BOMB_PICKUP_CHANCE, CRATE_BOMB_SHARE, CRATE_DROP_CHANCE } from "./bomberman.types";
import type { Pos } from "./bomberman.types";
import { pickPowerUpKind } from "./powerUps";
import type { PowerUpKind } from "./powerUps";

/** What a destroyed crate left behind: a bomb pickup, or one of the power-ups. */
export type CrateDropKind = "bomb" | PowerUpKind;
export type CrateDrop = { x: number; y: number; kind: CrateDropKind };

/** Odds a destroyed crate yields a power-up on normal -- the other half of the drop roll. */
export const CRATE_POWERUP_CHANCE = CRATE_DROP_CHANCE - BOMB_PICKUP_CHANCE;

/**
 * Decides what a blast shakes out of the crates it destroys.
 *
 * Each crate gets ONE roll, partitioned: bomb pickup, then a power-up, then
 * nothing. That single roll is the whole point -- below the bomb cap,
 * `dropChance` (the difficulty's crateDropChance: a half on easy, a third on
 * normal, a quarter on hard) is the rate for the entire set of drops, not per
 * item. CRATE_BOMB_SHARE of it goes to the bomb pickup, the rest to a power-up. Rolling each item
 * separately would compound (three items at 33% each is a 70% chance of
 * *something*), and a crate is a single tile that can only hold a single thing
 * anyway.
 *
 * A bomb pickup raises how many bombs the player can have out at once, by one,
 * up to the cap. `bombPickupBudget` is how many more can still do anything:
 * the slots left below the cap, less the bomb pickups already lying on the
 * board waiting to fill them. Each bomb pickup this blast drops spends one, so
 * a single big blast can never shake out more than there are slots left. Once
 * the budget is spent, the bomb share of the roll yields nothing -- the same
 * way a heart is not in the pool at full health. The share does not pass to
 * the power-ups, so their odds stay what they always were, which halves a
 * crate's overall drop rate (to the power-up share) at the cap.
 * CRATE_BOMB_SHARE is the dial.
 *
 * Which power-up a crate drops scales the shield by `shieldFactor`, the
 * difficulty's shieldDropFactor (see pickPowerUpKind). That only changes which
 * kind comes out, never whether a crate drops anything.
 *
 * `roll` is injectable so the behaviour can be tested deterministically.
 */
export function chooseCrateDrops({
  brickCells,
  bombPickupBudget,
  dropChance = CRATE_DROP_CHANCE,
  shieldFactor = 1,
  roll = Math.random,
}: {
  brickCells: readonly Pos[];
  bombPickupBudget: number;
  dropChance?: number;
  shieldFactor?: number;
  roll?: () => number;
}): CrateDrop[] {
  const drops: CrateDrop[] = [];
  let budget = bombPickupBudget;
  const bombChance = dropChance * CRATE_BOMB_SHARE;

  for (const c of brickCells) {
    const r = roll();
    if (r < bombChance) {
      if (budget > 0) {
        drops.push({ x: c.x, y: c.y, kind: "bomb" });
        budget -= 1;
      }
    } else if (r < dropChance) {
      drops.push({ x: c.x, y: c.y, kind: pickPowerUpKind({ shieldFactor, roll }) });
    }
  }

  return drops;
}
