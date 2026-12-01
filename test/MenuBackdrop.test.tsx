import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import MenuBackdrop from "../src/MenuBackdrop";
import {
  CRATE_SHARD_END,
  MENU_BACKGROUND,
  MENU_BOOMS,
  MENU_CRATES,
  MENU_CRATE_BREAK_AT,
  MENU_FLYERS,
  MENU_TILE,
  crateFlight,
} from "../src/menuBackdropScene";
import { crateShards } from "../src/crateBreaks";
import Menu from "../src/Menu";
import { NO_ACHIEVEMENTS } from "../src/achievements";
import { ENEMY_KIND_IDS } from "../src/enemyKinds";
import { DEFAULT_AUDIO_SETTINGS, DEFAULT_SETTINGS } from "../src/gameSettings";
import { SCREEN_HEIGHT, SCREEN_WIDTH } from "../src/layout";
import { NO_PROGRESS } from "../src/progress";

vi.mock("../src/sfx", () => ({ playSfx: vi.fn(), unlockAudio: vi.fn(), setSoundEnabled: vi.fn() }));

afterEach(cleanup);

const backdrop = () => screen.getByTestId("menu-backdrop");
const styleText = () => [...backdrop().querySelectorAll("style")].map((s) => s.textContent).join("\n");

describe("the menu's background", () => {
  it("is coloured, not the plain dark of the other screens", () => {
    render(<MenuBackdrop />);
    expect(MENU_BACKGROUND).toContain("linear-gradient");
    expect(backdrop().style.background).not.toBe("");
  });

  it("fills the whole screen and stays out of the way: hidden from screen readers, ignoring the mouse", () => {
    render(<MenuBackdrop />);
    const el = backdrop();
    expect(el.getAttribute("aria-hidden")).toBe("true");
    expect(el.style.pointerEvents).toBe("none");
    expect(el.style.position).toBe("absolute");
    expect(el.style.width).toBe(`${SCREEN_WIDTH}px`);
    expect(el.style.height).toBe(`${SCREEN_HEIGHT}px`);
    expect(el.querySelectorAll("button, a, [tabindex]")).toHaveLength(0);
  });

  it("has the hero and every enemy type flying across it", () => {
    render(<MenuBackdrop />);
    const who = new Set([...backdrop().querySelectorAll("[data-flyer]")].map((f) => f.getAttribute("data-flyer")));
    expect(who).toEqual(new Set(["player", ...ENEMY_KIND_IDS]));
  });

  it("has bombs going off, each in the game's plus-shaped blast, with sparks", () => {
    render(<MenuBackdrop />);
    const booms = backdrop().querySelectorAll("[data-boom]");
    expect(booms).toHaveLength(MENU_BOOMS.length);
    booms.forEach((boom, i) => {
      // the centre and `range` tiles each way
      expect(boom.querySelectorAll("[data-blast-tile]")).toHaveLength(1 + 4 * MENU_BOOMS[i].range);
      expect(boom.querySelectorAll("[data-spark]").length).toBeGreaterThan(0);
      expect(boom.querySelector("svg")).not.toBeNull(); // the bomb itself
    });
  });

  // Each one on its own period, so the pattern drifts rather than visibly looping.
  it("doesn't set two bombs to the same rhythm", () => {
    const rhythms = MENU_BOOMS.map((b) => `${b.periodMs}/${b.delayMs}`);
    expect(new Set(rhythms).size).toBe(rhythms.length);
  });

  it("keeps every bomb on the screen", () => {
    for (const b of MENU_BOOMS) {
      expect(b.x).toBeGreaterThan(0);
      expect(b.x).toBeLessThan(SCREEN_WIDTH);
      expect(b.y).toBeGreaterThan(0);
      expect(b.y).toBeLessThan(SCREEN_HEIGHT);
    }
  });

  it("draws its sprites at the 32px their art is drawn at, so they stay crisp", () => {
    render(<MenuBackdrop />);
    for (const svg of backdrop().querySelectorAll("svg")) {
      const [, , w] = svg.getAttribute("viewBox")!.split(" ").map(Number);
      expect(Number(svg.getAttribute("width")) % w).toBe(0);
    }
  });

  it("starts the flyers part-way across, so the menu isn't empty when it opens", () => {
    expect(MENU_FLYERS.every((f) => f.delayMs < 0)).toBe(true);
  });

  // The characters' idle animations step through a keyframe that used to live
  // only in the game screen's stylesheet.
  it("brings its own keyframes, the sprites' idle animation included", () => {
    render(<MenuBackdrop />);
    for (const name of [
      "px-sprite-strip",
      "px-menu-bomb",
      "px-menu-blast",
      "px-menu-spark",
      "px-menu-fly-right",
      "px-menu-fly-left",
      "px-menu-bob",
      "px-menu-crate-fly",
      "px-menu-crate-bob",
      "px-menu-crate-blast",
      "px-menu-crate-shard",
      "px-menu-crate-chip",
    ]) {
      expect(styleText()).toContain(`@keyframes ${name}`);
    }
  });

  it("writes its keyframe percentages cleanly, without floating-point leftovers", () => {
    render(<MenuBackdrop />);
    expect(styleText()).not.toMatch(/\d\.\d{3,}%/);
    expect(styleText()).toContain(`${MENU_CRATE_BREAK_AT * 1000 / 10}%`);
  });

  it("holds still for players whose system asks for less motion", () => {
    render(<MenuBackdrop />);
    expect(styleText()).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.px-menu-backdrop \.px-menu-moving \{ display: none; \}/);
    // everything that moves carries the class that rule hides
    const moving = backdrop().querySelectorAll("[data-boom], [data-flyer], [data-crate]");
    expect(moving.length).toBe(MENU_BOOMS.length + MENU_FLYERS.length + MENU_CRATES.length);
    for (const el of moving) expect(el.classList.contains("px-menu-moving")).toBe(true);
  });
});

describe("the crates in the menu's background", () => {
  const crates = () => [...backdrop().querySelectorAll<HTMLElement>("[data-crate]")];

  it("drift in, and blow apart the way the game's crates do: a fireball, four pieces and chips of wood", () => {
    render(<MenuBackdrop />);
    expect(crates()).toHaveLength(MENU_CRATES.length);
    crates().forEach((crate) => {
      expect(crate.querySelectorAll("[data-crate-whole]")).toHaveLength(1);
      expect(crate.querySelectorAll("[data-crate-shard]")).toHaveLength(4);
      expect(crate.querySelectorAll("[data-crate-blast]")).toHaveLength(1);
      expect(crate.querySelectorAll("[data-crate-chip]").length).toBeGreaterThan(0);
    });
  });

  // The game's own break styles, each with its own shard paths.
  it("break up along the game's shard paths, each crate a different way", () => {
    render(<MenuBackdrop />);
    expect(new Set(MENU_CRATES.map((c) => c.variant)).size).toBe(MENU_CRATES.length);
    crates().forEach((crate, i) => {
      const shards = [...crate.querySelectorAll<HTMLElement>("[data-crate-shard]")];
      const paths = shards.map((s) => [s.style.getPropertyValue("--sx"), s.style.getPropertyValue("--sy")]);
      expect(paths).toEqual(crateShards(MENU_CRATES[i].variant).map((s) => [`${s.sx}px`, `${s.sy}px`]));
      for (const s of shards) expect(s.style.getPropertyValue("--end")).toBe(CRATE_SHARD_END[MENU_CRATES[i].variant]);
    });
  });

  it("break into pieces that carry the crate's own art, each its own corner of it", () => {
    render(<MenuBackdrop />);
    for (const crate of crates()) {
      const whole = crate.querySelector<HTMLElement>("[data-crate-whole]")!;
      const shards = [...crate.querySelectorAll<HTMLElement>("[data-crate-shard]")];
      for (const s of shards) expect(s.style.backgroundImage).toBe(whole.style.backgroundImage);
      expect(new Set(shards.map((s) => s.style.backgroundPosition)).size).toBe(4);
    }
  });

  it("draw the fireball over the pieces, as the game does", () => {
    render(<MenuBackdrop />);
    for (const crate of crates()) {
      const blast = crate.querySelector("[data-crate-blast]")!;
      for (const s of crate.querySelectorAll("[data-crate-shard]")) {
        expect(s.compareDocumentPosition(blast) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      }
    }
  });

  it("come in from off-screen and stop where they blow up", () => {
    for (const c of MENU_CRATES) {
      const { from, to } = crateFlight(c);
      expect(from < -MENU_TILE || from > SCREEN_WIDTH).toBe(true);
      expect(to + MENU_TILE / 2).toBe(c.burstX);
    }
  });

  // The title and the buttons' column, as drawn on the main menu.
  const TITLE = { left: 290, right: 510, top: 10, bottom: 40 };
  const BUTTONS = { left: 165, right: 635, top: 140, bottom: 500 };
  const overlaps = (a: typeof TITLE, b: typeof TITLE) =>
    a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

  it("blow up out in the open, clear of the title and the buttons", () => {
    for (const c of MENU_CRATES) {
      const tile = { left: c.burstX - MENU_TILE / 2, right: c.burstX + MENU_TILE / 2, top: c.y - MENU_TILE / 2, bottom: c.y + MENU_TILE / 2 };
      expect(overlaps(tile, TITLE), `crate at ${c.burstX},${c.y} hits the title`).toBe(false);
      expect(overlaps(tile, BUTTONS), `crate at ${c.burstX},${c.y} is behind the buttons`).toBe(false);
      expect(tile.left).toBeGreaterThanOrEqual(0);
      expect(tile.right).toBeLessThanOrEqual(SCREEN_WIDTH);
    }
  });

  it("don't all blow up on the same beat", () => {
    const rhythms = MENU_CRATES.map((c) => `${c.periodMs}/${c.delayMs}`);
    expect(new Set(rhythms).size).toBe(rhythms.length);
  });
});

describe("on the menu", () => {
  const renderMenu = () =>
    render(
      <Menu
        progress={NO_PROGRESS}
        achievements={NO_ACHIEVEMENTS}
        onResetProgress={vi.fn()}
        settings={DEFAULT_SETTINGS}
        onChangeSettings={vi.fn()}
        audioSettings={DEFAULT_AUDIO_SETTINGS}
        onChangeAudioSettings={vi.fn()}
        onPlay={vi.fn()}
        onExit={vi.fn()}
      />
    );

  it("sits behind the title and the buttons", () => {
    renderMenu();
    const back = backdrop();
    const title = screen.getByRole("heading", { name: "BOMBER GRID" });
    const play = screen.getByRole("button", { name: "PLAY" });
    expect(back.style.zIndex).toBe("0");
    expect(title.style.zIndex).toBe("1");
    // the buttons' column is the layer above it
    expect(play.parentElement!.style.zIndex).toBe("1");
    // and it comes first, so it is painted first
    expect(back.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("stays behind every screen of the menu", () => {
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "OPTIONS" }));
    expect(screen.getByRole("heading", { name: "OPTIONS" })).not.toBeNull();
    expect(backdrop()).not.toBeNull();
  });
});
