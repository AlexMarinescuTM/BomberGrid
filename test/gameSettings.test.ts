import { describe, expect, it } from "vitest";
import {
  COLS,
  ROWS,
} from "../src/bomberman.types";
import {
  DEFAULT_AUDIO_SETTINGS,
  DEFAULT_SETTINGS,
  DIFFICULTIES,
  DIFFICULTY_IDS,
  GRID_SIZES,
  GRID_SIZE_IDS,
} from "../src/gameSettings";

describe("GRID_SIZES", () => {
  it("has an entry for every declared id, and vice versa", () => {
    expect(Object.keys(GRID_SIZES).sort()).toEqual([...GRID_SIZE_IDS].sort());
  });

  it("medium reproduces the game's original fixed board exactly", () => {
    expect(GRID_SIZES.medium.cols).toBe(COLS);
    expect(GRID_SIZES.medium.rows).toBe(ROWS);
  });

  it("grows monotonically from small to large in both dimensions", () => {
    expect(GRID_SIZES.small.cols).toBeLessThan(GRID_SIZES.medium.cols);
    expect(GRID_SIZES.medium.cols).toBeLessThan(GRID_SIZES.large.cols);
    expect(GRID_SIZES.small.rows).toBeLessThan(GRID_SIZES.medium.rows);
    expect(GRID_SIZES.medium.rows).toBeLessThan(GRID_SIZES.large.rows);
  });

  it("every size is large enough to fit the player and every enemy spawn corner", () => {
    // spawn pockets sit 1-3 tiles in from each edge; anything smaller would
    // make corners overlap or spill outside the board
    for (const id of GRID_SIZE_IDS) {
      expect(GRID_SIZES[id].cols).toBeGreaterThanOrEqual(9);
      expect(GRID_SIZES[id].rows).toBeGreaterThanOrEqual(7);
    }
  });
});

describe("DIFFICULTIES", () => {
  it("has an entry for every declared id, and vice versa", () => {
    expect(Object.keys(DIFFICULTIES).sort()).toEqual([...DIFFICULTY_IDS].sort());
  });

  it("normal reproduces the game's original fixed balance exactly", () => {
    expect(DIFFICULTIES.normal.enemyCount).toBe(3);
    expect(DIFFICULTIES.normal.enemyMoveMs).toBe(500);
    expect(DIFFICULTIES.normal.chaseChance).toBeCloseTo(0.25, 9);
    expect(DIFFICULTIES.normal.lives).toBe(3);
  });

  it("hard is strictly more dangerous than easy on every axis", () => {
    expect(DIFFICULTIES.hard.enemyCount).toBeGreaterThan(DIFFICULTIES.easy.enemyCount);
    expect(DIFFICULTIES.hard.enemyMoveMs).toBeLessThan(DIFFICULTIES.easy.enemyMoveMs); // lower = faster
    expect(DIFFICULTIES.hard.chaseChance).toBeGreaterThan(DIFFICULTIES.easy.chaseChance);
    expect(DIFFICULTIES.hard.lives).toBeLessThan(DIFFICULTIES.easy.lives);
  });

  it("normal sits strictly between easy and hard on every axis", () => {
    for (const key of ["enemyCount", "chaseChance"] as const) {
      expect(DIFFICULTIES.normal[key]).toBeGreaterThan(DIFFICULTIES.easy[key]);
      expect(DIFFICULTIES.normal[key]).toBeLessThan(DIFFICULTIES.hard[key]);
    }
    expect(DIFFICULTIES.normal.enemyMoveMs).toBeLessThan(DIFFICULTIES.easy.enemyMoveMs);
    expect(DIFFICULTIES.normal.enemyMoveMs).toBeGreaterThan(DIFFICULTIES.hard.enemyMoveMs);
    expect(DIFFICULTIES.normal.lives).toBeLessThan(DIFFICULTIES.easy.lives);
    expect(DIFFICULTIES.normal.lives).toBeGreaterThan(DIFFICULTIES.hard.lives);
  });

  it("chase chance always stays a valid probability", () => {
    for (const id of DIFFICULTY_IDS) {
      expect(DIFFICULTIES[id].chaseChance).toBeGreaterThan(0);
      expect(DIFFICULTIES[id].chaseChance).toBeLessThan(1);
    }
  });

  it("enemy count never exceeds the four fixed spawn points makeEnemies offers", () => {
    for (const id of DIFFICULTY_IDS) {
      expect(DIFFICULTIES[id].enemyCount).toBeGreaterThanOrEqual(1);
      expect(DIFFICULTIES[id].enemyCount).toBeLessThanOrEqual(4);
    }
  });
});

describe("DEFAULT_SETTINGS", () => {
  it("defaults to medium/normal -- the original, unmodified game", () => {
    expect(DEFAULT_SETTINGS).toEqual({ gridSize: "medium", difficulty: "normal" });
  });

  it("points at ids that actually exist in both tables", () => {
    expect(GRID_SIZES[DEFAULT_SETTINGS.gridSize]).toBeDefined();
    expect(DIFFICULTIES[DEFAULT_SETTINGS.difficulty]).toBeDefined();
  });
});

describe("DEFAULT_AUDIO_SETTINGS", () => {
  it("starts with both music and sound on -- silence is an opt-out, not the default", () => {
    expect(DEFAULT_AUDIO_SETTINGS).toEqual({ musicEnabled: true, soundEnabled: true });
  });
});
