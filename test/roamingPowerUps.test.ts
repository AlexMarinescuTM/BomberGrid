import { describe, expect, it } from "vitest";
import type { CellType } from "../src/bomberman.types";
import { POWERUP_KINDS } from "../src/powerUps";
import type { PowerUpDrop, PowerUpKind } from "../src/powerUps";
import {
  ROAMING_POWERUP_MS,
  chooseRoamingTile,
  nextRoamingKind,
  swapRoamingDrop,
  roamingSpawnTiles,
} from "../src/roamingPowerUps";

const parse = (rows: string[]): CellType[][] =>
  rows.map((r) => [...r].map((ch) => (ch === "#" ? "wall" : ch === "B" ? "brick" : "empty")));

const key = (p: { x: number; y: number }) => `${p.x},${p.y}`;

describe("ROAMING_POWERUP_MS", () => {
  it("is the 10 second cadence the mechanic is specified around", () => {
    expect(ROAMING_POWERUP_MS).toBe(10000);
  });
});

describe("roamingSpawnTiles", () => {
  it("returns only open floor -- never a wall, never a crate", () => {
    const grid = parse(["#####", "#.B.#", "#B.B#", "#####"]);
    const tiles = roamingSpawnTiles(grid, []);
    expect(tiles.map(key).sort()).toEqual(["1,1", "2,2", "3,1"]);
  });

  it("excludes tiles something is already standing on", () => {
    const grid = parse(["#####", "#...#", "#####"]);
    const tiles = roamingSpawnTiles(grid, [{ x: 2, y: 1 }]);
    expect(tiles.map(key).sort()).toEqual(["1,1", "3,1"]);
  });

  it("returns nothing when the board has no open floor at all", () => {
    expect(roamingSpawnTiles(parse(["###", "#B#", "###"]), [])).toEqual([]);
  });

  it("returns nothing when every open tile is occupied", () => {
    const grid = parse(["####", "#..#", "####"]);
    const blocked = [{ x: 1, y: 1 }, { x: 2, y: 1 }];
    expect(roamingSpawnTiles(grid, blocked)).toEqual([]);
  });
});

describe("chooseRoamingTile", () => {
  const grid = parse(["#####", "#...#", "#.B.#", "#####"]);

  it("only ever picks open floor, across many rolls", () => {
    for (let i = 0; i < 2000; i++) {
      const tile = chooseRoamingTile({ grid, blocked: [] })!;
      expect(grid[tile.y][tile.x]).toBe("empty");
    }
  });

  it("never picks a blocked tile", () => {
    const blocked = [{ x: 1, y: 1 }, { x: 2, y: 1 }];
    for (let i = 0; i < 2000; i++) {
      const tile = chooseRoamingTile({ grid, blocked })!;
      expect(blocked.some((b) => b.x === tile.x && b.y === tile.y)).toBe(false);
    }
  });

  it("relocates: never returns the tile it was told to avoid", () => {
    const avoid = { x: 1, y: 1 };
    for (let i = 0; i < 2000; i++) {
      const tile = chooseRoamingTile({ grid, blocked: [], avoid })!;
      expect(key(tile)).not.toBe(key(avoid));
    }
  });

  it("reuses the only free tile rather than failing to spawn", () => {
    // a board down to one legal tile, which is also the one to avoid
    const tiny = parse(["###", "#.#", "###"]);
    const avoid = { x: 1, y: 1 };
    expect(chooseRoamingTile({ grid: tiny, blocked: [], avoid })).toEqual(avoid);
  });

  it("returns null when there is genuinely nowhere to go", () => {
    expect(chooseRoamingTile({ grid: parse(["###", "#B#", "###"]), blocked: [] })).toBeNull();
    const full = parse(["####", "#..#", "####"]);
    expect(
      chooseRoamingTile({ grid: full, blocked: [{ x: 1, y: 1 }, { x: 2, y: 1 }] })
    ).toBeNull();
  });

  it("can reach every legal tile given enough rolls", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 5000; i++) seen.add(key(chooseRoamingTile({ grid, blocked: [] })!));
    expect(seen).toEqual(new Set(roamingSpawnTiles(grid, []).map(key)));
  });

  it("respects an injected roll for deterministic placement", () => {
    const tiles = roamingSpawnTiles(grid, []);
    expect(chooseRoamingTile({ grid, blocked: [], roll: () => 0 })).toEqual(tiles[0]);
    // 0.999... must clamp to the last tile rather than overrun the array
    expect(chooseRoamingTile({ grid, blocked: [], roll: () => 0.999999 })).toEqual(
      tiles[tiles.length - 1]
    );
  });
});

describe("swapRoamingDrop", () => {
  const drop = (id: number, kind: PowerUpKind = "pierce"): PowerUpDrop => ({
    id,
    x: id,
    y: 1,
    kind,
    expiresAt: 10000,
  });

  it("removes the outgoing roaming drop and adds the incoming one", () => {
    const outgoing = drop(1);
    const incoming = drop(2, "kick");
    const next = swapRoamingDrop([outgoing], 1, incoming);
    expect(next.map((d) => d.id)).toEqual([2]);
  });

  it("leaves crate and enemy drops alone -- they run on their own clock", () => {
    const outgoing = drop(1);
    const fromACrate = drop(7, "invincible");
    const incoming = drop(2, "kick");
    const next = swapRoamingDrop([outgoing, fromACrate], 1, incoming);
    expect(next.map((d) => d.id).sort()).toEqual([2, 7]);
  });

  it("just adds when there is no roaming drop yet (the very first spawn)", () => {
    const incoming = drop(2);
    expect(swapRoamingDrop([], null, incoming).map((d) => d.id)).toEqual([2]);
  });

  it("does not remove anything when the outgoing drop was already collected", () => {
    const fromACrate = drop(7);
    const incoming = drop(2);
    // id 1 is gone -- the player picked it up before the swap landed
    const next = swapRoamingDrop([fromACrate], 1, incoming);
    expect(next.map((d) => d.id).sort()).toEqual([2, 7]);
  });

  it("never leaves two roaming drops behind across repeated swaps", () => {
    let drops: PowerUpDrop[] = [];
    let roamingId: number | null = null;
    for (let i = 1; i <= 10; i++) {
      const incoming = drop(i);
      drops = swapRoamingDrop(drops, roamingId, incoming);
      roamingId = incoming.id;
      expect(drops).toHaveLength(1); // exactly one in play, every time
    }
  });

  it("does not mutate the array it is given", () => {
    const drops = [drop(1)];
    const before = JSON.stringify(drops);
    swapRoamingDrop(drops, 1, drop(2));
    expect(JSON.stringify(drops)).toBe(before);
  });
});

describe("nextRoamingKind", () => {
  it("returns a known power-up kind", () => {
    for (let i = 0; i < 2000; i++) {
      expect(POWERUP_KINDS).toContain(nextRoamingKind(null));
    }
  });

  it("never repeats the kind that is being replaced", () => {
    for (const previous of POWERUP_KINDS) {
      for (let i = 0; i < 2000; i++) {
        expect(nextRoamingKind(previous)).not.toBe(previous);
      }
    }
  });

  it("spreads evenly across the remaining kinds", () => {
    const counts: Record<string, number> = {};
    const N = 30000;
    for (let i = 0; i < N; i++) {
      const k = nextRoamingKind("invincible");
      counts[k] = (counts[k] ?? 0) + 1;
    }
    const others = POWERUP_KINDS.filter((k) => k !== "invincible");
    const expected = 1 / others.length;
    for (const k of others) {
      expect(Math.abs(counts[k] / N - expected)).toBeLessThan(0.03);
    }
  });

  it("can reach every kind when there is no previous one", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 5000; i++) seen.add(nextRoamingKind(null));
    expect(seen).toEqual(new Set(POWERUP_KINDS));
  });
});

describe("nextRoamingKind with a shield factor (the difficulty's shieldDropFactor)", () => {
  /** A small seeded generator (mulberry32), so a long run is the same run every time. */
  function seeded(seed: number) {
    let s = seed;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** The share of shields over a long run of roaming swaps, each following the last. */
  function longRunShieldShare(shieldFactor: number) {
    const roll = seeded(7);
    const N = 60000;
    let previous: PowerUpKind | null = null;
    let shields = 0;
    for (let i = 0; i < N; i++) {
      previous = nextRoamingKind(previous, roll, shieldFactor);
      if (previous === "invincible") shields++;
    }
    return shields / N;
  }

  // The no-repeat rule pulls the long run back towards shields; without
  // correcting for it, 0.7 would only cut them by about 22% (a 25.9% share).
  it("over a round, 0.7 makes shields 30% fewer -- the no-repeat rule doesn't water it down", () => {
    expect(Math.abs(longRunShieldShare(0.7) - (1 / 3) * 0.7)).toBeLessThan(0.01);
  });

  it("at 1, shields keep their even third", () => {
    expect(Math.abs(longRunShieldShare(1) - 1 / 3)).toBeLessThan(0.01);
  });

  it("still never repeats the kind being replaced", () => {
    const roll = seeded(11);
    for (const previous of POWERUP_KINDS) {
      for (let i = 0; i < 2000; i++) expect(nextRoamingKind(previous, roll, 0.7)).not.toBe(previous);
    }
  });
});
