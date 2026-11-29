import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Bomberman from "../src/bomberman";
import { DEFAULT_SETTINGS } from "../src/gameSettings";
import type { AudioSettings } from "../src/gameSettings";

// jsdom has no Web Audio, and sound has its own tests (sfx.test.tsx). Mocked
// so the mute key's effect on it can be seen.
vi.mock("../src/sfx", () => ({
  playSfx: vi.fn(),
  unlockAudio: vi.fn(),
  setSoundEnabled: vi.fn(),
}));
import { setSoundEnabled } from "../src/sfx";

// A real, unmocked grid -- none of these tests care what's actually on the
// board, only about the overlays and keys layered over it, which are
// independent of tile layout, enemies, or anything else in play. Real timers
// throughout: nothing here advances the clock, so the game's own frame loops
// never get far enough to change `status` mid-test.
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

/**
 * Renders the game with its sound setting held in state above it, the way App
 * holds it -- so a change the game sends up comes straight back down as a prop.
 */
function renderGame(onBackToMenu = vi.fn(), { soundEnabled = true } = {}) {
  const onChangeAudioSettings = vi.fn();
  function WithAudioSettings() {
    const [audioSettings, setAudioSettings] = useState<AudioSettings>({ soundEnabled });
    return (
      <Bomberman
        settings={DEFAULT_SETTINGS}
        onBackToMenu={onBackToMenu}
        audioSettings={audioSettings}
        onChangeAudioSettings={(next) => {
          onChangeAudioSettings(next);
          setAudioSettings(next);
        }}
      />
    );
  }
  const view = render(<WithAudioSettings />);
  return { onBackToMenu, onChangeAudioSettings, ...view };
}

function pressKey(key: string, { repeat = false } = {}) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key, repeat, cancelable: true }));
  });
}

describe("quit confirmation", () => {
  it("is not shown until Escape is pressed", () => {
    renderGame();
    expect(screen.queryByText("QUIT TO MENU?")).toBeNull();
  });

  it("Escape opens it", () => {
    renderGame();
    pressKey("Escape");
    expect(screen.getByText("QUIT TO MENU?")).not.toBeNull();
  });

  it("pressing Escape again closes it without leaving", () => {
    const { onBackToMenu } = renderGame();
    pressKey("Escape");
    pressKey("Escape");
    expect(screen.queryByText("QUIT TO MENU?")).toBeNull();
    expect(onBackToMenu).not.toHaveBeenCalled();
  });

  it("clicking NO closes it and resumes, without leaving", () => {
    const { onBackToMenu } = renderGame();
    pressKey("Escape");
    fireEvent.click(screen.getByText("NO"));
    expect(screen.queryByText("QUIT TO MENU?")).toBeNull();
    expect(onBackToMenu).not.toHaveBeenCalled();
  });

  it("clicking YES leaves for the menu", () => {
    const { onBackToMenu } = renderGame();
    pressKey("Escape");
    fireEvent.click(screen.getByText("YES"));
    expect(onBackToMenu).toHaveBeenCalledTimes(1);
  });

  it("pressing Enter while it's open leaves for the menu", () => {
    const { onBackToMenu } = renderGame();
    pressKey("Escape");
    pressKey("Enter");
    expect(onBackToMenu).toHaveBeenCalledTimes(1);
  });

  it("Enter does nothing while the dialog isn't open", () => {
    const { onBackToMenu } = renderGame();
    pressKey("Enter");
    expect(onBackToMenu).not.toHaveBeenCalled();
    expect(screen.queryByText("QUIT TO MENU?")).toBeNull();
  });

  it("closing the overlay leaves no trace of it for a fresh Escape to reopen cleanly", () => {
    renderGame();
    pressKey("Escape");
    fireEvent.click(screen.getByText("NO"));
    pressKey("Escape");
    expect(screen.getByText("QUIT TO MENU?")).not.toBeNull();
  });
});

describe("pause", () => {
  /**
   * Whether the game itself is paused, read off the screen: the root carries
   * px-frozen exactly while the game hook reports paused, which is what stops
   * the clock (the hook's own pause behaviour is pinned in its tests).
   */
  const gameFrozen = (container: HTMLElement) =>
    (container.firstElementChild as HTMLElement).classList.contains("px-frozen");

  it("is not shown until P is pressed", () => {
    const { container } = renderGame();
    expect(screen.queryByText("PAUSED")).toBeNull();
    expect(gameFrozen(container)).toBe(false);
  });

  it("P pauses the game and shows PAUSED", () => {
    const { container } = renderGame();
    pressKey("p");
    expect(screen.getByText("PAUSED")).not.toBeNull();
    expect(gameFrozen(container)).toBe(true);
  });

  it("P again resumes it", () => {
    const { container } = renderGame();
    pressKey("p");
    pressKey("p");
    expect(screen.queryByText("PAUSED")).toBeNull();
    expect(gameFrozen(container)).toBe(false);
  });

  it("works with a capital P too (Shift or Caps Lock)", () => {
    const { container } = renderGame();
    pressKey("P");
    expect(gameFrozen(container)).toBe(true);
    pressKey("P");
    expect(gameFrozen(container)).toBe(false);
  });

  it("holding P down does not flicker it on and off", () => {
    const { container } = renderGame();
    pressKey("p");
    // the key's own auto-repeat -- checked after every one, since an even
    // number of stray toggles would cancel out and hide the flicker
    for (let i = 0; i < 3; i++) {
      pressKey("p", { repeat: true });
      expect(screen.getByText("PAUSED")).not.toBeNull();
      expect(gameFrozen(container)).toBe(true);
    }
  });

  it("PAUSED is lettered exactly like the BOMBER GRID title", () => {
    renderGame();
    pressKey("p");
    const label = screen.getByText("PAUSED").style;
    const title = screen.getByText("BOMBER GRID").style;
    expect(label.fontSize).toBe(title.fontSize);
    expect(label.letterSpacing).toBe(title.letterSpacing);
    expect(label.color).toBe(title.color);
    expect(label.textShadow).toBe(title.textShadow);
  });

  it("PAUSED blinks on a 0.75 second cycle, for as long as it is up", () => {
    renderGame();
    pressKey("p");
    const label = screen.getByText("PAUSED");
    expect(label.style.animation).toContain("px-blink");
    expect(label.style.animation).toContain("750ms");
    expect(label.style.animation).toContain("infinite");
    // and it is the one thing the pause does not freeze
    expect(label.classList.contains("px-pause-label")).toBe(true);
  });

  it("Escape over a pause opens the quit dialog in its place, and NO goes back to the pause", () => {
    const { container, onBackToMenu } = renderGame();
    pressKey("p");
    pressKey("Escape");
    expect(screen.getByText("QUIT TO MENU?")).not.toBeNull();
    expect(screen.queryByText("PAUSED")).toBeNull(); // the dialog covers it
    expect(gameFrozen(container)).toBe(true);

    fireEvent.click(screen.getByText("NO"));
    expect(screen.queryByText("QUIT TO MENU?")).toBeNull();
    expect(screen.getByText("PAUSED")).not.toBeNull(); // still paused, not back in play
    expect(gameFrozen(container)).toBe(true);
    expect(onBackToMenu).not.toHaveBeenCalled();
  });

  it("closing that quit dialog with Escape goes back to the pause as well", () => {
    const { container } = renderGame();
    pressKey("p");
    pressKey("Escape");
    pressKey("Escape");
    expect(screen.getByText("PAUSED")).not.toBeNull();
    expect(gameFrozen(container)).toBe(true);
  });

  it("P does nothing while the quit dialog is up", () => {
    const { container } = renderGame();
    pressKey("Escape");
    pressKey("p");
    expect(screen.queryByText("PAUSED")).toBeNull();

    pressKey("Escape"); // close the dialog: nothing paused it but the dialog
    expect(screen.queryByText("PAUSED")).toBeNull();
    expect(gameFrozen(container)).toBe(false);
  });

  it("the quit dialog on its own still resumes the game when closed", () => {
    const { container } = renderGame();
    pressKey("Escape");
    expect(gameFrozen(container)).toBe(true);
    fireEvent.click(screen.getByText("NO"));
    expect(gameFrozen(container)).toBe(false);
  });

  it("the footer lists P alongside the other keys", () => {
    renderGame();
    expect(screen.getByText(/P - PAUSE/)).not.toBeNull();
  });
});

describe("mute", () => {
  const soundOffSymbol = () => screen.queryByRole("img", { name: "SOUND OFF" });
  const gameFrozen = (container: HTMLElement) =>
    (container.firstElementChild as HTMLElement).classList.contains("px-frozen");

  it("shows no sound-off symbol while sound is on", () => {
    renderGame();
    expect(soundOffSymbol()).toBeNull();
  });

  it("M mutes: the symbol appears, sound goes off, and the setting goes back up", () => {
    const { onChangeAudioSettings } = renderGame();
    pressKey("m");
    expect(soundOffSymbol()).not.toBeNull();
    expect(setSoundEnabled).toHaveBeenCalledWith(false);
    expect(onChangeAudioSettings).toHaveBeenCalledWith({ soundEnabled: false });
  });

  it("M again unmutes: the symbol goes and sound comes back", () => {
    const { onChangeAudioSettings } = renderGame();
    pressKey("m");
    pressKey("m");
    expect(soundOffSymbol()).toBeNull();
    expect(setSoundEnabled).toHaveBeenLastCalledWith(true);
    expect(onChangeAudioSettings).toHaveBeenLastCalledWith({ soundEnabled: true });
  });

  it("works with a capital M too (Shift or Caps Lock)", () => {
    renderGame();
    pressKey("M");
    expect(soundOffSymbol()).not.toBeNull();
    pressKey("M");
    expect(soundOffSymbol()).toBeNull();
  });

  it("holding M down does not flicker the sound on and off", () => {
    renderGame();
    pressKey("m");
    pressKey("m", { repeat: true }); // the key's own auto-repeat
    pressKey("m", { repeat: true });
    expect(setSoundEnabled).toHaveBeenCalledTimes(1);
    expect(soundOffSymbol()).not.toBeNull();
  });

  it("shows the symbol from the start when SOUND was already off in the menu", () => {
    renderGame(vi.fn(), { soundEnabled: false });
    expect(soundOffSymbol()).not.toBeNull();
    pressKey("m"); // and M turns it back on from there
    expect(setSoundEnabled).toHaveBeenCalledWith(true);
    expect(soundOffSymbol()).toBeNull();
  });

  it("does not pause the game, or touch anything else", () => {
    const { container, onBackToMenu } = renderGame();
    pressKey("m");
    expect(gameFrozen(container)).toBe(false);
    expect(screen.queryByText("PAUSED")).toBeNull();
    expect(screen.queryByText("QUIT TO MENU?")).toBeNull();
    expect(onBackToMenu).not.toHaveBeenCalled();
  });

  it("works while paused, and leaves the pause as it was", () => {
    const { container } = renderGame();
    pressKey("p");
    pressKey("m");
    expect(soundOffSymbol()).not.toBeNull();
    expect(screen.getByText("PAUSED")).not.toBeNull();
    expect(gameFrozen(container)).toBe(true);
  });

  it("works behind the quit dialog, without closing it", () => {
    renderGame();
    pressKey("Escape");
    pressKey("m");
    expect(setSoundEnabled).toHaveBeenCalledWith(false);
    expect(screen.getByText("QUIT TO MENU?")).not.toBeNull();
  });

  it("the footer lists M alongside the other keys", () => {
    renderGame();
    expect(screen.getByText(/M - MUTE/)).not.toBeNull();
  });
});
