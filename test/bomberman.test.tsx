import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Bomberman from "../src/bomberman";
import { DEFAULT_SETTINGS } from "../src/gameSettings";

// A real, unmocked grid -- none of these tests care what's actually on the
// board, only about the Escape/Enter-driven quit-confirmation overlay, which
// is independent of tile layout, enemies, or anything else in play. Real
// timers throughout: nothing here advances the clock, so the game's own frame
// loops never get far enough to change `status` mid-test.
afterEach(cleanup);

function renderGame(onBackToMenu = vi.fn()) {
  const view = render(<Bomberman settings={DEFAULT_SETTINGS} onBackToMenu={onBackToMenu} />);
  return { onBackToMenu, ...view };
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
    pressKey("p", { repeat: true }); // the key's own auto-repeat
    pressKey("p", { repeat: true });
    expect(screen.getByText("PAUSED")).not.toBeNull();
    expect(gameFrozen(container)).toBe(true);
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
