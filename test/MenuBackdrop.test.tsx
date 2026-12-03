import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import MenuBackdrop from "../src/MenuBackdrop";
import Menu from "../src/Menu";
import { NO_ACHIEVEMENTS } from "../src/achievements";
import { DEFAULT_AUDIO_SETTINGS, DEFAULT_SETTINGS } from "../src/gameSettings";
import {
  FRAME_PADDING,
  MENU_FLOOR_TOP,
  MENU_TILE,
  MENU_TITLE_DROP,
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  TITLE_H,
} from "../src/layout";
import {
  FLOOR_COLORS,
  FLOOR_SPRITES,
  MENU_FLOOR_COLORS,
  MENU_FLOOR_TINT,
  MENU_INDIGO,
  floorSlab,
  menuFloorImage,
  spriteRuns,
} from "../src/pixelArt";
import { NO_PROGRESS } from "../src/progress";
import { NO_BEATEN_BOARDS } from "../src/backgrounds";

vi.mock("../src/sfx", () => ({ playSfx: vi.fn(), unlockAudio: vi.fn(), setSoundEnabled: vi.fn() }));

afterEach(cleanup);

const backdrop = () => screen.getByTestId("menu-backdrop");

/** The SVG inside a CSS url("data:image/svg+xml,...") background. */
function svgIn(background: string): Document {
  const match = /^url\(["']?data:image\/svg\+xml,(.*?)["']?\)$/.exec(background);
  expect(match).not.toBeNull();
  return new DOMParser().parseFromString(decodeURIComponent(match![1]), "image/svg+xml");
}

const floorSvg = () => svgIn(backdrop().style.backgroundImage);
const channel = (hex: string, i: number) => parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);

describe("the menu's background", () => {
  it("is the board's own floor, laid slab for slab as the board lays it", () => {
    render(<MenuBackdrop />);
    const uses = [...floorSvg().querySelectorAll("use")];
    expect(uses.length).toBeGreaterThan(0);
    for (const use of uses) {
      const col = Number(use.getAttribute("x")) / MENU_TILE;
      const row = (Number(use.getAttribute("y")) - MENU_FLOOR_TOP) / MENU_TILE;
      expect(Number.isInteger(col) && Number.isInteger(row)).toBe(true);
      const { tone, layout } = floorSlab(col, row);
      expect(use.getAttribute("href")).toBe(`#f${tone}${layout}`);
    }
  });

  it("covers the whole screen, one slab per tile, with nothing left bare", () => {
    render(<MenuBackdrop />);
    const svg = floorSvg().documentElement;
    expect([svg.getAttribute("width"), svg.getAttribute("height")]).toEqual([`${SCREEN_WIDTH}`, `${SCREEN_HEIGHT}`]);
    const tiles = [...floorSvg().querySelectorAll("use")].map((u) => `${u.getAttribute("x")},${u.getAttribute("y")}`);
    const cols = Math.ceil(SCREEN_WIDTH / MENU_TILE);
    const rows = Math.ceil((SCREEN_HEIGHT - MENU_FLOOR_TOP) / MENU_TILE);
    const expected = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) expected.push(`${col * MENU_TILE},${MENU_FLOOR_TOP + row * MENU_TILE}`);
    }
    expect(tiles).toEqual(expected);
    // the last row and column reach the screen's far edges
    expect(MENU_FLOOR_TOP + rows * MENU_TILE).toBeGreaterThanOrEqual(SCREEN_HEIGHT);
    expect(cols * MENU_TILE).toBeGreaterThanOrEqual(SCREEN_WIDTH);
  });

  it("cuts the rows evenly at the top and the bottom", () => {
    const rows = Math.ceil(SCREEN_HEIGHT / MENU_TILE);
    const cutAtTop = -MENU_FLOOR_TOP;
    const cutAtBottom = MENU_FLOOR_TOP + rows * MENU_TILE - SCREEN_HEIGHT;
    expect(cutAtTop).toBe(cutAtBottom);
    expect(cutAtTop).toBeGreaterThanOrEqual(0);
    expect(cutAtTop).toBeLessThan(MENU_TILE);
  });

  it("draws every slab in the floor's own art at 2x, in its tone's tinted colours", () => {
    const svg = svgIn(menuFloorImage(SCREEN_WIDTH, SCREEN_HEIGHT, MENU_TILE, MENU_FLOOR_TOP));
    const scale = MENU_TILE / 16;
    expect(Number.isInteger(scale)).toBe(true);
    MENU_FLOOR_COLORS.forEach((palette, tone) => {
      FLOOR_SPRITES.forEach((rows, layout) => {
        // how much of each colour the art has, and how much the image draws
        const want = new Map<string, number>();
        for (const r of spriteRuns(rows, palette)) want.set(r.fill, (want.get(r.fill) ?? 0) + r.width * scale * scale);
        const got = new Map<string, number>();
        const slab = svg.querySelector(`[id="f${tone}${layout}"]`)!;
        expect(slab).not.toBeNull();
        for (const path of slab.querySelectorAll("path")) {
          let area = 0;
          for (const [, w, h] of path.getAttribute("d")!.matchAll(/h(\d+)v(\d+)h-\d+z/g)) area += Number(w) * Number(h);
          got.set(path.getAttribute("fill")!, area);
        }
        expect(got).toEqual(want);
      });
    });
  });

  it("tints the board's floor colours towards the menu's indigo", () => {
    MENU_FLOOR_COLORS.forEach((palette, tone) => {
      expect(Object.keys(palette)).toEqual(Object.keys(FLOOR_COLORS[tone]));
      for (const [key, color] of Object.entries(palette)) {
        for (let i = 0; i < 3; i++) {
          const from = channel(FLOOR_COLORS[tone][key], i);
          const to = channel(MENU_INDIGO, i);
          expect(Math.abs(channel(color, i) - (from + (to - from) * MENU_FLOOR_TINT))).toBeLessThanOrEqual(0.5);
        }
      }
    });
    // not all the way: the two tones still differ, so the checkerboard reads
    expect(MENU_FLOOR_TINT).toBeGreaterThan(0);
    expect(MENU_FLOOR_TINT).toBeLessThan(1);
    expect(MENU_FLOOR_COLORS[0].b).not.toBe(MENU_FLOOR_COLORS[1].b);
  });

  it("is still: nothing on it, and nothing moves", () => {
    render(<MenuBackdrop />);
    const el = backdrop();
    // no sprites, crates, bombs or keyframes: just the floor
    expect(el.children).toHaveLength(0);
    expect(el.style.animation).toBe("");
    expect(new XMLSerializer().serializeToString(floorSvg())).not.toMatch(/<animate|<set|keyframes/);
  });

  it("fills the whole screen and stays out of the way: hidden from screen readers, ignoring the mouse", () => {
    render(<MenuBackdrop />);
    const el = backdrop();
    expect(el.getAttribute("aria-hidden")).toBe("true");
    expect(el.style.pointerEvents).toBe("none");
    expect(el.style.position).toBe("absolute");
    expect(el.style.width).toBe(`${SCREEN_WIDTH}px`);
    expect(el.style.height).toBe(`${SCREEN_HEIGHT}px`);
    expect(el.style.backgroundSize).toBe(`${SCREEN_WIDTH}px ${SCREEN_HEIGHT}px`);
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
        beatenBoards={NO_BEATEN_BOARDS}
        background="classic"
        onChangeBackground={vi.fn()}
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

  it("has the title a little way down, centred on the floor's second row of slabs", () => {
    renderMenu();
    const title = screen.getByRole("heading", { name: "BOMBER GRID" });
    expect(MENU_TITLE_DROP).toBeGreaterThan(0);
    expect(title.style.marginTop).toBe(`${MENU_TITLE_DROP}px`);
    // where that puts it on the screen: below the frame's padding and the drop
    const titleMiddle = FRAME_PADDING + MENU_TITLE_DROP + TITLE_H / 2;
    expect(titleMiddle).toBe(MENU_FLOOR_TOP + MENU_TILE + MENU_TILE / 2);
  });
});
