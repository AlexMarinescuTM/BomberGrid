import { act, cleanup, renderHook } from "@testing-library/react";
import { StrictMode, useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BOMB_FUSE_MS,
  DEATH_ANIM_MS,
  EXPLOSION_MS,
  MAX_BOMBS,
  MAX_LIVES,
  PIERCE_BLAST_CRATES,
  PIERCE_BLAST_RANGE,
  PLAYER_MOVE_MS,
  PLAYER_SPAWN,
  RESPAWN_INVULN_MS,
  START_BOMBS,
} from "../src/bomberman.types";
import type { CellType, Enemy } from "../src/bomberman.types";
import * as blast from "../src/blast";
import * as bombPickups from "../src/bombPickups";
import * as enemyAI from "../src/enemyAI";
import * as sfx from "../src/sfx";
import { BOMB_KICK_MS } from "../src/bombKick";
import * as powerUps from "../src/powerUps";
import { POWERUP_KINDS } from "../src/powerUps";
import * as roamingPowerUps from "../src/roamingPowerUps";
import { ROAMING_POWERUP_MS } from "../src/roamingPowerUps";
import { DIFFICULTIES, DIFFICULTY_IDS, GRID_SIZES, STAGES_PER_DIFFICULTY } from "../src/gameSettings";
import { enemyChaseChance, enemyStepMs } from "../src/enemyKinds";
import type { EnemyKind } from "../src/enemyKinds";

// The hook creates its own board via gridGeneration, with random crate
// placement -- unusable for assertions that need a known layout. Mocked so
// every test controls exactly what tiles exist and where enemies start.
// The exit door is mocked too: no door unless a test places one, so a test's
// crates are just crates.
vi.mock("../src/gridGeneration", () => ({
  makeGrid: vi.fn(),
  makeEnemies: vi.fn(),
  chooseDoorTile: vi.fn(() => null),
  nearestEmptyCell: (_grid: unknown, from: unknown) => from,
}));

import { chooseDoorTile, makeEnemies, makeGrid } from "../src/gridGeneration";
import { useBombermanGame } from "../src/useBombermanGame";

// The hook exposes no imperative placeBomb()/stepPlayer() -- it wires its own
// window keydown/keyup listeners internally, exactly as the real page does.
// So driving it means dispatching real key events, not calling a method.
function pressSpace() {
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: " " }));
  });
}

/** A quick tap: down then up, so movement never triggers the held-key auto-repeat. */
function pressKeyTap(key: string) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key }));
    window.dispatchEvent(new KeyboardEvent("keyup", { key }));
  });
}

/**
 * A COLS x ROWS board (13x11, matching the real constants) that is solid wall
 * everywhere except the tiles named in `open`. Keeps every test's floor plan
 * explicit instead of relying on incidental gaps in a real generated board.
 */
function testGrid(open: { x: number; y: number; brick?: boolean }[]): CellType[][] {
  const ROWS = 11;
  const COLS = 13;
  const g: CellType[][] = Array.from({ length: ROWS }, () => Array<CellType>(COLS).fill("wall"));
  for (const o of open) g[o.y][o.x] = o.brick ? "brick" : "empty";
  return g;
}

/** Three enemies, parked far off-board by default so they never interfere. */
function testEnemies(overrides: Partial<Enemy>[] = []): Enemy[] {
  const base = (id: number): Enemy => ({
    id,
    kind: "slime",
    x: -10 - id,
    y: -10 - id,
    state: "alive",
    dyingSince: null,
    facing: null,
    fromX: -10 - id,
    fromY: -10 - id,
    movedAt: 0,
    // the game arms these against the real clock when the round starts
    moveMs: 0,
    nextMoveAt: 0,
  });
  const enemies = [base(0), base(1), base(2)];
  overrides.forEach((o, i) => Object.assign(enemies[i], o));
  return enemies;
}

/**
 * Roughly one 60Hz frame, which is the cadence Vitest's fake timers run
 * requestAnimationFrame at.
 */
const FRAME_MS = 16;

/**
 * Runs the game forward by `ms`, then lets one more frame land.
 *
 * The game samples its deadlines on animation frames rather than on timers of
 * its own (see frameLoop.ts), so anything due at `ms` is acted on by the first
 * frame at or after it -- which, unless the period happens to be a whole number
 * of frames, is a few milliseconds past it. Advancing by exactly one period can
 * therefore stop just short of the frame that does the work, so the extra frame
 * here is what makes "one period has passed" mean "the game has noticed".
 */
function advanceGame(ms: number) {
  act(() => vi.advanceTimersByTime(ms + FRAME_MS));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  vi.mocked(makeGrid).mockReset();
  vi.mocked(makeEnemies).mockReset();
  vi.mocked(chooseDoorTile).mockReset().mockReturnValue(null);
});

afterEach(() => {
  cleanup(); // unmounts, running effect cleanup (removes each test's window listeners)
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("menu-selected settings", () => {
  it("with no settings passed, behaves exactly as the original fixed game", () => {
    const grid = testGrid([{ x: 1, y: 1 }]);
    vi.mocked(makeGrid).mockReturnValue(grid);
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());

    const { result } = renderHook(() => useBombermanGame());
    expect(result.current.lives).toBe(DIFFICULTIES.normal.lives);
    // these test enemies are all Type 1, so they walk at the difficulty's own pace
    expect(result.current.enemies[0].moveMs).toBe(DIFFICULTIES.normal.enemyMoveMs);
    expect(makeGrid).toHaveBeenCalledWith(GRID_SIZES.medium.cols, GRID_SIZES.medium.rows, GRID_SIZES.medium.crateChance, GRID_SIZES.medium.enemies.length);
    expect(makeEnemies).toHaveBeenCalledWith(grid, GRID_SIZES.medium.enemies);
  });

  it("passes the selected grid size to makeGrid, at mount and again on restart", () => {
    const grid = testGrid([{ x: 1, y: 1 }]);
    vi.mocked(makeGrid).mockReturnValue(grid);
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());

    const { result } = renderHook(() =>
      useBombermanGame({ gridSize: "large", difficulty: "normal" })
    );
    expect(makeGrid).toHaveBeenCalledWith(GRID_SIZES.large.cols, GRID_SIZES.large.rows, GRID_SIZES.large.crateChance, GRID_SIZES.large.enemies.length);

    vi.mocked(makeGrid).mockClear();
    act(() => result.current.restart());
    expect(makeGrid).toHaveBeenCalledWith(GRID_SIZES.large.cols, GRID_SIZES.large.rows, GRID_SIZES.large.crateChance, GRID_SIZES.large.enemies.length);
  });

  // The owner's call: the difficulty decides how dangerous the enemies are,
  // not which ones come. Every difficulty gets the board's own lineup.
  it.each(DIFFICULTY_IDS)("spawns the board's lineup on %s too, at mount and on restart", (difficulty) => {
    const grid = testGrid([{ x: 1, y: 1 }]);
    vi.mocked(makeGrid).mockReturnValue(grid);
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());

    const { result } = renderHook(() => useBombermanGame({ gridSize: "medium", difficulty }));
    expect(makeEnemies).toHaveBeenCalledWith(grid, GRID_SIZES.medium.enemies);

    vi.mocked(makeEnemies).mockClear();
    act(() => result.current.restart());
    expect(makeEnemies).toHaveBeenCalledWith(expect.anything(), GRID_SIZES.medium.enemies);
  });

  it("takes the lineup from the grid size, and builds each board with room for all of it", () => {
    // each board its own lineup, and makeGrid told how many enemies to keep
    // spawn pockets clear for, on every stage
    for (const gridSize of ["small", "medium", "large"] as const) {
      const { cols, rows, crateChance, enemies: lineup } = GRID_SIZES[gridSize];
      vi.mocked(makeGrid).mockReset().mockReturnValue(testGrid([{ x: 1, y: 1 }]));
      vi.mocked(makeEnemies).mockReset().mockReturnValue(testEnemies());

      const { result, unmount } = renderHook(() => useBombermanGame({ gridSize, difficulty: "easy" }));
      expect(makeGrid).toHaveBeenLastCalledWith(cols, rows, crateChance, lineup.length);
      expect(makeEnemies).toHaveBeenLastCalledWith(expect.anything(), lineup);

      act(() => result.current.restart());
      expect(makeGrid).toHaveBeenLastCalledWith(cols, rows, crateChance, lineup.length);
      expect(makeEnemies).toHaveBeenLastCalledWith(expect.anything(), lineup);
      unmount();
    }
    // and they really are different lineups
    const counts = (["small", "medium", "large"] as const).map((s) => GRID_SIZES[s].enemies.length);
    expect(new Set(counts).size).toBe(3);
  });

  it("starts (and restarts) with the selected difficulty's life total", () => {
    const grid = testGrid([{ x: 1, y: 1 }]);
    vi.mocked(makeGrid).mockReturnValue(grid);
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());

    // Hard, because it is the difficulty whose life total differs from the
    // default (normal): easy and normal both start with 3, so starting on
    // either would pass even if the setting were ignored.
    expect(DIFFICULTIES.hard.lives).not.toBe(DIFFICULTIES.normal.lives);
    const { result } = renderHook(() =>
      useBombermanGame({ gridSize: "medium", difficulty: "hard" })
    );
    expect(result.current.lives).toBe(DIFFICULTIES.hard.lives);

    act(() => result.current.restart());
    expect(result.current.lives).toBe(DIFFICULTIES.hard.lives);
  });

  it("arms every enemy's step clock from the selected difficulty's pace, at mount and on restart", () => {
    const grid = testGrid([{ x: 1, y: 1 }]);
    vi.mocked(makeGrid).mockReturnValue(grid);
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());

    const { result } = renderHook(() =>
      useBombermanGame({ gridSize: "medium", difficulty: "hard" })
    );
    // Type 1 test enemies: a step takes the difficulty's step time, and the
    // first one is due a whole step after the round starts (the clock is at 0)
    const pace = DIFFICULTIES.hard.enemyMoveMs;
    for (const en of result.current.enemies) {
      expect(en.moveMs).toBe(pace);
      expect(en.nextMoveAt).toBe(pace);
    }

    act(() => vi.advanceTimersByTime(5000));
    act(() => result.current.restart());
    for (const en of result.current.enemies) expect(en.nextMoveAt).toBe(Date.now() + pace);
  });

  it("actually moves enemies on the selected difficulty's cadence, not the fixed original one", () => {
    // Hard's enemy tick (380ms) is faster than the original fixed 500ms one --
    // advancing by exactly 500ms should already have produced a move.
    const grid = testGrid([{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }]);
    vi.mocked(makeGrid).mockReturnValue(grid);
    vi.mocked(makeEnemies).mockReturnValue(testEnemies([{ x: 3, y: 1, fromX: 3, fromY: 1 }]));

    const { result } = renderHook(() =>
      useBombermanGame({ gridSize: "medium", difficulty: "hard" })
    );
    const start = { x: result.current.enemies[0].x, y: result.current.enemies[0].y };
    advanceGame(DIFFICULTIES.hard.enemyMoveMs);
    const moved = result.current.enemies[0];
    expect(moved.x === start.x && moved.y === start.y).toBe(false);
  });
});

describe("bomb -> fuse -> detonation", () => {
  it("clears exactly the one crate in range and reports one explosion", () => {
    // spawn (1,1) with one crate one tile to the right; every other neighbour is wall
    const grid = testGrid([{ x: 1, y: 1 }, { x: 2, y: 1, brick: true }]);
    vi.mocked(makeGrid).mockReturnValue(grid);
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());

    const { result } = renderHook(() => useBombermanGame());

    pressSpace();
    expect(result.current.bombs).toHaveLength(1);

    act(() => {
      // past the fuse, the ripple delay to reach the one crate (65ms), and the
      // full EXPLOSION_MS the visual then lingers for
      vi.advanceTimersByTime(BOMB_FUSE_MS + 700);
    });

    expect(result.current.bombs).toHaveLength(0); // consumed
    expect(result.current.grid[1][2]).toBe("empty"); // crate cleared
    expect(result.current.explosions).toHaveLength(0); // already cleaned up by EXPLOSION_MS
  });

  it("shows the explosion while it is live, before it clears", () => {
    const grid = testGrid([{ x: 1, y: 1 }]);
    vi.mocked(makeGrid).mockReturnValue(grid);
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());

    const { result } = renderHook(() => useBombermanGame());
    pressSpace();
    advanceGame(BOMB_FUSE_MS + 100);

    expect(result.current.explosions).toHaveLength(1);
    expect(result.current.explosions[0].cells.some((c) => c.x === 1 && c.y === 1)).toBe(true);
  });

  it("under StrictMode, still detonates exactly once per bomb", () => {
    const grid = testGrid([{ x: 1, y: 1 }, { x: 2, y: 1, brick: true }]);
    vi.mocked(makeGrid).mockReturnValue(grid);
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    // An enemy that saw the bomb laid works out its blast too, to keep clear
    // of it, which would add to the count below. Nobody sees this one.
    vi.spyOn(enemyAI, "rollNoticers").mockReturnValue([]);

    const computeBlastSpy = vi.spyOn(blast, "computeBlast");

    const { result } = renderHook(() => useBombermanGame(), {
      wrapper: ({ children }) => <StrictMode>{children}</StrictMode>,
    });

    pressSpace();
    advanceGame(BOMB_FUSE_MS + 200);

    // StrictMode double-invokes updater functions to surface impurity; if
    // detonate() were ever called from inside one (the historical bug), this
    // count would double.
    expect(computeBlastSpy).toHaveBeenCalledTimes(1);
    expect(result.current.grid[1][2]).toBe("empty"); // still cleared exactly once
  });
});

describe("respawn invulnerability", () => {
  /**
   * Spawn (1,1) with an enemy sitting right on it, so the moment the player
   * reappears it is already in contact -- exactly the case the grace period
   * exists for. The corridor runs east so the enemy has somewhere to be, and
   * chooseEnemyMove is pinned so it stays put rather than wandering off and
   * making the test about luck.
   */
  function setUpDeathBySharedTile() {
    const grid = testGrid([{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }]);
    vi.mocked(makeGrid).mockReturnValue(grid);
    vi.mocked(makeEnemies).mockReturnValue(testEnemies([{ x: 1, y: 1, fromX: 1, fromY: 1 }]));
    vi.spyOn(enemyAI, "chooseEnemyMove").mockReturnValue(null);
  }

  it("survives the respawn frame with an enemy standing on spawn", () => {
    setUpDeathBySharedTile();
    const { result } = renderHook(() => useBombermanGame());
    const startingLives = result.current.lives;

    // the enemy is already on the player's tile, so the first contact check kills
    advanceGame(FRAME_MS);
    expect(result.current.lives).toBe(startingLives - 1);

    // through the death animation and back onto a tile the enemy still occupies
    advanceGame(DEATH_ANIM_MS + 100);
    expect(result.current.playerDeath).toBeNull(); // respawned
    expect(result.current.invulnerable).toBe(true);

    // without the grace period this is an instant second death
    advanceGame(500);
    expect(result.current.lives).toBe(startingLives - 1); // still only the one
    expect(result.current.status).toBe("playing");
  });

  it("lapses after the grace period, and the next contact lands", () => {
    setUpDeathBySharedTile();
    const { result } = renderHook(() => useBombermanGame());

    advanceGame(FRAME_MS); // first death
    advanceGame(DEATH_ANIM_MS + 100); // respawn, grace begins
    const livesAfterFirst = result.current.lives;
    expect(result.current.invulnerable).toBe(true);

    // sit still on the enemy for the whole grace period plus a moment
    advanceGame(RESPAWN_INVULN_MS + 100);
    expect(result.current.invulnerable).toBe(false);
    expect(result.current.lives).toBeLessThan(livesAfterFirst); // it can hurt again
  });

  it("shrugs off a blast during the grace period too, not just enemies", () => {
    setUpDeathBySharedTile();
    const { result } = renderHook(() => useBombermanGame());
    advanceGame(FRAME_MS); // killed by the enemy standing on spawn
    advanceGame(DEATH_ANIM_MS + 100); // respawned, grace begins
    const lives = result.current.lives;
    expect(result.current.invulnerable).toBe(true);

    pressSpace(); // a bomb at the player's own feet
    advanceGame(BOMB_FUSE_MS + 200); // it goes off well inside the grace
    // the blast did cover spawn -- it caught the enemy standing there
    expect(result.current.enemies[0].state).toBe("dying");
    // but not the player
    expect(result.current.playerDeath).toBeNull();
    expect(result.current.lives).toBe(lives);
  });

  // 4s on easy, 3s on normal, 2s on hard. The checks sit well inside the
  // second either side, so a difficulty using another's grace fails.
  it.each(DIFFICULTY_IDS)("lasts %s's own respawn grace", (difficulty) => {
    setUpDeathBySharedTile();
    const { result } = renderHook(() => useBombermanGame({ gridSize: "medium", difficulty }));
    const grace = DIFFICULTIES[difficulty].respawnGraceMs;
    advanceGame(FRAME_MS); // killed by the enemy standing on spawn
    advanceGame(DEATH_ANIM_MS + 100); // respawned a moment ago: grace begins
    expect(result.current.invulnerable).toBe(true);

    advanceGame(grace - 400);
    expect(result.current.invulnerable).toBe(true);
    advanceGame(400);
    expect(result.current.invulnerable).toBe(false);
  });

  it("does not burn through the grace period while the game is paused", () => {
    setUpDeathBySharedTile();
    const { result } = renderHook(() => useBombermanGame());
    advanceGame(FRAME_MS);
    advanceGame(DEATH_ANIM_MS + 100);
    const lives = result.current.lives;
    expect(result.current.invulnerable).toBe(true);

    act(() => result.current.setPaused(true));
    act(() => vi.advanceTimersByTime(RESPAWN_INVULN_MS * 3)); // far longer than the grace
    act(() => result.current.setPaused(false));

    // the grace had its full length left when we paused, so it still does now
    expect(result.current.invulnerable).toBe(true);
    advanceGame(500);
    expect(result.current.lives).toBe(lives);
  });

  it("a fresh round does not start mid-grace", () => {
    setUpDeathBySharedTile();
    const { result } = renderHook(() => useBombermanGame());
    advanceGame(FRAME_MS);
    advanceGame(DEATH_ANIM_MS + 100);
    expect(result.current.invulnerable).toBe(true);

    act(() => result.current.restart());
    expect(result.current.invulnerable).toBe(false);
  });
});

describe("a crate breaking: splinters and embers", () => {
  // a crate east of spawn, a spur south to retreat down, and nothing else
  const shapesAfterBlast = (withCrate: boolean) => {
    vi.mocked(makeGrid).mockReturnValue(
      testGrid([{ x: 1, y: 1 }, { x: 2, y: 1, brick: withCrate }, { x: 1, y: 2 }, { x: 1, y: 3 }])
    );
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    const { result } = renderHook(() => useBombermanGame());
    pressSpace();
    pressKeyTap("ArrowDown");
    pressKeyTap("ArrowDown");
    advanceGame(BOMB_FUSE_MS + 50); // just gone off: everything it threw is still in the air
    return result.current.particles.map((p) => p.shape);
  };

  it("a crate in the blast throws off splinters and embers", () => {
    const shapes = shapesAfterBlast(true);
    expect(shapes.filter((s) => s === "splinter").length).toBeGreaterThanOrEqual(5);
    expect(shapes.filter((s) => s === "cinder").length).toBeGreaterThanOrEqual(4);
  });

  it("a blast over bare floor throws neither -- they belong to the crate", () => {
    const shapes = shapesAfterBlast(false);
    expect(shapes).not.toContain("splinter");
    expect(shapes).not.toContain("cinder");
    expect(shapes.length).toBeGreaterThan(0); // the blast's own fire and smoke are still there
  });
});

describe("collecting a bomb pickup", () => {
  it("is audible, and raises bomb capacity by one", () => {
    const playSfx = vi.spyOn(sfx, "playSfx");
    // A crate east of spawn to blow open, and a spur south to retreat down --
    // a bomb's own tile is in its own blast, so the player needs two tiles of
    // clearance to survive it.
    const grid = testGrid([
      { x: 1, y: 1 }, { x: 2, y: 1, brick: true },
      { x: 1, y: 2 }, { x: 1, y: 3 },
    ]);
    vi.mocked(makeGrid).mockReturnValue(grid);
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    // force that crate to yield a bomb pickup -- chooseCrateDrops is covered for
    // real in drops.test.ts; here only the collection path matters
    vi.spyOn(bombPickups, "chooseCrateDrops").mockReturnValue([{ x: 2, y: 1, kind: "bomb" }]);

    const { result } = renderHook(() => useBombermanGame());
    pressSpace(); // bomb at (1,1)
    pressKeyTap("ArrowDown"); // (1,2) -- still in the blast
    pressKeyTap("ArrowDown"); // (1,3) -- clear of it
    expect(result.current.bombCapacity).toBe(START_BOMBS);

    advanceGame(BOMB_FUSE_MS + 300); // detonation lays the pickup on (2,1)
    expect(result.current.pickups).toHaveLength(1);

    playSfx.mockClear();
    pressKeyTap("ArrowUp"); // (1,2)
    pressKeyTap("ArrowUp"); // (1,1)
    pressKeyTap("ArrowRight"); // (2,1) -- onto the pickup

    expect(result.current.pickups).toHaveLength(0); // consumed
    expect(result.current.bombCapacity).toBe(START_BOMBS + 1); // one more bomb out at once
    expect(playSfx).toHaveBeenCalledWith("pickup"); // the bug: this used to be silent
  });
});

describe("bomb capacity", () => {
  // Spawn (1,1) with an open tile east and a spur south to shelter in. A bomb's
  // own tile is in its blast, so surviving one takes two steps of clearance.
  const capacityGrid = () =>
    testGrid([{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }, { x: 1, y: 3 }]);

  /** From (1,1): bomb, shelter, let it go off, then collect the pickup on (2,1) and walk back. */
  function earnBombPickup() {
    pressSpace();
    pressKeyTap("ArrowDown");
    pressKeyTap("ArrowDown");
    advanceGame(BOMB_FUSE_MS + EXPLOSION_MS + 100);
    pressKeyTap("ArrowUp");
    pressKeyTap("ArrowUp");
    pressKeyTap("ArrowRight"); // onto the pickup
    pressKeyTap("ArrowLeft"); // back to (1,1)
  }

  function setUp() {
    vi.mocked(makeGrid).mockReturnValue(capacityGrid());
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    // every blast lays a bomb pickup on (2,1); the real roll is covered in drops.test.ts
    return vi.spyOn(bombPickups, "chooseCrateDrops").mockReturnValue([{ x: 2, y: 1, kind: "bomb" }]);
  }

  it("starts at one: a second bomb cannot go down while the first is ticking", () => {
    setUp();
    const { result } = renderHook(() => useBombermanGame());
    expect(result.current.bombCapacity).toBe(START_BOMBS);
    expect(START_BOMBS).toBe(1);

    pressSpace();
    pressKeyTap("ArrowDown");
    pressSpace(); // a fresh tile, so only the capacity can be what refuses this
    expect(result.current.bombs).toHaveLength(1);
  });

  it("is never spent: a bomb gives its slot back when it goes off", () => {
    // Its own, deeper spur: this test runs long enough for a roaming power-up
    // to spawn and be walked over, and a BLAST one reaches two tiles -- so
    // shelter three down, out of reach of any bomb this player can lay.
    vi.mocked(makeGrid).mockReturnValue(
      testGrid([{ x: 1, y: 1 }, { x: 1, y: 2 }, { x: 1, y: 3 }, { x: 1, y: 4 }])
    );
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    const { result } = renderHook(() => useBombermanGame());

    // more rounds than there were ever bombs in the old ammo model
    for (let i = 0; i < MAX_BOMBS + 2; i++) {
      pressSpace();
      expect(result.current.bombs).toHaveLength(1);
      for (let step = 0; step < 3; step++) pressKeyTap("ArrowDown");
      advanceGame(BOMB_FUSE_MS + EXPLOSION_MS + 100);
      expect(result.current.bombs).toHaveLength(0);
      for (let step = 0; step < 3; step++) pressKeyTap("ArrowUp");
    }
    expect(result.current.playerDeath).toBeNull(); // every bomb was dodged, none hit
    expect(result.current.bombCapacity).toBe(START_BOMBS); // nothing was collected to raise it
  });

  it("a bomb pickup lets one more be out at once", () => {
    setUp();
    const { result } = renderHook(() => useBombermanGame());
    earnBombPickup();
    expect(result.current.bombCapacity).toBe(START_BOMBS + 1);

    pressSpace(); // (1,1)
    pressKeyTap("ArrowDown");
    pressSpace(); // (1,2)
    expect(result.current.bombs).toHaveLength(2);
    pressKeyTap("ArrowDown");
    pressSpace(); // (1,3): a fresh tile, so only the capacity can be what refuses this
    expect(result.current.bombs).toHaveLength(2);
  });

  it("stops at MAX_BOMBS, and crates stop rolling pickups once it is reached", () => {
    const chooseCrateDrops = setUp();
    const { result } = renderHook(() => useBombermanGame());

    for (let i = START_BOMBS; i < MAX_BOMBS; i++) earnBombPickup();
    expect(result.current.bombCapacity).toBe(MAX_BOMBS);
    // each blast went off with the board clear of pickups, so it was allowed
    // exactly the slots left below the cap at the time: 4, 3, 2, 1
    const expected = Array.from(
      { length: MAX_BOMBS - START_BOMBS },
      (_, i) => MAX_BOMBS - START_BOMBS - i
    );
    expect(chooseCrateDrops.mock.calls.map(([arg]) => arg.bombPickupBudget)).toEqual(expected);

    earnBombPickup(); // one more pickup collected at the cap
    expect(result.current.bombCapacity).toBe(MAX_BOMBS);
    expect(chooseCrateDrops.mock.lastCall?.[0].bombPickupBudget).toBe(0);
  });

  it("counts bomb pickups already lying on the board against what crates may drop", () => {
    // (3,1) is two tiles from spawn, out of a bomb's reach there, so a pickup
    // left on it survives the next blast
    vi.mocked(makeGrid).mockReturnValue(
      testGrid([{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }, { x: 1, y: 2 }, { x: 1, y: 3 }])
    );
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    const chooseCrateDrops = vi
      .spyOn(bombPickups, "chooseCrateDrops")
      .mockReturnValue([{ x: 3, y: 1, kind: "bomb" }]);
    const { result } = renderHook(() => useBombermanGame());

    /** From (1,1): bomb, shelter down the spur, let it go off, come back up. */
    function bombAndShelter() {
      pressSpace();
      pressKeyTap("ArrowDown");
      pressKeyTap("ArrowDown");
      advanceGame(BOMB_FUSE_MS + EXPLOSION_MS + 100);
      pressKeyTap("ArrowUp");
      pressKeyTap("ArrowUp");
    }

    bombAndShelter(); // lays a pickup on (3,1), which is left where it is
    expect(result.current.pickups).toHaveLength(1);
    bombAndShelter();

    const budgets = chooseCrateDrops.mock.calls.map(([arg]) => arg.bombPickupBudget);
    const slotsLeft = MAX_BOMBS - START_BOMBS;
    expect(budgets).toEqual([slotsLeft, slotsLeft - 1]); // the waiting pickup takes one
  });

  it("is kept through a death, and only a restart resets it", () => {
    setUp();
    const { result } = renderHook(() => useBombermanGame());
    earnBombPickup();
    expect(result.current.bombCapacity).toBe(START_BOMBS + 1);

    pressSpace(); // and stand on it
    advanceGame(BOMB_FUSE_MS + 100);
    expect(result.current.playerDeath).not.toBeNull();
    advanceGame(DEATH_ANIM_MS);
    expect(result.current.playerDeath).toBeNull(); // respawned
    expect(result.current.bombCapacity).toBe(START_BOMBS + 1);

    act(() => result.current.restart());
    expect(result.current.bombCapacity).toBe(START_BOMBS);
  });
});

describe("collecting a bomb pickup, with something landing before the next render", () => {
  // These bugs only exist in a narrow gap: the pickup effect has run, but the
  // component has not re-rendered yet. A bomb going off, or Space pressed, in
  // that gap sees the game's internal lists exactly as the effect left them.
  //
  // To land something in that gap, the game hook is wrapped with one more
  // effect of the test's own. React runs a component's effects in the order
  // they are declared, so it runs after every effect of the game's -- the
  // pickup effect included -- and before the re-render that effect asked for.
  const late: { run: (() => void) | null } = { run: null };
  function useGameWithLateEffect() {
    const game = useBombermanGame();
    useEffect(() => {
      const run = late.run;
      late.run = null;
      run?.();
    });
    return game;
  }

  beforeEach(() => {
    late.run = null;
  });

  /**
   * Gets a bomb pickup onto (4,1), lays a second bomb on spawn, and walks to
   * (3,1): beside the pickup, and two tiles from the bomb, out of its reach.
   * Returns when that second bomb was laid, so a test can time its fuse.
   */
  function standBesideAPickup() {
    vi.mocked(makeGrid).mockReturnValue(
      testGrid([
        { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }, { x: 4, y: 1 },
        { x: 1, y: 2 }, { x: 1, y: 3 },
      ])
    );
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    // the first blast lays the pickup, the second lays nothing
    vi.spyOn(bombPickups, "chooseCrateDrops")
      .mockReturnValueOnce([{ x: 4, y: 1, kind: "bomb" }])
      .mockReturnValue([]);
    const hook = renderHook(() => useGameWithLateEffect());

    pressSpace(); // first bomb on (1,1)
    pressKeyTap("ArrowDown");
    pressKeyTap("ArrowDown"); // (1,3), clear of it
    advanceGame(BOMB_FUSE_MS + EXPLOSION_MS + 100); // it goes off; the pickup lands
    pressKeyTap("ArrowUp");
    pressKeyTap("ArrowUp"); // back on (1,1)
    pressSpace(); // second bomb, filling the only slot
    const laidAt = Date.now();
    pressKeyTap("ArrowRight");
    pressKeyTap("ArrowRight"); // (3,1)

    expect(hook.result.current.pickups).toEqual([expect.objectContaining({ x: 4, y: 1 })]);
    expect(hook.result.current.bombs).toHaveLength(1);
    expect(hook.result.current.bombCapacity).toBe(START_BOMBS);
    return { ...hook, laidAt };
  }

  it("a bomb going off right after the pickup is collected does not put it back", () => {
    const playSfx = vi.spyOn(sfx, "playSfx");
    const { result, laidAt } = standBesideAPickup();
    // to a millisecond short of the second bomb's fuse running out
    act(() => vi.advanceTimersByTime(laidAt + BOMB_FUSE_MS - 1 - Date.now()));
    expect(result.current.bombs).toHaveLength(1); // not gone off yet
    playSfx.mockClear();

    // the next frame -- the one that sets it off -- lands in the gap
    late.run = () => vi.advanceTimersByTime(FRAME_MS);
    pressKeyTap("ArrowRight"); // onto the pickup

    expect(result.current.bombs).toHaveLength(0); // it really did go off in the gap
    expect(result.current.pickups).toHaveLength(0); // and the pickup stayed collected
    expect(result.current.bombCapacity).toBe(START_BOMBS + 1); // one pickup, one slot
    expect(playSfx.mock.calls.filter(([cue]) => cue === "pickup")).toHaveLength(1);
  });

  it("the slot a pickup earns can be used at once, even before the next render", () => {
    const { result } = standBesideAPickup();

    // Space pressed in the gap, right after the pickup is collected
    late.run = () => window.dispatchEvent(new KeyboardEvent("keydown", { key: " " }));
    pressKeyTap("ArrowRight"); // onto the pickup

    expect(result.current.bombCapacity).toBe(START_BOMBS + 1);
    expect(result.current.bombs).toHaveLength(2); // the new slot took it
  });
});

describe("enemy types", () => {
  const pace = DIFFICULTIES.normal.enemyMoveMs; // Type 1's step time on the default difficulty
  const at = (kind: EnemyKind, x: number, y: number): Partial<Enemy> => ({ kind, x, y, fromX: x, fromY: y });

  /** Runs the game forward to an absolute time on the (fake) clock, plus one frame. */
  const advanceTo = (t: number) => advanceGame(Math.max(0, t - Date.now()));

  it("each type walks at its own pace: Type 2 10% faster than Type 1, Type 3 20%", () => {
    // three long corridors, one enemy in each, pacing back and forth
    const open: { x: number; y: number }[] = [{ x: 1, y: 1 }];
    for (const y of [3, 5, 7]) for (let x = 1; x <= 11; x++) open.push({ x, y });
    vi.mocked(makeGrid).mockReturnValue(testGrid(open));
    vi.mocked(makeEnemies).mockReturnValue(
      testEnemies([at("slime", 1, 3), at("imp", 1, 5), at("ghost", 1, 7)])
    );
    const steps: Record<number, number> = { 3: 0, 5: 0, 7: 0 };
    vi.spyOn(enemyAI, "chooseEnemyMove").mockImplementation(({ pos, isOpen }) => {
      steps[pos.y] += 1;
      return isOpen(pos.x + 1, pos.y) ? { dx: 1, dy: 0 } : { dx: -1, dy: 0 };
    });

    const { result } = renderHook(() => useBombermanGame());
    advanceTo(pace * 11); // eleven Type 1 steps' worth

    expect(steps[3]).toBe(11); // Type 1: one step every 620ms
    expect(steps[5]).toBe(Math.floor((pace * 11) / Math.round(pace / 1.1))); // 12
    expect(steps[7]).toBe(Math.floor((pace * 11) / Math.round(pace / 1.2))); // 13
    const [slime, imp, ghost] = result.current.enemies;
    expect(slime.moveMs).toBe(enemyStepMs("slime", pace, false));
    expect(imp.moveMs).toBe(enemyStepMs("imp", pace, false));
    expect(ghost.moveMs).toBe(enemyStepMs("ghost", pace, false));
  });

  it("a ghost passes through a crate -- slower going in and coming out, full speed once clear", () => {
    // a corridor with a crate in it at (3,3); the ghost starts just before it
    vi.mocked(makeGrid).mockReturnValue(
      testGrid([
        { x: 1, y: 1 },
        { x: 1, y: 3 }, { x: 2, y: 3 }, { x: 3, y: 3, brick: true }, { x: 4, y: 3 }, { x: 5, y: 3 }, { x: 6, y: 3 },
      ])
    );
    vi.mocked(makeEnemies).mockReturnValue(testEnemies([at("ghost", 2, 3)]));
    vi.spyOn(enemyAI, "chooseEnemyMove").mockImplementation(({ pos, isOpen }) =>
      isOpen(pos.x + 1, pos.y) ? { dx: 1, dy: 0 } : { dx: -1, dy: 0 }
    );
    const fast = enemyStepMs("ghost", pace, false); // 517
    const slow = enemyStepMs("ghost", pace, true); // 775, 20% slower than Type 1
    expect(slow).toBeGreaterThan(pace);

    const { result } = renderHook(() => useBombermanGame());
    const ghost = () => result.current.enemies[0];

    advanceTo(fast); // its first step: into the crate
    expect(ghost()).toMatchObject({ x: 3, y: 3, moveMs: slow });
    expect(result.current.grid[3][3]).toBe("brick"); // passing through leaves the crate standing

    advanceTo(fast + slow - 50); // still working its way through
    expect(ghost()).toMatchObject({ x: 3, y: 3 });

    advanceTo(fast + slow); // out the other side -- still slowed, it is clearing the crate
    expect(ghost()).toMatchObject({ x: 4, y: 3, moveMs: slow });

    advanceTo(fast + slow * 2); // clear of it: open floor to open floor, back to full speed
    expect(ghost()).toMatchObject({ x: 5, y: 3, moveMs: fast });
  });

  /** One enemy of each type, each with a crate right beside it, and the AI's inputs recorded. */
  function eachTypeBesideACrate() {
    vi.mocked(makeGrid).mockReturnValue(
      testGrid([
        { x: 1, y: 1 },
        { x: 2, y: 3 }, { x: 3, y: 3, brick: true },
        { x: 2, y: 5 }, { x: 3, y: 5, brick: true },
        { x: 2, y: 7 }, { x: 3, y: 7, brick: true },
      ])
    );
    vi.mocked(makeEnemies).mockReturnValue(
      testEnemies([at("slime", 2, 3), at("imp", 2, 5), at("ghost", 2, 7)])
    );
    const seen: Record<number, Parameters<typeof enemyAI.chooseEnemyMove>[0]> = {};
    vi.spyOn(enemyAI, "chooseEnemyMove").mockImplementation((args) => {
      seen[args.pos.y] = args;
      return null; // stay put: only the inputs matter here
    });
    renderHook(() => useBombermanGame());
    advanceTo(pace); // long enough for every type to have taken a turn
    return { slime: seen[3], imp: seen[5], ghost: seen[7] };
  }

  it("only the ghost may step into a crate", () => {
    const { slime, imp, ghost } = eachTypeBesideACrate();
    expect(slime.isOpen(3, 3)).toBe(false);
    expect(imp.isOpen(3, 5)).toBe(false);
    expect(ghost.isOpen(3, 7)).toBe(true);
  });

  it("each type hunts at its own rate: Type 2 five points more often than Type 1, Type 3 ten", () => {
    const { slime, imp, ghost } = eachTypeBesideACrate();
    const base = DIFFICULTIES.normal.chaseChance;
    expect(slime.chaseChance).toBeCloseTo(base, 9);
    expect(imp.chaseChance).toBeCloseTo(enemyChaseChance("imp", base), 9);
    expect(ghost.chaseChance).toBeCloseTo(enemyChaseChance("ghost", base), 9);
    expect(imp.chaseChance! - slime.chaseChance!).toBeCloseTo(0.05, 9);
    expect(ghost.chaseChance! - slime.chaseChance!).toBeCloseTo(0.1, 9);
  });

  it("a ghost inside a crate dies when the crate is blown up", () => {
    // the ghost is in the crate at (3,1); the player bombs it from (2,1) and
    // shelters at (1,2), out of the blast
    vi.mocked(makeGrid).mockReturnValue(
      testGrid([{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1, brick: true }, { x: 1, y: 2 }, { x: 1, y: 3 }])
    );
    vi.mocked(makeEnemies).mockReturnValue(testEnemies([at("ghost", 3, 1)]));
    vi.spyOn(enemyAI, "chooseEnemyMove").mockReturnValue(null); // it stays in the crate

    const { result } = renderHook(() => useBombermanGame());
    pressKeyTap("ArrowRight"); // (2,1)
    pressSpace();
    pressKeyTap("ArrowLeft"); // (1,1)
    pressKeyTap("ArrowDown"); // (1,2), clear of the blast
    advanceGame(BOMB_FUSE_MS + 200);

    expect(result.current.grid[1][3]).toBe("empty"); // the crate is gone...
    expect(result.current.enemies[0].state).toBe("dying"); // ...and the ghost with it
    expect(result.current.playerDeath).toBeNull();
  });
});

describe("the heart drop", () => {
  /**
   * Player at (1,1) with an escape route south, and an enemy sealed into
   * (2,1): its only open neighbour is the tile the bomb goes on, so it cannot
   * step out of the blast and the kill is deterministic rather than a race
   * against its own AI.
   */
  const killGrid = () =>
    testGrid([{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }, { x: 1, y: 3 }]);

  /** Bombs the enemy at (2,1), retreats out of range, and waits out both animations. */
  function bombTheEnemy() {
    pressSpace(); // bomb on (1,1)
    pressKeyTap("ArrowDown"); // (1,2) -- still in the blast
    pressKeyTap("ArrowDown"); // (1,3) -- two tiles out, clear of it
    advanceGame(BOMB_FUSE_MS + 200); // detonation; the enemy starts burning
    advanceGame(DEATH_ANIM_MS + 100); // the sweeper retires it and rolls its drop
  }

  it("drops a heart off a kill while the player is short of lives", () => {
    vi.mocked(makeGrid).mockReturnValue(killGrid());
    vi.mocked(makeEnemies).mockReturnValue(testEnemies([{ x: 2, y: 1, fromX: 2, fromY: 1 }]));
    // hard starts at 2 lives, already under the cap, so the gate is open
    vi.spyOn(Math, "random").mockReturnValue(0); // every roll lands

    const { result } = renderHook(() =>
      useBombermanGame({ gridSize: "medium", difficulty: "hard" })
    );
    expect(result.current.lives).toBeLessThan(MAX_LIVES);

    bombTheEnemy();

    const heart = result.current.powerUpDrops.find((d) => d.kind === "heart");
    expect(heart).toBeDefined();
    expect(heart).toMatchObject({ x: 2, y: 1 }); // right where the enemy fell
  });

  // The gate that makes the whole feature make sense: at full health a heart
  // isn't a rarer drop, it is not in the pool at all.
  it("drops something other than a heart when the player is at full lives", () => {
    vi.mocked(makeGrid).mockReturnValue(killGrid());
    vi.mocked(makeEnemies).mockReturnValue(testEnemies([{ x: 2, y: 1, fromX: 2, fromY: 1 }]));
    vi.spyOn(Math, "random").mockReturnValue(0); // would land a heart, if one were eligible

    // normal starts at exactly MAX_LIVES
    const { result } = renderHook(() => useBombermanGame());
    expect(result.current.lives).toBe(MAX_LIVES);

    bombTheEnemy();

    expect(result.current.powerUpDrops.some((d) => d.kind === "heart")).toBe(false);
    // and the ordinary roll still happened in its place
    expect(result.current.powerUpDrops.length).toBeGreaterThan(0);
  });

  // Not heart-specific, but this is the deterministic kill. Every kill drops
  // something now -- including on the roll that, under the old one-in-three
  // chance, was the surest miss.
  it("a killed enemy always leaves a drop, even on the unluckiest roll", () => {
    vi.mocked(makeGrid).mockReturnValue(killGrid());
    vi.mocked(makeEnemies).mockReturnValue(testEnemies([{ x: 2, y: 1, fromX: 2, fromY: 1 }]));
    vi.spyOn(Math, "random").mockReturnValue(0.999);

    const { result } = renderHook(() => useBombermanGame()); // full lives: no heart in play
    bombTheEnemy();

    expect(result.current.enemies.find((e) => e.x === 2 && e.y === 1)?.state).toBe("dead");
    const drop = result.current.powerUpDrops.find((d) => d.x === 2 && d.y === 1);
    expect(drop).toBeDefined();
    expect(POWERUP_KINDS).toContain(drop!.kind);
  });

  it("hands a life back when walked over, and is consumed doing it", () => {
    vi.mocked(makeGrid).mockReturnValue(killGrid());
    vi.mocked(makeEnemies).mockReturnValue(testEnemies([{ x: 2, y: 1, fromX: 2, fromY: 1 }]));
    vi.spyOn(Math, "random").mockReturnValue(0);

    const { result } = renderHook(() =>
      useBombermanGame({ gridSize: "medium", difficulty: "hard" })
    );
    const before = result.current.lives;
    bombTheEnemy();
    expect(result.current.powerUpDrops.some((d) => d.kind === "heart")).toBe(true);

    // walk back up from (1,3) to the heart on (2,1)
    pressKeyTap("ArrowUp"); // (1,2)
    pressKeyTap("ArrowUp"); // (1,1)
    pressKeyTap("ArrowRight"); // (2,1) -- onto the heart

    expect(result.current.lives).toBe(before + 1);
    expect(result.current.powerUpDrops.some((d) => d.kind === "heart")).toBe(false);
    // it is spent on contact, never held as a timed effect
    expect(result.current.activePowerUps.some((a) => a.kind === "heart")).toBe(false);
  });

  it("never takes the player above the cap", () => {
    vi.mocked(makeGrid).mockReturnValue(killGrid());
    vi.mocked(makeEnemies).mockReturnValue(testEnemies([{ x: 2, y: 1, fromX: 2, fromY: 1 }]));
    vi.spyOn(Math, "random").mockReturnValue(0);

    const { result } = renderHook(() =>
      useBombermanGame({ gridSize: "medium", difficulty: "hard" })
    );
    bombTheEnemy();
    pressKeyTap("ArrowUp");
    pressKeyTap("ArrowUp");
    pressKeyTap("ArrowRight");

    expect(result.current.lives).toBeLessThanOrEqual(MAX_LIVES);
  });
});

describe("a kill's drop never stacks on another item", () => {
  const dropsAt = (drops: { x: number; y: number }[], x: number, y: number) =>
    drops.filter((d) => d.x === x && d.y === y);

  it("two enemies killed on one tile both drop: one where they fell, one beside it", () => {
    // Both sealed into (2,1), whose only open neighbour is where the bomb goes,
    // so one blast takes them together -- enemy movement does not keep enemies
    // off each other's tiles, so this happens in real play. (1,1), on the left,
    // is the only free tile beside it once the bomb has gone off.
    vi.mocked(makeGrid).mockReturnValue(
      testGrid([{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }, { x: 1, y: 3 }])
    );
    vi.mocked(makeEnemies).mockReturnValue(
      testEnemies([
        { x: 2, y: 1, fromX: 2, fromY: 1 },
        { x: 2, y: 1, fromX: 2, fromY: 1 },
      ])
    );
    const { result } = renderHook(() => useBombermanGame());

    pressSpace(); // bomb on (1,1)
    pressKeyTap("ArrowDown");
    pressKeyTap("ArrowDown"); // (1,3), clear of it
    advanceGame(BOMB_FUSE_MS + 200);
    expect(result.current.enemies.filter((e) => e.state === "dying")).toHaveLength(2);

    advanceGame(DEATH_ANIM_MS + 100);
    expect(result.current.enemies.filter((e) => e.state === "dead")).toHaveLength(2);
    expect(result.current.powerUpDrops).toHaveLength(2);
    expect(dropsAt(result.current.powerUpDrops, 2, 1)).toHaveLength(1);
    expect(dropsAt(result.current.powerUpDrops, 1, 1)).toHaveLength(1);
  });

  it("an enemy that finishes dying where a drop already lies drops beside it, not on top", () => {
    // Two enemies burning on (3,1), the second a second behind the first -- as
    // when one walks onto the drop the other left and is killed there.
    vi.mocked(makeGrid).mockReturnValue(
      testGrid([{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }])
    );
    vi.mocked(makeEnemies).mockReturnValue(
      testEnemies([
        { x: 3, y: 1, fromX: 3, fromY: 1, state: "dying", dyingSince: 0 },
        { x: 3, y: 1, fromX: 3, fromY: 1, state: "dying", dyingSince: 1000 },
      ])
    );
    const { result } = renderHook(() => useBombermanGame());

    advanceGame(DEATH_ANIM_MS); // the first is retired and drops
    const first = dropsAt(result.current.powerUpDrops, 3, 1);
    expect(first).toHaveLength(1);

    advanceGame(1000); // the second is retired on the same, occupied tile
    expect(result.current.enemies[1].state).toBe("dead");
    expect(dropsAt(result.current.powerUpDrops, 3, 1)).toEqual(first); // left alone
    // (2,1), on the left, is the free tile beside it; (4,1) on the right is wall
    expect(dropsAt(result.current.powerUpDrops, 2, 1)).toHaveLength(1);
    expect(result.current.powerUpDrops).toHaveLength(2);
  });

  it("sidesteps past a tile beside it that is already taken", () => {
    // (2,1), on the left, already holds a drop from an earlier kill, so the
    // second enemy's drop has to go right instead, to (4,1)
    vi.mocked(makeGrid).mockReturnValue(
      testGrid([{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }, { x: 4, y: 1 }])
    );
    vi.mocked(makeEnemies).mockReturnValue(
      testEnemies([
        { x: 2, y: 1, fromX: 2, fromY: 1, state: "dying", dyingSince: 0 },
        { x: 3, y: 1, fromX: 3, fromY: 1, state: "dying", dyingSince: 1000 },
        { x: 3, y: 1, fromX: 3, fromY: 1, state: "dying", dyingSince: 1000 },
      ])
    );
    const { result } = renderHook(() => useBombermanGame());

    advanceGame(DEATH_ANIM_MS); // the enemy on (2,1) drops there
    advanceGame(1000); // the two on (3,1): one there, one past the taken (2,1)
    expect(result.current.enemies.every((e) => e.state === "dead")).toBe(true);
    expect(dropsAt(result.current.powerUpDrops, 2, 1)).toHaveLength(1);
    expect(dropsAt(result.current.powerUpDrops, 3, 1)).toHaveLength(1);
    expect(dropsAt(result.current.powerUpDrops, 4, 1)).toHaveLength(1);
    expect(result.current.powerUpDrops).toHaveLength(3);
  });
});

describe("pause", () => {
  it("blocks movement and bomb placement while paused", () => {
    const grid = testGrid([{ x: 1, y: 1 }, { x: 2, y: 1 }]);
    vi.mocked(makeGrid).mockReturnValue(grid);
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());

    const { result } = renderHook(() => useBombermanGame());
    act(() => result.current.setPaused(true));

    pressKeyTap("ArrowRight");
    expect(result.current.player).toEqual({ x: 1, y: 1 }); // never moved

    pressSpace();
    expect(result.current.bombs).toHaveLength(0); // never placed
  });

  it("resumes movement and bombing once unpaused", () => {
    const grid = testGrid([{ x: 1, y: 1 }, { x: 2, y: 1 }]);
    vi.mocked(makeGrid).mockReturnValue(grid);
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());

    const { result } = renderHook(() => useBombermanGame());
    act(() => result.current.setPaused(true));
    act(() => result.current.setPaused(false));

    pressKeyTap("ArrowRight");
    expect(result.current.player).toEqual({ x: 2, y: 1 });
  });

  // This is the core correctness property: pausing must never let real time
  // spent behind the confirm dialog count against a bomb's fuse, an enemy's
  // move clock, or a power-up's remaining duration -- see setPaused's own
  // comment in useBombermanGame.ts for why that would otherwise happen.
  describe("does not let paused time count against deadlines", () => {
    it("a bomb's remaining fuse survives a pause of any length unchanged", () => {
      const grid = testGrid([{ x: 1, y: 1 }]);
      vi.mocked(makeGrid).mockReturnValue(grid);
      vi.mocked(makeEnemies).mockReturnValue(testEnemies());

      const { result } = renderHook(() => useBombermanGame());
      pressSpace();
      advanceGame(BOMB_FUSE_MS - 200); // 200ms of fuse left, still ticking
      expect(result.current.bombs).toHaveLength(1);

      act(() => result.current.setPaused(true));
      act(() => vi.advanceTimersByTime(10_000)); // a long pause -- the dialog just sits there
      expect(result.current.bombs).toHaveLength(1); // did not explode while frozen

      act(() => result.current.setPaused(false));
      act(() => vi.advanceTimersByTime(100)); // still short of the 200ms that were left
      expect(result.current.bombs).toHaveLength(1);

      advanceGame(150); // the rest of that 200ms, and then some
      expect(result.current.bombs).toHaveLength(0); // now it goes off, on schedule
    });

    it("an enemy takes its next step a whole step after resuming, not immediately", () => {
      const grid = testGrid([{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }]);
      vi.mocked(makeGrid).mockReturnValue(grid);
      vi.mocked(makeEnemies).mockReturnValue(
        testEnemies([{ x: 3, y: 1, fromX: 3, fromY: 1 }])
      );

      const { result } = renderHook(() => useBombermanGame());
      const start = { x: result.current.enemies[0].x, y: result.current.enemies[0].y };

      act(() => result.current.setPaused(true));
      act(() => vi.advanceTimersByTime(DIFFICULTIES.normal.enemyMoveMs * 5)); // several ticks' worth, paused
      expect(result.current.enemies[0]).toMatchObject(start); // hasn't budged

      act(() => result.current.setPaused(false));
      act(() => vi.advanceTimersByTime(DIFFICULTIES.normal.enemyMoveMs - 50));
      expect(result.current.enemies[0]).toMatchObject(start); // not yet -- a fresh full interval is owed

      advanceGame(60);
      const moved = result.current.enemies[0];
      expect(moved.x === start.x && moved.y === start.y).toBe(false);
    });

    it("an active power-up's remaining time survives a pause unchanged", () => {
      const grid = testGrid([
        { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 },
        { x: 4, y: 1 }, { x: 5, y: 1 },
      ]);
      vi.mocked(makeGrid).mockReturnValue(grid);
      vi.mocked(makeEnemies).mockReturnValue(testEnemies());

      const { result } = renderHook(() => useBombermanGame());
      advanceGame(ROAMING_POWERUP_MS); // a roaming drop lands
      const drop = result.current.powerUpDrops[0];
      for (let i = 0; i < drop.x - 1; i++) pressKeyTap("ArrowRight"); // walk onto it
      expect(result.current.activePowerUps).toHaveLength(1);
      const remaining = result.current.activePowerUps[0].expiresAt - Date.now();

      act(() => result.current.setPaused(true));
      act(() => vi.advanceTimersByTime(20_000)); // long enough to have expired it, if this were a bug
      expect(result.current.activePowerUps).toHaveLength(1); // still in hand

      act(() => result.current.setPaused(false));
      // right up to (but not past) the time that was actually left when paused
      act(() => vi.advanceTimersByTime(Math.max(remaining - 200, 0)));
      expect(result.current.activePowerUps).toHaveLength(1);

      act(() => vi.advanceTimersByTime(250 + FRAME_MS));
      expect(result.current.activePowerUps).toHaveLength(0); // and now it's gone, on schedule
    });
  });

  it("under StrictMode, resuming shifts every deadline exactly once, not twice", () => {
    // setPaused is called from a plain event handler, not a state updater, but
    // this pins the same guarantee the rest of the hook relies on: it must not
    // shift timestamps twice and effectively grant a bomb double the fuse it
    // actually had left.
    const grid = testGrid([{ x: 1, y: 1 }]);
    vi.mocked(makeGrid).mockReturnValue(grid);
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());

    const { result } = renderHook(() => useBombermanGame(), {
      wrapper: ({ children }) => <StrictMode>{children}</StrictMode>,
    });
    pressSpace();
    advanceGame(BOMB_FUSE_MS - 200);

    act(() => result.current.setPaused(true));
    act(() => vi.advanceTimersByTime(5000));
    act(() => result.current.setPaused(false));

    // if the shift were double-applied, the bomb would now have ~5200ms of
    // slack instead of 200ms, and this would still show it present
    advanceGame(400);
    expect(result.current.bombs).toHaveLength(0);
  });
});

describe("restart", () => {
  it("a fuse tick landing mid-restart cannot detonate against the fresh board", () => {
    // The board the stale bomb belongs to has a crate; the fresh one has none.
    // So if the stale bomb ever detonates, it computes its blast against the
    // OLD grid and writes that whole stale board back via setGrid -- the crate
    // reappearing is the visible symptom of exactly that bug.
    const staleGrid = testGrid([{ x: 1, y: 1 }, { x: 2, y: 1, brick: true }]);
    const freshGrid = testGrid([{ x: 1, y: 1 }]);
    vi.mocked(makeGrid).mockReturnValueOnce(staleGrid).mockReturnValue(freshGrid);
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());

    const { result } = renderHook(() => useBombermanGame());
    pressSpace();
    act(() => vi.advanceTimersByTime(BOMB_FUSE_MS - 200)); // still ticking
    expect(result.current.bombs).toHaveLength(1);

    const computeBlastSpy = vi.spyOn(blast, "computeBlast");

    // The race, reproduced deterministically. restart() re-points its refs
    // synchronously, but React has not yet committed the resulting state, so
    // the fuse effect's cleanup has NOT run and its 100ms interval is still
    // live. Advancing the clock inside the *same* act() fires that interval in
    // precisely the window restart() has to defend -- whereas advancing it in a
    // later act() lets React tear the interval down first, which is why this
    // assertion used to hold even with restart()'s ref updates deleted.
    act(() => {
      result.current.restart();
      vi.advanceTimersByTime(400); // now past BOMB_FUSE_MS for the stale bomb
    });

    // The stale bomb was dropped from bombsRef, so the tick found nothing ready.
    expect(computeBlastSpy).not.toHaveBeenCalled();
    expect(result.current.bombs).toHaveLength(0);
    expect(result.current.bombCapacity).toBe(START_BOMBS);
    // and the freshly generated board is intact -- no crate resurrected
    expect(result.current.grid).toEqual(freshGrid);
    expect(result.current.grid[1][2]).toBe("wall");
  });

  it("judges movement against the new board, not the one that was replaced", () => {
    // (2,1) is open on the old board and a wall on the new one. Movement is
    // checked against gridRef, which restart() re-points synchronously -- if it
    // did not, the player would walk straight into a wall of the live board.
    const staleGrid = testGrid([{ x: 1, y: 1 }, { x: 2, y: 1 }]);
    const freshGrid = testGrid([{ x: 1, y: 1 }]);
    vi.mocked(makeGrid).mockReturnValueOnce(staleGrid).mockReturnValue(freshGrid);
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());

    const { result } = renderHook(() => useBombermanGame());
    pressKeyTap("ArrowRight"); // legal on the old board
    expect(result.current.player).toEqual({ x: 2, y: 1 });

    // Same window as the fuse test: the keypress is dispatched inside the same
    // act() as restart(), before React re-renders. `gridRef.current = grid` on
    // the render path has therefore not run yet, so the only thing standing
    // between the player and a wall of the new board is restart() having
    // re-pointed gridRef synchronously.
    act(() => {
      result.current.restart();
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
      window.dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowRight" }));
    });

    expect(result.current.player).toEqual({ x: 1, y: 1 }); // refused, stayed at spawn
    expect(result.current.grid[1][2]).toBe("wall");
  });

  it("resets the player, lives, and round key", () => {
    const grid = testGrid([{ x: 1, y: 1 }]);
    vi.mocked(makeGrid).mockReturnValue(grid);
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());

    const { result } = renderHook(() => useBombermanGame());
    const roundBefore = result.current.roundKey;
    pressSpace();
    act(() => result.current.restart());

    expect(result.current.player).toEqual({ x: 1, y: 1 });
    expect(result.current.lives).toBe(3);
    expect(result.current.status).toBe("playing");
    expect(result.current.roundKey).toBe(roundBefore + 1);
  });
});

describe("kicked bombs and enemies", () => {
  it("a bomb kicked toward a live enemy stops one tile short, never sharing its tile", () => {
    // The main corridor (y=1, x=1..7) carries a crate at x=2 and, later, the
    // kick. A bomb's own tile is always in its own blast, so the player needs
    // somewhere to retreat to while it cooks -- a short spur below spawn,
    // (1,2)-(1,3), two tiles clear of the blast radius (range 1).
    const grid = testGrid([
      { x: 1, y: 1 }, { x: 2, y: 1, brick: true }, { x: 3, y: 1 }, { x: 4, y: 1 },
      { x: 5, y: 1 }, { x: 6, y: 1 }, { x: 7, y: 1 },
      { x: 1, y: 2 }, { x: 1, y: 3 },
    ]);
    vi.mocked(makeGrid).mockReturnValue(grid);
    vi.mocked(makeEnemies).mockReturnValue(testEnemies([{ x: 5, y: 1, fromX: 5, fromY: 1 }]));

    // Force the crate at (2,1) to drop the kick power-up regardless of RNG --
    // chooseCrateDrops is exercised for real everywhere else (see drops.test.ts);
    // here only its outcome matters, not which roll produced it.
    vi.spyOn(bombPickups, "chooseCrateDrops").mockReturnValue([{ x: 2, y: 1, kind: "kick" }]);

    // Pin the enemy to its starting (5,1). Letting it wander made the outcome a
    // coin toss on where it happened to be when the kick landed: parked on
    // (3,1) it blocks the very first step and the bomb never moves at all,
    // which is correct behaviour but fails the "it genuinely moved" check
    // below. Frozen, this tests what its name actually claims -- the bomb
    // slides up the corridor and halts one tile short of the enemy.
    vi.spyOn(enemyAI, "chooseEnemyMove").mockReturnValue(null);

    const { result } = renderHook(() => useBombermanGame());

    // 1. drop a bomb at spawn, retreat down the spur to survive it, then
    // return once it has gone off and the crate is cleared
    pressSpace(); // bomb at (1,1)
    pressKeyTap("ArrowDown"); // (1,1) -> (1,2)
    pressKeyTap("ArrowDown"); // (1,2) -> (1,3), clear of the blast radius
    expect(result.current.player).toEqual({ x: 1, y: 3 });

    advanceGame(BOMB_FUSE_MS + 200);
    expect(result.current.status).toBe("playing"); // survived their own bomb
    expect(result.current.powerUpDrops).toHaveLength(1);
    expect(result.current.powerUpDrops[0]).toMatchObject({ x: 2, y: 1, kind: "kick" });

    pressKeyTap("ArrowUp"); // (1,3) -> (1,2)
    pressKeyTap("ArrowUp"); // (1,2) -> (1,1)
    pressKeyTap("ArrowRight"); // (1,1) -> (2,1): walk onto the drop

    expect(result.current.player).toEqual({ x: 2, y: 1 });
    expect(result.current.activePowerUps.some((a) => a.kind === "kick")).toBe(true);
    expect(result.current.powerUpDrops).toHaveLength(0);

    // 2. place a second bomb here, step off it, then walk back into it -- the
    // classic kick: the step that would collide instead sends the bomb sliding
    pressSpace(); // bomb at (2,1)
    pressKeyTap("ArrowLeft"); // (2,1) -> (1,1), off the bomb
    expect(result.current.player).toEqual({ x: 1, y: 1 });
    pressKeyTap("ArrowRight"); // walks into the bomb -> kicks it right

    // 3. The kick tick's canEnter consults live enemy positions every step, so
    // the sliding bomb can never land on one -- it runs out of corridor at the
    // tile before the enemy and settles there.
    let moved = false;
    for (let i = 0; i < 12; i++) {
      advanceGame(BOMB_KICK_MS);
      const bomb = result.current.bombs[0];
      expect(bomb).toBeDefined(); // fuse has plenty of time left; it can't have gone off
      if (bomb.x !== 2 || bomb.y !== 1) moved = true;
      const aliveEnemies = result.current.enemies.filter((e) => e.state === "alive");
      expect(aliveEnemies.some((e) => e.x === bomb.x && e.y === bomb.y)).toBe(false);
    }
    expect(moved).toBe(true); // the kick genuinely engaged, it isn't just sitting at (2,1)
    expect(result.current.bombs[0].dir).toBeNull(); // corridor is finite -- it settles by now
    // one tile short of the enemy parked on (5,1) -- the whole point
    expect(result.current.bombs[0]).toMatchObject({ x: 4, y: 1 });
  });
});

describe("roaming power-ups", () => {
  /** A 5x1 open corridor plus a crate, so there are several legal spawn tiles. */
  const roamingGrid = () =>
    testGrid([
      { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 },
      { x: 4, y: 1 }, { x: 5, y: 1 }, { x: 6, y: 1, brick: true },
    ]);

  it("nothing appears until the 10s mark, then exactly one does", () => {
    vi.mocked(makeGrid).mockReturnValue(roamingGrid());
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    const { result } = renderHook(() => useBombermanGame());

    advanceGame(ROAMING_POWERUP_MS - 100);
    expect(result.current.powerUpDrops).toHaveLength(0); // board stays clean

    advanceGame(200);
    expect(result.current.powerUpDrops).toHaveLength(1);
  });

  it("only ever one is in play -- each replaces the last", () => {
    vi.mocked(makeGrid).mockReturnValue(roamingGrid());
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    const { result } = renderHook(() => useBombermanGame());

    for (let i = 0; i < 6; i++) {
      advanceGame(ROAMING_POWERUP_MS);
      expect(result.current.powerUpDrops).toHaveLength(1);
    }
  });

  it("each replacement is a different kind, in a different place", () => {
    vi.mocked(makeGrid).mockReturnValue(roamingGrid());
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    const { result } = renderHook(() => useBombermanGame());

    let previous: { x: number; y: number; kind: string } | null = null;
    for (let i = 0; i < 8; i++) {
      advanceGame(ROAMING_POWERUP_MS);
      const drop = result.current.powerUpDrops[0];
      expect(drop).toBeDefined();
      if (previous) {
        expect(drop.kind).not.toBe(previous.kind); // rule (b): a *different* power-up
        expect(`${drop.x},${drop.y}`).not.toBe(`${previous.x},${previous.y}`); // ...in another place
      }
      previous = { x: drop.x, y: drop.y, kind: drop.kind };
    }
  });

  it("never lands on a wall or a crate", () => {
    vi.mocked(makeGrid).mockReturnValue(roamingGrid());
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    const { result } = renderHook(() => useBombermanGame());

    for (let i = 0; i < 15; i++) {
      advanceGame(ROAMING_POWERUP_MS);
      const drop = result.current.powerUpDrops[0];
      // rule (a): open floor only, neither destructible nor indestructible box
      expect(result.current.grid[drop.y][drop.x]).toBe("empty");
    }
  });

  /**
   * Three tiles in a row, so that with the player on one end and something
   * else on the other, (2,1) is the only tile left for a drop. Were the other
   * end not counted as occupied, it would be a candidate too.
   */
  const threeTiles = () => testGrid([{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }]);

  it("never spawns on top of a live bomb", () => {
    vi.mocked(makeGrid).mockReturnValue(threeTiles());
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    const chooseRoamingTile = vi.spyOn(roamingPowerUps, "chooseRoamingTile");
    const { result } = renderHook(() => useBombermanGame());

    // laid less than a fuse before the first spawn, so it is still ticking then
    const LEAD_MS = BOMB_FUSE_MS - 500;
    advanceGame(ROAMING_POWERUP_MS - LEAD_MS);
    pressSpace(); // bomb on (1,1)
    pressKeyTap("ArrowRight");
    pressKeyTap("ArrowRight"); // (3,1): out of its one-tile reach
    expect(result.current.powerUpDrops).toHaveLength(0);

    advanceGame(LEAD_MS); // the spawn lands; the bomb has not gone off yet
    expect(result.current.bombs).toEqual([expect.objectContaining({ x: 1, y: 1 })]);
    expect(chooseRoamingTile.mock.lastCall?.[0].blocked).toContainEqual({ x: 1, y: 1 });
    expect(result.current.powerUpDrops).toEqual([expect.objectContaining({ x: 2, y: 1 })]);
  });

  it("never spawns on top of an enemy still burning on its tile", () => {
    vi.mocked(makeGrid).mockReturnValue(threeTiles());
    // Starts mid-death, as if killed a second before the first spawn: it is
    // still on (3,1) when the drop appears, and about to leave its own drop there.
    vi.mocked(makeEnemies).mockReturnValue(
      testEnemies([
        { x: 3, y: 1, fromX: 3, fromY: 1, state: "dying", dyingSince: ROAMING_POWERUP_MS - 1000 },
      ])
    );
    const chooseRoamingTile = vi.spyOn(roamingPowerUps, "chooseRoamingTile");
    const { result } = renderHook(() => useBombermanGame());

    advanceGame(ROAMING_POWERUP_MS);
    expect(result.current.enemies[0].state).toBe("dying"); // still burning at the spawn
    expect(chooseRoamingTile.mock.lastCall?.[0].blocked).toContainEqual({ x: 3, y: 1 });
    expect(result.current.powerUpDrops).toEqual([expect.objectContaining({ x: 2, y: 1 })]);
  });

  it("never spawns on top of a live enemy", () => {
    // Spawn (1,1) is walled off into its own single-cell pocket -- (2,1) is
    // never listed, so it stays a wall -- and the enemy lives in a separate
    // corridor at x=3..7. Otherwise a stationary player plus a hunting enemy
    // in the same short corridor simply plays out a normal death after a few
    // ticks (confirmed by running it: three hits, game over, and the roaming
    // timer correctly stops once status leaves "playing" -- masking the very
    // thing this test exists to check). Isolating the two lets the enemy
    // range over the roaming spawn pool for the full run without ever
    // reaching the player, since chase pathfinding fails through solid walls.
    const grid = testGrid([
      { x: 1, y: 1 },
      { x: 3, y: 1 }, { x: 4, y: 1 }, { x: 5, y: 1 },
      { x: 6, y: 1 }, { x: 7, y: 1, brick: true },
    ]);
    vi.mocked(makeGrid).mockReturnValue(grid);
    vi.mocked(makeEnemies).mockReturnValue(testEnemies([{ x: 5, y: 1, fromX: 5, fromY: 1 }]));
    const { result } = renderHook(() => useBombermanGame());

    // Checked on the exact frame each drop appears, rather than after a coarse
    // 10s jump. The claim here is only that a drop never *spawns* under a live
    // enemy -- an enemy wandering onto one afterwards is ordinary play, since a
    // drop sits there for 30s and nothing stops an enemy crossing it. Sampling
    // late conflates the two, and only ever passed by luck: the roaming period
    // used to be an exact multiple of the enemy's, so the enemy always stepped
    // earlier in the same frame and never got another move in before the check.
    let checked = 0;
    let lastId = -1;
    for (let i = 0; i < 30; i++) {
      advanceGame(ROAMING_POWERUP_MS - 300); // up to just short of the next spawn
      for (let frame = 0; frame < 40; frame++) {
        act(() => vi.advanceTimersByTime(FRAME_MS));
        const drop = result.current.powerUpDrops[0];
        // legal tiles are scarce on this tiny board, so a spawn can genuinely be
        // skipped some ticks (chooseRoamingTile returning null) -- that's fine,
        // this test only cares about the ticks where one actually appeared
        if (!drop || drop.id === lastId) continue;
        lastId = drop.id;
        checked++;
        const alive = result.current.enemies.filter((e) => e.state === "alive");
        expect(alive.some((e) => e.x === drop.x && e.y === drop.y)).toBe(false);
        break;
      }
    }
    expect(checked).toBeGreaterThan(10); // the scenario genuinely exercised spawns
  });

  it("is collectable, and the timer keeps running afterwards", () => {
    vi.mocked(makeGrid).mockReturnValue(roamingGrid());
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    const { result } = renderHook(() => useBombermanGame());

    advanceGame(ROAMING_POWERUP_MS);
    const drop = result.current.powerUpDrops[0];
    expect(result.current.player).toEqual({ x: 1, y: 1 }); // never spawns underfoot

    // walk right until standing on it (the corridor runs left to right)
    for (let i = 0; i < drop.x - 1; i++) pressKeyTap("ArrowRight");
    expect(result.current.player).toEqual({ x: drop.x, y: drop.y });
    expect(result.current.activePowerUps.some((a) => a.kind === drop.kind)).toBe(true);
    expect(result.current.powerUpDrops).toHaveLength(0); // consumed

    // the cadence is unaffected by collection -- the next one still turns up
    advanceGame(ROAMING_POWERUP_MS);
    expect(result.current.powerUpDrops).toHaveLength(1);
  });

  it("a collected power-up is never resurrected by the next swap", () => {
    vi.mocked(makeGrid).mockReturnValue(roamingGrid());
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    const { result } = renderHook(() => useBombermanGame());

    advanceGame(ROAMING_POWERUP_MS);
    const collected = result.current.powerUpDrops[0];
    for (let i = 0; i < collected.x - 1; i++) pressKeyTap("ArrowRight");
    expect(result.current.powerUpDrops).toHaveLength(0);

    advanceGame(ROAMING_POWERUP_MS);
    expect(result.current.powerUpDrops.some((d) => d.id === collected.id)).toBe(false);
    expect(result.current.powerUpDrops).toHaveLength(1);
  });

  it("restart clears the roaming drop and begins the cadence again", () => {
    vi.mocked(makeGrid).mockReturnValue(roamingGrid());
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    const { result } = renderHook(() => useBombermanGame());

    advanceGame(ROAMING_POWERUP_MS); // first spawn
    expect(result.current.powerUpDrops).toHaveLength(1);

    // restart deliberately lands MID-cycle, not on a spawn boundary: that is
    // what makes the next assertion able to tell a restarted clock from one
    // that simply carried on running to its original schedule.
    advanceGame(ROAMING_POWERUP_MS / 2);
    act(() => result.current.restart());
    expect(result.current.powerUpDrops).toHaveLength(0);

    // the old schedule would have fired half a cycle ago; a properly restarted
    // one has not come round yet
    advanceGame(ROAMING_POWERUP_MS - 100);
    expect(result.current.powerUpDrops).toHaveLength(0);

    advanceGame(200);
    expect(result.current.powerUpDrops).toHaveLength(1);
  });

  it("stops once the round is over", () => {
    vi.mocked(makeGrid).mockReturnValue(roamingGrid());
    // no enemies alive, so the door is open, and it is one step east
    vi.mocked(makeEnemies).mockReturnValue(
      testEnemies([{ state: "dead" }, { state: "dead" }, { state: "dead" }])
    );
    vi.mocked(chooseDoorTile).mockReturnValue({ x: 2, y: 1 });
    const { result } = renderHook(() => useBombermanGame());
    pressKeyTap("ArrowRight"); // through the door
    expect(result.current.status).toBe("won");

    advanceGame(ROAMING_POWERUP_MS * 3);
    expect(result.current.powerUpDrops).toHaveLength(0);
  });
});

describe("the exit door", () => {
  /**
   * Spawn (1,1), the door's crate east of it at (2,1), and a spur south to
   * retreat down so the player survives their own bomb.
   */
  const doorGrid = () =>
    testGrid([{ x: 1, y: 1 }, { x: 2, y: 1, brick: true }, { x: 1, y: 2 }, { x: 1, y: 3 }]);
  const DOOR = { x: 2, y: 1 };
  const allDead = () => testEnemies([{ state: "dead" }, { state: "dead" }, { state: "dead" }]);

  /** Bombs the crate east of spawn and retreats out of range until it has gone off. */
  function blowTheCrate() {
    pressSpace(); // bomb on (1,1)
    pressKeyTap("ArrowDown"); // (1,2) -- still in the blast
    pressKeyTap("ArrowDown"); // (1,3) -- clear of it
    advanceGame(BOMB_FUSE_MS + 200);
  }
  /** Back from (1,3) to spawn, then east into the doorway. */
  function walkIntoTheDoor() {
    pressKeyTap("ArrowUp");
    pressKeyTap("ArrowUp");
    pressKeyTap("ArrowRight");
  }

  it("is hidden while its crate stands", () => {
    vi.mocked(makeGrid).mockReturnValue(doorGrid());
    vi.mocked(makeEnemies).mockReturnValue(allDead());
    vi.mocked(chooseDoorTile).mockReturnValue(DOOR);
    const { result } = renderHook(() => useBombermanGame());
    advanceGame(500);
    expect(result.current.door).toBeNull();
    expect(result.current.status).toBe("playing");
  });

  it("killing every enemy no longer ends the round by itself", () => {
    vi.mocked(makeGrid).mockReturnValue(doorGrid());
    vi.mocked(makeEnemies).mockReturnValue(allDead()); // nothing left to kill
    vi.mocked(chooseDoorTile).mockReturnValue(DOOR); // but the door is still in its crate
    const { result } = renderHook(() => useBombermanGame());
    advanceGame(2000);
    expect(result.current.status).toBe("playing");
  });

  it("is revealed when a blast breaks its crate, and stays shut while any enemy is left", () => {
    vi.mocked(makeGrid).mockReturnValue(doorGrid());
    vi.mocked(makeEnemies).mockReturnValue(testEnemies()); // alive, parked off the board
    vi.mocked(chooseDoorTile).mockReturnValue(DOOR);
    const { result } = renderHook(() => useBombermanGame());

    blowTheCrate();
    expect(result.current.door).toEqual({ x: 2, y: 1, open: false });

    walkIntoTheDoor(); // a shut door is just floor
    expect(result.current.player).toEqual(DOOR);
    expect(result.current.status).toBe("playing");
  });

  it("its crate drops nothing: it gives up the door instead", () => {
    vi.mocked(makeGrid).mockReturnValue(doorGrid());
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    vi.mocked(chooseDoorTile).mockReturnValue(DOOR);
    const chooseCrateDrops = vi.spyOn(bombPickups, "chooseCrateDrops");
    const { result } = renderHook(() => useBombermanGame());

    blowTheCrate();
    expect(chooseCrateDrops).toHaveBeenCalledWith(expect.objectContaining({ brickCells: [] }));
    expect(result.current.pickups).toHaveLength(0);
    expect(result.current.powerUpDrops).toHaveLength(0);
  });

  it("with every enemy dead it opens, and walking through it wins the round", () => {
    vi.mocked(makeGrid).mockReturnValue(doorGrid());
    vi.mocked(makeEnemies).mockReturnValue(allDead());
    vi.mocked(chooseDoorTile).mockReturnValue(DOOR);
    const { result } = renderHook(() => useBombermanGame());

    blowTheCrate();
    expect(result.current.door).toEqual({ x: 2, y: 1, open: true });
    expect(result.current.status).toBe("playing"); // not until the player is in it

    walkIntoTheDoor();
    expect(result.current.status).toBe("won");
  });

  it("opens only once the last enemy has finished burning -- and standing in it then wins", () => {
    // the door is already uncovered at (1,3), at the end of the retreat; the
    // last enemy is sealed into (2,1), so the bomb on spawn is a certain kill
    vi.mocked(makeGrid).mockReturnValue(
      testGrid([{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }, { x: 1, y: 3 }])
    );
    vi.mocked(makeEnemies).mockReturnValue(
      testEnemies([{ x: 2, y: 1, fromX: 2, fromY: 1 }, { state: "dead" }, { state: "dead" }])
    );
    vi.mocked(chooseDoorTile).mockReturnValue({ x: 1, y: 3 });
    const { result } = renderHook(() => useBombermanGame());
    expect(result.current.door).toEqual({ x: 1, y: 3, open: false });

    pressSpace();
    pressKeyTap("ArrowDown");
    pressKeyTap("ArrowDown"); // into the shut doorway
    advanceGame(BOMB_FUSE_MS + 200); // the enemy is hit and starts burning
    expect(result.current.enemies[0].state).toBe("dying");
    expect(result.current.door?.open).toBe(false); // burning is not gone
    expect(result.current.status).toBe("playing");

    advanceGame(DEATH_ANIM_MS + 100); // it burns out
    expect(result.current.door?.open).toBe(true);
    expect(result.current.status).toBe("won"); // already standing in it
  });

  it("a restart hides a new door", () => {
    vi.mocked(makeGrid).mockReturnValue(doorGrid());
    vi.mocked(makeEnemies).mockReturnValue(allDead());
    vi.mocked(chooseDoorTile).mockReturnValue(DOOR);
    const { result } = renderHook(() => useBombermanGame());
    blowTheCrate();
    expect(result.current.door).not.toBeNull();

    const freshGrid = doorGrid();
    vi.mocked(makeGrid).mockReturnValue(freshGrid);
    vi.mocked(chooseDoorTile).mockClear();
    act(() => result.current.restart());

    expect(chooseDoorTile).toHaveBeenCalledWith(freshGrid); // chosen afresh, on the new board
    expect(result.current.door).toBeNull(); // back under a crate
  });

  it("a roaming power-up never appears on it", () => {
    // spawn and the uncovered door are the only floor, and the player is on spawn
    vi.mocked(makeGrid).mockReturnValue(testGrid([{ x: 1, y: 1 }, { x: 2, y: 1 }]));
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    vi.mocked(chooseDoorTile).mockReturnValue({ x: 2, y: 1 });
    const { result } = renderHook(() => useBombermanGame());

    advanceGame(ROAMING_POWERUP_MS * 2);
    expect(result.current.powerUpDrops).toHaveLength(0); // nowhere left to put one
  });

  it("an enemy killed in the doorway drops its power-up beside it, not on it", () => {
    vi.mocked(makeGrid).mockReturnValue(
      testGrid([{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }, { x: 1, y: 3 }])
    );
    vi.mocked(makeEnemies).mockReturnValue(testEnemies([{ x: 2, y: 1, fromX: 2, fromY: 1 }]));
    vi.mocked(chooseDoorTile).mockReturnValue({ x: 2, y: 1 }); // the enemy stands in the doorway
    const { result } = renderHook(() => useBombermanGame());

    pressSpace();
    pressKeyTap("ArrowDown");
    pressKeyTap("ArrowDown");
    advanceGame(BOMB_FUSE_MS + 200);
    advanceGame(DEATH_ANIM_MS + 100);

    expect(result.current.powerUpDrops).toHaveLength(1);
    expect(result.current.powerUpDrops[0]).toMatchObject({ x: 1, y: 1 }); // sidestepped west
  });
});

describe("stages", () => {
  /**
   * Spawn (1,1) with the door already uncovered beside it at (2,1), and every
   * enemy dead, so the door is open and one step east clears a stage. The
   * mocks hand back the same board and door every stage.
   */
  function setUpOpenDoorBesideSpawn() {
    vi.mocked(makeGrid).mockImplementation(() => testGrid([{ x: 1, y: 1 }, { x: 2, y: 1 }]));
    vi.mocked(makeEnemies).mockReturnValue(
      testEnemies([{ state: "dead" }, { state: "dead" }, { state: "dead" }])
    );
    vi.mocked(chooseDoorTile).mockReturnValue({ x: 2, y: 1 });
  }
  const clearStage = () => pressKeyTap("ArrowRight"); // through the open door
  /** Burns the player with their own bomb, then waits out the death animation. */
  function bombYourself() {
    pressSpace();
    advanceGame(BOMB_FUSE_MS + 200);
    advanceGame(DEATH_ANIM_MS + 100);
  }

  it("there are 3, and a round starts on the first", () => {
    setUpOpenDoorBesideSpawn();
    const { result } = renderHook(() => useBombermanGame());
    expect(STAGES_PER_DIFFICULTY).toBe(3);
    expect(result.current.stage).toBe(1);
  });

  it("clearing a stage then NEXT STAGE starts the next one fresh, on a new board", () => {
    setUpOpenDoorBesideSpawn();
    const { result } = renderHook(() => useBombermanGame());
    const startingLives = result.current.lives;

    bombYourself(); // a life down on stage 1...
    expect(result.current.lives).toBe(startingLives - 1);
    clearStage();
    expect(result.current.status).toBe("won");
    expect(result.current.stage).toBe(1);

    vi.mocked(makeGrid).mockClear();
    vi.mocked(chooseDoorTile).mockClear();
    act(() => result.current.nextStage());

    expect(result.current.stage).toBe(2);
    expect(result.current.status).toBe("playing");
    expect(makeGrid).toHaveBeenCalledTimes(1); // a new board
    expect(chooseDoorTile).toHaveBeenCalledTimes(1); // with a new door
    expect(result.current.player).toEqual({ x: 1, y: 1 }); // back at spawn
    expect(result.current.lives).toBe(startingLives); // ...and every stage starts with full lives
  });

  it("clearing the last stage finishes the difficulty: there is no stage after it", () => {
    setUpOpenDoorBesideSpawn();
    const { result } = renderHook(() => useBombermanGame());
    for (let s = 1; s < STAGES_PER_DIFFICULTY; s++) {
      clearStage();
      act(() => result.current.nextStage());
    }
    expect(result.current.stage).toBe(STAGES_PER_DIFFICULTY);

    clearStage();
    expect(result.current.status).toBe("won");
    act(() => result.current.nextStage()); // nothing to move on to
    expect(result.current.stage).toBe(STAGES_PER_DIFFICULTY);
    expect(result.current.status).toBe("won");

    act(() => result.current.restart()); // PLAY AGAIN starts over
    expect(result.current.stage).toBe(1);
    expect(result.current.status).toBe("playing");
  });

  it("NEXT STAGE does nothing while the stage is still being played", () => {
    setUpOpenDoorBesideSpawn();
    const { result } = renderHook(() => useBombermanGame());
    act(() => result.current.nextStage());
    expect(result.current.stage).toBe(1);
  });

  it("a game over on a later stage goes back to stage 1, not on to the next", () => {
    setUpOpenDoorBesideSpawn();
    // hard starts with 2 lives, so two deaths end the run
    const { result } = renderHook(() => useBombermanGame({ gridSize: "medium", difficulty: "hard" }));
    clearStage();
    act(() => result.current.nextStage());
    expect(result.current.stage).toBe(2);

    bombYourself();
    advanceGame(RESPAWN_INVULN_MS); // let the respawn grace run out
    bombYourself();
    expect(result.current.status).toBe("lost");

    act(() => result.current.nextStage()); // losing never advances
    expect(result.current.stage).toBe(2);
    expect(result.current.status).toBe("lost");

    act(() => result.current.restart()); // PLAY AGAIN
    expect(result.current.stage).toBe(1);
    expect(result.current.status).toBe("playing");
    expect(result.current.lives).toBe(DIFFICULTIES.hard.lives);
  });
});

// Easy and normal drop fewer shields than hard. The odds themselves are tested
// in drops.test.ts and roamingPowerUps.test.ts; here it is that every source a
// power-up can come from is told the difficulty's factor.
describe("fewer shields on easy and normal", () => {
  it.each(DIFFICULTY_IDS)("a crate's drop uses %s's shield factor", (difficulty) => {
    // a crate east of spawn, and a spur south to retreat down
    vi.mocked(makeGrid).mockReturnValue(
      testGrid([{ x: 1, y: 1 }, { x: 2, y: 1, brick: true }, { x: 1, y: 2 }, { x: 1, y: 3 }])
    );
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    const chooseCrateDrops = vi.spyOn(bombPickups, "chooseCrateDrops");
    renderHook(() => useBombermanGame({ gridSize: "medium", difficulty }));

    pressSpace();
    pressKeyTap("ArrowDown");
    pressKeyTap("ArrowDown");
    advanceGame(BOMB_FUSE_MS + 200);

    expect(chooseCrateDrops).toHaveBeenCalledWith(
      expect.objectContaining({ shieldFactor: DIFFICULTIES[difficulty].shieldDropFactor })
    );
  });

  it.each(DIFFICULTY_IDS)("a killed enemy's drop uses %s's shield factor", (difficulty) => {
    // an enemy sealed into (2,1), so the bomb on (1,1) is a certain kill
    vi.mocked(makeGrid).mockReturnValue(
      testGrid([{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }, { x: 1, y: 3 }])
    );
    vi.mocked(makeEnemies).mockReturnValue(testEnemies([{ x: 2, y: 1, fromX: 2, fromY: 1 }]));
    vi.spyOn(Math, "random").mockReturnValue(0.999); // no heart, so the power-up roll happens
    const rollEnemyDrop = vi.spyOn(powerUps, "rollEnemyDrop");
    renderHook(() => useBombermanGame({ gridSize: "medium", difficulty }));

    pressSpace();
    pressKeyTap("ArrowDown");
    pressKeyTap("ArrowDown");
    advanceGame(BOMB_FUSE_MS + 200); // the enemy starts burning
    advanceGame(DEATH_ANIM_MS + 100); // and drops its power-up

    expect(rollEnemyDrop).toHaveBeenCalledWith(
      expect.any(Function),
      DIFFICULTIES[difficulty].shieldDropFactor
    );
  });

  it.each(DIFFICULTY_IDS)("the roaming power-up uses %s's shield factor", (difficulty) => {
    vi.mocked(makeGrid).mockReturnValue(testGrid([{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }]));
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    const nextRoamingKind = vi.spyOn(roamingPowerUps, "nextRoamingKind");
    renderHook(() => useBombermanGame({ gridSize: "medium", difficulty }));

    advanceGame(DIFFICULTIES[difficulty].roamingEveryMs); // its own pace on each difficulty

    expect(nextRoamingKind).toHaveBeenCalledWith(
      null,
      expect.any(Function),
      DIFFICULTIES[difficulty].shieldDropFactor
    );
  });
});

// What the difficulty sets besides the enemies' pace, chase and lives: the
// owner's call that difficulty comes from the setting, not the enemy types.
describe("what each difficulty changes", () => {
  it.each(DIFFICULTY_IDS)("a crate rolls for a drop at %s's odds", (difficulty) => {
    // a crate east of spawn, and a spur south to retreat down
    vi.mocked(makeGrid).mockReturnValue(
      testGrid([{ x: 1, y: 1 }, { x: 2, y: 1, brick: true }, { x: 1, y: 2 }, { x: 1, y: 3 }])
    );
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    const chooseCrateDrops = vi.spyOn(bombPickups, "chooseCrateDrops");
    renderHook(() => useBombermanGame({ gridSize: "medium", difficulty }));

    pressSpace();
    pressKeyTap("ArrowDown");
    pressKeyTap("ArrowDown");
    advanceGame(BOMB_FUSE_MS + 200);

    expect(chooseCrateDrops).toHaveBeenCalledWith(
      expect.objectContaining({ dropChance: DIFFICULTIES[difficulty].crateDropChance })
    );
  });

  const roamingGrid = () =>
    testGrid([
      { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 },
      { x: 4, y: 1 }, { x: 5, y: 1 },
    ]);

  it.each(DIFFICULTY_IDS)("the roaming power-up keeps %s's pace: first in, and each one after", (difficulty) => {
    vi.mocked(makeGrid).mockReturnValue(roamingGrid());
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    const every = DIFFICULTIES[difficulty].roamingEveryMs;
    const { result } = renderHook(() => useBombermanGame({ gridSize: "medium", difficulty }));

    act(() => vi.advanceTimersByTime(every - 200));
    expect(result.current.powerUpDrops).toHaveLength(0); // not yet
    advanceGame(200);
    expect(result.current.powerUpDrops).toHaveLength(1);
    const first = result.current.powerUpDrops[0];
    expect(first.expiresAt - Date.now()).toBeGreaterThan(every - 100); // it stays put for one interval

    act(() => vi.advanceTimersByTime(every - 200));
    expect(result.current.powerUpDrops[0].id).toBe(first.id); // still the same one
    advanceGame(200);
    expect(result.current.powerUpDrops[0].id).not.toBe(first.id); // replaced on the beat
  });

  it.each(DIFFICULTY_IDS)("a collected power-up lasts %s's time", (difficulty) => {
    vi.mocked(makeGrid).mockReturnValue(roamingGrid());
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    const { result } = renderHook(() => useBombermanGame({ gridSize: "medium", difficulty }));

    advanceGame(DIFFICULTIES[difficulty].roamingEveryMs);
    const drop = result.current.powerUpDrops[0];
    for (let i = 0; i < drop.x - 1; i++) pressKeyTap("ArrowRight"); // walk onto it
    expect(result.current.activePowerUps).toEqual([
      { kind: drop.kind, expiresAt: Date.now() + DIFFICULTIES[difficulty].powerUpMs },
    ]);
  });
});

// Dodging: each enemy rolls once per bomb, at the difficulty's odds, for
// whether it sees it coming; one that does keeps out of its blast.
describe("enemies that see a bomb coming", () => {
  it.each(DIFFICULTY_IDS)("on %s, each living enemy sees a bomb laid at the difficulty's odds", (difficulty) => {
    vi.mocked(makeGrid).mockReturnValue(testGrid([{ x: 1, y: 1 }]));
    vi.mocked(makeEnemies).mockReturnValue(testEnemies([{}, {}, { state: "dead" }]));
    // just inside this difficulty's odds, and outside any lower difficulty's
    // (on easy, 0: the luckiest roll there is, and still nobody sees it)
    vi.spyOn(Math, "random").mockReturnValue(Math.max(0, DIFFICULTIES[difficulty].dodgeChance - 0.01));
    const { result } = renderHook(() => useBombermanGame({ gridSize: "medium", difficulty }));

    pressSpace();
    // the two living ones, never the dead one; and on easy nobody, ever
    expect(result.current.bombs[0].noticedBy).toEqual(DIFFICULTIES[difficulty].dodgeChance > 0 ? [0, 1] : []);
  });

  it.each(DIFFICULTY_IDS)("on %s, a roll that misses the odds sees nothing", (difficulty) => {
    vi.mocked(makeGrid).mockReturnValue(testGrid([{ x: 1, y: 1 }]));
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    vi.spyOn(Math, "random").mockReturnValue(DIFFICULTIES[difficulty].dodgeChance); // just missing
    const { result } = renderHook(() => useBombermanGame({ gridSize: "medium", difficulty }));

    pressSpace();
    expect(result.current.bombs[0].noticedBy).toEqual([]);
  });

  /**
   * The bomb goes on spawn (1,1), so its blast covers (2,1) and (1,2); the
   * player hides two tiles down at (1,3). The enemy starts in the blast at
   * (2,1), and its only way anywhere is the dead end at (3,1). On normal it
   * steps every 620ms: out to (3,1), and back at about 1240 -- in the blast
   * when the bomb goes off at 1500, unless it saw the bomb coming. Its moves
   * are forced either way, so the dice only decide whether it saw the bomb.
   */
  function bombBesideAnEnemy(roll: number) {
    vi.mocked(makeGrid).mockReturnValue(
      testGrid([{ x: 1, y: 1 }, { x: 1, y: 2 }, { x: 1, y: 3 }, { x: 2, y: 1 }, { x: 3, y: 1 }])
    );
    vi.mocked(makeEnemies).mockReturnValue(testEnemies([{ x: 2, y: 1, fromX: 2, fromY: 1 }]));
    vi.spyOn(Math, "random").mockReturnValue(roll);
    const { result } = renderHook(() => useBombermanGame({ gridSize: "medium", difficulty: "normal" }));
    pressSpace();
    pressKeyTap("ArrowDown");
    pressKeyTap("ArrowDown"); // (1,3), out of the blast
    return result;
  }

  it("one that didn't see it walks back into the blast and is caught", () => {
    const result = bombBesideAnEnemy(0.9); // above normal's 1 in 4
    expect(result.current.bombs[0].noticedBy).toEqual([]);
    advanceGame(BOMB_FUSE_MS);
    expect(result.current.enemies[0]).toMatchObject({ x: 2, y: 1, state: "dying" });
  });

  it("one that saw it steps out, then waits out the fuse rather than walk back in", () => {
    const result = bombBesideAnEnemy(0.1); // inside normal's 1 in 4
    expect(result.current.bombs[0].noticedBy).toContain(0);
    advanceGame(BOMB_FUSE_MS);
    expect(result.current.enemies[0]).toMatchObject({ x: 3, y: 1, state: "alive" });
    expect(result.current.playerDeath).toBeNull(); // and the player was clear of it too
  });

  it("judges the blast at the size it will go off at, the BLAST power-up's included", () => {
    vi.mocked(makeGrid).mockReturnValue(testGrid([{ x: 1, y: 1 }, { x: 1, y: 2 }, { x: 5, y: 5 }]));
    // walled in on its own, far away: it can't move, but it still takes its turns
    vi.mocked(makeEnemies).mockReturnValue(testEnemies([{ x: 5, y: 5, fromX: 5, fromY: 5 }]));
    vi.spyOn(roamingPowerUps, "nextRoamingKind").mockReturnValue("pierce");
    vi.spyOn(roamingPowerUps, "chooseRoamingTile").mockReturnValue({ x: 1, y: 2 });
    vi.spyOn(Math, "random").mockReturnValue(0); // it sees every bomb
    const seenDanger = vi.spyOn(enemyAI, "seenDanger");
    const { result } = renderHook(() => useBombermanGame());

    advanceGame(ROAMING_POWERUP_MS); // a BLAST power-up lands just below spawn
    pressKeyTap("ArrowDown"); // and is picked up
    expect(powerUps.hasPowerUp(result.current.activePowerUps, "pierce")).toBe(true);
    pressSpace();
    seenDanger.mockClear();
    advanceGame(DIFFICULTIES.normal.enemyMoveMs); // the enemy's next turn

    expect(seenDanger).toHaveBeenCalledWith(expect.anything(), expect.anything(), 0, {
      range: PIERCE_BLAST_RANGE,
      crates: PIERCE_BLAST_CRATES,
    });
  });
});

// The game samples itself on animation frames now (see frameLoop.ts), which
// means anything that publishes state from a frame is a re-render of the whole
// board at the monitor's refresh rate unless it is deliberately rationed. The
// countdown is the one that has to be, so that rationing is pinned down here.
describe("the power-up countdown", () => {
  const roamingGrid = () =>
    testGrid([
      { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 },
      { x: 4, y: 1 }, { x: 5, y: 1 },
    ]);

  it("is republished a few times a second, not once a frame", () => {
    vi.mocked(makeGrid).mockReturnValue(roamingGrid());
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    const { result } = renderHook(() => useBombermanGame());

    advanceGame(ROAMING_POWERUP_MS); // a drop lands, so the clock starts running
    expect(result.current.powerUpDrops).toHaveLength(1);

    const stamps = new Set<number>();
    for (let i = 0; i < 60; i++) {
      act(() => vi.advanceTimersByTime(16)); // ~a second, a frame at a time
      stamps.add(result.current.now);
    }
    // Only whole seconds are ever displayed, so a handful of updates a second
    // is all the countdown can use. One per frame would be ~60 here, and every
    // one of them re-renders the board.
    expect(stamps.size).toBeGreaterThan(1); // it does still tick
    expect(stamps.size).toBeLessThanOrEqual(8);
  });

  // Expiry is a gameplay event -- an invincibility lapsing decides whether the
  // next touch kills -- so unlike the display it is judged every frame, and
  // must not inherit the countdown's slower cadence.
  it("lapses a collected power-up on the frame it expires, not on that slower clock", () => {
    vi.mocked(makeGrid).mockReturnValue(roamingGrid());
    vi.mocked(makeEnemies).mockReturnValue(testEnemies());
    const { result } = renderHook(() => useBombermanGame());

    advanceGame(ROAMING_POWERUP_MS);
    const drop = result.current.powerUpDrops[0];
    expect(drop).toBeDefined();
    for (let i = 0; i < drop.x - 1; i++) pressKeyTap("ArrowRight"); // walk onto it
    expect(result.current.activePowerUps).toHaveLength(1);

    const { expiresAt } = result.current.activePowerUps[0];
    advanceGame(expiresAt - Date.now() - 100); // right up to the wire
    expect(result.current.activePowerUps).toHaveLength(1);

    act(() => vi.advanceTimersByTime(100 + FRAME_MS * 2));
    expect(result.current.activePowerUps).toHaveLength(0);
  });
});

describe("holding a direction key walks at the same pace on any refresh rate", () => {
  /**
   * Swaps the fake timers' 60Hz requestAnimationFrame for one that fires at
   * `hz`. Each frame lands on the first whole millisecond at or after its
   * ideal time, as Date.now() would report it on a real panel. It is built on
   * the fake setTimeout, so vi.advanceTimersByTime drives it like everything
   * else. Returns the longest gap between two frames, in whole milliseconds.
   */
  function displayAt(hz: number) {
    const start = Date.now();
    let frame = 0;
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      const now = Date.now();
      // the next frame boundary after now, even if the loop sat idle a while
      frame = Math.max(frame + 1, Math.floor(((now - start) * hz) / 1000) + 1);
      const at = start + Math.ceil((frame * 1000) / hz);
      return setTimeout(() => cb(at), at - now);
    });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => clearTimeout(id));
    return Math.ceil(1000 / hz);
  }

  // Each step is due exactly PLAYER_MOVE_MS after the one before, counted from
  // the keypress, and must land on the first frame at or after that. The bug
  // this pins counted each step from the frame that took the last one instead,
  // so every step carried up to a frame of slack and the walk slowed to about
  // 133ms a step at 60Hz and 125ms at 144Hz. (At 75Hz, 120ms is exactly nine
  // frames, which is why it never showed up there.)
  it.each([60, 75, 90, 120, 144, 165, 240])("at %iHz", (hz) => {
    const frameGap = displayAt(hz);
    try {
      // a straight corridor along the top row, with room for ten steps right
      vi.mocked(makeGrid).mockReturnValue(
        testGrid(Array.from({ length: 11 }, (_, i) => ({ x: PLAYER_SPAWN.x + i, y: PLAYER_SPAWN.y })))
      );
      vi.mocked(makeEnemies).mockReturnValue(testEnemies());
      const { result } = renderHook(() => useBombermanGame());
      const x = () => result.current.player.x;

      act(() => {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
      });
      expect(x()).toBe(PLAYER_SPAWN.x + 1); // the press itself steps at once

      for (let step = 1; step <= 9; step++) {
        const due = step * PLAYER_MOVE_MS; // the press was at t = 0
        act(() => vi.advanceTimersByTime(due - 1 - Date.now()));
        expect(x(), `step ${step} came before ${due}ms`).toBe(PLAYER_SPAWN.x + step);
        act(() => vi.advanceTimersByTime(due + frameGap - Date.now()));
        expect(x(), `step ${step} was not taken within a frame of ${due}ms`).toBe(PLAYER_SPAWN.x + step + 1);
      }
    } finally {
      cleanup(); // unmount while the stub still owns the pending frame
      vi.unstubAllGlobals();
    }
  });
});

