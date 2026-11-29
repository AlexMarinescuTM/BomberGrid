import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Menu from "../src/Menu";
import { DEFAULT_AUDIO_SETTINGS, DEFAULT_SETTINGS } from "../src/gameSettings";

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
    fireEvent.click(screen.getByLabelText("next grid size"));
    expect(unlockAudio).toHaveBeenCalledTimes(2);
  });
});

describe("the SOUND toggle", () => {
  it("starts ON and flips to OFF, calling setSoundEnabled and updating settings", () => {
    const { onChangeAudioSettings } = renderMenu();
    expect(screen.getByText("ON")).not.toBeNull();

    fireEvent.click(screen.getByLabelText("next sound"));
    expect(setSoundEnabled).toHaveBeenCalledWith(false);
    expect(onChangeAudioSettings).toHaveBeenCalledWith({ soundEnabled: false });
  });

  it("toggling back from OFF to ON calls the setter with true", () => {
    const { onChangeAudioSettings } = renderMenu({
      audioSettings: { soundEnabled: false },
    });
    expect(screen.getByText("OFF")).not.toBeNull();

    fireEvent.click(screen.getByLabelText("next sound"));
    expect(setSoundEnabled).toHaveBeenCalledWith(true);
    expect(onChangeAudioSettings).toHaveBeenCalledWith({ soundEnabled: true });
  });

  it("either arrow flips the same boolean -- there's no meaningful 'direction' for two states", () => {
    const { onChangeAudioSettings } = renderMenu();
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
