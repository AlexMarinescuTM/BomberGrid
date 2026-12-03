import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Menu from "../src/Menu";
import { DEFAULT_AUDIO_SETTINGS, DEFAULT_SETTINGS } from "../src/gameSettings";
import { NO_PROGRESS } from "../src/progress";
import { ACHIEVEMENTS, ACHIEVEMENT_BY_ID, NO_ACHIEVEMENTS } from "../src/achievements";
import { ACHIEVEMENT_ICONS } from "../src/pixelArt";
import { FULLSCREEN_KEYS } from "../src/desktop";
import { ACHIEVEMENT_LIST_H, BACKGROUND_ROW_H } from "../src/layout";
import { BACKGROUNDS, BACKGROUND_IDS, NO_BEATEN_BOARDS } from "../src/backgrounds";
import type { BackgroundId } from "../src/backgrounds";

// The real playSfx/unlockAudio/setSoundEnabled go through the Web Audio API,
// which jsdom doesn't have -- and this file isn't testing that machinery
// anyway (sfx.test.tsx already does). What matters here is the *wiring*: that
// every button in the menu actually calls them, and still does whatever it did
// before.
vi.mock("../src/sfx", () => ({
  playSfx: vi.fn(),
  unlockAudio: vi.fn(),
  setSoundEnabled: vi.fn(),
}));
import { playSfx, setSoundEnabled, unlockAudio } from "../src/sfx";

// A browser by default; a test can switch to being the Windows desktop app.
const desktop = vi.hoisted(() => ({ app: false }));
vi.mock("../src/desktop", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/desktop")>()),
  isDesktopApp: () => desktop.app,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  desktop.app = false;
});

function renderMenu(overrides: Partial<React.ComponentProps<typeof Menu>> = {}) {
  const props = {
    progress: NO_PROGRESS,
    achievements: NO_ACHIEVEMENTS,
    onResetProgress: vi.fn(),
    settings: DEFAULT_SETTINGS,
    onChangeSettings: vi.fn(),
    audioSettings: DEFAULT_AUDIO_SETTINGS,
    onChangeAudioSettings: vi.fn(),
    beatenBoards: NO_BEATEN_BOARDS,
    background: "classic" as const,
    onChangeBackground: vi.fn(),
    onPlay: vi.fn(),
    onExit: vi.fn(),
    ...overrides,
  };
  render(<Menu {...props} />);
  return props;
}

const openOptions = () => fireEvent.click(screen.getByText("OPTIONS"));

describe("the main menu", () => {
  it("is PLAY, PROGRESS, ACHIEVEMENTS, OPTIONS, CONTROLS and EXIT, in that order", () => {
    renderMenu();
    const labels = screen.getAllByRole("button").map((b) => b.textContent);
    expect(labels).toEqual(["PLAY", "PROGRESS", "ACHIEVEMENTS", "OPTIONS", "CONTROLS", "EXIT"]);
  });

  it("no longer carries the settings: they are under OPTIONS", () => {
    renderMenu();
    expect(screen.queryByText("GRID SIZE")).toBeNull();
    expect(screen.queryByText("DIFFICULTY")).toBeNull();
    expect(screen.queryByText("SOUND")).toBeNull();
  });

  it("letters every button the same way, PLAY and CONTROLS included", () => {
    renderMenu();
    const lettering = (b: HTMLElement) => [b.style.fontSize, b.style.letterSpacing, b.style.padding, b.style.width];
    const [play, ...rest] = screen.getAllByRole("button");
    for (const b of rest) expect(lettering(b)).toEqual(lettering(play));
  });

  it("sizes the buttons up to fill the menu, bigger than the in-game ones", () => {
    renderMenu();
    // the overlay buttons in the game are 10px lettering on 12px/20px padding
    const play = screen.getByText("PLAY");
    expect(parseInt(play.style.fontSize)).toBeGreaterThan(10);
    expect(play.style.padding).toBe("16px 24px");
  });
});

describe("menu button audio", () => {
  it("PLAY unlocks audio, clicks, and still calls onPlay", () => {
    const { onPlay } = renderMenu();
    fireEvent.click(screen.getByText("PLAY"));
    expect(unlockAudio).toHaveBeenCalledTimes(1);
    expect(playSfx).toHaveBeenCalledWith("click");
    expect(onPlay).toHaveBeenCalledTimes(1);
  });

  it("EXIT does the same, and still calls onExit", () => {
    const { onExit } = renderMenu();
    fireEvent.click(screen.getByText("EXIT"));
    expect(unlockAudio).toHaveBeenCalledTimes(1);
    expect(playSfx).toHaveBeenCalledWith("click");
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it("the grid-size and difficulty arrows click too, and still cycle the setting", () => {
    const { onChangeSettings } = renderMenu();
    openOptions();
    vi.mocked(playSfx).mockClear();

    fireEvent.click(screen.getByLabelText("next grid size"));
    expect(playSfx).toHaveBeenCalledWith("click");
    expect(onChangeSettings).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText("previous difficulty"));
    expect(playSfx).toHaveBeenCalledTimes(2);
    expect(onChangeSettings).toHaveBeenCalledTimes(2);
  });

  // Any button could be the very first thing a player ever clicks, so every
  // one of them unlocks -- this only holds together because the real
  // unlockAudio is idempotent, which sfx.test.tsx pins separately.
  it("every button unlocks on its own, not just the first one pressed", () => {
    renderMenu();
    fireEvent.click(screen.getByText("PLAY"));
    openOptions();
    fireEvent.click(screen.getByLabelText("next grid size"));
    expect(unlockAudio).toHaveBeenCalledTimes(3);
  });
});

describe("OPTIONS", () => {
  it("opens the grid size, difficulty and sound settings in place of the main buttons", () => {
    renderMenu();
    openOptions();
    expect(screen.getByText("GRID SIZE")).not.toBeNull();
    expect(screen.getByText("DIFFICULTY")).not.toBeNull();
    expect(screen.getByText("SOUND")).not.toBeNull();
    // each showing its current value
    expect(screen.getByText("MEDIUM")).not.toBeNull();
    expect(screen.getByText("NORMAL")).not.toBeNull();
    expect(screen.getByText("ON")).not.toBeNull();
    expect(screen.queryByText("PLAY")).toBeNull();
    expect(screen.getByText("BOMBER GRID")).not.toBeNull(); // under the same title
  });

  it("is headed and closed the same way as CONTROLS", () => {
    renderMenu();
    openOptions();
    const optionsHeading = screen.getByRole("heading", { level: 2 });
    expect(optionsHeading.textContent).toBe("OPTIONS");
    fireEvent.click(screen.getByText("BACK"));

    fireEvent.click(screen.getByText("CONTROLS"));
    const controlsHeading = screen.getByRole("heading", { level: 2 });
    expect(optionsHeading.getAttribute("style")).toBe(controlsHeading.getAttribute("style"));
  });

  it("BACK and Escape both return to the main buttons", () => {
    renderMenu();
    openOptions();
    fireEvent.click(screen.getByText("BACK"));
    expect(screen.getByText("PLAY")).not.toBeNull();

    openOptions();
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(screen.getByText("PLAY")).not.toBeNull();
    expect(screen.queryByText("GRID SIZE")).toBeNull();
  });

  it("opening and closing it changes no setting and starts nothing", () => {
    const { onChangeSettings, onChangeAudioSettings, onPlay } = renderMenu();
    openOptions();
    fireEvent.click(screen.getByText("BACK"));
    expect(onChangeSettings).not.toHaveBeenCalled();
    expect(onChangeAudioSettings).not.toHaveBeenCalled();
    expect(onPlay).not.toHaveBeenCalled();
  });
});

describe("PROGRESS", () => {
  /** Each difficulty's row on the PROGRESS screen, as one string. */
  function progressRows() {
    return ["EASY", "NORMAL", "HARD"].map((d) => screen.getByText(d).parentElement!.textContent);
  }

  it("shows how many of each difficulty's stages have been cleared, and COMPLETE once all are", () => {
    renderMenu({ progress: { easy: 3, normal: 1, hard: 0 } });
    fireEvent.click(screen.getByText("PROGRESS"));
    expect(progressRows()).toEqual(["EASYCOMPLETE3/3", "NORMAL1/3", "HARD0/3"]);
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("PROGRESS");
  });

  it("with nothing played yet, every difficulty is at 0", () => {
    renderMenu();
    fireEvent.click(screen.getByText("PROGRESS"));
    expect(progressRows()).toEqual(["EASY0/3", "NORMAL0/3", "HARD0/3"]);
    expect(screen.queryByText("COMPLETE")).toBeNull();
  });

  describe("RESET PROGRESS", () => {
    const SOME_PROGRESS = { easy: 3, normal: 1, hard: 0 };
    const openProgress = () => fireEvent.click(screen.getByText("PROGRESS"));
    const escape = () =>
      act(() => {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      });

    it("asks first, rather than wiping straight away", () => {
      const { onResetProgress } = renderMenu({ progress: SOME_PROGRESS });
      openProgress();
      fireEvent.click(screen.getByText("RESET PROGRESS"));
      expect(screen.getByText("RESET ALL PROGRESS?")).not.toBeNull();
      expect(onResetProgress).not.toHaveBeenCalled();
    });

    it("YES resets it, and the question goes away", () => {
      const { onResetProgress } = renderMenu({ progress: SOME_PROGRESS });
      openProgress();
      fireEvent.click(screen.getByText("RESET PROGRESS"));
      fireEvent.click(screen.getByText("YES"));
      expect(onResetProgress).toHaveBeenCalledTimes(1);
      expect(screen.queryByText("RESET ALL PROGRESS?")).toBeNull();
    });

    it("NO leaves the progress alone", () => {
      const { onResetProgress } = renderMenu({ progress: SOME_PROGRESS });
      openProgress();
      fireEvent.click(screen.getByText("RESET PROGRESS"));
      fireEvent.click(screen.getByText("NO"));
      expect(onResetProgress).not.toHaveBeenCalled();
      expect(screen.getByText("RESET PROGRESS")).not.toBeNull(); // back to the button
    });

    it("Escape while it asks just cancels the question, staying on PROGRESS", () => {
      const { onResetProgress } = renderMenu({ progress: SOME_PROGRESS });
      openProgress();
      fireEvent.click(screen.getByText("RESET PROGRESS"));
      escape();
      expect(onResetProgress).not.toHaveBeenCalled();
      expect(screen.queryByText("RESET ALL PROGRESS?")).toBeNull();
      expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("PROGRESS");

      escape(); // and a second Escape leaves the screen as usual
      expect(screen.getByText("PLAY")).not.toBeNull();
    });

    it("holding Escape on the question only cancels it: the key's auto-repeat doesn't leave the screen", () => {
      renderMenu({ progress: SOME_PROGRESS });
      openProgress();
      fireEvent.click(screen.getByText("RESET PROGRESS"));
      // the press, then the auto-repeat that follows while the key is held --
      // each its own act(), since a real repeat arrives after React re-renders
      escape();
      for (let i = 0; i < 3; i++) {
        act(() => {
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", repeat: true }));
        });
      }
      expect(screen.queryByText("RESET ALL PROGRESS?")).toBeNull();
      expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("PROGRESS"); // still here
    });

    describe("keyboard focus", () => {
      it("moves to NO, the safe answer, when the question appears", () => {
        renderMenu({ progress: SOME_PROGRESS });
        openProgress();
        fireEvent.click(screen.getByText("RESET PROGRESS"));
        expect(document.activeElement).toBe(screen.getByText("NO"));
      });

      it("goes back to RESET PROGRESS when the question is cancelled, with NO or Escape", () => {
        renderMenu({ progress: SOME_PROGRESS });
        openProgress();
        fireEvent.click(screen.getByText("RESET PROGRESS"));
        fireEvent.click(screen.getByText("NO"));
        expect(document.activeElement).toBe(screen.getByText("RESET PROGRESS"));

        fireEvent.click(screen.getByText("RESET PROGRESS"));
        escape();
        expect(document.activeElement).toBe(screen.getByText("RESET PROGRESS"));
      });

      it("goes to BACK once reset, since there is nothing left to reset", () => {
        renderMenu({ progress: SOME_PROGRESS });
        openProgress();
        fireEvent.click(screen.getByText("RESET PROGRESS"));
        fireEvent.click(screen.getByText("YES"));
        expect(document.activeElement).toBe(screen.getByText("BACK"));
      });
    });

    it("is there but can't be pressed while there is nothing to reset", () => {
      const { onResetProgress } = renderMenu(); // nothing cleared
      openProgress();
      const reset = screen.getByRole("button", { name: "RESET PROGRESS" }) as HTMLButtonElement;
      expect(reset.disabled).toBe(true);
      fireEvent.click(reset);
      expect(screen.queryByText("RESET ALL PROGRESS?")).toBeNull();
      expect(onResetProgress).not.toHaveBeenCalled();
    });

    it("its buttons click and unlock audio like every other", () => {
      renderMenu({ progress: SOME_PROGRESS });
      openProgress();
      vi.mocked(playSfx).mockClear();
      vi.mocked(unlockAudio).mockClear();
      fireEvent.click(screen.getByText("RESET PROGRESS"));
      fireEvent.click(screen.getByText("NO"));
      expect(playSfx).toHaveBeenCalledTimes(2);
      expect(unlockAudio).toHaveBeenCalledTimes(2);
    });
  });

  it("BACK and Escape both return to the main buttons, and it clicks like every button", () => {
    renderMenu();
    fireEvent.click(screen.getByText("PROGRESS"));
    fireEvent.click(screen.getByText("BACK"));
    expect(screen.getByText("PLAY")).not.toBeNull();
    expect(playSfx).toHaveBeenCalledTimes(2);
    expect(unlockAudio).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByText("PROGRESS"));
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(screen.getByText("PLAY")).not.toBeNull();
  });
});

describe("the SOUND toggle", () => {
  it("starts ON and flips to OFF, calling setSoundEnabled and updating settings", () => {
    const { onChangeAudioSettings } = renderMenu();
    openOptions();
    expect(screen.getByText("ON")).not.toBeNull();

    fireEvent.click(screen.getByLabelText("next sound"));
    expect(setSoundEnabled).toHaveBeenCalledWith(false);
    expect(onChangeAudioSettings).toHaveBeenCalledWith({ soundEnabled: false });
  });

  it("toggling back from OFF to ON calls the setter with true", () => {
    const { onChangeAudioSettings } = renderMenu({
      audioSettings: { soundEnabled: false },
    });
    openOptions();
    expect(screen.getByText("OFF")).not.toBeNull();

    fireEvent.click(screen.getByLabelText("next sound"));
    expect(setSoundEnabled).toHaveBeenCalledWith(true);
    expect(onChangeAudioSettings).toHaveBeenCalledWith({ soundEnabled: true });
  });

  it("either arrow flips the same boolean -- there's no meaningful 'direction' for two states", () => {
    const { onChangeAudioSettings } = renderMenu();
    openOptions();
    fireEvent.click(screen.getByLabelText("previous sound")); // "previous", not "next" -- still just flips
    expect(onChangeAudioSettings).toHaveBeenCalledWith({ soundEnabled: false });
  });
});

describe("controls", () => {
  it("the menu itself no longer carries the controls line", () => {
    renderMenu();
    expect(screen.queryByText(/SPACE - BOMB/)).toBeNull();
    expect(screen.queryByText(/ARROWS/)).toBeNull();
  });

  it("CONTROLS opens the list of keys in place of the menu's buttons", () => {
    renderMenu();
    fireEvent.click(screen.getByText("CONTROLS"));

    const rows: [string, string][] = [
      ["MOVE", "ARROWS / WASD"],
      ["BOMB", "SPACE"],
      ["PAUSE", "P"],
      ["MUTE", "M"],
      ["QUIT TO MENU", "ESC"],
    ];
    for (const [action, keys] of rows) {
      // the action and its keys share one row
      const row = screen.getByText(action).parentElement!;
      expect(row.textContent).toBe(action + keys);
    }
    expect(screen.queryByText("PLAY")).toBeNull();
    expect(screen.getByText("BOMBER GRID")).not.toBeNull(); // under the same title
  });

  it("BACK returns to the menu", () => {
    renderMenu();
    fireEvent.click(screen.getByText("CONTROLS"));
    fireEvent.click(screen.getByText("BACK"));
    expect(screen.getByText("PLAY")).not.toBeNull();
    expect(screen.queryByText("ARROWS / WASD")).toBeNull();
  });

  it("Escape returns to the menu too", () => {
    renderMenu();
    fireEvent.click(screen.getByText("CONTROLS"));
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(screen.getByText("PLAY")).not.toBeNull();
  });

  it("CONTROLS and BACK click and unlock audio like every other button", () => {
    renderMenu();
    fireEvent.click(screen.getByText("CONTROLS"));
    fireEvent.click(screen.getByText("BACK"));
    expect(playSfx).toHaveBeenCalledTimes(2);
    expect(playSfx).toHaveBeenCalledWith("click");
    expect(unlockAudio).toHaveBeenCalledTimes(2);
  });

  it("opening the controls changes no setting and starts nothing", () => {
    const { onChangeSettings, onPlay, onExit } = renderMenu();
    fireEvent.click(screen.getByText("CONTROLS"));
    fireEvent.click(screen.getByText("BACK"));
    expect(onChangeSettings).not.toHaveBeenCalled();
    expect(onPlay).not.toHaveBeenCalled();
    expect(onExit).not.toHaveBeenCalled();
  });

  // A browser tab's F11 is the browser's own, so the list only claims the key where the game handles it.
  it("in a browser, lists no fullscreen key", () => {
    renderMenu();
    fireEvent.click(screen.getByText("CONTROLS"));
    expect(screen.queryByText("FULLSCREEN")).toBeNull();
  });

  it("in the desktop app, lists the fullscreen keys last", () => {
    desktop.app = true;
    renderMenu();
    fireEvent.click(screen.getByText("CONTROLS"));
    const row = screen.getByText("FULLSCREEN").parentElement!;
    expect(row.textContent).toBe(`FULLSCREEN${FULLSCREEN_KEYS}`);
    const labels = [...row.parentElement!.children].map((r) => r.firstElementChild?.textContent);
    expect(labels.filter(Boolean).at(-1)).toBe("FULLSCREEN");
  });
});

describe("ACHIEVEMENTS", () => {
  /** Two unlocked, seven kills toward the first kill goal, two difficulties part-played. */
  const SOME = { unlocked: ["clearEasy", "kills10"] as const, kills: 7, killedKinds: ["slime"] as const };
  const openAchievements = (overrides: Partial<React.ComponentProps<typeof Menu>> = {}) => {
    const props = renderMenu({
      achievements: { unlocked: [...SOME.unlocked], kills: SOME.kills, killedKinds: [...SOME.killedKinds] },
      progress: { easy: 3, normal: 1, hard: 0 },
      ...overrides,
    });
    fireEvent.click(screen.getByText("ACHIEVEMENTS"));
    return props;
  };
  const row = (id: keyof typeof ACHIEVEMENT_BY_ID) =>
    screen.getByRole("listitem", { name: new RegExp(`^${ACHIEVEMENT_BY_ID[id].name},`) });
  /** The colours a row's icon is drawn in. */
  const iconFills = (el: HTMLElement) => new Set([...el.querySelectorAll("rect")].map((r) => r.getAttribute("fill")));
  /** How far along the row says it is ("7/25"), or null when it shows none. */
  const shownProgress = (el: HTMLElement) => el.querySelector('[aria-label="progress"]')?.textContent ?? null;

  it("lists every achievement, in order, in place of the main buttons", () => {
    openAchievements();
    const names = screen.getAllByRole("listitem").map((li) => li.getAttribute("aria-label")!.split(",")[0]);
    expect(names).toEqual(ACHIEVEMENTS.map((a) => a.name));
    expect(screen.queryByText("PLAY")).toBeNull();
    expect(screen.getByRole("heading", { name: "ACHIEVEMENTS" })).not.toBeNull();
  });

  it("shows both the locked and the unlocked ones, and how many are unlocked", () => {
    openAchievements();
    expect(row("clearEasy").getAttribute("aria-label")).toBe("GRID ROOKIE, unlocked");
    expect(row("kills10").getAttribute("aria-label")).toBe("PEST CONTROL, unlocked");
    expect(row("clearNormal").getAttribute("aria-label")).toBe("GRID RUNNER, locked");
    expect(screen.getAllByRole("listitem", { name: /, locked$/ })).toHaveLength(ACHIEVEMENTS.length - 2);
    expect(screen.getByText(`2/${ACHIEVEMENTS.length} UNLOCKED`)).not.toBeNull();
  });

  it("lists them one under the other, not side by side", () => {
    openAchievements();
    const list = screen.getByRole("list", { name: "Achievements" });
    expect(list.style.display).toBe("flex");
    expect(list.style.flexDirection).toBe("column");
    expect(list.style.gridTemplateColumns).toBe("");
  });

  // laid out like a store's achievement list: icon left, name top right, description bottom right
  it("lays each one out icon first, then the name over its description", () => {
    openAchievements();
    for (const a of ACHIEVEMENTS) {
      const r = row(a.id);
      const [icon, text] = [...r.children] as HTMLElement[];
      expect(icon.tagName.toLowerCase()).toBe("svg"); // the icon, leftmost
      expect(icon.getAttribute("width")).toBe("32"); // 16x16 art at a clean 2x
      const [name, description] = [...text.children].map((c) => c.textContent);
      expect(name).toBe(a.name); // on top
      expect(description).toBe(a.description); // underneath
    }
  });

  it("draws each achievement's own icon: in colour when unlocked, greyed when locked", () => {
    openAchievements();
    // unlocked: GRID ROOKIE's bronze doorway, in colour
    expect(iconFills(row("clearEasy")).has(ACHIEVEMENT_ICONS.clearEasy.palette.c)).toBe(true);
    expect(iconFills(row("clearEasy")).has(ACHIEVEMENT_ICONS.clearEasy.locked.c)).toBe(false);
    // locked: GRID MASTER's gold doorway, greyed
    expect(iconFills(row("clearHard")).has(ACHIEVEMENT_ICONS.clearHard.locked.c)).toBe(true);
    expect(iconFills(row("clearHard")).has(ACHIEVEMENT_ICONS.clearHard.palette.c)).toBe(false);
    // and the rows really do differ: PEST CONTROL is not drawn like GRID ROOKIE
    expect(row("kills10").querySelector("svg")!.innerHTML).not.toBe(row("clearEasy").querySelector("svg")!.innerHTML);
  });

  it("shows how far along a locked counted one is, and nothing once it's unlocked", () => {
    openAchievements();
    expect(shownProgress(row("kills25"))).toBe("7/25");
    expect(shownProgress(row("clearNormal"))).toBe("1/3");
    expect(shownProgress(row("everyEnemyKind"))).toBe("1/3");
    expect(shownProgress(row("everyAchievement"))).toBe(`2/${ACHIEVEMENTS.length - 1}`);
    expect(shownProgress(row("kills10"))).toBeNull(); // unlocked
    expect(shownProgress(row("everyPowerUpCollected"))).toBeNull(); // done in one go: nothing to count
  });

  it("scrolls inside a declared height, and can be scrolled from the keyboard", () => {
    openAchievements();
    const list = screen.getByRole("list", { name: "Achievements" });
    expect(list.style.height).toBe(`${ACHIEVEMENT_LIST_H}px`);
    expect(list.style.overflowY).toBe("auto");
    expect(list.tabIndex).toBe(0);
  });

  it("has no hover pop-up any more: everything is on the row", () => {
    openAchievements();
    fireEvent.mouseEnter(row("clearHard"));
    fireEvent.focus(row("clearHard"));
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("with nothing saved, every one is locked", () => {
    openAchievements({ achievements: NO_ACHIEVEMENTS, progress: NO_PROGRESS });
    expect(screen.getAllByRole("listitem", { name: /, locked$/ })).toHaveLength(ACHIEVEMENTS.length);
    expect(screen.getByText(`0/${ACHIEVEMENTS.length} UNLOCKED`)).not.toBeNull();
  });

  it("BACK and Escape both return to the main buttons, and it clicks like every button", () => {
    renderMenu();
    fireEvent.click(screen.getByText("ACHIEVEMENTS"));
    fireEvent.click(screen.getByText("BACK"));
    expect(screen.getByText("PLAY")).not.toBeNull();
    expect(playSfx).toHaveBeenCalledTimes(2);
    expect(unlockAudio).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByText("ACHIEVEMENTS"));
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(screen.getByText("PLAY")).not.toBeNull();
  });

  it("opening it changes nothing and starts nothing", () => {
    const { onChangeSettings, onResetProgress, onPlay, onExit } = openAchievements();
    fireEvent.click(screen.getByText("BACK"));
    expect(onChangeSettings).not.toHaveBeenCalled();
    expect(onResetProgress).not.toHaveBeenCalled();
    expect(onPlay).not.toHaveBeenCalled();
    expect(onExit).not.toHaveBeenCalled();
  });
});

describe("BACKGROUNDS", () => {
  const ALL_SIZES = ["small", "medium", "large"] as const;
  const openBackgrounds = (overrides: Partial<React.ComponentProps<typeof Menu>> = {}) => {
    const props = renderMenu(overrides);
    openOptions();
    fireEvent.click(screen.getByRole("button", { name: "BACKGROUNDS" }));
    return props;
  };
  const row = (id: BackgroundId) => screen.getByRole<HTMLButtonElement>("button", { name: BACKGROUNDS[id].label });
  /** The colours a row's art is drawn in. */
  const fills = (el: HTMLElement) => [...new Set([...el.querySelectorAll("rect")].map((r) => r.getAttribute("fill")!))];
  /** How far along the row says it is ("2/3"), or null when it shows none. */
  const shownProgress = (el: HTMLElement) => el.querySelector('[aria-label="progress"]')?.textContent ?? null;
  /** What the row says under its name: what unlocks it, or SELECTED. */
  const status = (el: HTMLElement) => document.getElementById(el.getAttribute("aria-describedby")!)!.textContent;
  /** lockedPalette's greys: equal red and green, a cool tint of blue. */
  const isGreyed = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return r === g && b - r === 14;
  };

  it("is a button on OPTIONS, under the settings", () => {
    renderMenu();
    openOptions();
    const labels = screen.getAllByRole("button").map((b) => b.textContent);
    expect(labels.slice(-2)).toEqual(["BACKGROUNDS", "BACK"]);
  });

  it("opens in place of OPTIONS and lists all four backgrounds, in order", () => {
    openBackgrounds();
    expect(screen.getByRole("heading", { name: "BACKGROUNDS" })).not.toBeNull();
    expect(screen.getByText("BOMBER GRID")).not.toBeNull(); // under the same title
    expect(screen.queryByText("GRID SIZE")).toBeNull();
    const rows = screen.getAllByRole("button").filter((b) => b.textContent !== "BACK");
    expect(rows.map((b) => b.getAttribute("aria-label"))).toEqual(["CLASSIC", "WORKSITE", "WAREHOUSE", "RUINS"]);
  });

  it("with nothing beaten, CLASSIC is picked and the other three are locked", () => {
    openBackgrounds();
    expect(row("classic").disabled).toBe(false);
    expect(row("classic").getAttribute("aria-pressed")).toBe("true");
    for (const id of ["worksite", "warehouse", "ruins"] as const) {
      expect(row(id).disabled).toBe(true);
      expect(row(id).getAttribute("aria-pressed")).toBe("false");
    }
  });

  it("says what unlocks each locked one, and how many grid sizes are done", () => {
    openBackgrounds({ beatenBoards: { easy: ["small", "large"], normal: [], hard: ["medium"] } });
    expect(status(row("worksite"))).toBe("BEAT EASY ON EVERY GRID SIZE");
    expect(status(row("warehouse"))).toBe("BEAT NORMAL ON EVERY GRID SIZE");
    expect(status(row("ruins"))).toBe("BEAT HARD ON EVERY GRID SIZE");
    expect(shownProgress(row("worksite"))).toBe("2/3");
    expect(shownProgress(row("warehouse"))).toBe("0/3");
    expect(shownProgress(row("ruins"))).toBe("1/3");
    expect(shownProgress(row("classic"))).toBeNull(); // nothing to unlock
  });

  it("a locked one can't be picked", () => {
    const { onChangeBackground } = openBackgrounds({ beatenBoards: { ...NO_BEATEN_BOARDS, easy: ["small", "medium"] } });
    fireEvent.click(row("worksite"));
    expect(onChangeBackground).not.toHaveBeenCalled();
  });

  it("once its difficulty is beaten on every grid size, it unlocks and can be picked, with a click", () => {
    const { onChangeBackground } = openBackgrounds({ beatenBoards: { ...NO_BEATEN_BOARDS, normal: ALL_SIZES } });
    expect(row("warehouse").disabled).toBe(false);
    expect(shownProgress(row("warehouse"))).toBeNull();
    expect(row("worksite").disabled).toBe(true); // the others stay locked
    expect(row("ruins").disabled).toBe(true);

    vi.mocked(playSfx).mockClear();
    fireEvent.click(row("warehouse"));
    expect(onChangeBackground).toHaveBeenCalledWith("warehouse");
    expect(playSfx).toHaveBeenCalledWith("click");
    expect(screen.getByRole("heading", { name: "BACKGROUNDS" })).not.toBeNull(); // still on the screen
  });

  it("CLASSIC can always be picked back", () => {
    const { onChangeBackground } = openBackgrounds({
      beatenBoards: { ...NO_BEATEN_BOARDS, hard: ALL_SIZES },
      background: "ruins",
    });
    fireEvent.click(row("classic"));
    expect(onChangeBackground).toHaveBeenCalledWith("classic");
  });

  it("marks the one picked SELECTED, and rings it", () => {
    openBackgrounds({ beatenBoards: { ...NO_BEATEN_BOARDS, normal: ALL_SIZES }, background: "warehouse" });
    expect(row("warehouse").getAttribute("aria-pressed")).toBe("true");
    expect(row("classic").getAttribute("aria-pressed")).toBe("false");
    expect(status(row("warehouse"))).toBe("SELECTED");
    expect(status(row("classic"))).toBe("");
    expect(row("warehouse").style.boxShadow).not.toBe(row("classic").style.boxShadow);
  });

  it("shows each background's crate, rock, bomb and player, at 32px", () => {
    openBackgrounds();
    for (const id of BACKGROUND_IDS) {
      const sprites = [...row(id).querySelectorAll("svg")];
      expect(sprites.map((s) => s.getAttribute("viewBox"))).toEqual(["0 0 16 16", "0 0 16 16", "0 0 32 32", "0 0 32 32"]);
      for (const s of sprites) expect(s.getAttribute("width")).toBe("32");
    }
  });

  it("draws an unlocked one in its own colours, and a locked one greyed", () => {
    openBackgrounds({ beatenBoards: { ...NO_BEATEN_BOARDS, easy: ALL_SIZES } });
    const { art } = BACKGROUNDS.worksite;
    const ownColours = new Set(
      [art.crateColors, art.rockColors, art.bombColors, art.playerColors].flatMap((p) => Object.values(p))
    );
    const worksite = fills(row("worksite"));
    for (const fill of worksite) expect(ownColours.has(fill)).toBe(true);
    expect(worksite).toContain(art.playerColors.w); // the hi-vis vest

    const ruins = fills(row("ruins"));
    expect(ruins.length).toBeGreaterThan(4);
    for (const fill of ruins) expect(isGreyed(fill)).toBe(true);
  });

  it("gives every row its declared height", () => {
    openBackgrounds();
    for (const id of BACKGROUND_IDS) expect(row(id).style.height).toBe(`${BACKGROUND_ROW_H}px`);
  });

  it("BACK and Escape go back to OPTIONS, where it was opened from", () => {
    openBackgrounds();
    fireEvent.click(screen.getByText("BACK"));
    expect(screen.getByText("GRID SIZE")).not.toBeNull();
    expect(screen.queryByText("PLAY")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "BACKGROUNDS" }));
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(screen.getByText("GRID SIZE")).not.toBeNull();
    expect(screen.queryByText("PLAY")).toBeNull();
  });

  it("opening it and going back changes nothing and starts nothing", () => {
    const { onChangeBackground, onChangeSettings, onPlay } = openBackgrounds();
    fireEvent.click(screen.getByText("BACK"));
    expect(onChangeBackground).not.toHaveBeenCalled();
    expect(onChangeSettings).not.toHaveBeenCalled();
    expect(onPlay).not.toHaveBeenCalled();
  });
});
