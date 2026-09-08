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
  render(<Bomberman settings={DEFAULT_SETTINGS} onBackToMenu={onBackToMenu} />);
  return { onBackToMenu };
}

function pressKey(key: string) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key, cancelable: true }));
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
