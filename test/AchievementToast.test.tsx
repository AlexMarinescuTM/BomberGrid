import { act, cleanup, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AchievementToast, { ACHIEVEMENT_TOAST_MS } from "../src/AchievementToast";
import { ACHIEVEMENT_BY_ID } from "../src/achievements";

vi.mock("../src/sfx", () => ({ playSfx: vi.fn(), unlockAudio: vi.fn(), setSoundEnabled: vi.fn() }));
import { playSfx } from "../src/sfx";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

const popUp = () => screen.queryByRole("status", { name: /^Achievement unlocked/ });

describe("the unlock pop-up", () => {
  it("names the achievement", () => {
    render(<AchievementToast id="kills50" onDone={() => {}} />);
    expect(popUp()!.getAttribute("aria-label")).toBe(`Achievement unlocked: ${ACHIEVEMENT_BY_ID.kills50.name}`);
    expect(popUp()!.textContent).toContain("ACHIEVEMENT UNLOCKED");
    expect(popUp()!.textContent).toContain(ACHIEVEMENT_BY_ID.kills50.name);
  });

  // main.tsx runs the app in StrictMode, which runs every effect twice on mount
  it("plays the chime once, even under StrictMode", () => {
    render(
      <StrictMode>
        <AchievementToast id="clearHard" onDone={() => {}} />
      </StrictMode>
    );
    expect(playSfx).toHaveBeenCalledTimes(1);
    expect(playSfx).toHaveBeenCalledWith("achievement");
  });

  it("says it is done once its time is up, and not before", () => {
    const onDone = vi.fn();
    render(
      <StrictMode>
        <AchievementToast id="clearHard" onDone={onDone} />
      </StrictMode>
    );
    act(() => vi.advanceTimersByTime(ACHIEVEMENT_TOAST_MS - 1));
    expect(onDone).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("stays out of the way: it ignores the mouse and sits in the top-right corner", () => {
    render(<AchievementToast id="kills10" onDone={() => {}} />);
    const style = popUp()!.style;
    expect(style.pointerEvents).toBe("none");
    expect(style.position).toBe("absolute");
    expect(style.top).not.toBe("");
    expect(style.right).not.toBe("");
  });
});
