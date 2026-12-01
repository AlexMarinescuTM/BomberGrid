import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Bomberman from "../src/bomberman";
import { BOMB_FUSE_MS, DEATH_ANIM_MS } from "../src/bomberman.types";
import { DEFAULT_SETTINGS, DIFFICULTIES } from "../src/gameSettings";
import { AnimatedPixelSprite, PixelSprite, SPRITE_STRIP_KEYFRAMES } from "../src/PixelSprite";
import { BOMB_FUSE_FRAMES, ENEMY_COLORS, ENEMY_IDLE_FRAMES, PLAYER_COLORS, PLAYER_IDLE_FRAMES, spriteRuns } from "../src/pixelArt";

// AnimatedPixelSprite plays every animated sprite in the game: the hero's and
// the enemies' idle loops, and the bomb's fuse. It works sprite-sheet style --
// the frames side by side in a strip, stepped one frame-width at a time behind
// a one-frame window -- so getting the strip, the step count, the duration or
// the looping wrong changes nothing a size check would notice, only how it
// moves. These pin each of those, and the two places the game relies on them:
// the fuse burning down exactly once over the fuse time, and a dying sprite
// standing still.

vi.mock("../src/sfx", () => ({
  playSfx: vi.fn(),
  unlockAudio: vi.fn(),
  setSoundEnabled: vi.fn(),
}));
// the real board and enemies, watched so one test can set an enemy burning
vi.mock("../src/gridGeneration", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/gridGeneration")>();
  return { ...real, makeEnemies: vi.fn(real.makeEnemies) };
});
import { makeEnemies } from "../src/gridGeneration";
const realGeneration = await vi.importActual<typeof import("../src/gridGeneration")>("../src/gridGeneration");

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.mocked(makeEnemies).mockReset().mockImplementation(realGeneration.makeEnemies);
});

// three 2x2 frames, each a different colour, so a frame is easy to tell apart
const PALETTE = { a: "#ff0000", b: "#00ff00", c: "#0000ff" };
const FRAMES = [
  ["aa", "aa"],
  ["bb", "bb"],
  ["cc", "cc"],
];

/** The moving strip inside the one-frame window, or null when the sprite is drawn still. */
const stripOf = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLElement>("div")].find((d) => d.style.animation.includes("px-sprite-strip")) ??
  null;
/** The colours an svg is drawn in. */
const fills = (svg: Element) => new Set([...svg.querySelectorAll("rect")].map((r) => r.getAttribute("fill")));

describe("AnimatedPixelSprite", () => {
  it("lays the frames side by side in a strip, behind a window one frame wide", () => {
    const { container } = render(<AnimatedPixelSprite frames={FRAMES} palette={PALETTE} size={32} durationMs={600} />);
    const window = container.firstElementChild as HTMLElement;
    expect(window.style.width).toBe("32px");
    expect(window.style.height).toBe("32px");
    expect(window.style.overflow).toBe("hidden"); // only one frame shows at a time

    const strip = stripOf(container)!;
    expect(strip.style.width).toBe(`${32 * FRAMES.length}px`);
    const frames = [...strip.children];
    expect(frames).toHaveLength(FRAMES.length);
    for (const f of frames) expect(f.getAttribute("width")).toBe("32");
  });

  it("draws each frame in the strip from its own rows, in order", () => {
    const { container } = render(<AnimatedPixelSprite frames={FRAMES} palette={PALETTE} size={32} durationMs={600} />);
    const frames = [...stripOf(container)!.children];
    expect(frames.map((f) => [...fills(f)])).toEqual([["#ff0000"], ["#00ff00"], ["#0000ff"]]);
  });

  it("steps one frame at a time, the whole set over durationMs", () => {
    const { container } = render(<AnimatedPixelSprite frames={FRAMES} palette={PALETTE} size={32} durationMs={600} />);
    expect(stripOf(container)!.style.animation).toContain(`px-sprite-strip 600ms steps(${FRAMES.length})`);
  });

  it("loops by default", () => {
    const { container } = render(<AnimatedPixelSprite frames={FRAMES} palette={PALETTE} size={32} durationMs={600} />);
    expect(stripOf(container)!.style.animation).toContain("infinite");
  });

  it("with loop={false}, plays the frames once and holds the last one", () => {
    const { container } = render(
      <AnimatedPixelSprite frames={FRAMES} palette={PALETTE} size={32} durationMs={600} loop={false} />
    );
    const animation = stripOf(container)!.style.animation;
    expect(animation).toContain("1 forwards"); // once, then stays on its final frame
    expect(animation).not.toContain("infinite");
  });

  it("paused, stands still on its first frame", () => {
    const { container } = render(
      <AnimatedPixelSprite frames={FRAMES} palette={PALETTE} size={32} durationMs={600} paused />
    );
    expect(stripOf(container)).toBeNull(); // nothing moving
    const svgs = container.querySelectorAll("svg");
    expect(svgs).toHaveLength(1);
    expect([...fills(svgs[0])]).toEqual(["#ff0000"]); // the first frame
  });

  it("a single frame is simply drawn, with nothing to animate", () => {
    const { container } = render(
      <AnimatedPixelSprite frames={[FRAMES[1]]} palette={PALETTE} size={32} durationMs={600} />
    );
    expect(stripOf(container)).toBeNull();
    expect(container.querySelectorAll("svg")).toHaveLength(1);
  });

  // The strip is frames*size wide, so moving it -100% of its own width in
  // steps(frames) lands one frame per step, whatever the frame count.
  it("moves its strip the strip's whole width, which is what makes each step one frame", () => {
    expect(SPRITE_STRIP_KEYFRAMES).toContain("@keyframes px-sprite-strip");
    expect(SPRITE_STRIP_KEYFRAMES).toMatch(/from\s*\{\s*transform:\s*translateX\(0\)/);
    expect(SPRITE_STRIP_KEYFRAMES).toMatch(/to\s*\{\s*transform:\s*translateX\(-100%\)/);
  });
});

describe("PixelSprite", () => {
  const ROWS = ["aab.", "c..a"];

  it("draws its rows at the given size, crisp-edged and hidden from screen readers", () => {
    const { container } = render(<PixelSprite rows={ROWS} palette={PALETTE} size={16} />);
    const svg = container.querySelector("svg")!;
    expect(svg.getAttribute("viewBox")).toBe("0 0 4 2");
    expect(svg.getAttribute("width")).toBe("16");
    expect(svg.getAttribute("height")).toBe("16");
    expect(svg.getAttribute("shape-rendering")).toBe("crispEdges");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
  });

  it("draws one rect per run of a colour, and leaves '.' see-through", () => {
    const { container } = render(<PixelSprite rows={ROWS} palette={PALETTE} size={16} />);
    const rects = container.querySelectorAll("rect");
    expect(rects).toHaveLength(spriteRuns(ROWS, PALETTE).length); // "aa" is one rect, not two
    expect(rects).toHaveLength(4);
    expect([...rects].every((r) => r.getAttribute("fill") !== null)).toBe(true);
  });
});

describe("on the game screen", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  function renderGame() {
    return render(
      <Bomberman
        settings={DEFAULT_SETTINGS}
        onBackToMenu={vi.fn()}
        audioSettings={{ soundEnabled: false }}
        onChangeAudioSettings={vi.fn()}
      />
    );
  }
  const strips = (container: HTMLElement) =>
    [...container.querySelectorAll<HTMLElement>("div")].filter((d) => d.style.animation.includes("px-sprite-strip"));
  /** The svgs drawn in a colour only that sprite uses. */
  const drawnIn = (container: HTMLElement, colour: string) =>
    [...container.querySelectorAll("svg")].filter((svg) => fills(svg).has(colour));

  it("burns a bomb's fuse down exactly once, over exactly the fuse time", () => {
    const { container } = renderGame();
    expect(strips(container).filter((s) => s.style.animation.includes("1 forwards"))).toHaveLength(0);

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: " " }));
    });
    // the fuse is the only thing that plays once; everything else loops
    const fuse = strips(container).filter((s) => s.style.animation.includes("1 forwards"));
    expect(fuse).toHaveLength(1);
    expect(fuse[0].style.animation).toContain(
      `px-sprite-strip ${BOMB_FUSE_MS}ms steps(${BOMB_FUSE_FRAMES.length}) 1 forwards`
    );
  });

  it("stops the hero's idle animation while they die", () => {
    const { container } = renderGame();
    const heroColour = PLAYER_COLORS.b;
    // alive: the idle loop's whole strip of frames
    expect(drawnIn(container, heroColour)).toHaveLength(PLAYER_IDLE_FRAMES.length);

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: " " })); // a bomb at their feet
    });
    act(() => {
      vi.advanceTimersByTime(BOMB_FUSE_MS + 50);
    });
    // dying: a single, still frame
    expect(drawnIn(container, heroColour)).toHaveLength(1);

    act(() => {
      vi.advanceTimersByTime(DEATH_ANIM_MS + 100); // and back on its feet, idling again
    });
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(drawnIn(container, heroColour)).toHaveLength(PLAYER_IDLE_FRAMES.length);
  });

  it("stops a burning enemy's idle animation", () => {
    // the default lineup starts with a slime; set that one burning
    const lineup = DIFFICULTIES[DEFAULT_SETTINGS.difficulty].enemies[DEFAULT_SETTINGS.gridSize];
    expect(lineup[0]).toBe("slime");
    vi.mocked(makeEnemies).mockImplementation((grid, kinds) =>
      realGeneration
        .makeEnemies(grid, kinds)
        .map((e, i) => (i === 0 ? { ...e, state: "dying" as const, dyingSince: Date.now() } : e))
    );
    const { container } = renderGame();
    const slimes = drawnIn(container, ENEMY_COLORS.e);
    // each living slime's strip of idle frames, plus the burning one's single still frame
    const living = lineup.filter((k) => k === "slime").length - 1;
    expect(slimes).toHaveLength(living * ENEMY_IDLE_FRAMES.length + 1);
  });
});
