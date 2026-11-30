import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Bomberman from "../src/bomberman";
import { DEFAULT_SETTINGS } from "../src/gameSettings";
import { DOOR_COLORS } from "../src/pixelArt";

// The exit door on screen. The board and the enemies are the real ones, but
// the door is placed on an open tile beside spawn, so it is uncovered from the
// first frame instead of waiting on a bomb. The rules behind it (hidden, shut,
// open, winning) are tested in useBombermanGame.test.tsx.
vi.mock("../src/sfx", () => ({
  playSfx: vi.fn(),
  unlockAudio: vi.fn(),
  setSoundEnabled: vi.fn(),
}));
vi.mock("../src/gridGeneration", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/gridGeneration")>();
  return {
    ...real,
    chooseDoorTile: vi.fn(real.chooseDoorTile),
    makeEnemies: vi.fn(real.makeEnemies),
  };
});
import { chooseDoorTile, makeEnemies } from "../src/gridGeneration";

const realGeneration = await vi.importActual<typeof import("../src/gridGeneration")>("../src/gridGeneration");

afterEach(() => {
  cleanup();
  vi.mocked(chooseDoorTile).mockReset().mockImplementation(realGeneration.chooseDoorTile);
  vi.mocked(makeEnemies).mockReset().mockImplementation(realGeneration.makeEnemies);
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

/** The door's sprite, and the colours it is drawn in. */
function doorDrawing(label: string) {
  const svg = screen.getByRole("img", { name: label }).querySelector("svg")!;
  const colours = new Set([...svg.querySelectorAll("rect")].map((r) => r.getAttribute("fill")));
  return { svg, colours };
}

/** (2,1) is in the player's spawn pocket, which is never a crate: an uncovered door. */
const BESIDE_SPAWN = { x: 2, y: 1 };

describe("the exit door on screen", () => {
  it("is not drawn while it is hidden under its crate", () => {
    renderGame(); // the real door, under a real crate
    expect(screen.queryByRole("img", { name: /exit door/i })).toBeNull();
  });

  it("is drawn shut, with its red lock light, while enemies are left", () => {
    vi.mocked(chooseDoorTile).mockReturnValue(BESIDE_SPAWN);
    renderGame();
    const { colours } = doorDrawing("Exit door, shut");
    expect(colours).toContain(DOOR_COLORS.R); // the lock light
    expect(colours).not.toContain(DOOR_COLORS.W); // no light through it
  });

  it("is drawn open, full of light, once every enemy is dead", () => {
    vi.mocked(chooseDoorTile).mockReturnValue(BESIDE_SPAWN);
    vi.mocked(makeEnemies).mockImplementation((grid, kinds) =>
      realGeneration.makeEnemies(grid, kinds).map((e) => ({ ...e, state: "dead" as const }))
    );
    renderGame();
    const { colours } = doorDrawing("Exit door, open");
    expect(colours).toContain(DOOR_COLORS.W); // the light pouring out
    expect(colours).not.toContain(DOOR_COLORS.R); // and no lock
  });

  it("is 32x32 art drawn 1:1, like everything else standing on the board", () => {
    vi.mocked(chooseDoorTile).mockReturnValue(BESIDE_SPAWN);
    renderGame();
    const { svg } = doorDrawing("Exit door, shut");
    expect(svg.getAttribute("viewBox")).toBe("0 0 32 32");
    expect(svg.getAttribute("width")).toBe("32");
    expect(svg.getAttribute("height")).toBe("32");
  });
});
