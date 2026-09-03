import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import GameShell from "../src/GameShell";
import { SCREEN_HEIGHT, SCREEN_WIDTH } from "../src/layout";

// jsdom has no layout engine, so nothing here measures anything: these assert
// what the shell *declares*, which is the whole of its job. Whether 800x600
// then lands correctly on a real monitor is a question for a browser, not for
// this suite. The arithmetic behind the numbers lives in layout.test.ts.

afterEach(cleanup);

/** Resizes the window the way a real one changes size, and lets the shell react. */
function resizeTo(width: number, height: number) {
  act(() => {
    window.innerWidth = width;
    window.innerHeight = height;
    window.dispatchEvent(new Event("resize"));
  });
}

/** The scaled box holding the game: the shell's only child. */
function screenOf(container: HTMLElement): HTMLElement {
  return container.firstElementChild!.firstElementChild as HTMLElement;
}

describe("GameShell", () => {
  it("gives the game a fixed screen whatever the window is", () => {
    resizeTo(1920, 1080);
    const { container } = render(
      <GameShell>
        <div data-testid="game" />
      </GameShell>
    );
    const screen = screenOf(container);
    expect(screen.style.width).toBe(`${SCREEN_WIDTH}px`);
    expect(screen.style.height).toBe(`${SCREEN_HEIGHT}px`);
    expect(screen.querySelector('[data-testid="game"]')).not.toBeNull();
  });

  it("scales that screen in whole steps as the window grows", () => {
    resizeTo(1000, 800);
    const { container } = render(
      <GameShell>
        <div />
      </GameShell>
    );
    const screen = screenOf(container);
    expect(screen.style.transform).toBe("scale(1)");

    resizeTo(2560, 1440); // room for two, not three
    expect(screen.style.transform).toBe("scale(2)");

    resizeTo(3840, 2160);
    expect(screen.style.transform).toBe("scale(3)");
  });

  it("keeps the screen the same size while only the scale changes", () => {
    resizeTo(1000, 800);
    const { container } = render(
      <GameShell>
        <div />
      </GameShell>
    );
    const screen = screenOf(container);
    resizeTo(3840, 2160);
    // the game is still laid out in the same 800x600 it always was
    expect(screen.style.width).toBe(`${SCREEN_WIDTH}px`);
    expect(screen.style.height).toBe(`${SCREEN_HEIGHT}px`);
  });

  it("shrinks to fit a window too small for the screen, rather than cropping", () => {
    resizeTo(400, 300);
    const { container } = render(
      <GameShell>
        <div />
      </GameShell>
    );
    expect(screenOf(container).style.transform).toBe("scale(0.5)");
  });

  // Asserted on the listener itself rather than by resizing after unmount:
  // React will not re-render a torn-down tree in any case, so a leaked listener
  // leaves no trace in the DOM to assert against.
  it("gives up its resize listener when unmounted", () => {
    const removeSpy = vi.spyOn(window, "removeEventListener");
    const { unmount } = render(
      <GameShell>
        <div />
      </GameShell>
    );
    expect(removeSpy).not.toHaveBeenCalledWith("resize", expect.any(Function));

    unmount();
    expect(removeSpy).toHaveBeenCalledWith("resize", expect.any(Function));
    removeSpy.mockRestore();
  });
});
