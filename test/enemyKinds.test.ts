import { describe, expect, it } from "vitest";
import type { Bomb, CellType } from "../src/bomberman.types";
import {
  ENEMY_KINDS,
  ENEMY_KIND_IDS,
  canEnemyEnter,
  enemyChaseChance,
  enemyStepMs,
  nextStepDue,
} from "../src/enemyKinds";
import { DIFFICULTIES, DIFFICULTY_IDS } from "../src/gameSettings";

describe("the three types", () => {
  it("are Types 1, 2 and 3 -- the slime, the imp and the ghost", () => {
    expect(ENEMY_KIND_IDS.map((k) => ENEMY_KINDS[k].type)).toEqual([1, 2, 3]);
    expect(ENEMY_KIND_IDS).toEqual(["slime", "imp", "ghost"]);
  });

  it("only the ghost passes through crates", () => {
    expect(ENEMY_KINDS.slime.passesCrates).toBe(false);
    expect(ENEMY_KINDS.imp.passesCrates).toBe(false);
    expect(ENEMY_KINDS.ghost.passesCrates).toBe(true);
  });
});

describe("enemyStepMs: how fast each type walks", () => {
  // Type 1 walks at the difficulty's pace; the others are scaled from it.
  it("Type 1 takes exactly the difficulty's step time", () => {
    for (const id of DIFFICULTY_IDS) {
      const base = DIFFICULTIES[id].enemyMoveMs;
      expect(enemyStepMs("slime", base, false)).toBe(base);
    }
  });

  it("Type 2 is 10% faster than Type 1, Type 3 20% faster", () => {
    // 10% faster means 1.1x the speed, so each step takes 1/1.1 as long
    expect(enemyStepMs("imp", 620, false)).toBe(Math.round(620 / 1.1)); // 564
    expect(enemyStepMs("ghost", 620, false)).toBe(Math.round(620 / 1.2)); // 517
  });

  it("the ghost slows to 20% slower than Type 1 passing through a crate", () => {
    expect(enemyStepMs("ghost", 620, true)).toBe(Math.round(620 / 0.8)); // 775
  });

  it("orders them the same on every difficulty: ghost, imp, slime, then a ghost in a crate", () => {
    for (const id of DIFFICULTY_IDS) {
      const base = DIFFICULTIES[id].enemyMoveMs;
      const ghost = enemyStepMs("ghost", base, false);
      const imp = enemyStepMs("imp", base, false);
      const slime = enemyStepMs("slime", base, false);
      const ghostInCrate = enemyStepMs("ghost", base, true);
      expect(ghost).toBeLessThan(imp); // a shorter step is a faster enemy
      expect(imp).toBeLessThan(slime);
      expect(slime).toBeLessThan(ghostInCrate);
    }
  });

  it("ignores the crate for the types that cannot go through one", () => {
    expect(enemyStepMs("slime", 620, true)).toBe(enemyStepMs("slime", 620, false));
    expect(enemyStepMs("imp", 620, true)).toBe(enemyStepMs("imp", 620, false));
  });
});

describe("enemyChaseChance: how often each type hunts", () => {
  it("Type 1 hunts at the difficulty's rate, Type 2 five points more, Type 3 ten", () => {
    for (const id of DIFFICULTY_IDS) {
      const base = DIFFICULTIES[id].chaseChance;
      expect(enemyChaseChance("slime", base)).toBeCloseTo(base, 9);
      expect(enemyChaseChance("imp", base)).toBeCloseTo(base + 0.05, 9);
      expect(enemyChaseChance("ghost", base)).toBeCloseTo(base + 0.1, 9);
    }
  });

  it("never reaches certainty, so even the smartest still wanders", () => {
    expect(enemyChaseChance("ghost", 0.9)).toBeLessThan(1);
    for (const kind of ENEMY_KIND_IDS) expect(enemyChaseChance(kind, 1)).toBeLessThan(1);
  });
});

describe("canEnemyEnter", () => {
  // floor at (1,1), a crate at (2,1), a wall at (3,1)
  const grid: CellType[][] = [
    ["wall", "wall", "wall", "wall", "wall"],
    ["wall", "empty", "brick", "wall", "empty"],
    ["wall", "wall", "wall", "wall", "wall"],
  ];
  const noBombs: Bomb[] = [];

  it("lets every type onto open floor", () => {
    for (const kind of ENEMY_KIND_IDS) expect(canEnemyEnter(kind, grid, noBombs, 1, 1)).toBe(true);
  });

  it("lets only the ghost into a crate", () => {
    expect(canEnemyEnter("slime", grid, noBombs, 2, 1)).toBe(false);
    expect(canEnemyEnter("imp", grid, noBombs, 2, 1)).toBe(false);
    expect(canEnemyEnter("ghost", grid, noBombs, 2, 1)).toBe(true);
  });

  it("lets no type into a wall, or off the board", () => {
    for (const kind of ENEMY_KIND_IDS) {
      expect(canEnemyEnter(kind, grid, noBombs, 3, 1)).toBe(false);
      expect(canEnemyEnter(kind, grid, noBombs, -1, 1)).toBe(false);
      expect(canEnemyEnter(kind, grid, noBombs, 9, 9)).toBe(false);
    }
  });

  it("lets no type onto a live bomb, the ghost included", () => {
    const bomb: Bomb[] = [{ x: 4, y: 1, id: 1, placedAt: 0, dir: null, noticedBy: [] }];
    for (const kind of ENEMY_KIND_IDS) expect(canEnemyEnter(kind, grid, bomb, 4, 1)).toBe(false);
  });
});

describe("nextStepDue", () => {
  it("carries on from the last deadline, so a late frame does not slow the pace", () => {
    // due at 1000, noticed 12ms late: the next is still due 620 after 1000
    expect(nextStepDue(1000, 1012, 620)).toBe(1620);
  });

  it("starts again from now after a long gap, rather than replaying the backlog", () => {
    // a backgrounded tab: 5 seconds of steps owed -- take one and start afresh
    expect(nextStepDue(1000, 6000, 620)).toBe(6620);
  });
});
