import { COLS, CRATE_CHANCE, PLAYER_SPAWN, ROWS } from "./bomberman.types";
import type { CellType, Pos, Enemy } from "./bomberman.types";
import type { EnemyKind } from "./enemyKinds";
import { pickRandom } from "./randomPick";

/**
 * Where enemies start, in the order they're filled: the three corners away
 * from the player, then the centre, then the middle of each edge, far edges
 * first. A lineup of n enemies takes the first n.
 *
 * Every point is a crossing of two corridors (odd x and odd y), so an enemy has
 * a way out in every direction the board allows. On boards whose middle row or
 * column is a row of pillars, the middle is nudged one tile further from the
 * player. Sized off the board it's given, so it works for any odd-sized board.
 *
 * The order keeps enemies away from the player: the closest point a game
 * lineup reaches is 6 steps away on every board (the small board's bottom-left
 * corner, the medium board's top edge, the large board's left edge), as close
 * as the small board's corner always was. A test holds every lineup to that.
 */
export function enemySpawnPoints(cols: number, rows: number): Pos[] {
  const awayFromPlayer = (v: number) => (v % 2 === 0 ? v + 1 : v);
  const midX = awayFromPlayer(Math.floor(cols / 2));
  const midY = awayFromPlayer(Math.floor(rows / 2));
  return [
    { x: cols - 2, y: 1 }, // top-right
    { x: 1, y: rows - 2 }, // bottom-left
    { x: cols - 2, y: rows - 2 }, // bottom-right
    { x: midX, y: midY }, // centre
    { x: cols - 2, y: midY }, // right edge
    { x: midX, y: rows - 2 }, // bottom edge
    { x: midX, y: 1 }, // top edge
    { x: 1, y: midY }, // left edge
  ];
}

/** The most enemies a round can have: one per spawn point. */
export const MAX_ENEMIES = enemySpawnPoints(COLS, ROWS).length;

/**
 * A spawn pocket: the spawn tile and every open tile beside it, kept free of
 * crates so whoever starts there isn't boxed in. For a corner that's the tile
 * and its two neighbours along the walls; out on the board, the tile and up to
 * four. Read off the bare layout, before any crate is placed.
 */
function spawnPocket(grid: readonly CellType[][], p: Pos): Pos[] {
  const sides = [
    { x: p.x + 1, y: p.y },
    { x: p.x - 1, y: p.y },
    { x: p.x, y: p.y + 1 },
    { x: p.x, y: p.y - 1 },
  ];
  return [p, ...sides.filter((s) => grid[s.y]?.[s.x] === "empty")];
}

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
 *
 * `enemyCount` is how many enemies the round will spawn, so their spawn
 * pockets stay clear (see enemySpawnPoints). The three corners are always
 * kept clear, however few enemies there are, as they always have been.
 */
export function makeGrid(
  cols: number = COLS,
  rows: number = ROWS,
  crateChance: number = CRATE_CHANCE,
  enemyCount: number = 3,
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
  // scatter bricks, but keep the player's and every enemy's spawn pocket clear
  const spawns = [PLAYER_SPAWN, ...enemySpawnPoints(cols, rows).slice(0, Math.max(3, enemyCount))];
  const clearZones: Pos[] = spawns.flatMap((p) => spawnPocket(grid, p));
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
 * Spawns up to MAX_ENEMIES enemies at the board's spawn points
 * (enemySpawnPoints): the three corners away from the player first (top-left
 * is always the player's), then the centre and the edges. One enemy per entry
 * in `kinds`, in that order, so a shorter lineup just takes the first spots.
 *
 * Sized off `grid` itself rather than the fixed COLS/ROWS constants, so it
 * works for whatever board dimensions `makeGrid` was actually called with.
 * nearestEmptyCell is a safety net for a board built without this lineup's
 * pockets cleared; the game never builds one.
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
  const spots = enemySpawnPoints(cols, rows).slice(0, kinds.length);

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
