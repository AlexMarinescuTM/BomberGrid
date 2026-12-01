import { describe, expect, it } from "vitest";
import {
  BLAST_CRATES,
  BLAST_RANGE,
  MAX_LIVES,
  PIERCE_BLAST_CRATES,
  PIERCE_BLAST_RANGE,
} from "../src/bomberman.types";
import type { CellType } from "../src/bomberman.types";
import { computeBlast } from "../src/blast";
import {
  POWERUP_KINDS,
  POWERUP_MS,
  applyPowerUp,
  blastShapeFor,
  hasPowerUp,
  pickPowerUpKind,
  placeDeathDrops,
  rollEnemyDrop,
  rollHeartDrop,
  secondsLeft,
} from "../src/powerUps";
import type { PowerUpKind } from "../src/powerUps";
import { pickRandom } from "../src/randomPick";

/** `n` rolls spread evenly across [0, 1), so a share is measured exactly rather than sampled. */
const evenRolls = (n: number) => Array.from({ length: n }, (_, i) => (i + 0.5) / n);
const shareOf = (kind: PowerUpKind, picks: readonly PowerUpKind[]) =>
  picks.filter((p) => p === kind).length / picks.length;

describe("pickPowerUpKind: the shield's share", () => {
  it("at the default factor is an even pick, roll for roll", () => {
    for (const r of evenRolls(300)) {
      expect(pickPowerUpKind({ roll: () => r })).toBe(pickRandom(POWERUP_KINDS, () => r));
    }
  });

  it("at 0.7 gives 30% fewer shields, and blast and kick split the rest evenly", () => {
    const picks = evenRolls(30000).map((r) => pickPowerUpKind({ shieldFactor: 0.7, roll: () => r }));
    expect(shareOf("invincible", picks)).toBeCloseTo((1 / 3) * 0.7, 3); // 23.3%, not 33.3%
    expect(shareOf("pierce", picks)).toBeCloseTo(shareOf("kick", picks), 3);
    expect(shareOf("pierce", picks)).toBeCloseTo((1 - (1 / 3) * 0.7) / 2, 3); // 38.3% each
  });

  it("in a smaller pool, scales the shield against an even share of that pool", () => {
    const pool: PowerUpKind[] = ["invincible", "kick"];
    const picks = evenRolls(20000).map((r) => pickPowerUpKind({ pool, shieldFactor: 0.7, roll: () => r }));
    expect(shareOf("invincible", picks)).toBeCloseTo(0.5 * 0.7, 3);
    expect(shareOf("kick", picks)).toBeCloseTo(1 - 0.5 * 0.7, 3);
  });

  it("leaves a pool without the shield as an even pick", () => {
    const pool: PowerUpKind[] = ["pierce", "kick"];
    const picks = evenRolls(20000).map((r) => pickPowerUpKind({ pool, shieldFactor: 0.7, roll: () => r }));
    expect(shareOf("pierce", picks)).toBeCloseTo(0.5, 3);
  });

  it("always returns one of the pool's kinds, even on a roll of 1", () => {
    for (const r of [0, 0.5, 0.999999, 1]) {
      expect(POWERUP_KINDS).toContain(pickPowerUpKind({ shieldFactor: 0.7, roll: () => r }));
    }
  });
});

const parse = (rows: string[]): CellType[][] =>
  rows.map((r) => [...r].map((ch) => (ch === "#" ? "wall" : ch === "B" ? "brick" : "empty")));

describe("blastShapeFor", () => {
  it("regular blast: one tile out, one crate per direction", () => {
    expect(BLAST_RANGE).toBe(1);
    expect(BLAST_CRATES).toBe(1);
    expect(blastShapeFor(false)).toEqual({ range: BLAST_RANGE, crates: BLAST_CRATES });

    const open = parse(["#######", "#.....#", "#.....#", "#.....#", "#######"]);
    const { cells } = computeBlast(open, 3, 2);
    expect(cells).toHaveLength(5); // centre + 4 neighbours
    expect(cells.every((c) => Math.abs(c.x - 3) + Math.abs(c.y - 2) <= 1)).toBe(true);
  });

  it("regular blast only takes the nearer of two stacked crates", () => {
    const stacked = parse(["#####", "#...#", "#.B.#", "#.B.#", "#####"]);
    const { destroyed } = computeBlast(stacked, 2, 1);
    expect(destroyed).toEqual([{ x: 2, y: 2 }]);
  });

  it("regular blast hits one crate per direction, all four arms", () => {
    const around = parse(["#####", "#.B.#", "#B.B#", "#.B.#", "#####"]);
    const { destroyed } = computeBlast(around, 2, 2);
    expect(destroyed).toHaveLength(4);
  });

  it("pierce doubles both range and crates-per-arm", () => {
    expect(PIERCE_BLAST_RANGE).toBe(2);
    expect(PIERCE_BLAST_CRATES).toBe(2);
    expect(blastShapeFor(true)).toEqual({ range: PIERCE_BLAST_RANGE, crates: PIERCE_BLAST_CRATES });

    const stacked = parse(["#####", "#...#", "#.B.#", "#.B.#", "#####"]);
    const s = blastShapeFor(true);
    const { destroyed } = computeBlast(stacked, 2, 1, s.range, s.crates);
    expect(destroyed).toHaveLength(2);
    expect(destroyed[0].y).toBe(2);
    expect(destroyed[1].y).toBe(3);
  });

  it("pierce still stops after its own cap, not the whole row", () => {
    const triple = parse(["######", "#....#", "#.BBB#", "######"]);
    const s = blastShapeFor(true);
    const { destroyed } = computeBlast(triple, 1, 2, s.range, s.crates);
    expect(destroyed).toHaveLength(2);
  });
});

describe("applyPowerUp / hasPowerUp", () => {
  const t0 = 1_000_000;

  it("adds a new power-up lasting POWERUP_MS", () => {
    expect(POWERUP_MS).toBe(30000);
    let active = applyPowerUp([], "invincible", t0);
    expect(hasPowerUp(active, "invincible")).toBe(true);
    expect(active[0].expiresAt).toBe(t0 + POWERUP_MS);
  });

  it("lasts the time it is given instead (the difficulty's powerUpMs), refresh included", () => {
    let active = applyPowerUp([], "kick", t0, 20000); // hard's
    expect(active[0].expiresAt).toBe(t0 + 20000);
    active = applyPowerUp(active, "kick", t0 + 5000, 20000);
    expect(active).toEqual([{ kind: "kick", expiresAt: t0 + 25000 }]);
  });

  it("holds multiple different power-ups at once", () => {
    let active = applyPowerUp([], "invincible", t0);
    active = applyPowerUp(active, "pierce", t0 + 1000);
    expect(active).toHaveLength(2);
    expect(hasPowerUp(active, "pierce")).toBe(true);
  });

  it("re-collecting refreshes the timer instead of stacking a duplicate", () => {
    let active = applyPowerUp([], "invincible", t0);
    active = applyPowerUp(active, "pierce", t0 + 1000);
    const refreshed = applyPowerUp(active, "invincible", t0 + 5000);
    expect(refreshed).toHaveLength(2);
    expect(refreshed.find((a) => a.kind === "invincible")!.expiresAt).toBe(t0 + 5000 + POWERUP_MS);
  });

  it("does not mutate its input array", () => {
    const active = applyPowerUp([], "invincible", t0);
    const before = JSON.stringify(active);
    applyPowerUp(active, "pierce", t0 + 1000);
    expect(JSON.stringify(active)).toBe(before);
  });

  it("all three declared kinds can be held simultaneously", () => {
    let active: ReturnType<typeof applyPowerUp> = [];
    for (const kind of POWERUP_KINDS) active = applyPowerUp(active, kind, t0);
    expect(active).toHaveLength(POWERUP_KINDS.length);
    for (const kind of POWERUP_KINDS) expect(hasPowerUp(active, kind)).toBe(true);
  });
});

describe("secondsLeft", () => {
  const t0 = 500_000;

  it("reads the full duration, and counts down correctly", () => {
    expect(secondsLeft(t0 + 30000, t0)).toBe(30);
    expect(secondsLeft(t0 + 500, t0)).toBe(1);
  });

  it("floors at 0 and never goes negative", () => {
    expect(secondsLeft(t0, t0)).toBe(0);
    expect(secondsLeft(t0 - 99999, t0)).toBe(0);
  });
});

describe("rollHeartDrop", () => {
  // The whole point of the feature: it exists to bail the player out, so it
  // only shows up when they actually need it.
  it("never drops while the player is at full lives, however lucky the roll", () => {
    expect(rollHeartDrop({ lives: MAX_LIVES, chance: 1, roll: () => 0 })).toBe(false);
  });

  // No difficulty starts above full lives any more, but the guard costs
  // nothing and keeps the rule "only while short of lives" true by itself.
  it("never drops above full lives either", () => {
    expect(rollHeartDrop({ lives: MAX_LIVES + 1, chance: 1, roll: () => 0 })).toBe(false);
  });

  it("drops below full lives when the roll comes in under the chance", () => {
    expect(rollHeartDrop({ lives: MAX_LIVES - 1, chance: 0.5, roll: () => 0.49 })).toBe(true);
    expect(rollHeartDrop({ lives: 1, chance: 0.25, roll: () => 0.24 })).toBe(true);
  });

  it("does not drop when the roll comes in at or above the chance", () => {
    expect(rollHeartDrop({ lives: 1, chance: 0.5, roll: () => 0.5 })).toBe(false);
    expect(rollHeartDrop({ lives: 1, chance: 0.25, roll: () => 0.9 })).toBe(false);
  });

  it("respects the difficulty's odds -- the same roll differs by chance", () => {
    const roll = () => 0.6; // between normal's 0.5 and hard's 0.75
    expect(rollHeartDrop({ lives: 1, chance: 0.25, roll })).toBe(false); // easy
    expect(rollHeartDrop({ lives: 1, chance: 0.5, roll })).toBe(false); // normal
    expect(rollHeartDrop({ lives: 1, chance: 0.75, roll })).toBe(true); // hard
  });
});

describe("the heart is not in the random drop pool", () => {
  // Crates, roaming spawns and the ordinary enemy roll all draw from
  // POWERUP_KINDS. A heart must only ever come from rollHeartDrop, so it being
  // absent here is what keeps it exclusive to kills.
  it("POWERUP_KINDS holds only the timed power-ups", () => {
    expect([...POWERUP_KINDS].sort()).toEqual(["invincible", "kick", "pierce"]);
    expect(POWERUP_KINDS).not.toContain("heart");
  });

  it("rollEnemyDrop can never return a heart, whatever the roll", () => {
    for (const r of [0, 0.1, 0.32, 0.33, 0.5, 0.99]) {
      expect(rollEnemyDrop(() => r)).not.toBe("heart");
    }
  });
});

describe("placeDeathDrops", () => {
  const en = (id: number, x: number, y: number) => ({ id, x, y });
  const tiles = (placed: { x: number; y: number }[]) => placed.map((p) => `${p.x},${p.y}`);
  /** Open floor everywhere, as far as these tests need. */
  const allOpen = () => true;
  /** Open floor only on the tiles listed; everything else is wall or crate. */
  const openOnly = (...open: string[]) => (x: number, y: number) => open.includes(`${x},${y}`);

  it("each enemy drops where it fell when that tile is free", () => {
    const fallen = [en(0, 1, 1), en(1, 3, 1)];
    const placed = placeDeathDrops(fallen, [], allOpen);
    expect(placed.map((p) => p.enemy)).toEqual(fallen);
    expect(tiles(placed)).toEqual(["1,1", "3,1"]);
  });

  it("two enemies falling on one tile both drop: the first there, the second beside it", () => {
    const placed = placeDeathDrops([en(0, 5, 5), en(1, 5, 5)], [], allOpen);
    expect(placed.map((p) => p.enemy.id)).toEqual([0, 1]);
    expect(tiles(placed)).toEqual(["5,5", "4,5"]); // left is tried first
  });

  it("tries the neighbours left, right, up, down -- in that order", () => {
    const one = [en(0, 5, 5)];
    const own = { x: 5, y: 5 };
    expect(tiles(placeDeathDrops(one, [own], allOpen))).toEqual(["4,5"]);
    expect(tiles(placeDeathDrops(one, [own, { x: 4, y: 5 }], allOpen))).toEqual(["6,5"]);
    expect(
      tiles(placeDeathDrops(one, [own, { x: 4, y: 5 }, { x: 6, y: 5 }], allOpen))
    ).toEqual(["5,4"]);
    expect(
      tiles(placeDeathDrops(one, [own, { x: 4, y: 5 }, { x: 6, y: 5 }, { x: 5, y: 4 }], allOpen))
    ).toEqual(["5,6"]);
  });

  it("never sidesteps into a wall or a crate", () => {
    // only (5,5) itself and the tile below it are open floor
    const placed = placeDeathDrops([en(0, 5, 5), en(1, 5, 5)], [], openOnly("5,5", "5,6"));
    expect(tiles(placed)).toEqual(["5,5", "5,6"]);
  });

  it("an enemy that fell where something already lies drops beside it, never on top", () => {
    const placed = placeDeathDrops([en(0, 2, 1)], [{ x: 2, y: 1 }], openOnly("1,1", "2,1", "3,1"));
    expect(tiles(placed)).toEqual(["1,1"]);
  });

  it("three on one tile fill it and then the free tiles beside it, one each", () => {
    const placed = placeDeathDrops([en(0, 5, 5), en(1, 5, 5), en(2, 5, 5)], [], allOpen);
    expect(tiles(placed)).toEqual(["5,5", "4,5", "6,5"]);
  });

  it("a drop goes missing only when its tile and all four beside it are taken", () => {
    const boxedIn = openOnly("2,1", "1,1", "3,1"); // up and down are walls
    const occupied = [{ x: 2, y: 1 }, { x: 1, y: 1 }, { x: 3, y: 1 }];
    expect(placeDeathDrops([en(0, 2, 1)], occupied, boxedIn)).toEqual([]);
  });
});
