import { describe, expect, it } from "vitest";
import {
  CINDER_COLORS,
  CRATE_BREAK_MS,
  CRATE_BREAK_VARIANTS,
  CRATE_FLASH_MS,
  CRATE_RING_MS,
  SPLINTER_COLORS,
  crateBreakExtras,
  crateDebrisSpec,
  crateShards,
  crateVariantFor,
} from "../src/crateBreaks";
import type { Particle } from "../src/bomberman.types";

describe("crateBreakExtras: the splinters and embers every crate throws off", () => {
  /** A crate centred at (100, 60), breaking 120ms into the blast. */
  function extras(roll: () => number = Math.random) {
    let id = 0;
    return crateBreakExtras({ x: 100, y: 60, delay: 120, nextId: () => ++id, roll });
  }
  const splinters = (ps: Particle[]) => ps.filter((p) => p.shape === "splinter");
  const embers = (ps: Particle[]) => ps.filter((p) => p.shape === "cinder");
  /** A spread of rolls, so the checks below hold across the whole range, not one lucky draw. */
  const ROLLS = [0, 0.25, 0.5, 0.75, 0.999];

  it("throws 5 to 7 splinters and 4 to 6 embers", () => {
    expect(splinters(extras(() => 0))).toHaveLength(5);
    expect(embers(extras(() => 0))).toHaveLength(4);
    expect(splinters(extras(() => 0.999))).toHaveLength(7);
    expect(embers(extras(() => 0.999))).toHaveLength(6);
  });

  it("flings the splinters further than the chunks", () => {
    const furthestChunk = Math.max(...CRATE_BREAK_VARIANTS.map((v) => crateDebrisSpec(v).distMax));
    let furthestSplinter = 0;
    for (const r of ROLLS) {
      for (const s of splinters(extras(() => r))) {
        const reach = Math.hypot(s.tx, s.ty + 4); // without the lift
        expect(reach).toBeGreaterThanOrEqual(34 - 1e-9);
        expect(reach).toBeLessThanOrEqual(62 + 1e-9);
        furthestSplinter = Math.max(furthestSplinter, reach);
      }
    }
    expect(furthestSplinter).toBeGreaterThan(furthestChunk);
  });

  it("spins the splinters, in light wood that reads apart from the chunks", () => {
    const spins = new Set<number>();
    for (const r of ROLLS) {
      for (const s of splinters(extras(() => r))) {
        expect(SPLINTER_COLORS).toContain(s.color);
        spins.add(Math.round(s.rotation));
      }
    }
    expect([...spins].some((r) => Math.abs(r) >= 360)).toBe(true); // a full turn or more, at the top end
    expect(Math.max(...[...spins].map(Math.abs))).toBeLessThanOrEqual(540);
  });

  it("sends every ember up, and keeps them glowing longer than the blast lasts", () => {
    for (const r of ROLLS) {
      for (const e of embers(extras(() => r))) {
        expect(e.ty).toBeLessThanOrEqual(-26);
        expect(Math.abs(e.tx)).toBeLessThanOrEqual(10); // a sway, not a fling
        expect(e.duration).toBeGreaterThanOrEqual(900);
        expect(CINDER_COLORS).toContain(e.color);
      }
    }
  });

  it("starts nothing before the flame reaches the crate, and the embers just after it breaks", () => {
    for (const r of ROLLS) {
      const ps = extras(() => r);
      for (const p of ps) expect(p.delay).toBeGreaterThanOrEqual(120);
      for (const e of embers(ps)) expect(e.delay).toBeGreaterThanOrEqual(120 + 60);
    }
  });

  it("takes every id from nextId, so none clash with the blast's own particles", () => {
    const ps = extras();
    expect(new Set(ps.map((p) => p.id)).size).toBe(ps.length);
    expect(Math.min(...ps.map((p) => p.id))).toBe(1);
  });

  // The pop and the ring are drawn with the crate's shards, which are removed
  // CRATE_BREAK_MS after the flame reaches it -- so both must be over by then.
  it("the pop and the shockwave ring are over before the crate's pieces are cleared away", () => {
    expect(CRATE_FLASH_MS).toBeLessThanOrEqual(CRATE_BREAK_MS);
    expect(CRATE_RING_MS).toBeLessThanOrEqual(CRATE_BREAK_MS);
    expect(CRATE_FLASH_MS).toBeLessThan(CRATE_RING_MS); // the pop comes and goes first
  });
});

describe("crateVariantFor", () => {
  it("defines exactly four distinct variants", () => {
    expect(new Set(CRATE_BREAK_VARIANTS).size).toBe(4);
  });

  it("is deterministic for a given tile", () => {
    expect(crateVariantFor(4, 7)).toBe(crateVariantFor(4, 7));
  });

  it("never gives orthogonally adjacent crates the same variant", () => {
    const seen = new Set<string>();
    let clash = false;
    for (let y = 0; y < 11; y++) {
      for (let x = 0; x < 13; x++) {
        const v = crateVariantFor(x, y);
        seen.add(v);
        if (v === crateVariantFor(x + 1, y) || v === crateVariantFor(x, y + 1)) clash = true;
      }
    }
    expect(clash).toBe(false);
    expect(seen.size).toBe(4); // all four actually appear across a normal board
  });
});

describe("crateShards / crateDebrisSpec", () => {
  it("every variant has its own shard geometry", () => {
    const unique = new Set(CRATE_BREAK_VARIANTS.map((v) => JSON.stringify(crateShards(v))));
    expect(unique.size).toBe(4);
  });

  it("every variant has its own debris feel", () => {
    const unique = new Set(CRATE_BREAK_VARIANTS.map((v) => JSON.stringify(crateDebrisSpec(v))));
    expect(unique.size).toBe(4);
  });

  it("burst throws debris upward, crumble drops it downward", () => {
    expect(crateDebrisSpec("burst").riseBias).toBeLessThan(0);
    expect(crateDebrisSpec("crumble").riseBias).toBeGreaterThan(0);
  });

  it("every variant produces exactly four shards, one per quadrant", () => {
    for (const v of CRATE_BREAK_VARIANTS) {
      const shards = crateShards(v);
      expect(shards).toHaveLength(4);
      const quadrants = new Set(shards.map((s) => `${s.qx},${s.qy}`));
      expect(quadrants).toEqual(new Set(["0,0", "1,0", "0,1", "1,1"]));
    }
  });
});
