import { useEffect, useRef } from "react";

// ---------------------------------------------------------------------------
// The game's heartbeat.
//
// Everything that used to poll on its own setInterval now rides a single
// requestAnimationFrame loop, so the game samples itself once per display
// refresh: 60 times a second on a 60Hz panel, 144 on a 144Hz one, and in step
// with the frames the browser is actually painting rather than on a timer that
// drifts against them.
//
// What this deliberately does *not* do is make anything happen faster on a
// faster monitor. Every deadline in the game is wall-clock (Date.now()): a
// fuse is 1500ms and an enemy steps every 500ms on any panel. The refresh rate
// buys resolution -- how finely those deadlines and the collision checks are
// sampled -- never speed.
// ---------------------------------------------------------------------------

export type FrameCallback = (now: number) => void;

const subscribers = new Set<FrameCallback>();
let rafId: number | null = null;

function pump() {
  // Queue the next frame before running this one, so a callback that throws
  // cannot silently stop the loop for everything else.
  rafId = requestAnimationFrame(pump);
  const now = Date.now();
  // Walked over a copy: a callback is free to unsubscribe itself (or another)
  // mid-frame without disturbing the iteration.
  for (const fn of Array.from(subscribers)) fn(now);
}

/**
 * Runs `fn` once per display frame until the returned function is called.
 * All subscribers share one rAF loop, which only runs while at least one of
 * them is listening.
 */
export function onFrame(fn: FrameCallback): () => void {
  subscribers.add(fn);
  if (rafId === null) rafId = requestAnimationFrame(pump);
  return () => {
    subscribers.delete(fn);
    if (subscribers.size === 0 && rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };
}

/**
 * Held in a ref so that a callback closing over fresh state does not
 * resubscribe -- and so reset any cadence -- on every render. Updated in an
 * effect rather than during render, since rendering must stay free of side
 * effects; the loop only ever reads it from inside a frame, which is always
 * after the commit that set it.
 */
function useLatest(fn: FrameCallback) {
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  return ref;
}

/** Runs `fn` on every frame while `enabled`. */
export function useFrame(fn: FrameCallback, enabled = true) {
  const fnRef = useLatest(fn);
  useEffect(() => {
    if (!enabled) return;
    return onFrame((now) => fnRef.current(now));
  }, [enabled, fnRef]);
}

/**
 * Runs `fn` on a fixed wall-clock cadence, checked once per frame. A drop-in
 * for setInterval that happens to land on frame boundaries -- the period is
 * still measured in milliseconds, not frames, so the cadence is identical on
 * every monitor.
 *
 * `resetKey` restarts the cadence from now when it changes, for callers whose
 * clock should begin again from zero (a fresh round, say).
 */
export function useFrameInterval(
  fn: FrameCallback,
  periodMs: number,
  enabled = true,
  resetKey: unknown = null
) {
  const fnRef = useLatest(fn);
  useEffect(() => {
    if (!enabled || periodMs <= 0) return;
    let due = Date.now() + periodMs;
    return onFrame((now) => {
      if (now < due) return;
      // A backgrounded tab stops the frame loop while the wall clock keeps
      // running, so on return a whole backlog of periods can be owed at once.
      // Take one step and start the cadence again rather than replaying them
      // all -- otherwise every enemy would teleport across the board the
      // moment the tab came back.
      due = now - due > periodMs ? now + periodMs : due + periodMs;
      fnRef.current(now);
    });
  }, [enabled, periodMs, resetKey, fnRef]);
}
