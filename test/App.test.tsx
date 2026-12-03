import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { GRID_SIZES } from "../src/gameSettings";
import { PROGRESS_STORAGE_KEY } from "../src/progress";
import { BACKGROUNDS, BEATEN_BOARDS_STORAGE_KEY } from "../src/backgrounds";
import { ACHIEVEMENTS, ACHIEVEMENTS_STORAGE_KEY } from "../src/achievements";
import type { AchievementId, AchievementSave } from "../src/achievements";
import { ACHIEVEMENT_TOAST_MS } from "../src/AchievementToast";
import { BOMB_FUSE_MS } from "../src/bomberman.types";
import type { CellType, Enemy } from "../src/bomberman.types";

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
// A browser by default; a test can switch to being the Windows desktop app.
const desktop = vi.hoisted(() => ({ app: false }));
vi.mock("../src/desktop", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/desktop")>()),
  isDesktopApp: () => desktop.app,
}));

import { chooseDoorTile, makeEnemies, makeGrid } from "../src/gridGeneration";
import { playSfx, setSoundEnabled } from "../src/sfx";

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
  desktop.app = false;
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
    expect(makeGrid).toHaveBeenCalledWith(GRID_SIZES.medium.cols, GRID_SIZES.medium.rows, GRID_SIZES.medium.crateChance, GRID_SIZES.medium.enemies.length);
    expect(makeEnemies).toHaveBeenCalledWith(expect.anything(), GRID_SIZES.medium.enemies);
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

    expect(makeGrid).toHaveBeenCalledWith(GRID_SIZES.large.cols, GRID_SIZES.large.rows, GRID_SIZES.large.crateChance, GRID_SIZES.large.enemies.length);
    expect(makeEnemies).toHaveBeenCalledWith(expect.anything(), GRID_SIZES.large.enemies);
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

    expect(makeGrid).toHaveBeenCalledWith(GRID_SIZES.large.cols, GRID_SIZES.large.rows, GRID_SIZES.large.crateChance, GRID_SIZES.large.enemies.length);
    expect(makeEnemies).toHaveBeenCalledWith(expect.anything(), GRID_SIZES.large.enemies);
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

describe("backgrounds: beating a difficulty on every grid size unlocks one", () => {
  /** The door uncovered beside spawn and every enemy already dead: one step east clears a stage. */
  function makeStagesQuickToClear() {
    vi.mocked(chooseDoorTile).mockReturnValue({ x: 2, y: 1 });
    vi.mocked(makeEnemies).mockImplementation((grid, kinds) =>
      realGeneration.makeEnemies(grid, kinds).map((e) => ({ ...e, state: "dead" as const }))
    );
  }
  /** PLAY, clear all three stages of whatever is picked, and back to the menu. */
  function beatAllThreeStages() {
    click("PLAY");
    tapKey("ArrowRight");
    click("NEXT STAGE");
    tapKey("ArrowRight");
    click("NEXT STAGE");
    tapKey("ArrowRight");
    click("MAIN MENU");
  }
  const ALL_SIZES = ["small", "medium", "large"];
  const saved = () => JSON.parse(localStorage.getItem(BEATEN_BOARDS_STORAGE_KEY) ?? "null");
  /** Another tab writing the shared save. Writing doesn't fire `storage` in the tab that wrote it. */
  const anotherTabSaves = (beaten: object) => localStorage.setItem(BEATEN_BOARDS_STORAGE_KEY, JSON.stringify(beaten));
  const openBackgrounds = () => {
    click("OPTIONS");
    click("BACKGROUNDS");
  };
  /** BACK to OPTIONS, then BACK to the main buttons. */
  const leaveBackgrounds = () => {
    click("BACK");
    click("BACK");
  };
  const background = (label: string) => screen.getByRole<HTMLButtonElement>("button", { name: label });
  const shownProgress = (label: string) => background(label).querySelector('[aria-label="progress"]')?.textContent ?? null;
  /** Every background image on screen: the board's tiles among them. */
  const imagesDrawn = () =>
    new Set([...document.querySelectorAll<HTMLElement>("div")].map((d) => d.style.backgroundImage).filter(Boolean));

  it("finishing all three stages records the grid size it was played on", () => {
    makeStagesQuickToClear();
    render(<App />);
    inOptions(() => click("previous difficulty")); // NORMAL -> EASY, on MEDIUM
    beatAllThreeStages();
    expect(saved()).toEqual({ easy: ["medium"], normal: [], hard: [] });
  });

  it("clearing fewer than all three records nothing", () => {
    makeStagesQuickToClear();
    render(<App />);
    click("PLAY");
    tapKey("ArrowRight");
    click("NEXT STAGE");
    tapKey("ArrowRight"); // two of three
    click("MAIN MENU");
    expect(saved()).toBeNull();
  });

  it("beating EASY on SMALL, MEDIUM and LARGE unlocks WORKSITE, and nothing before the last", () => {
    makeStagesQuickToClear();
    render(<App />);
    inOptions(() => {
      click("previous difficulty"); // NORMAL -> EASY
      click("previous grid size"); // MEDIUM -> SMALL
    });
    beatAllThreeStages();
    inOptions(() => click("next grid size")); // SMALL -> MEDIUM
    beatAllThreeStages();

    openBackgrounds();
    expect(background("WORKSITE").disabled).toBe(true);
    expect(shownProgress("WORKSITE")).toBe("2/3");
    leaveBackgrounds();

    inOptions(() => click("next grid size")); // MEDIUM -> LARGE
    beatAllThreeStages();

    openBackgrounds();
    expect(background("WORKSITE").disabled).toBe(false);
    expect(background("WAREHOUSE").disabled).toBe(true); // NORMAL hasn't been beaten anywhere
    expect(background("RUINS").disabled).toBe(true);
    expect(saved()).toEqual({ easy: ALL_SIZES, normal: [], hard: [] });
  });

  it("the boards beaten are saved, so an unlock is still there after a reload", () => {
    anotherTabSaves({ easy: [], normal: ALL_SIZES, hard: ["small"] }); // as left by an earlier visit
    render(<App />);
    openBackgrounds();
    expect(background("WAREHOUSE").disabled).toBe(false);
    expect(background("RUINS").disabled).toBe(true);
    expect(shownProgress("RUINS")).toBe("1/3");
  });

  it("the background picked is the one the game draws: its crates, rock, bomb and player", () => {
    anotherTabSaves({ easy: [], normal: ALL_SIZES, hard: [] });
    render(<App />);
    openBackgrounds();
    click("WAREHOUSE");
    expect(background("WAREHOUSE").getAttribute("aria-pressed")).toBe("true");
    leaveBackgrounds();
    click("PLAY");

    const images = imagesDrawn();
    const { warehouse, classic } = BACKGROUNDS;
    for (const image of warehouse.rockImages) expect(images.has(image)).toBe(true);
    expect(warehouse.crateImages.some((image) => images.has(image))).toBe(true);
    for (const image of [...classic.rockImages, ...classic.crateImages]) expect(images.has(image)).toBe(false);
    // the robot's eyes are a colour only its art uses
    const fills = new Set([...document.querySelectorAll("rect")].map((r) => r.getAttribute("fill")));
    expect(fills.has(warehouse.art.playerColors.i)).toBe(true);
  });

  it("starts on CLASSIC, keeps a pick from round to round, but doesn't save it", () => {
    anotherTabSaves({ easy: ALL_SIZES, normal: [], hard: [] });
    const { unmount } = render(<App />);
    openBackgrounds();
    expect(background("CLASSIC").getAttribute("aria-pressed")).toBe("true");
    click("WORKSITE");
    leaveBackgrounds();
    click("PLAY");
    quitToMenu();
    openBackgrounds();
    expect(background("WORKSITE").getAttribute("aria-pressed")).toBe("true");
    unmount(); // like the other settings, it's gone with the tab

    render(<App />);
    openBackgrounds();
    expect(background("CLASSIC").getAttribute("aria-pressed")).toBe("true");
  });

  it("RESET PROGRESS locks nothing again", () => {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify({ easy: 3, normal: 0, hard: 0 }));
    anotherTabSaves({ easy: ALL_SIZES, normal: [], hard: [] });
    render(<App />);
    click("PROGRESS");
    click("RESET PROGRESS");
    click("YES");
    click("BACK");

    openBackgrounds();
    expect(background("WORKSITE").disabled).toBe(false);
    expect(saved()).toEqual({ easy: ALL_SIZES, normal: [], hard: [] });
  });

  describe("with the game open in more than one tab", () => {
    it("beating a board here keeps what another tab saved since this one opened", () => {
      makeStagesQuickToClear();
      render(<App />); // loads nothing
      anotherTabSaves({ easy: ["small"], normal: [], hard: ["large"] });
      inOptions(() => click("previous difficulty")); // EASY, on MEDIUM
      beatAllThreeStages();
      expect(saved()).toEqual({ easy: ["small", "medium"], normal: [], hard: ["large"] });
    });

    it("the menu shows a background unlocked in another tab, without a reload", () => {
      render(<App />);
      openBackgrounds();
      expect(background("RUINS").disabled).toBe(true);

      anotherTabSaves({ easy: [], normal: [], hard: ALL_SIZES });
      act(() => {
        window.dispatchEvent(new StorageEvent("storage", { key: BEATEN_BOARDS_STORAGE_KEY }));
      });
      expect(background("RUINS").disabled).toBe(false);
    });

    it("falls back to CLASSIC if the save is wiped from under a picked background", () => {
      anotherTabSaves({ easy: [], normal: [], hard: ALL_SIZES });
      render(<App />);
      openBackgrounds();
      click("RUINS");

      localStorage.clear(); // another tab clears storage
      act(() => {
        window.dispatchEvent(new StorageEvent("storage", { key: null }));
      });
      expect(background("RUINS").disabled).toBe(true);
      expect(background("CLASSIC").getAttribute("aria-pressed")).toBe("true");
    });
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

describe("achievements", () => {
  const saved = (): AchievementSave | null => JSON.parse(localStorage.getItem(ACHIEVEMENTS_STORAGE_KEY) ?? "null");
  const seed = (s: Partial<AchievementSave>) =>
    localStorage.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify({ unlocked: [], kills: 0, killedKinds: [], ...s }));
  /** The unlock pop-up, if one is up. */
  const toast = () => screen.queryByRole("status", { name: /^Achievement unlocked/ });
  const toastName = () => toast()?.getAttribute("aria-label")?.replace("Achievement unlocked: ", "");
  const chimes = () => vi.mocked(playSfx).mock.calls.filter(([kind]) => kind === "achievement").length;
  /** How the ACHIEVEMENTS screen lists one: "NAME, unlocked" or "NAME, locked". */
  const listed = (name: string) => screen.getByRole("listitem", { name: new RegExp(`^${name},`) }).getAttribute("aria-label");

  describe("killing enemies (a real kill: bomb, retreat, blast)", () => {
    /**
     * Player at (1,1) with an escape route south, and one enemy sealed into
     * (2,1): its only open neighbour is the tile the bomb goes on, and enemies
     * never step onto a bomb, so the blast always catches it.
     */
    function sealedEnemy(kind: Enemy["kind"] = "slime") {
      const { cols, rows } = GRID_SIZES.medium;
      const grid: CellType[][] = Array.from({ length: rows }, () => Array<CellType>(cols).fill("wall"));
      for (const [x, y] of [[1, 1], [2, 1], [1, 2], [1, 3]]) grid[y][x] = "empty";
      vi.mocked(makeGrid).mockReturnValue(grid);
      vi.mocked(chooseDoorTile).mockReturnValue(null);
      const enemy: Enemy = {
        id: 0, kind, x: 2, y: 1, state: "alive", dyingSince: null, facing: null,
        fromX: 2, fromY: 1, movedAt: 0, moveMs: 0, nextMoveAt: 0,
      };
      vi.mocked(makeEnemies).mockReturnValue([enemy]);
    }

    function killTheEnemy() {
      pressKey(" "); // bomb on (1,1)
      tapKey("ArrowDown"); // (1,2)
      tapKey("ArrowDown"); // (1,3), clear of the blast
      act(() => vi.advanceTimersByTime(BOMB_FUSE_MS + 200)); // it goes off, and the enemy goes down
    }

    // Fake timers here, unlike the rest of this file: a fuse has to burn down.
    beforeEach(() => {
      vi.useFakeTimers();
      sealedEnemy();
    });
    afterEach(() => {
      cleanup(); // while the fake clock still owns the game's pending frame
      vi.useRealTimers();
      // the shared beforeEach only clears makeGrid's calls, so put the real board back here
      vi.mocked(makeGrid).mockImplementation(realGeneration.makeGrid);
    });

    it("counts the kill, and saves it for next time", () => {
      render(<App />);
      click("PLAY");
      killTheEnemy();
      expect(saved()).toMatchObject({ kills: 1, killedKinds: ["slime"], unlocked: [] });
      expect(toast()).toBeNull(); // one kill unlocks nothing
    });

    it("the tenth kill unlocks PEST CONTROL: the pop-up shows with the chime, then goes", () => {
      seed({ kills: 9 });
      render(<App />);
      click("PLAY");
      killTheEnemy();

      expect(toastName()).toBe("PEST CONTROL");
      expect(chimes()).toBe(1);
      expect(saved()).toMatchObject({ kills: 10, unlocked: ["kills10"] });

      act(() => vi.advanceTimersByTime(ACHIEVEMENT_TOAST_MS));
      expect(toast()).toBeNull();

      quitToMenu();
      click("ACHIEVEMENTS");
      expect(listed("PEST CONTROL")).toBe("PEST CONTROL, unlocked");
      expect(listed("EXTERMINATOR")).toBe("EXTERMINATOR, locked");
    });

    it("two unlocked by one kill show one after the other, each with the chime", () => {
      seed({ kills: 9, killedKinds: ["imp", "ghost"] }); // a slime is the last type missing
      render(<App />);
      click("PLAY");
      killTheEnemy();

      expect(toastName()).toBe("PEST CONTROL");
      act(() => vi.advanceTimersByTime(ACHIEVEMENT_TOAST_MS));
      expect(toastName()).toBe("FULL BESTIARY");
      expect(chimes()).toBe(2);
      act(() => vi.advanceTimersByTime(ACHIEVEMENT_TOAST_MS));
      expect(toast()).toBeNull();
    });

    it("unlocking the last of the others unlocks COMPLETIONIST right after it", () => {
      const others = ACHIEVEMENTS.map((a) => a.id).filter((id) => id !== "kills10" && id !== "everyAchievement");
      seed({ kills: 9, unlocked: others });
      render(<App />);
      click("PLAY");
      killTheEnemy();

      expect(toastName()).toBe("PEST CONTROL");
      act(() => vi.advanceTimersByTime(ACHIEVEMENT_TOAST_MS));
      expect(toastName()).toBe("COMPLETIONIST");
      expect(saved()!.unlocked).toHaveLength(ACHIEVEMENTS.length);
    });

    // App re-renders whenever the save changes; that must not restart the
    // pop-up's clock, or one would stay up for as long as things kept happening.
    it("the pop-up keeps to its time while other things change around it", () => {
      seed({ kills: 9 });
      render(<App />);
      click("PLAY");
      killTheEnemy();
      expect(toastName()).toBe("PEST CONTROL");

      act(() => vi.advanceTimersByTime(ACHIEVEMENT_TOAST_MS / 2));
      act(() => {
        window.dispatchEvent(new StorageEvent("storage", { key: ACHIEVEMENTS_STORAGE_KEY })); // re-renders App
      });
      act(() => vi.advanceTimersByTime(ACHIEVEMENT_TOAST_MS / 2));
      expect(toast()).toBeNull();
    });

    it("the pop-up isn't cut short by leaving for the menu", () => {
      seed({ kills: 9 });
      render(<App />);
      click("PLAY");
      killTheEnemy();
      quitToMenu();
      expect(onMenu()).toBe(true);
      expect(toastName()).toBe("PEST CONTROL");
    });

    it("a kill here adds to kills another tab saved since this one opened", () => {
      seed({ kills: 5 });
      render(<App />);
      seed({ kills: 8, killedKinds: ["ghost"] }); // another tab, meanwhile
      click("PLAY");
      killTheEnemy();
      expect(saved()).toMatchObject({ kills: 9, killedKinds: ["ghost", "slime"] });
    });
  });

  describe("clearing stages", () => {
    /** The door uncovered beside spawn and every enemy already dead: one step east clears a stage. */
    function makeStagesQuickToClear() {
      vi.mocked(chooseDoorTile).mockReturnValue({ x: 2, y: 1 });
      vi.mocked(makeEnemies).mockImplementation((grid, kinds) =>
        realGeneration.makeEnemies(grid, kinds).map((e) => ({ ...e, state: "dead" as const }))
      );
    }

    it("finishing every stage of a difficulty unlocks its achievement, with the pop-up", () => {
      makeStagesQuickToClear();
      render(<App />);
      inOptions(() => click("previous difficulty")); // NORMAL -> EASY
      click("PLAY");
      tapKey("ArrowRight");
      click("NEXT STAGE");
      tapKey("ArrowRight");
      expect(toast()).toBeNull(); // two of three is not finished
      click("NEXT STAGE");
      tapKey("ArrowRight");

      expect(toastName()).toBe("GRID ROOKIE");
      expect(chimes()).toBe(1);
      // the enemies these stages started with were already down: none were killed here
      expect(saved()).toMatchObject({ unlocked: ["clearEasy"], kills: 0 });
    });
  });

  // A player who finished a difficulty before there were achievements.
  it("achievements already earned by saved progress unlock quietly on the next visit", () => {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify({ easy: 3, normal: 3, hard: 1 }));
    render(<App />);
    expect(toast()).toBeNull();
    expect(chimes()).toBe(0);
    expect(saved()!.unlocked).toEqual(["clearEasy", "clearNormal"] satisfies AchievementId[]);

    click("ACHIEVEMENTS");
    expect(listed("GRID ROOKIE")).toBe("GRID ROOKIE, unlocked");
    expect(listed("GRID RUNNER")).toBe("GRID RUNNER, unlocked");
    expect(listed("GRID MASTER")).toBe("GRID MASTER, locked");
  });

  it("RESET PROGRESS takes no achievement back", () => {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify({ easy: 3, normal: 0, hard: 0 }));
    render(<App />);
    click("PROGRESS");
    click("RESET PROGRESS");
    click("YES");
    click("BACK");

    click("ACHIEVEMENTS");
    expect(listed("GRID ROOKIE")).toBe("GRID ROOKIE, unlocked");
    expect(saved()!.unlocked).toEqual(["clearEasy"]);
  });

  it("the menu shows achievements unlocked in another tab, without a reload", () => {
    render(<App />);
    click("ACHIEVEMENTS");
    expect(listed("BIG BANG")).toBe("BIG BANG, locked");

    seed({ kills: 100, unlocked: ["kills10", "kills25", "kills50", "kills100"] });
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: ACHIEVEMENTS_STORAGE_KEY }));
    });
    expect(listed("BIG BANG")).toBe("BIG BANG, unlocked");
    expect(toast()).toBeNull(); // unlocked over there, not here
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

  it("in a browser, EXIT doesn't try to close anything (a tab can't close itself)", () => {
    const close = vi.spyOn(window, "close").mockImplementation(() => {});
    render(<App />);
    click("EXIT");
    expect(close).not.toHaveBeenCalled();
    close.mockRestore();
  });

  // Closing the desktop app's only window ends the app (electron/main.ts).
  it("in the desktop app, EXIT really quits: it closes the window instead of showing the thanks screen", () => {
    desktop.app = true;
    const close = vi.spyOn(window, "close").mockImplementation(() => {});
    render(<App />);
    click("EXIT");
    expect(close).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/THANKS FOR/)).toBeNull();
    close.mockRestore();
  });
});
