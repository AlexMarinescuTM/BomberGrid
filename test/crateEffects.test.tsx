import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Bomberman from "../src/bomberman";
import { BOMB_FUSE_MS } from "../src/bomberman.types";
import { CRATE_FLASH_MS, CRATE_RING_MS } from "../src/crateBreaks";
import { DEFAULT_SETTINGS } from "../src/gameSettings";
import { BACKGROUNDS, BACKGROUND_IDS, tileImage } from "../src/backgrounds";
import type { BackgroundId } from "../src/backgrounds";

// A crate breaking, on screen: the pop and the shockwave ring drawn with its
// shards, and the splinters and embers among the particles. The real board,
// with a crate added beside spawn so the player's first bomb breaks it. The
// odds behind the splinters and embers are tested in crateBreaks.test.ts.
vi.mock("../src/sfx", () => ({
  playSfx: vi.fn(),
  unlockAudio: vi.fn(),
  setSoundEnabled: vi.fn(),
}));
vi.mock("../src/gridGeneration", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/gridGeneration")>();
  return {
    ...real,
    // (2,1) is in the player's spawn pocket, normally always open floor
    makeGrid: (...args: Parameters<typeof real.makeGrid>) => {
      const grid = real.makeGrid(...args);
      grid[1][2] = "brick";
      return grid;
    },
  };
});

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderGame(background?: BackgroundId) {
  return render(
    <Bomberman
      settings={DEFAULT_SETTINGS}
      onBackToMenu={vi.fn()}
      audioSettings={{ soundEnabled: false }}
      onChangeAudioSettings={vi.fn()}
      background={background}
    />
  );
}

/** A bomb on spawn, and the fuse run out: the crate beside it is breaking. */
function breakTheCrate() {
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: " " }));
    window.dispatchEvent(new KeyboardEvent("keyup", { key: " " }));
  });
  act(() => {
    vi.advanceTimersByTime(BOMB_FUSE_MS + 50);
  });
}

const fx = (container: HTMLElement, name: string) =>
  [...container.querySelectorAll<HTMLElement>(`[data-fx="${name}"]`)];

describe("a crate breaking, on screen", () => {
  it("shows none of it before anything breaks", () => {
    const { container } = renderGame();
    for (const name of ["crate-flash", "crate-ring", "splinter", "cinder"]) expect(fx(container, name)).toHaveLength(0);
  });

  it("pops on the crate's tile, then sends a shockwave ring out from it", () => {
    const { container } = renderGame();
    breakTheCrate();

    const [flash] = fx(container, "crate-flash");
    const [ring] = fx(container, "crate-ring");
    expect(flash.style.animation).toContain(`crate-flash ${CRATE_FLASH_MS}ms`);
    expect(ring.style.animation).toContain(`crate-ring ${CRATE_RING_MS}ms`);
    expect(ring.style.borderRadius).toBe("50%"); // a ring, not a box
  });

  it("keeps the pop and the ring hidden until the flame reaches the crate", () => {
    // Their resting look is invisible; only the animation shows them, and it
    // starts after the crate's delay. Otherwise they'd sit on the tile for that
    // delay, before the blast got there.
    const { container } = renderGame();
    breakTheCrate();
    for (const name of ["crate-flash", "crate-ring"]) {
      const [el] = fx(container, name);
      expect(el.style.opacity).toBe("0");
      expect(el.style.animation).toContain("forwards");
    }
  });

  it("throws splinters and embers, drawn as thin slivers and tiny specks", () => {
    const { container } = renderGame();
    breakTheCrate();

    const splinters = fx(container, "splinter");
    const embers = fx(container, "cinder");
    expect(splinters.length).toBeGreaterThanOrEqual(5);
    expect(embers.length).toBeGreaterThanOrEqual(4);
    for (const s of splinters) {
      expect(s.style.height).toBe("2px"); // a sliver
      expect(parseInt(s.style.width)).toBeGreaterThanOrEqual(6);
      expect(s.style.animation).toContain("px-splinter");
    }
    for (const e of embers) {
      expect(parseInt(e.style.width)).toBeLessThanOrEqual(3); // a speck
      expect(e.style.animation).toContain("px-cinder");
    }
  });
});

describe("a crate breaking, in each background", () => {
  /** "#rrggbb" as the browser reads a colour back out of a style. */
  const rgb = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return `rgb(${r}, ${g}, ${b})`;
  };
  const shards = (container: HTMLElement) =>
    [...container.querySelectorAll<HTMLElement>("div")].filter((d) =>
      /^crate-(shatter|crumble|burst|splinter) /.test(d.style.animation)
    );
  const chunks = (container: HTMLElement) =>
    [...container.querySelectorAll<HTMLElement>("div")].filter(
      (d) => d.style.animation.startsWith("px-shard") && d.style.background !== ""
    );

  it.each(BACKGROUND_IDS)("in %s, the pieces carry its crate and its outline", (id) => {
    const { container } = renderGame(id);
    breakTheCrate();
    const { art, crateImages } = BACKGROUNDS[id];
    const pieces = shards(container);
    expect(pieces).toHaveLength(4);
    for (const piece of pieces) {
      // the crate stood at (2, 1)
      expect(piece.style.backgroundImage).toBe(tileImage(crateImages, 2, 1));
      expect(piece.style.boxShadow).toContain(art.debris.ink);
    }
  });

  it.each(BACKGROUND_IDS)("in %s, the splinters and chunks are its own colours", (id) => {
    const { container } = renderGame(id);
    breakTheCrate();
    const { debris } = BACKGROUNDS[id].art;
    const splinters = fx(container, "splinter");
    expect(splinters.length).toBeGreaterThan(0);
    for (const s of splinters) {
      expect(debris.splinters.map(rgb)).toContain(s.style.background);
      expect(s.style.boxShadow).toContain(debris.ink);
    }
    const flung = chunks(container).map((c) => c.style.background);
    expect(flung).toContain(rgb(debris.chunk));
  });
});
