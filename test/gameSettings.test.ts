import { describe, expect, it } from "vitest";
import {
  COLS,
  CRATE_CHANCE,
  CRATE_DROP_CHANCE,
  MAX_LIVES,
  RESPAWN_INVULN_MS,
  ROWS,
} from "../src/bomberman.types";
import { POWERUP_MS } from "../src/powerUps";
import { ROAMING_POWERUP_MS } from "../src/roamingPowerUps";
import {
  DEFAULT_AUDIO_SETTINGS,
  DEFAULT_SETTINGS,
  DIFFICULTIES,
  DIFFICULTY_IDS,
  GRID_SIZES,
  GRID_SIZE_IDS,
  STAGES_PER_DIFFICULTY,
  lineup,
} from "../src/gameSettings";
import { ENEMY_KIND_IDS } from "../src/enemyKinds";
import type { EnemyKind } from "../src/enemyKinds";
import { MAX_ENEMIES, enemySpawnPoints } from "../src/gridGeneration";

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

describe("which enemies spawn: the board's lineup, the same on every difficulty", () => {
  const tally = (kinds: readonly EnemyKind[]) => ({
    slime: kinds.filter((k) => k === "slime").length,
    imp: kinds.filter((k) => k === "imp").length,
    ghost: kinds.filter((k) => k === "ghost").length,
  });

  // The owner's table, exactly: what normal and hard used to share, and now
  // every difficulty's. The difficulty decides how dangerous they are instead.
  it.each([
    ["small", { slime: 1, imp: 1, ghost: 1 }],
    ["medium", { slime: 3, imp: 2, ghost: 2 }],
    ["large", { slime: 3, imp: 3, ghost: 2 }],
  ] as const)("the %s board: %o", (gridSize, expected) => {
    expect(tally(GRID_SIZES[gridSize].enemies)).toEqual(expected);
  });

  it("the difficulty has no lineup of its own any more", () => {
    for (const id of DIFFICULTY_IDS) expect(DIFFICULTIES[id]).not.toHaveProperty("enemies");
  });

  it("the bigger the board, the more enemies", () => {
    const { small, medium, large } = GRID_SIZES;
    expect(medium.enemies.length).toBeGreaterThan(small.enemies.length);
    expect(large.enemies.length).toBeGreaterThan(medium.enemies.length);
  });

  it("every lineup has at least one enemy and fits the board's spawn points", () => {
    for (const size of GRID_SIZE_IDS) {
      const { cols, rows, enemies } = GRID_SIZES[size];
      expect(enemies.length).toBeGreaterThanOrEqual(1);
      expect(enemies.length).toBeLessThanOrEqual(MAX_ENEMIES);
      expect(enemies.length).toBeLessThanOrEqual(enemySpawnPoints(cols, rows).length);
    }
  });

  it("only ever spawns types that exist", () => {
    for (const size of GRID_SIZE_IDS) {
      for (const kind of GRID_SIZES[size].enemies) expect(ENEMY_KIND_IDS).toContain(kind);
    }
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

  it("normal keeps the original pace and chase apart from the deliberate speed change", () => {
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

  it("hard is strictly more dangerous than easy on pace, chase and lives", () => {
    expect(DIFFICULTIES.hard.enemyMoveMs).toBeLessThan(DIFFICULTIES.easy.enemyMoveMs); // lower = faster
    expect(DIFFICULTIES.hard.chaseChance).toBeGreaterThan(DIFFICULTIES.easy.chaseChance);
    expect(DIFFICULTIES.hard.lives).toBeLessThan(DIFFICULTIES.easy.lives);
  });

  it("normal sits strictly between easy and hard on pace and chase", () => {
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

  // What the difficulty sets now that it no longer picks the enemies: how
  // dangerous they are, and how much help the player gets. The owner's pick,
  // from the proposal; normal keeps the old fixed values for all but dodging.
  describe("dodging, drops, power-up time, respawn grace and the roaming power-up", () => {
    it.each([
      ["easy", { dodgeChance: 0, crateDropChance: 1 / 2, powerUpMs: 40000, respawnGraceMs: 4000, roamingEveryMs: 8000 }],
      ["normal", { dodgeChance: 0.25, crateDropChance: 1 / 3, powerUpMs: 30000, respawnGraceMs: 3000, roamingEveryMs: 10000 }],
      ["hard", { dodgeChance: 0.5, crateDropChance: 1 / 4, powerUpMs: 20000, respawnGraceMs: 2000, roamingEveryMs: 15000 }],
    ] as const)("%s: %o", (id, expected) => {
      expect(DIFFICULTIES[id]).toMatchObject(expected);
    });

    it("normal keeps the values the game had before, for all but dodging", () => {
      expect(DIFFICULTIES.normal.crateDropChance).toBe(CRATE_DROP_CHANCE);
      expect(DIFFICULTIES.normal.powerUpMs).toBe(POWERUP_MS);
      expect(DIFFICULTIES.normal.respawnGraceMs).toBe(RESPAWN_INVULN_MS);
      expect(DIFFICULTIES.normal.roamingEveryMs).toBe(ROAMING_POWERUP_MS);
    });

    it("each step from easy to hard is harder on every one of them", () => {
      const [easy, normal, hard] = DIFFICULTY_IDS.map((id) => DIFFICULTIES[id]);
      for (const [a, b] of [[easy, normal], [normal, hard]]) {
        expect(b.dodgeChance).toBeGreaterThan(a.dodgeChance);
        expect(b.crateDropChance).toBeLessThan(a.crateDropChance);
        expect(b.powerUpMs).toBeLessThan(a.powerUpMs);
        expect(b.respawnGraceMs).toBeLessThan(a.respawnGraceMs);
        expect(b.roamingEveryMs).toBeGreaterThan(a.roamingEveryMs);
      }
    });

    it("keeps the odds valid probabilities, and the times positive", () => {
      for (const id of DIFFICULTY_IDS) {
        const d = DIFFICULTIES[id];
        expect(d.dodgeChance).toBeGreaterThanOrEqual(0);
        expect(d.dodgeChance).toBeLessThanOrEqual(1);
        expect(d.crateDropChance).toBeGreaterThan(0);
        expect(d.crateDropChance).toBeLessThanOrEqual(1); // a single roll per crate
        expect(d.powerUpMs).toBeGreaterThan(0);
        expect(d.respawnGraceMs).toBeGreaterThan(0);
        expect(d.roamingEveryMs).toBeGreaterThan(0);
      }
    });
  });
  describe("lineup: the spawn order", () => {
    it("deals the types out in turn, slime first, until each count runs out", () => {
      expect(lineup({ slime: 3, imp: 3, ghost: 2 })).toEqual(["slime", "imp", "ghost", "slime", "imp", "ghost", "slime", "imp"]);
      expect(lineup({ slime: 3, imp: 2 })).toEqual(["slime", "imp", "slime", "imp", "slime"]);
      expect(lineup({ slime: 2, imp: 1 })).toEqual(["slime", "imp", "slime"]);
    });

    it("is empty when asked for nothing", () => {
      expect(lineup({})).toEqual([]);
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
