import { describe, expect, it } from "vitest";
import { COLS, PLAYER_SPAWN, ROWS } from "../src/bomberman.types";
import type { CellType, Pos } from "../src/bomberman.types";
import { makeEnemies, makeGrid, nearestEmptyCell } from "../src/gridGeneration";
import type { EnemyKind } from "../src/enemyKinds";

/** `n` enemies of one kind -- for the tests that are only about spawn spots. */
const slimes = (n: number): EnemyKind[] => Array<EnemyKind>(n).fill("slime");

// The three enemy spawn corners plus the player's, each with its own 3-cell
// clear pocket -- these must never be blocked by a randomly placed crate.
const SPAWN_POCKETS: Pos[] = [
  { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 },
  { x: COLS - 2, y: 1 }, { x: COLS - 3, y: 1 }, { x: COLS - 2, y: 2 },
  { x: 1, y: ROWS - 2 }, { x: 2, y: ROWS - 2 }, { x: 1, y: ROWS - 3 },
  { x: COLS - 2, y: ROWS - 2 }, { x: COLS - 3, y: ROWS - 2 }, { x: COLS - 2, y: ROWS - 3 },
];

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

  it("spawns a fourth enemy at the board's centre when asked for one", () => {
    const g = makeGrid();
    const four = makeEnemies(g, slimes(4));
    expect(four).toHaveLength(4);
    // sits on genuinely open floor like every other spawn -- nearestEmptyCell
    // covers it landing on a wall pillar or a crate at the exact centre tile
    for (const e of four) expect(g[e.y][e.x]).toBe("empty");
  });

  it("drops enemies from the end of the list first as the list gets shorter", () => {
    const g = makeGrid();
    const three = makeEnemies(g, slimes(3)).map((e) => `${e.x},${e.y}`);
    const two = makeEnemies(g, slimes(2)).map((e) => `${e.x},${e.y}`);
    const one = makeEnemies(g, slimes(1)).map((e) => `${e.x},${e.y}`);
    expect(two).toEqual(three.slice(0, 2));
    expect(one).toEqual(three.slice(0, 1));
  });

  it("spawns nothing when asked for zero", () => {
    expect(makeEnemies(makeGrid(), slimes(0))).toEqual([]);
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
