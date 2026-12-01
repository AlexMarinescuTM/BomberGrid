import { describe, expect, it } from "vitest";
import { BOMB_PICKUP_CHANCE, CRATE_DROP_CHANCE } from "../src/bomberman.types";
import { CRATE_POWERUP_CHANCE, chooseCrateDrops } from "../src/bombPickups";
import { POWERUP_KINDS, rollEnemyDrop } from "../src/powerUps";

const one = [{ x: 2, y: 2 }];
const bricks = [{ x: 3, y: 1 }, { x: 1, y: 3 }, { x: 5, y: 1 }];

describe("drop rate: 33% is for the WHOLE set of drops, not per item", () => {
  it("the constants partition one roll rather than stacking", () => {
    expect(CRATE_DROP_CHANCE).toBeCloseTo(1 / 3, 9);
    expect(BOMB_PICKUP_CHANCE + CRATE_POWERUP_CHANCE).toBeCloseTo(CRATE_DROP_CHANCE, 9);
    expect(BOMB_PICKUP_CHANCE).toBeGreaterThanOrEqual(CRATE_POWERUP_CHANCE);
  });

  it("measured crate rates match: bomb pickup and power-up each half of one-in-three", () => {
    const N = 100000;
    let bomb = 0;
    let power = 0;
    let nothing = 0;
    for (let i = 0; i < N; i++) {
      const d = chooseCrateDrops({ brickCells: one, bombPickupBudget: Infinity });
      if (d.length === 0) nothing++;
      else if (d[0].kind === "bomb") bomb++;
      else power++;
    }
    const near = (got: number, want: number) => Math.abs(got - want) < 0.012;
    expect(near(bomb / N, 1 / 6)).toBe(true);
    expect(near(power / N, 1 / 6)).toBe(true);
    expect(near(nothing / N, 2 / 3)).toBe(true);
    expect(near((bomb + power) / N, 1 / 3)).toBe(true);
  });

  it("is NOT the per-item behaviour that would compound toward near-certainty", () => {
    // 4 items (bomb + 3 power-ups) each independently at 33% would give ~80%
    const perItem = 1 - (1 - 1 / 3) ** (POWERUP_KINDS.length + 1);
    const N = 50000;
    let anyDrop = 0;
    for (let i = 0; i < N; i++) {
      if (chooseCrateDrops({ brickCells: one, bombPickupBudget: Infinity }).length > 0) anyDrop++;
    }
    expect(anyDrop / N).toBeLessThan(perItem - 0.2);
  });

  it("adding more power-up kinds cannot raise the overall drop rate", () => {
    const N = 50000;
    let drops = 0;
    const kinds: Record<string, number> = {};
    for (let i = 0; i < N; i++) {
      const d = chooseCrateDrops({ brickCells: one, bombPickupBudget: Infinity });
      if (d.length === 0) continue;
      drops++;
      kinds[d[0].kind] = (kinds[d[0].kind] ?? 0) + 1;
    }
    expect(Math.abs(drops / N - 1 / 3)).toBeLessThan(0.015);
    const powerKinds = Object.keys(kinds).filter((k) => k !== "bomb");
    expect(powerKinds.sort()).toEqual([...POWERUP_KINDS].sort());
    const shares = powerKinds.map((k) => kinds[k] / drops);
    expect(Math.max(...shares) - Math.min(...shares)).toBeLessThan(0.05);
  });
});

describe("chooseCrateDrops", () => {
  it("never yields two drops on one tile, and never more drops than crates", () => {
    for (let i = 0; i < 10000; i++) {
      const d = chooseCrateDrops({ brickCells: bricks, bombPickupBudget: Infinity });
      const tiles = d.map((x) => `${x.x},${x.y}`);
      expect(new Set(tiles).size).toBe(tiles.length);
      expect(d.length).toBeLessThanOrEqual(bricks.length);
    }
  });

  it("power-up kinds split evenly among themselves", () => {
    const kinds: Record<string, number> = {};
    for (let i = 0; i < 50000; i++) {
      for (const d of chooseCrateDrops({ brickCells: one, bombPickupBudget: Infinity })) {
        if (d.kind !== "bomb") kinds[d.kind] = (kinds[d.kind] ?? 0) + 1;
      }
    }
    const total = Object.values(kinds).reduce((a, b) => a + b, 0);
    const expected = 1 / POWERUP_KINDS.length;
    expect(Math.abs(kinds.invincible / total - expected)).toBeLessThan(0.04);
    expect(Object.keys(kinds).every((k) => (POWERUP_KINDS as readonly string[]).includes(k))).toBe(true);
  });

  // a roll inside the bomb-pickup band, and one inside the power-up band
  const BOMB_BAND = () => BOMB_PICKUP_CHANCE / 2;
  const POWER_BAND = () => BOMB_PICKUP_CHANCE + CRATE_POWERUP_CHANCE / 2;

  describe("once the bomb-pickup budget is spent (capacity maxed)", () => {
    it("never drops a bomb pickup, since collecting one would do nothing", () => {
      for (let i = 0; i < 10000; i++) {
        const d = chooseCrateDrops({ brickCells: bricks, bombPickupBudget: 0 });
        expect(d.some((x) => x.kind === "bomb")).toBe(false);
      }
    });

    it("turns the bomb-pickup share into nothing rather than a power-up", () => {
      expect(chooseCrateDrops({ brickCells: one, bombPickupBudget: 1, roll: BOMB_BAND })).toEqual([
        { x: 2, y: 2, kind: "bomb" },
      ]);
      expect(chooseCrateDrops({ brickCells: one, bombPickupBudget: 0, roll: BOMB_BAND })).toEqual([]);
    });

    it("leaves the power-up odds exactly where they were", () => {
      for (const bombPickupBudget of [Infinity, 0]) {
        const d = chooseCrateDrops({ brickCells: one, bombPickupBudget, roll: POWER_BAND });
        expect(d).toHaveLength(1);
        expect(POWERUP_KINDS).toContain(d[0].kind);
      }
      const N = 50000;
      let power = 0;
      for (let i = 0; i < N; i++) {
        if (chooseCrateDrops({ brickCells: one, bombPickupBudget: 0 }).length > 0) power++;
      }
      expect(Math.abs(power / N - CRATE_POWERUP_CHANCE)).toBeLessThan(0.012);
    });
  });

  describe("with a drop chance (the difficulty's crateDropChance)", () => {
    // a half on easy, a third (the default) on normal, a quarter on hard
    it.each([1 / 2, 1 / 3, 1 / 4])("at %s, a crate drops something that often, half of it bomb pickups", (dropChance) => {
      const N = 60000;
      let bomb = 0;
      let power = 0;
      for (let i = 0; i < N; i++) {
        const d = chooseCrateDrops({ brickCells: one, bombPickupBudget: Infinity, dropChance });
        if (d[0]?.kind === "bomb") bomb++;
        else if (d.length > 0) power++;
      }
      expect(Math.abs((bomb + power) / N - dropChance)).toBeLessThan(0.012);
      expect(Math.abs(bomb / N - dropChance / 2)).toBeLessThan(0.01);
      expect(Math.abs(power / N - dropChance / 2)).toBeLessThan(0.01);
    });

    it("splits one roll at its bands: a bomb pickup, then a power-up, then nothing", () => {
      const at = (roll: number) => chooseCrateDrops({ brickCells: one, bombPickupBudget: Infinity, dropChance: 1 / 2, roll: () => roll });
      expect(at(0.24)[0].kind).toBe("bomb"); // under a quarter
      expect(POWERUP_KINDS).toContain(at(0.26)[0]?.kind); // a quarter to a half
      expect(at(0.49)).toHaveLength(1);
      expect(at(0.5)).toEqual([]); // a half and up: nothing
      // the same roll yields nothing at hard's quarter
      expect(chooseCrateDrops({ brickCells: one, bombPickupBudget: Infinity, dropChance: 1 / 4, roll: () => 0.26 })).toEqual([]);
    });

    it("defaults to the normal rate", () => {
      const roll = () => CRATE_DROP_CHANCE - 0.001; // just inside one-in-three
      expect(chooseCrateDrops({ brickCells: one, bombPickupBudget: Infinity, roll })).toHaveLength(1);
      expect(chooseCrateDrops({ brickCells: one, bombPickupBudget: Infinity, roll: () => CRATE_DROP_CHANCE })).toEqual([]);
    });
  });

  describe("with a shield factor (the difficulty's shieldDropFactor)", () => {
    /** One crate's two rolls: the drop roll, held in the power-up band, then the kind roll. */
    const powerUpWithKindRoll = (kindRoll: number) => {
      const rolls = [POWER_BAND(), kindRoll];
      return () => rolls.shift()!;
    };

    it("drops 30% fewer shields at 0.7, with blast and kick taking up the difference", () => {
      const N = 30000;
      const kinds: Record<string, number> = {};
      for (let i = 0; i < N; i++) {
        const d = chooseCrateDrops({
          brickCells: one,
          bombPickupBudget: Infinity,
          shieldFactor: 0.7,
          roll: powerUpWithKindRoll((i + 0.5) / N),
        });
        expect(d).toHaveLength(1); // a power-up roll still always yields one
        kinds[d[0].kind] = (kinds[d[0].kind] ?? 0) + 1;
      }
      expect(kinds.invincible / N).toBeCloseTo((1 / 3) * 0.7, 3);
      expect(kinds.pierce / N).toBeCloseTo(kinds.kick / N, 3);
    });

    it("does not change how often a crate drops anything", () => {
      const N = 50000;
      let drops = 0;
      for (let i = 0; i < N; i++) {
        if (chooseCrateDrops({ brickCells: one, bombPickupBudget: Infinity, shieldFactor: 0.7 }).length > 0) drops++;
      }
      expect(Math.abs(drops / N - CRATE_DROP_CHANCE)).toBeLessThan(0.012);
    });
  });

  describe("with a budget of fewer bomb pickups than crates rolling them", () => {
    // every crate lands in the bomb band
    const many = [{ x: 1, y: 1 }, { x: 3, y: 1 }, { x: 5, y: 1 }, { x: 7, y: 1 }];

    it("one blast never drops more bomb pickups than there are slots left to fill", () => {
      for (const budget of [0, 1, 2, 3]) {
        const d = chooseCrateDrops({ brickCells: many, bombPickupBudget: budget, roll: BOMB_BAND });
        expect(d.filter((x) => x.kind === "bomb")).toHaveLength(budget);
      }
    });

    it("the crates past the budget yield nothing, not a power-up in its place", () => {
      const d = chooseCrateDrops({ brickCells: many, bombPickupBudget: 1, roll: BOMB_BAND });
      expect(d).toEqual([{ x: 1, y: 1, kind: "bomb" }]);
    });

    it("power-ups are not limited by it", () => {
      const d = chooseCrateDrops({ brickCells: many, bombPickupBudget: 1, roll: POWER_BAND });
      expect(d).toHaveLength(many.length);
      expect(d.every((x) => x.kind !== "bomb")).toBe(true);
    });
  });
});

describe("rollEnemyDrop", () => {
  it("always drops something: there is no roll that comes back empty", () => {
    for (const r of [0, 0.25, 0.5, 0.75, 0.99, 0.999999, 1]) {
      expect(POWERUP_KINDS).toContain(rollEnemyDrop(() => r));
    }
    for (let i = 0; i < 10000; i++) {
      expect(POWERUP_KINDS).toContain(rollEnemyDrop());
    }
  });

  it("drops 30% fewer shields at a shield factor of 0.7, and still never comes back empty", () => {
    const N = 30000;
    let shields = 0;
    for (let i = 0; i < N; i++) {
      const kind = rollEnemyDrop(() => (i + 0.5) / N, 0.7);
      expect(POWERUP_KINDS).toContain(kind);
      if (kind === "invincible") shields++;
    }
    expect(shields / N).toBeCloseTo((1 / 3) * 0.7, 3);
  });

  it("kind split is even across all declared kinds", () => {
    const N = 50000;
    const kinds: Record<string, number> = {};
    for (let i = 0; i < N; i++) {
      const k = rollEnemyDrop();
      kinds[k] = (kinds[k] ?? 0) + 1;
    }
    const expected = 1 / POWERUP_KINDS.length;
    for (const k of POWERUP_KINDS) {
      expect(Math.abs((kinds[k] ?? 0) / N - expected)).toBeLessThan(0.04);
    }
  });
});
