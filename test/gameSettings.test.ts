import { describe, expect, it } from "vitest";
import {
  COLS,
  CRATE_CHANCE,
  MAX_LIVES,
  ROWS,
} from "../src/bomberman.types";
import {
  DEFAULT_AUDIO_SETTINGS,
  DEFAULT_SETTINGS,
  DIFFICULTIES,
  DIFFICULTY_IDS,
  GRID_SIZES,
  GRID_SIZE_IDS,
  STAGES_PER_DIFFICULTY,
} from "../src/gameSettings";
import { ENEMY_KIND_IDS } from "../src/enemyKinds";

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

describe("how many crates each grid size scatters", () => {
  it("the small board keeps the original density", () => {
    expect(CRATE_CHANCE).toBe(0.62);
    expect(GRID_SIZES.small.crateChance).toBe(CRATE_CHANCE);
  });

  it("the medium and large boards scatter 30% fewer", () => {
    expect(GRID_SIZES.medium.crateChance).toBeCloseTo(CRATE_CHANCE * 0.7, 9);
    expect(GRID_SIZES.large.crateChance).toBeCloseTo(CRATE_CHANCE * 0.7, 9);
  });
});

describe("stages", () => {
  it("every difficulty has 3 stages", () => {
    expect(STAGES_PER_DIFFICULTY).toBe(3);
  });
});

describe("how often each difficulty drops the shield", () => {
  it("easy and normal drop 30% fewer shields; hard keeps the even share", () => {
    expect(DIFFICULTIES.easy.shieldDropFactor).toBe(0.7);
    expect(DIFFICULTIES.normal.shieldDropFactor).toBe(0.7);
    expect(DIFFICULTIES.hard.shieldDropFactor).toBe(1);
  });

  // The odds behind the factor only hold between 0 and 1: above 1 the roaming
  // power-up's share of shields passes 100% (at 1.5) and the others' goes
  // negative. So it can make shields rarer, never more common.
  it("every difficulty keeps it between 0 and 1", () => {
    for (const id of DIFFICULTY_IDS) {
      expect(DIFFICULTIES[id].shieldDropFactor).toBeGreaterThan(0);
      expect(DIFFICULTIES[id].shieldDropFactor).toBeLessThanOrEqual(1);
    }
  });
});

describe("DIFFICULTIES", () => {
  it("has an entry for every declared id, and vice versa", () => {
    expect(Object.keys(DIFFICULTIES).sort()).toEqual([...DIFFICULTY_IDS].sort());
  });

  it("normal keeps the original balance apart from the deliberate speed change", () => {
    expect(DIFFICULTIES.normal.enemies).toHaveLength(3);
    expect(DIFFICULTIES.normal.chaseChance).toBeCloseTo(0.25, 9);
    expect(DIFFICULTIES.normal.lives).toBe(3);
    // The one intentional divergence: enemies were slowed on easy and normal
    // because at the original 500ms they could step back out of a blast they
    // were standing in. Hard is untouched.
    expect(DIFFICULTIES.normal.enemyMoveMs).toBeGreaterThan(500);
    expect(DIFFICULTIES.hard.enemyMoveMs).toBe(380);
  });

  it("slowed easy and normal, and left hard alone", () => {
    expect(DIFFICULTIES.easy.enemyMoveMs).toBeGreaterThan(600); // was 600
    expect(DIFFICULTIES.normal.enemyMoveMs).toBeGreaterThan(500); // was 500
    expect(DIFFICULTIES.hard.enemyMoveMs).toBe(380); // unchanged, on purpose
  });

  it("hard is strictly more dangerous than easy on every axis", () => {
    expect(DIFFICULTIES.hard.enemies.length).toBeGreaterThan(DIFFICULTIES.easy.enemies.length);
    expect(DIFFICULTIES.hard.enemyMoveMs).toBeLessThan(DIFFICULTIES.easy.enemyMoveMs); // lower = faster
    expect(DIFFICULTIES.hard.chaseChance).toBeGreaterThan(DIFFICULTIES.easy.chaseChance);
    expect(DIFFICULTIES.hard.lives).toBeLessThan(DIFFICULTIES.easy.lives);
  });

  it("normal sits strictly between easy and hard on every axis", () => {
    expect(DIFFICULTIES.normal.enemies.length).toBeGreaterThan(DIFFICULTIES.easy.enemies.length);
    expect(DIFFICULTIES.normal.enemies.length).toBeLessThan(DIFFICULTIES.hard.enemies.length);
    expect(DIFFICULTIES.normal.chaseChance).toBeGreaterThan(DIFFICULTIES.easy.chaseChance);
    expect(DIFFICULTIES.normal.chaseChance).toBeLessThan(DIFFICULTIES.hard.chaseChance);
    expect(DIFFICULTIES.normal.enemyMoveMs).toBeLessThan(DIFFICULTIES.easy.enemyMoveMs);
    expect(DIFFICULTIES.normal.enemyMoveMs).toBeGreaterThan(DIFFICULTIES.hard.enemyMoveMs);
  });

  // The owner's call: easy and normal both start with a full row of hearts,
  // hard a heart down. So lives is the one axis where normal does not sit
  // strictly between the other two.
  it("easy and normal start with 3 lives, hard with 2", () => {
    expect(DIFFICULTIES.easy.lives).toBe(3);
    expect(DIFFICULTIES.normal.lives).toBe(3);
    expect(DIFFICULTIES.hard.lives).toBe(2);
  });

  // Easy used to start with 4 against a HUD that draws MAX_LIVES (3) hearts,
  // so its fourth life was never shown and hearts could not drop until it
  // was gone.
  it("no difficulty starts with more lives than the HUD can show", () => {
    for (const id of DIFFICULTY_IDS) {
      expect(DIFFICULTIES[id].lives).toBeGreaterThanOrEqual(1);
      expect(DIFFICULTIES[id].lives).toBeLessThanOrEqual(MAX_LIVES);
    }
  });

  it("chase chance always stays a valid probability", () => {
    for (const id of DIFFICULTY_IDS) {
      expect(DIFFICULTIES[id].chaseChance).toBeGreaterThan(0);
      expect(DIFFICULTIES[id].chaseChance).toBeLessThan(1);
    }
  });

  it("enemy count never exceeds the four fixed spawn points makeEnemies offers", () => {
    for (const id of DIFFICULTY_IDS) {
      expect(DIFFICULTIES[id].enemies.length).toBeGreaterThanOrEqual(1);
      expect(DIFFICULTIES[id].enemies.length).toBeLessThanOrEqual(4);
    }
  });

  describe("which enemy types spawn", () => {
    // The owner's rule: Type 1 (the slime) appears on easy and normal only.
    it("Type 1 appears on easy and normal, and never on hard", () => {
      expect(DIFFICULTIES.easy.enemies).toContain("slime");
      expect(DIFFICULTIES.normal.enemies).toContain("slime");
      expect(DIFFICULTIES.hard.enemies).not.toContain("slime");
    });

    // The rest is a judgement call the owner left open, pinned so a change to
    // it is deliberate: easy is all Type 1, normal adds a Type 2, hard is
    // Types 2 and 3 only.
    it("easy is two Type 1s, normal two Type 1s and a Type 2, hard two Type 2s and two Type 3s", () => {
      expect(DIFFICULTIES.easy.enemies).toEqual(["slime", "slime"]);
      expect(DIFFICULTIES.normal.enemies).toEqual(["slime", "slime", "imp"]);
      expect(DIFFICULTIES.hard.enemies).toEqual(["imp", "imp", "ghost", "ghost"]);
    });

    it("only ever spawns types that exist", () => {
      for (const id of DIFFICULTY_IDS) {
        for (const kind of DIFFICULTIES[id].enemies) expect(ENEMY_KIND_IDS).toContain(kind);
      }
    });
  });

  // This is the one axis that deliberately runs the other way: the harder the
  // difficulty, the *more* often a heart drops, compensating for starting with
  // fewer lives and losing them faster.
  it("heart drop chance rises with difficulty, unlike everything else", () => {
    expect(DIFFICULTIES.easy.heartDropChance).toBeCloseTo(0.25, 9);
    expect(DIFFICULTIES.normal.heartDropChance).toBeCloseTo(0.5, 9);
    expect(DIFFICULTIES.hard.heartDropChance).toBeCloseTo(0.75, 9);
  });

  it("every heart drop chance stays a valid probability", () => {
    for (const id of DIFFICULTY_IDS) {
      expect(DIFFICULTIES[id].heartDropChance).toBeGreaterThan(0);
      expect(DIFFICULTIES[id].heartDropChance).toBeLessThanOrEqual(1);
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
  it("starts with sound on -- silence is an opt-out, not the default", () => {
    expect(DEFAULT_AUDIO_SETTINGS).toEqual({ soundEnabled: true });
  });
});
