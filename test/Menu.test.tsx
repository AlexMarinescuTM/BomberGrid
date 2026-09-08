import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Menu from "../src/Menu";
import { DEFAULT_SETTINGS } from "../src/gameSettings";

// The real playSfx/unlockAudio/startMusic go through the Web Audio API, which
// jsdom doesn't have -- and this file isn't testing that machinery anyway
// (sfx.test.tsx already does). What matters here is the *wiring*: that every
// button in the menu actually calls them, and still does whatever it did
// before.
vi.mock("../src/sfx", () => ({
  playSfx: vi.fn(),
  startMusic: vi.fn(),
  unlockAudio: vi.fn(),
}));
import { playSfx, startMusic, unlockAudio } from "../src/sfx";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderMenu(overrides: Partial<React.ComponentProps<typeof Menu>> = {}) {
  const props = {
    settings: DEFAULT_SETTINGS,
    onChangeSettings: vi.fn(),
    onPlay: vi.fn(),
    onExit: vi.fn(),
    ...overrides,
  };
  render(<Menu {...props} />);
  return props;
}

describe("menu button audio", () => {
  it("PLAY unlocks audio, starts the theme, clicks, and still calls onPlay", () => {
    const { onPlay } = renderMenu();
    fireEvent.click(screen.getByText("PLAY"));
    expect(unlockAudio).toHaveBeenCalledTimes(1);
    expect(startMusic).toHaveBeenCalledTimes(1);
    expect(playSfx).toHaveBeenCalledWith("click");
    expect(onPlay).toHaveBeenCalledTimes(1);
  });

  it("EXIT does the same, and still calls onExit", () => {
    const { onExit } = renderMenu();
    fireEvent.click(screen.getByText("EXIT"));
    expect(unlockAudio).toHaveBeenCalledTimes(1);
    expect(startMusic).toHaveBeenCalledTimes(1);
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
  // unlockAudio/startMusic are idempotent, which sfx.test.tsx pins separately.
  it("every button unlocks and starts the theme on its own, not just the first one", () => {
    renderMenu();
    fireEvent.click(screen.getByText("PLAY"));
    fireEvent.click(screen.getByLabelText("next grid size"));
    expect(unlockAudio).toHaveBeenCalledTimes(2);
    expect(startMusic).toHaveBeenCalledTimes(2);
  });
});
