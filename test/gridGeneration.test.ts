import { describe, expect, it } from "vitest";
import { COLS, CRATE_CHANCE, PLAYER_SPAWN, ROWS } from "../src/bomberman.types";
import type { CellType, Pos } from "../src/bomberman.types";
import { MAX_ENEMIES, chooseDoorTile, enemySpawnPoints, makeEnemies, makeGrid, nearestEmptyCell } from "../src/gridGeneration";
import type { EnemyKind } from "../src/enemyKinds";
import { DIFFICULTIES, DIFFICULTY_IDS, GRID_SIZES, GRID_SIZE_IDS } from "../src/gameSettings";

/** `n` enemies of one kind -- for the tests that are only about spawn spots. */
const slimes = (n: number): EnemyKind[] => Array<EnemyKind>(n).fill("slime");
const at = (p: Pos) => `${p.x},${p.y}`;

// The three enemy spawn corners plus the player's, each with its own 3-cell
// clear pocket -- these must never be blocked by a randomly placed crate.
const SPAWN_POCKETS: Pos[] = [
  { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 },
  { x: COLS - 2, y: 1 }, { x: COLS - 3, y: 1 }, { x: COLS - 2, y: 2 },
  { x: 1, y: ROWS - 2 }, { x: 2, y: ROWS - 2 }, { x: 1, y: ROWS - 3 },
  { x: COLS - 2, y: ROWS - 2 }, { x: COLS - 3, y: ROWS - 2 }, { x: COLS - 2, y: ROWS - 3 },
];

describe("makeGrid: how many crates", () => {
  const crates = (g: CellType[][]) => g.flat().filter((c) => c === "brick").length;

  it("puts a crate on a free tile when its roll is under the chance, and only then", () => {
    const free = crates(makeGrid(COLS, ROWS, 0.5, 3, () => 0.49)); // every free tile gets one
    expect(free).toBeGreaterThan(1);
    // no roll under the chance: only the one crate every board is guaranteed
    expect(crates(makeGrid(COLS, ROWS, 0.5, 3, () => 0.5))).toBe(1);
    // and a higher chance takes the same roll the other way
    expect(crates(makeGrid(COLS, ROWS, 0.6, 3, () => 0.5))).toBe(free);
  });

  it("defaults to the original density", () => {
    const under = CRATE_CHANCE - 0.001;
    expect(crates(makeGrid(COLS, ROWS, undefined, 3, () => under))).toBeGreaterThan(1);
    expect(crates(makeGrid(COLS, ROWS, undefined, 3, () => CRATE_CHANCE))).toBe(1);
  });

  it("always has at least one crate, for the exit door to hide under", () => {
    const g = makeGrid(COLS, ROWS, 0); // a density that would place none
    expect(crates(g)).toBe(1);
    const at = g.flatMap((row, y) => row.map((c, x) => (c === "brick" ? { x, y } : null))).find(Boolean)!;
    // and never in a spawn pocket, where it would box someone in
    expect(SPAWN_POCKETS.some((p) => p.x === at.x && p.y === at.y)).toBe(false);
  });

  it("scatters about 30% fewer crates on the medium and large boards than at the small board's density", () => {
    for (const size of ["medium", "large"] as const) {
      const { cols, rows, crateChance } = GRID_SIZES[size];
      // the same evenly spread rolls at both densities, so only the density differs
      const total = (chance: number) => {
        let i = 0;
        const roll = () => (i++ * 0.6180339887) % 1;
        let sum = 0;
        for (let b = 0; b < 200; b++) sum += crates(makeGrid(cols, rows, chance, 3, roll));
        return sum;
      };
      expect(Math.abs(total(crateChance) / total(CRATE_CHANCE) - 0.7)).toBeLessThan(0.01);
    }
  });
});

describe("chooseDoorTile: where the exit door hides", () => {
  it("is always under a crate, on every generated board", () => {
    for (const size of ["small", "medium", "large"] as const) {
      const { cols, rows, crateChance } = GRID_SIZES[size];
      for (let i = 0; i < 200; i++) {
        const g = makeGrid(cols, rows, crateChance);
        const door = chooseDoorTile(g);
        expect(door).not.toBeNull();
        expect(g[door!.y][door!.x]).toBe("brick");
      }
    }
  });

  it("can be under any of the crates", () => {
    // three crates; rolls spread across them pick each one
    const g: CellType[][] = [
      ["wall", "wall", "wall", "wall", "wall"],
      ["wall", "brick", "empty", "brick", "wall"],
      ["wall", "empty", "brick", "empty", "wall"],
      ["wall", "wall", "wall", "wall", "wall"],
    ];
    const picks = [0, 0.4, 0.8].map((r) => chooseDoorTile(g, () => r));
    expect(picks).toEqual([{ x: 1, y: 1 }, { x: 3, y: 1 }, { x: 2, y: 2 }]);
  });

  it("is null on a board with no crates at all", () => {
    expect(chooseDoorTile([["wall", "empty", "wall"]])).toBeNull();
  });
});

describe("makeGrid", () => {
  it("has the configured dimensions", () => {
    const g = makeGrid();
    expect(g).toHaveLength(ROWS);
    expect(g.every((row) => row.length === COLS)).toBe(true);
  });

  it("has a solid wall border on every board it generates", () => {
    for (let i = 0; i < 50; i++) {
      const g = makeGrid();
      expect(g[0].every((c) => c === "wall")).toBe(true);
      expect(g[ROWS - 1].every((c) => c === "wall")).toBe(true);
      expect(g.every((row) => row[0] === "wall" && row[COLS - 1] === "wall")).toBe(true);
    }
  });

  it("never blocks a spawn pocket with a crate, across many boards", () => {
    for (let i = 0; i < 300; i++) {
      const g = makeGrid();
      for (const p of SPAWN_POCKETS) expect(g[p.y][p.x]).not.toBe("brick");
    }
  });

  it("regenerates a genuinely different layout each time", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) seen.add(makeGrid().map((r) => r.join("")).join("|"));
    expect(seen.size).toBeGreaterThan(90); // near-certain to differ; a little slack for rare collisions
  });

  it("varies its crate count between boards (not a fixed density bug)", () => {
    const counts = new Set(
      Array.from({ length: 30 }, () => makeGrid().flat().filter((c) => c === "brick").length)
    );
    expect(counts.size).toBeGreaterThan(3);
  });

  it("keeps every non-wall tile reachable from every other, regardless of crates", () => {
    // Walls sit only at (even,even) interior coordinates and never touch each
    // other orthogonally, so the non-wall skeleton is a fully connected grid
    // graph by construction -- crates are obstacles a bomb can clear, not
    // permanent dividers. This must hold for every random layout: a bad board
    // could otherwise seal part of the level off forever.
    const g = makeGrid();
    const passable = (x: number, y: number) => g[y]?.[x] !== undefined && g[y][x] !== "wall";
    const start = { x: 1, y: 1 };
    const seen = new Set<string>([`${start.x},${start.y}`]);
    const queue: Pos[] = [start];
    const dirs = [{ dx: 1, dy: 0 }, { dx: -1, dy: 0 }, { dx: 0, dy: 1 }, { dx: 0, dy: -1 }];
    while (queue.length) {
      const cur = queue.shift()!;
      for (const { dx, dy } of dirs) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        const key = `${nx},${ny}`;
        if (seen.has(key) || !passable(nx, ny)) continue;
        seen.add(key);
        queue.push({ x: nx, y: ny });
      }
    }
    let totalPassable = 0;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (passable(x, y)) totalPassable++;
    expect(seen.size).toBe(totalPassable);
  });
});

describe("nearestEmptyCell", () => {
  const parse = (rows: string[]): CellType[][] =>
    rows.map((r) => [...r].map((ch) => (ch === "#" ? "wall" : ch === "B" ? "brick" : "empty")));

  it("returns the starting cell unchanged when it is already empty", () => {
    const g = parse(["###", "#.#", "###"]);
    expect(nearestEmptyCell(g, { x: 1, y: 1 })).toEqual({ x: 1, y: 1 });
  });

  it("finds the nearest empty cell when starting on a brick", () => {
    const g = parse(["#####", "#B..#", "#####"]);
    expect(nearestEmptyCell(g, { x: 1, y: 1 })).toEqual({ x: 2, y: 1 });
  });

  it("searches through consecutive bricks to reach open floor", () => {
    const g = parse(["######", "#BB..#", "######"]);
    const found = nearestEmptyCell(g, { x: 1, y: 1 });
    expect(g[found.y][found.x]).toBe("empty");
  });

  it("never returns a wall tile, even when it must cross several bricks to avoid one", () => {
    const g = parse(["######", "#BB..#", "#BB#.#", "######"]);
    const found = nearestEmptyCell(g, { x: 1, y: 1 });
    expect(g[found.y]?.[found.x]).toBe("empty");
  });

  it("falls back to the origin when truly nothing empty is reachable", () => {
    // an isolated pocket of bricks walled in on every side
    const g = parse(["#####", "#B#.#", "#B#.#", "#####"]);
    expect(nearestEmptyCell(g, { x: 1, y: 1 })).toEqual({ x: 1, y: 1 });
  });
});

describe("makeEnemies", () => {
  it("always spawns exactly three enemies at the same three corners", () => {
    const spots = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const enemies = makeEnemies(makeGrid());
      expect(enemies).toHaveLength(3);
      for (const e of enemies) spots.add(`${e.x},${e.y}`);
    }
    expect(spots.size).toBe(3);
    expect(spots.has(`${PLAYER_SPAWN.x},${PLAYER_SPAWN.y}`)).toBe(false);
  });

  it("spawns every enemy on genuinely empty floor", () => {
    for (let i = 0; i < 50; i++) {
      const g = makeGrid();
      for (const e of makeEnemies(g)) expect(g[e.y][e.x]).toBe("empty");
    }
  });

  it("gives every enemy clean starting state", () => {
    const fresh = makeEnemies(makeGrid());
    expect(fresh.every((e) => e.state === "alive")).toBe(true);
    expect(fresh.every((e) => e.dyingSince === null)).toBe(true);
    expect(fresh.every((e) => e.facing === null)).toBe(true);
    expect(fresh.every((e) => e.fromX === e.x && e.fromY === e.y && e.movedAt === 0)).toBe(true);
    // the step clock is left for the game to arm against the real clock
    expect(fresh.every((e) => e.moveMs === 0 && e.nextMoveAt === 0)).toBe(true);
  });

  it("spawns one enemy per kind asked for, in that order, at the spawn points in order", () => {
    const g = makeGrid();
    const kinds: EnemyKind[] = ["imp", "ghost", "slime", "imp"];
    const enemies = makeEnemies(g, kinds);
    expect(enemies.map((e) => e.kind)).toEqual(kinds);
    // the same spots a same-sized list of anything else would get
    expect(enemies.map((e) => `${e.x},${e.y}`)).toEqual(
      makeEnemies(g, slimes(4)).map((e) => `${e.x},${e.y}`)
    );
  });

  it("assigns the same ids every round (why a round key is needed for the render)", () => {
    const a = makeEnemies(makeGrid()).map((e) => e.id);
    const b = makeEnemies(makeGrid()).map((e) => e.id);
    expect(a).toEqual(b);
  });

  it("spawns up to eight, one on each spawn point, when the board was built for them", () => {
    for (let i = 0; i < 50; i++) {
      const g = makeGrid(COLS, ROWS, CRATE_CHANCE, MAX_ENEMIES);
      const all = makeEnemies(g, slimes(MAX_ENEMIES));
      expect(all.map(at)).toEqual(enemySpawnPoints(COLS, ROWS).map(at)); // exactly there, never nudged
      for (const e of all) expect(g[e.y][e.x]).toBe("empty");
    }
  });

  it("never spawns more than there are spawn points", () => {
    expect(makeEnemies(makeGrid(COLS, ROWS, CRATE_CHANCE, MAX_ENEMIES), slimes(MAX_ENEMIES + 2))).toHaveLength(MAX_ENEMIES);
  });

  it("still finds open floor for a spawn point a board didn't keep clear", () => {
    // built for three enemies, with a crate on every tile it could have one,
    // then asked for eight: the five extra spawn points are under crates
    const g = makeGrid(COLS, ROWS, 1, 3, () => 0);
    for (const e of makeEnemies(g, slimes(MAX_ENEMIES))) expect(g[e.y][e.x]).toBe("empty");
  });

  it("drops enemies from the end of the list first as the list gets shorter", () => {
    const g = makeGrid(COLS, ROWS, CRATE_CHANCE, MAX_ENEMIES);
    const eight = makeEnemies(g, slimes(8)).map(at);
    for (let n = 0; n < 8; n++) expect(makeEnemies(g, slimes(n)).map(at)).toEqual(eight.slice(0, n));
  });

  it("spawns nothing when asked for zero", () => {
    expect(makeEnemies(makeGrid(), slimes(0))).toEqual([]);
  });
});

describe("enemySpawnPoints: where enemies start", () => {
  const SIZES = [[11, 9], [13, 11], [17, 13]] as const;
  const steps = (p: Pos) => Math.abs(p.x - PLAYER_SPAWN.x) + Math.abs(p.y - PLAYER_SPAWN.y);

  it("fills the far corners first, then the centre, then the edges (right, bottom, top, left)", () => {
    expect(enemySpawnPoints(13, 11)).toEqual([
      { x: 11, y: 1 }, // top-right
      { x: 1, y: 9 }, // bottom-left
      { x: 11, y: 9 }, // bottom-right
      { x: 7, y: 5 }, // centre (column 6 is pillars, so one further from the player)
      { x: 11, y: 5 }, // right edge
      { x: 7, y: 9 }, // bottom edge
      { x: 7, y: 1 }, // top edge
      { x: 1, y: 5 }, // left edge
    ]);
  });

  it("gives eight different tiles on every board, each a crossing of two corridors, never the player's", () => {
    for (const [cols, rows] of SIZES) {
      const points = enemySpawnPoints(cols, rows);
      expect(points).toHaveLength(MAX_ENEMIES);
      expect(new Set(points.map(at)).size).toBe(MAX_ENEMIES);
      const bare = makeGrid(cols, rows, 0); // just the walls (and the one crate every board gets)
      for (const p of points) {
        expect(p.x % 2).toBe(1);
        expect(p.y % 2).toBe(1);
        expect(bare[p.y][p.x]).not.toBe("wall");
        expect(at(p)).not.toBe(at(PLAYER_SPAWN));
      }
    }
  });

  it("keeps every enemy the game spawns at least 6 steps from the player, as the small board's corner always was", () => {
    for (const size of GRID_SIZE_IDS) {
      const { cols, rows } = GRID_SIZES[size];
      for (const difficulty of DIFFICULTY_IDS) {
        const n = DIFFICULTIES[difficulty].enemies[size].length;
        for (const p of enemySpawnPoints(cols, rows).slice(0, n)) expect(steps(p)).toBeGreaterThanOrEqual(6);
      }
    }
  });
});

describe("makeGrid: spawn pockets for every enemy", () => {
  /** A board with a crate on every tile that may have one: whatever is left open was kept clear. */
  const packed = (cols: number, rows: number, enemyCount: number) => makeGrid(cols, rows, 1, enemyCount, () => 0);
  const open = (g: CellType[][], p: Pos) => g[p.y][p.x] === "empty";
  const plus = (p: Pos): Pos[] => [p, { x: p.x + 1, y: p.y }, { x: p.x - 1, y: p.y }, { x: p.x, y: p.y + 1 }, { x: p.x, y: p.y - 1 }];

  it("keeps each spawn point in use clear, with every tile beside it", () => {
    const g = packed(COLS, ROWS, MAX_ENEMIES);
    const [, , , centre, right] = enemySpawnPoints(COLS, ROWS);
    for (const p of plus(centre)) expect(open(g, p)).toBe(true); // out on the board: the tile and all four sides
    // on an edge: the tile and the three sides that aren't the wall
    expect([right, { x: right.x - 1, y: right.y }, { x: right.x, y: right.y - 1 }, { x: right.x, y: right.y + 1 }].every((p) => open(g, p))).toBe(true);
  });

  it("only keeps clear the spawn points the round will use, so smaller lineups keep their crates", () => {
    const points = enemySpawnPoints(COLS, ROWS);
    for (let n = 3; n <= MAX_ENEMIES; n++) {
      const g = packed(COLS, ROWS, n);
      points.forEach((p, i) => expect(open(g, p)).toBe(i < n));
    }
    // fewer than three still keeps all three corners clear, as it always has
    const two = packed(COLS, ROWS, 2);
    expect(points.slice(0, 3).every((p) => open(two, p))).toBe(true);
    expect(open(two, points[3])).toBe(false);
  });

  it("builds the same boards as before for three enemies or fewer", () => {
    // the original clear zones: the player's corner and the three enemy corners
    for (const n of [0, 1, 2, 3]) {
      const g = packed(COLS, ROWS, n);
      const cleared = g.flatMap((row, y) => row.map((c, x) => (c === "empty" ? `${x},${y}` : null))).filter(Boolean);
      expect(cleared.sort()).toEqual(SPAWN_POCKETS.map(at).sort());
    }
  });

  it("never covers a spawn point in use, on any board the game builds", () => {
    for (const size of GRID_SIZE_IDS) {
      const { cols, rows, crateChance } = GRID_SIZES[size];
      for (const difficulty of DIFFICULTY_IDS) {
        const kinds = DIFFICULTIES[difficulty].enemies[size];
        for (let i = 0; i < 40; i++) {
          const g = makeGrid(cols, rows, crateChance, kinds.length);
          const enemies = makeEnemies(g, kinds);
          expect(enemies.map(at)).toEqual(enemySpawnPoints(cols, rows).slice(0, kinds.length).map(at));
          for (const e of enemies) expect(open(g, e)).toBe(true);
        }
      }
    }
  });
});

describe("custom board sizes (the menu's grid-size choice)", () => {
  it("makeGrid honours explicit cols/rows instead of the fixed constants", () => {
    const g = makeGrid(11, 9);
    expect(g).toHaveLength(9);
    expect(g.every((row) => row.length === 11)).toBe(true);
  });

  it("still walls the border and keeps every spawn pocket clear at a smaller size", () => {
    const cols = 11;
    const rows = 9;
    const pockets: Pos[] = [
      { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 },
      { x: cols - 2, y: 1 }, { x: cols - 3, y: 1 }, { x: cols - 2, y: 2 },
      { x: 1, y: rows - 2 }, { x: 2, y: rows - 2 }, { x: 1, y: rows - 3 },
      { x: cols - 2, y: rows - 2 }, { x: cols - 3, y: rows - 2 }, { x: cols - 2, y: rows - 3 },
    ];
    for (let i = 0; i < 100; i++) {
      const g = makeGrid(cols, rows);
      expect(g[0].every((c) => c === "wall")).toBe(true);
      expect(g[rows - 1].every((c) => c === "wall")).toBe(true);
      for (const p of pockets) expect(g[p.y][p.x]).not.toBe("brick");
    }
  });

  it("also works at a larger size", () => {
    const cols = 17;
    const rows = 13;
    const g = makeGrid(cols, rows);
    expect(g).toHaveLength(rows);
    expect(g.every((row) => row.length === cols)).toBe(true);
    expect(g[0].every((c) => c === "wall") && g[rows - 1].every((c) => c === "wall")).toBe(true);
  });

  it("makeEnemies derives its spawn corners from the grid it is given, not the fixed constants", () => {
    const cols = 11;
    const rows = 9;
    const g = makeGrid(cols, rows);
    const enemies = makeEnemies(g, slimes(3));
    expect(enemies).toHaveLength(3);
    for (const e of enemies) {
      expect(e.x).toBeGreaterThanOrEqual(0);
      expect(e.x).toBeLessThan(cols);
      expect(e.y).toBeGreaterThanOrEqual(0);
      expect(e.y).toBeLessThan(rows);
      expect(g[e.y][e.x]).toBe("empty");
    }
    // genuinely at the smaller board's corners, not the original 13x11 ones
    expect(enemies.some((e) => e.x === cols - 2 && e.y === 1)).toBe(true);
  });

  it("keeps every non-wall tile reachable at every menu-offered size", () => {
    for (const [cols, rows] of [[11, 9], [13, 11], [17, 13]] as const) {
      const g = makeGrid(cols, rows);
      const passable = (x: number, y: number) => g[y]?.[x] !== undefined && g[y][x] !== "wall";
      const seen = new Set<string>(["1,1"]);
      const queue: Pos[] = [{ x: 1, y: 1 }];
      const dirs = [{ dx: 1, dy: 0 }, { dx: -1, dy: 0 }, { dx: 0, dy: 1 }, { dx: 0, dy: -1 }];
      while (queue.length) {
        const cur = queue.shift()!;
        for (const { dx, dy } of dirs) {
          const nx = cur.x + dx, ny = cur.y + dy, key = `${nx},${ny}`;
          if (seen.has(key) || !passable(nx, ny)) continue;
          seen.add(key);
          queue.push({ x: nx, y: ny });
        }
      }
      let totalPassable = 0;
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (passable(x, y)) totalPassable++;
      expect(seen.size).toBe(totalPassable);
    }
  });
});
