import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onFrame, useFrame, useFrameInterval } from "../src/frameLoop";

// Vitest's fake timers drive requestAnimationFrame every 16ms and move Date
// along with it -- exactly the pairing the frame loop relies on: frames decide
// *when it looks*, the wall clock decides *what is due*. Where the first frame
// of a test lands within that 16ms is not fixed, so nothing below asserts on
// absolute frame times; only on counts and on offsets from a recorded base.
const FRAME_MS = 16;

/**
 * Unsubscribers to run whatever happens. The loop's subscriber list is module
 * state, so a test that failed an assertion before unsubscribing would
 * otherwise leak its callback into every test that follows -- and, worse, leave
 * the loop believing it is already scheduled on a fake clock that has since
 * been thrown away.
 */
let subscriptions: (() => void)[] = [];
function track(off: () => void) {
  subscriptions.push(off);
  return off;
}

beforeEach(() => {
  subscriptions = [];
  vi.useFakeTimers();
  vi.setSystemTime(0);
});

afterEach(() => {
  subscriptions.forEach((off) => off());
  cleanup();
  vi.useRealTimers();
});

describe("onFrame", () => {
  it("runs a subscriber every frame until it unsubscribes", () => {
    const fn = vi.fn();
    const off = track(onFrame(fn));
    vi.advanceTimersByTime(FRAME_MS * 5);
    const ran = fn.mock.calls.length;
    expect(ran).toBeGreaterThanOrEqual(4); // 5 frames' worth, wherever they land

    off();
    vi.advanceTimersByTime(FRAME_MS * 5);
    expect(fn).toHaveBeenCalledTimes(ran); // and nothing after
  });

  it("hands every subscriber the same wall-clock stamp for a frame", () => {
    const a: number[] = [];
    const b: number[] = [];
    track(onFrame((now) => a.push(now)));
    track(onFrame((now) => b.push(now)));
    vi.advanceTimersByTime(FRAME_MS * 3);
    expect(a.length).toBeGreaterThan(0);
    expect(a).toEqual(b);
  });

  it("lets a subscriber remove itself mid-frame without disturbing the others", () => {
    const other = vi.fn();
    track(onFrame(other));
    let offSelf = () => {};
    const self = vi.fn(() => offSelf());
    offSelf = track(onFrame(self));

    vi.advanceTimersByTime(FRAME_MS * 3);
    expect(self).toHaveBeenCalledTimes(1); // removed itself on its first frame
    expect(other.mock.calls.length).toBeGreaterThanOrEqual(2); // and kept running
  });
});

describe("useFrame", () => {
  it("only subscribes while enabled", () => {
    const fn = vi.fn();
    const { rerender } = renderHook(({ on }) => useFrame(fn, on), {
      initialProps: { on: false },
    });
    act(() => vi.advanceTimersByTime(FRAME_MS * 3));
    expect(fn).not.toHaveBeenCalled();

    rerender({ on: true });
    act(() => vi.advanceTimersByTime(FRAME_MS * 3));
    expect(fn.mock.calls.length).toBeGreaterThanOrEqual(2);
  });
});

describe("useFrameInterval", () => {
  // The point of the whole exercise: the game samples itself at the monitor's
  // refresh rate, but a period is still a period. Sixty-odd frames in a second
  // must still be ten 100ms ticks, or the game would run at a different speed
  // on every panel it is played on.
  it("keeps its cadence in wall-clock time rather than in frames", () => {
    const fn = vi.fn();
    renderHook(() => useFrameInterval(fn, 100));
    // the spare frame lets the tick due at 1000ms land; the next is not due
    // until 1100, so this can only ever be the ten
    act(() => vi.advanceTimersByTime(1000 + FRAME_MS));
    expect(fn).toHaveBeenCalledTimes(10);
  });

  it("fires on the first frame at or after the deadline, never before it", () => {
    const fn = vi.fn();
    renderHook(() => useFrameInterval(fn, 100));
    act(() => vi.advanceTimersByTime(96)); // every frame so far is short of 100ms
    expect(fn).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(FRAME_MS * 2));
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("does not drift: a tick landing late is not paid back with a short period", () => {
    const stamps: number[] = [];
    const base = Date.now();
    renderHook(() => useFrameInterval((now) => stamps.push(now), 100));
    act(() => vi.advanceTimersByTime(1000 + FRAME_MS));
    // Each tick lands within one frame of its ideal slot, and the slots stay
    // anchored to the start -- the tenth is not ten frames adrift of 1000ms.
    stamps.forEach((stamp, i) => {
      const ideal = (i + 1) * 100;
      expect(stamp - base).toBeGreaterThanOrEqual(ideal);
      expect(stamp - base).toBeLessThan(ideal + FRAME_MS);
    });
  });

  it("takes one step, not a backlog, when the loop resumes after a long gap", () => {
    const fn = vi.fn();
    renderHook(() => useFrameInterval(fn, 100));
    // A backgrounded tab: the wall clock runs on for ten periods while the
    // frame loop is parked. Replaying all ten would teleport whatever this
    // drives clean across the board the moment the tab came back.
    vi.setSystemTime(Date.now() + 1000);
    // two frames: enough that one is certain to land, and far too little time
    // for a second tick to come due afterwards
    act(() => vi.advanceTimersByTime(FRAME_MS * 2));
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("restarts the cadence from now when the reset key changes", () => {
    const fn = vi.fn();
    const { rerender } = renderHook(
      ({ round }) => useFrameInterval(fn, 100, true, round),
      { initialProps: { round: 0 } }
    );
    act(() => vi.advanceTimersByTime(80)); // 80ms into the period
    rerender({ round: 1 });
    act(() => vi.advanceTimersByTime(80)); // 160ms in, but only 80 since the reset
    expect(fn).not.toHaveBeenCalled();
    // enough frames that one is certain to land past the reset deadline at
    // 180ms, wherever this run's frame grid happens to sit, but well short of
    // the tick after it at 280ms
    act(() => vi.advanceTimersByTime(FRAME_MS * 3));
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("stops when disabled", () => {
    const fn = vi.fn();
    const { rerender } = renderHook(({ on }) => useFrameInterval(fn, 100, on), {
      initialProps: { on: true },
    });
    act(() => vi.advanceTimersByTime(200 + FRAME_MS));
    const fired = fn.mock.calls.length;
    expect(fired).toBeGreaterThan(0);

    rerender({ on: false });
    act(() => vi.advanceTimersByTime(500));
    expect(fn).toHaveBeenCalledTimes(fired);
  });
});
