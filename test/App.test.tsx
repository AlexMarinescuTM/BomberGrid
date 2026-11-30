import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { DIFFICULTIES, GRID_SIZES } from "../src/gameSettings";
import { PROGRESS_STORAGE_KEY } from "../src/progress";

// Integration tests for the whole app: the real Menu, the real game and the
// real App state between them, driven only by clicks and key presses the way
// a player would. The unit tests cover each screen alone; what's checked here
// is the wiring between them -- that what's picked in the menu is what the
// game actually starts with, and that leaving a round and coming back works.

// jsdom has no Web Audio, and sound has its own tests (sfx.test.tsx).
vi.mock("../src/sfx", () => ({
  playSfx: vi.fn(),
  unlockAudio: vi.fn(),
  setSoundEnabled: vi.fn(),
}));

// Still the real board generator -- just watched, so a test can see which grid
// size and enemy count the game was really started with. The rendered board
// gives no easy way to read either back off the page.
vi.mock("../src/gridGeneration", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/gridGeneration")>();
  return {
    ...real,
    makeGrid: vi.fn(real.makeGrid),
    makeEnemies: vi.fn(real.makeEnemies),
    chooseDoorTile: vi.fn(real.chooseDoorTile),
  };
});
import { chooseDoorTile, makeEnemies, makeGrid } from "../src/gridGeneration";
import { setSoundEnabled } from "../src/sfx";

const realGeneration = await vi.importActual<typeof import("../src/gridGeneration")>("../src/gridGeneration");

// Real timers, and nothing here waits on the clock: every step is a click or a
// key press, so the game's own frame loops never get far enough to end a round
// mid-test.
beforeEach(() => {
  vi.mocked(makeGrid).mockClear();
  vi.mocked(makeEnemies).mockReset().mockImplementation(realGeneration.makeEnemies);
  vi.mocked(chooseDoorTile).mockReset().mockImplementation(realGeneration.chooseDoorTile);
  localStorage.clear(); // no progress saved by an earlier test
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function pressKey(key: string) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key, cancelable: true }));
  });
}

/** Down and up, so a movement key takes exactly one step. */
function tapKey(key: string) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key, cancelable: true }));
    window.dispatchEvent(new KeyboardEvent("keyup", { key }));
  });
}

function click(label: string) {
  fireEvent.click(screen.getByRole("button", { name: label }));
}

/** Runs `pick` on the menu's OPTIONS screen, then goes BACK to the main buttons. */
function inOptions(pick: () => void) {
  click("OPTIONS");
  pick();
  click("BACK");
}

/** The menu's PLAY button is there only while the menu is showing. */
function onMenu() {
  return screen.queryByRole("button", { name: "PLAY" }) !== null;
}

/** Escape, then YES on the quit dialog -- the in-game way back to the menu. */
function quitToMenu() {
  pressKey("Escape");
  click("YES");
}

describe("menu -> game -> menu", () => {
  it("opens on the menu, and PLAY starts a round with the default settings", () => {
    render(<App />);
    expect(onMenu()).toBe(true);
    expect(makeGrid).not.toHaveBeenCalled();

    click("PLAY");

    expect(onMenu()).toBe(false);
    expect(makeGrid).toHaveBeenCalledWith(GRID_SIZES.medium.cols, GRID_SIZES.medium.rows, GRID_SIZES.medium.crateChance);
    expect(makeEnemies).toHaveBeenCalledWith(expect.anything(), DIFFICULTIES.normal.enemies);
  });

  it("starts the game with the grid size and difficulty picked in the menu", () => {
    render(<App />);
    inOptions(() => {
      click("next grid size"); // MEDIUM -> LARGE
      click("next difficulty"); // NORMAL -> HARD
      expect(screen.getByText("LARGE")).not.toBeNull();
      expect(screen.getByText("HARD")).not.toBeNull();
    });

    click("PLAY");

    expect(makeGrid).toHaveBeenCalledWith(GRID_SIZES.large.cols, GRID_SIZES.large.rows, GRID_SIZES.large.crateChance);
    expect(makeEnemies).toHaveBeenCalledWith(expect.anything(), DIFFICULTIES.hard.enemies);
  });

  it("quitting a round goes back to the menu, with the settings still as they were picked", () => {
    render(<App />);
    inOptions(() => {
      click("previous grid size"); // MEDIUM -> SMALL
      click("previous difficulty"); // NORMAL -> EASY
    });
    click("PLAY");

    quitToMenu();

    expect(onMenu()).toBe(true); // back on the main buttons
    click("OPTIONS");
    expect(screen.getByText("SMALL")).not.toBeNull();
    expect(screen.getByText("EASY")).not.toBeNull();
  });

  it("playing again after quitting starts a fresh round, not the old one", () => {
    render(<App />);
    click("PLAY");
    quitToMenu();
    vi.mocked(makeGrid).mockClear();

    click("PLAY");

    expect(onMenu()).toBe(false);
    expect(makeGrid).toHaveBeenCalledTimes(1); // a new board was built
    // the quit dialog from last time isn't still open over the new round
    expect(screen.queryByText("QUIT TO MENU?")).toBeNull();
    // and the new round still responds to Escape like normal
    pressKey("Escape");
    expect(screen.getByText("QUIT TO MENU?")).not.toBeNull();
  });

  it("settings changed between rounds apply to the next round", () => {
    render(<App />);
    click("PLAY");
    quitToMenu();
    vi.mocked(makeGrid).mockClear();
    vi.mocked(makeEnemies).mockClear();

    inOptions(() => {
      click("next grid size"); // MEDIUM -> LARGE
      click("previous difficulty"); // NORMAL -> EASY
    });
    click("PLAY");

    expect(makeGrid).toHaveBeenCalledWith(GRID_SIZES.large.cols, GRID_SIZES.large.rows, GRID_SIZES.large.crateChance);
    expect(makeEnemies).toHaveBeenCalledWith(expect.anything(), DIFFICULTIES.easy.enemies);
  });

  it("the SOUND setting is still as it was left after a round", () => {
    render(<App />);
    inOptions(() => click("next sound")); // ON -> OFF
    click("PLAY");
    quitToMenu();

    click("OPTIONS");
    expect(screen.getByText("OFF")).not.toBeNull();
  });
});

describe("progress: cleared stages show on the menu's PROGRESS screen", () => {
  /** The door uncovered beside spawn and every enemy already dead: one step east clears a stage. */
  function makeStagesQuickToClear() {
    vi.mocked(chooseDoorTile).mockReturnValue({ x: 2, y: 1 }); // in the spawn pocket, never a crate
    vi.mocked(makeEnemies).mockImplementation((grid, kinds) =>
      realGeneration.makeEnemies(grid, kinds).map((e) => ({ ...e, state: "dead" as const }))
    );
  }
  const progressRow = (difficulty: string) => screen.getByText(difficulty).parentElement!.textContent;

  it("starts at nothing cleared", () => {
    render(<App />);
    click("PROGRESS");
    expect(progressRow("NORMAL")).toBe("NORMAL0/3");
  });

  it("a cleared stage counts, for the difficulty it was played on", () => {
    makeStagesQuickToClear();
    render(<App />);
    click("PLAY"); // normal
    tapKey("ArrowRight"); // through the door
    expect(screen.getByText("STAGE 1 CLEAR")).not.toBeNull();
    click("NEXT STAGE");
    tapKey("ArrowRight"); // stage 2 too
    click("MAIN MENU");

    click("PROGRESS");
    expect(progressRow("NORMAL")).toBe("NORMAL2/3");
    expect(progressRow("EASY")).toBe("EASY0/3");
  });

  it("finishing all three stages marks the difficulty COMPLETE", () => {
    makeStagesQuickToClear();
    render(<App />);
    inOptions(() => click("previous difficulty")); // NORMAL -> EASY
    click("PLAY");
    tapKey("ArrowRight");
    click("NEXT STAGE");
    tapKey("ArrowRight");
    click("NEXT STAGE");
    tapKey("ArrowRight");
    expect(screen.getByText("EASY COMPLETE")).not.toBeNull();
    click("MAIN MENU");

    click("PROGRESS");
    expect(progressRow("EASY")).toBe("EASYCOMPLETE3/3");
  });

  it("is saved in the browser, so it is still there after a reload", () => {
    makeStagesQuickToClear();
    const { unmount } = render(<App />);
    click("PLAY");
    tapKey("ArrowRight");
    click("MAIN MENU");
    unmount(); // the tab closes

    render(<App />); // and opens again
    click("PROGRESS");
    expect(progressRow("NORMAL")).toBe("NORMAL1/3");
  });

  it("RESET PROGRESS, once confirmed, wipes it -- and it stays wiped after a reload", () => {
    makeStagesQuickToClear();
    const { unmount } = render(<App />);
    click("PLAY");
    tapKey("ArrowRight");
    click("MAIN MENU");
    click("PROGRESS");
    expect(progressRow("NORMAL")).toBe("NORMAL1/3");

    click("RESET PROGRESS");
    click("YES");
    expect(progressRow("NORMAL")).toBe("NORMAL0/3");
    unmount();

    render(<App />);
    click("PROGRESS");
    expect(progressRow("NORMAL")).toBe("NORMAL0/3");
  });

  describe("with the game open in more than one tab", () => {
    const saved = () => JSON.parse(localStorage.getItem(PROGRESS_STORAGE_KEY) ?? "null");
    /** Another tab writing the shared save. Writing doesn't fire `storage` in the tab that wrote it. */
    const anotherTabSaves = (progress: object) =>
      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));

    it("a clear here keeps what another tab saved since this one opened", () => {
      makeStagesQuickToClear();
      render(<App />); // loads nothing
      anotherTabSaves({ easy: 3, normal: 0, hard: 0 }); // EASY finished elsewhere

      click("PLAY");
      tapKey("ArrowRight"); // NORMAL stage 1, here
      click("MAIN MENU");

      expect(saved()).toEqual({ easy: 3, normal: 1, hard: 0 }); // both kept
      click("PROGRESS");
      expect(progressRow("EASY")).toBe("EASYCOMPLETE3/3");
      expect(progressRow("NORMAL")).toBe("NORMAL1/3");
    });

    it("a clear here doesn't undo a reset made in another tab", () => {
      makeStagesQuickToClear();
      anotherTabSaves({ easy: 0, normal: 2, hard: 0 });
      render(<App />); // loads NORMAL 2/3
      anotherTabSaves({ easy: 0, normal: 0, hard: 0 }); // reset elsewhere

      click("PLAY");
      tapKey("ArrowRight"); // NORMAL stage 1, here
      click("MAIN MENU");

      expect(saved()).toEqual({ easy: 0, normal: 1, hard: 0 }); // not the stale 2 coming back
    });

    it("the menu shows progress saved in another tab, without a reload", () => {
      render(<App />);
      click("PROGRESS");
      expect(progressRow("NORMAL")).toBe("NORMAL0/3");

      anotherTabSaves({ easy: 0, normal: 2, hard: 0 });
      act(() => {
        window.dispatchEvent(new StorageEvent("storage", { key: PROGRESS_STORAGE_KEY }));
      });
      expect(progressRow("NORMAL")).toBe("NORMAL2/3");
    });
  });

  it("a shorter run later never lowers the best", () => {
    makeStagesQuickToClear();
    render(<App />);
    click("PLAY");
    tapKey("ArrowRight");
    click("NEXT STAGE");
    tapKey("ArrowRight"); // 2 stages cleared
    click("MAIN MENU");
    click("PLAY"); // a new run...
    tapKey("ArrowRight"); // ...that clears only stage 1
    click("MAIN MENU");

    click("PROGRESS");
    expect(progressRow("NORMAL")).toBe("NORMAL2/3");
  });
});

describe("mute: the game's M key and the menu's SOUND row are one setting", () => {
  const soundOffSymbol = () => screen.queryByRole("img", { name: "SOUND OFF" });

  it("muting with M in the game shows SOUND OFF in the menu afterwards", () => {
    render(<App />);
    click("PLAY");
    pressKey("m");
    expect(soundOffSymbol()).not.toBeNull();
    expect(setSoundEnabled).toHaveBeenLastCalledWith(false);

    quitToMenu();
    click("OPTIONS");
    expect(screen.getByText("OFF")).not.toBeNull();
  });

  it("SOUND turned off in the menu shows the sound-off symbol in the game", () => {
    render(<App />);
    inOptions(() => click("next sound")); // ON -> OFF
    click("PLAY");
    expect(soundOffSymbol()).not.toBeNull();

    pressKey("m"); // and M in the game turns it back on, for the menu too
    expect(soundOffSymbol()).toBeNull();
    expect(setSoundEnabled).toHaveBeenLastCalledWith(true);
    quitToMenu();
    click("OPTIONS");
    expect(screen.getByText("ON")).not.toBeNull();
  });
});

describe("exit screen", () => {
  it("EXIT shows the thanks screen, and BACK TO MENU returns from it", () => {
    render(<App />);
    click("EXIT");

    expect(onMenu()).toBe(false);
    expect(screen.getByText(/THANKS FOR/)).not.toBeNull();

    click("BACK TO MENU");

    expect(onMenu()).toBe(true);
  });
});
