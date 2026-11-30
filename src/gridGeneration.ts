import { COLS, CRATE_CHANCE, ROWS } from "./bomberman.types";
import type { CellType, Pos, Enemy } from "./bomberman.types";
import type { EnemyKind } from "./enemyKinds";
import { pickRandom } from "./randomPick";

/**
 * Builds a procedurally generated board of the given size.
 *
 * `crateChance` is the odds each free tile starts as a crate. The game always
 * passes its grid size's own `crateChance` (bigger boards get fewer). The
 * defaults are only for callers that pass nothing, such as tests: `cols`/`rows`
 * default to the medium board's 13x11, but `crateChance` to CRATE_CHANCE, the
 * small board's original density -- so `makeGrid()` is a medium-sized board
 * with *more* crates than the game puts on one. `roll` is injectable so a test
 * can decide exactly which tiles get one.
 */
export function makeGrid(
  cols: number = COLS,
  rows: number = ROWS,
  crateChance: number = CRATE_CHANCE,
  roll: () => number = Math.random
): CellType[][] {
  const grid: CellType[][] = [];
  for (let y = 0; y < rows; y++) {
    const row: CellType[] = [];
    for (let x = 0; x < cols; x++) {
      if (x === 0 || y === 0 || x === cols - 1 || y === rows - 1) {
        row.push("wall");
      } else if (x % 2 === 0 && y % 2 === 0) {
        row.push("wall");
      } else {
        row.push("empty");
      }
    }
    grid.push(row);
  }
  // scatter bricks, but keep the player's and every enemy's spawn corner clear
  const clearZones: Pos[] = [
    { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 },
    { x: cols - 2, y: rows - 2 }, { x: cols - 3, y: rows - 2 }, { x: cols - 2, y: rows - 3 },
    { x: cols - 2, y: 1 }, { x: cols - 3, y: 1 }, { x: cols - 2, y: 2 },
    { x: 1, y: rows - 2 }, { x: 2, y: rows - 2 }, { x: 1, y: rows - 3 },
  ];
  const eligible: Pos[] = [];
  let crates = 0;
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (grid[y][x] !== "empty") continue;
      if (clearZones.some((p) => p.x === x && p.y === y)) continue;
      eligible.push({ x, y });
      if (roll() < crateChance) {
        grid[y][x] = "brick";
        crates++;
      }
    }
  }
  // The exit door hides under a crate (see chooseDoorTile), so a board always
  // has at least one -- however unlikely a board with none is, it would leave
  // the round with no way out.
  if (crates === 0 && eligible.length > 0) {
    const p = pickRandom(eligible, roll);
    grid[p.y][p.x] = "brick";
  }
  return grid;
}

/**
 * Picks the crate the exit door hides under: any crate on the board, at
 * random. Blowing that crate up reveals the door. Null only for a board with
 * no crates at all, which makeGrid never builds.
 */
export function chooseDoorTile(grid: readonly CellType[][], roll: () => number = Math.random): Pos | null {
  const crates: Pos[] = [];
  grid.forEach((row, y) => row.forEach((cell, x) => cell === "brick" && crates.push({ x, y })));
  return crates.length > 0 ? pickRandom(crates, roll) : null;
}

// Finds the nearest "empty" cell to the given spot via BFS, used as a safety
// net so an enemy (or anything else) never spawns embedded inside a brick/wall.
export function nearestEmptyCell(grid: CellType[][], from: Pos): Pos {
  if (grid[from.y]?.[from.x] === "empty") return from;
  const seen = new Set<string>([`${from.x},${from.y}`]);
  const queue: Pos[] = [from];
  const dirs = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
  ];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const { dx, dy } of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const key = `${nx},${ny}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (grid[ny]?.[nx] === undefined) continue;
      if (grid[ny][nx] === "empty") return { x: nx, y: ny };
      if (grid[ny][nx] === "brick") queue.push({ x: nx, y: ny }); // can still search through/around bricks
    }
  }
  return from; // fallback, should not happen
}

/**
 * Spawns up to four enemies at fixed points around the board: the three
 * original corners (top-right, bottom-left, bottom-right -- top-left is
 * always the player's), plus the centre for a difficulty that wants a fourth.
 * One enemy per entry in `kinds`, in that order, so fewer than three just
 * takes the first spots -- "easy" drops the bottom-right enemy rather than
 * picking arbitrarily.
 *
 * Sized off `grid` itself rather than the fixed COLS/ROWS constants, so it
 * works for whatever board dimensions `makeGrid` was actually called with.
 *
 * Their step clocks start unset (0); the game arms them against the real
 * clock when the round starts -- see armEnemies in useBombermanGame.
 */
export function makeEnemies(
  grid: CellType[][],
  kinds: readonly EnemyKind[] = ["slime", "slime", "slime"]
): Enemy[] {
  const cols = grid[0]?.length ?? COLS;
  const rows = grid.length || ROWS;
  const spots = [
    { x: cols - 2, y: 1 },
    { x: 1, y: rows - 2 },
    { x: cols - 2, y: rows - 2 },
    { x: Math.floor(cols / 2), y: Math.floor(rows / 2) },
  ].slice(0, kinds.length);

  return spots.map((p, i) => {
    const safe = nearestEmptyCell(grid, p);
    return {
      ...safe,
      id: i,
      kind: kinds[i],
      state: "alive" as const,
      dyingSince: null,
      facing: null,
      fromX: safe.x,
      fromY: safe.y,
      movedAt: 0,
      moveMs: 0,
      nextMoveAt: 0,
    };
  });
}
