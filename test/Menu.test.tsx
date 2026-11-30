import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Menu from "../src/Menu";
import { DEFAULT_AUDIO_SETTINGS, DEFAULT_SETTINGS } from "../src/gameSettings";
import { NO_PROGRESS } from "../src/progress";
import { ACHIEVEMENTS, ACHIEVEMENT_BY_ID, NO_ACHIEVEMENTS } from "../src/achievements";
import { TROPHY_COLORS, TROPHY_COLORS_LOCKED } from "../src/pixelArt";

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

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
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
  const tile = (id: keyof typeof ACHIEVEMENT_BY_ID) =>
    screen.getByRole("listitem", { name: new RegExp(`^${ACHIEVEMENT_BY_ID[id].name},`) });
  /** The colours a tile's trophy is drawn in. */
  const trophyFills = (el: HTMLElement) => new Set([...el.querySelectorAll("rect")].map((r) => r.getAttribute("fill")));

  it("lists every achievement, in order, in place of the main buttons", () => {
    openAchievements();
    const names = screen.getAllByRole("listitem").map((li) => li.getAttribute("aria-label")!.split(",")[0]);
    expect(names).toEqual(ACHIEVEMENTS.map((a) => a.name));
    expect(screen.queryByText("PLAY")).toBeNull();
    expect(screen.getByRole("heading", { name: "ACHIEVEMENTS" })).not.toBeNull();
  });

  it("shows both the locked and the unlocked ones, and how many are unlocked", () => {
    openAchievements();
    expect(tile("clearEasy").getAttribute("aria-label")).toBe("GRID ROOKIE, unlocked");
    expect(tile("kills10").getAttribute("aria-label")).toBe("PEST CONTROL, unlocked");
    expect(tile("clearNormal").getAttribute("aria-label")).toBe("GRID RUNNER, locked");
    expect(screen.getAllByRole("listitem", { name: /, locked$/ })).toHaveLength(ACHIEVEMENTS.length - 2);
    expect(screen.getByText(`2/${ACHIEVEMENTS.length} UNLOCKED`)).not.toBeNull();
  });

  it("draws an unlocked trophy in gold and a locked one greyed out", () => {
    openAchievements();
    expect(trophyFills(tile("clearEasy")).has(TROPHY_COLORS.c)).toBe(true);
    expect(trophyFills(tile("clearEasy")).has(TROPHY_COLORS_LOCKED.c)).toBe(false);
    expect(trophyFills(tile("clearHard")).has(TROPHY_COLORS_LOCKED.c)).toBe(true);
    expect(trophyFills(tile("clearHard")).has(TROPHY_COLORS.c)).toBe(false);
  });

  it("with nothing saved, every one is locked", () => {
    openAchievements({ achievements: NO_ACHIEVEMENTS, progress: NO_PROGRESS });
    expect(screen.getAllByRole("listitem", { name: /, locked$/ })).toHaveLength(ACHIEVEMENTS.length);
    expect(screen.getByText(`0/${ACHIEVEMENTS.length} UNLOCKED`)).not.toBeNull();
  });

  describe("hovering over one", () => {
    it("says what it takes to unlock it, and hides again when the mouse leaves", () => {
      openAchievements();
      expect(screen.queryByRole("tooltip")).toBeNull();
      fireEvent.mouseEnter(tile("clearHard"));
      expect(screen.getByRole("tooltip").textContent).toContain(ACHIEVEMENT_BY_ID.clearHard.how);
      fireEvent.mouseLeave(tile("clearHard"));
      expect(screen.queryByRole("tooltip")).toBeNull();
    });

    it("works the same on a locked one and an unlocked one", () => {
      openAchievements();
      fireEvent.mouseEnter(tile("clearEasy"));
      expect(screen.getByRole("tooltip").textContent).toContain(ACHIEVEMENT_BY_ID.clearEasy.how);
      expect(screen.getByRole("tooltip").textContent).toContain("UNLOCKED");
    });

    it("shows how far along a counted one is", () => {
      openAchievements();
      fireEvent.mouseEnter(tile("kills25"));
      expect(screen.getByRole("tooltip").textContent).toContain("7/25");
      fireEvent.mouseEnter(tile("clearNormal"));
      expect(screen.getByRole("tooltip").textContent).toContain("1/3");
      fireEvent.mouseEnter(tile("everyEnemyKind"));
      expect(screen.getByRole("tooltip").textContent).toContain("1/3");
      fireEvent.mouseEnter(tile("everyAchievement"));
      expect(screen.getByRole("tooltip").textContent).toContain(`2/${ACHIEVEMENTS.length - 1}`);
    });

    it("says LOCKED on one that is done in one go, with nothing to count", () => {
      openAchievements();
      fireEvent.mouseEnter(tile("everyPowerUpCollected"));
      expect(screen.getByRole("tooltip").textContent).toContain(ACHIEVEMENT_BY_ID.everyPowerUpCollected.how);
      expect(screen.getByRole("tooltip").textContent).toContain("LOCKED");
    });

    it("opens downwards on the top row, so it doesn't cover the heading, and upwards below that", () => {
      openAchievements();
      fireEvent.mouseEnter(tile("clearEasy")); // top row
      expect(screen.getByRole("tooltip").style.top).not.toBe("");
      expect(screen.getByRole("tooltip").style.bottom).toBe("");
      fireEvent.mouseEnter(tile("kills10")); // second row
      expect(screen.getByRole("tooltip").style.bottom).not.toBe("");
      expect(screen.getByRole("tooltip").style.top).toBe("");
    });

    it("shows one at a time: moving to another swaps it", () => {
      openAchievements();
      fireEvent.mouseEnter(tile("clearEasy"));
      fireEvent.mouseLeave(tile("clearEasy"));
      fireEvent.mouseEnter(tile("kills50"));
      expect(screen.getAllByRole("tooltip")).toHaveLength(1);
      expect(screen.getByRole("tooltip").textContent).toContain(ACHIEVEMENT_BY_ID.kills50.how);
    });
  });

  it("reaching one with the keyboard shows the same text, linked to it for screen readers", () => {
    openAchievements();
    const t = tile("kills100");
    expect(t.tabIndex).toBe(0);
    fireEvent.focus(t);
    const tip = screen.getByRole("tooltip");
    expect(tip.textContent).toContain(ACHIEVEMENT_BY_ID.kills100.how);
    expect(t.getAttribute("aria-describedby")).toBe(tip.id);
    fireEvent.blur(t);
    expect(screen.queryByRole("tooltip")).toBeNull();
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
