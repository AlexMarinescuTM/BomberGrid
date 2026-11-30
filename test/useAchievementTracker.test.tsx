import { cleanup, renderHook } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AchievementEvent } from "../src/achievements";
import type { Enemy } from "../src/bomberman.types";
import type { EnemyKind } from "../src/enemyKinds";
import type { ActivePowerUp, PowerUpKind } from "../src/powerUps";
import { useAchievementTracker } from "../src/useAchievementTracker";

afterEach(cleanup);

function enemy(id: number, kind: EnemyKind, state: Enemy["state"] = "alive"): Enemy {
  return {
    id,
    kind,
    x: id,
    y: 1,
    state,
    dyingSince: state === "dying" ? 1 : null,
    facing: null,
    fromX: id,
    fromY: 1,
    movedAt: 0,
    moveMs: 500,
    nextMoveAt: 0,
  };
}

const active = (...kinds: PowerUpKind[]): ActivePowerUp[] => kinds.map((kind) => ({ kind, expiresAt: 99_999 }));

type Props = { enemies: Enemy[]; activePowerUps: ActivePowerUp[]; roundKey: number };

/** Renders the tracker with `initial`, collecting every event it reports. */
function track(initial: Props, { strict = false } = {}) {
  const events: AchievementEvent[] = [];
  const onEvent = vi.fn((e: AchievementEvent) => events.push(e));
  const hook = renderHook((p: Props) => useAchievementTracker(p, onEvent), {
    initialProps: initial,
    wrapper: strict ? StrictMode : undefined,
  });
  return { events, rerender: hook.rerender };
}

const ROUND: Props = { enemies: [enemy(0, "slime"), enemy(1, "imp")], activePowerUps: [], roundKey: 1 };

describe("kills", () => {
  it("reports an enemy the moment it goes down, with its type", () => {
    const { events, rerender } = track(ROUND);
    expect(events).toEqual([]);
    rerender({ ...ROUND, enemies: [enemy(0, "slime"), enemy(1, "imp", "dying")] });
    expect(events).toEqual([{ type: "enemyKilled", kind: "imp" }]);
  });

  it("reports each kill once: still dying, then dead, is the same kill", () => {
    const { events, rerender } = track(ROUND);
    rerender({ ...ROUND, enemies: [enemy(0, "slime", "dying"), enemy(1, "imp")] });
    rerender({ ...ROUND, enemies: [enemy(0, "slime", "dying"), enemy(1, "imp")] });
    rerender({ ...ROUND, enemies: [enemy(0, "slime", "dead"), enemy(1, "imp")] });
    expect(events).toEqual([{ type: "enemyKilled", kind: "slime" }]);
  });

  it("counts a kill seen only once it is already dead", () => {
    const { events, rerender } = track(ROUND);
    rerender({ ...ROUND, enemies: [enemy(0, "slime", "dead"), enemy(1, "imp", "dead")] });
    expect(events).toEqual([
      { type: "enemyKilled", kind: "slime" },
      { type: "enemyKilled", kind: "imp" },
    ]);
  });

  it("doesn't count anyone already down when the round starts", () => {
    const { events } = track({ ...ROUND, enemies: [enemy(0, "slime", "dead"), enemy(1, "ghost")] });
    expect(events).toEqual([]);
  });

  // Enemy ids restart every round, so the same id going down in the next
  // round is a new kill, not a repeat.
  it("starts again each round: the same id killed in the next round counts again", () => {
    const { events, rerender } = track(ROUND);
    rerender({ ...ROUND, enemies: [enemy(0, "slime", "dead"), enemy(1, "imp")] });
    rerender({ ...ROUND, roundKey: 2, enemies: [enemy(0, "ghost"), enemy(1, "ghost")] });
    rerender({ ...ROUND, roundKey: 2, enemies: [enemy(0, "ghost", "dying"), enemy(1, "ghost")] });
    expect(events).toEqual([
      { type: "enemyKilled", kind: "slime" },
      { type: "enemyKilled", kind: "ghost" },
    ]);
  });

  it("reports nothing twice under StrictMode's doubled effects", () => {
    const { events, rerender } = track(ROUND, { strict: true });
    rerender({ ...ROUND, enemies: [enemy(0, "slime", "dying"), enemy(1, "imp")] });
    expect(events).toEqual([{ type: "enemyKilled", kind: "slime" }]);
  });
});

describe("TREASURE HUNTER: every power-up collected in one stage", () => {
  const collected = (events: AchievementEvent[]) =>
    events.filter((e) => e.type === "earned" && e.id === "everyPowerUpCollected").length;

  it("is earned once all three have been collected, even if never at the same time", () => {
    const { events, rerender } = track(ROUND);
    rerender({ ...ROUND, activePowerUps: active("invincible") });
    rerender({ ...ROUND, activePowerUps: [] }); // it ran out
    rerender({ ...ROUND, activePowerUps: active("pierce") });
    expect(collected(events)).toBe(0);
    rerender({ ...ROUND, activePowerUps: active("kick") });
    expect(collected(events)).toBe(1);
    // ...and that is all it was: they were never all on at once
    expect(events).toEqual([{ type: "earned", id: "everyPowerUpCollected" }]);
  });

  it("is reported once a stage, however many more get collected", () => {
    const { events, rerender } = track(ROUND);
    rerender({ ...ROUND, activePowerUps: active("invincible", "pierce", "kick") });
    rerender({ ...ROUND, activePowerUps: active("kick") });
    rerender({ ...ROUND, activePowerUps: active("invincible", "pierce", "kick") });
    expect(collected(events)).toBe(1);
  });

  it("has to be one stage: two collected in one and the third in the next don't count", () => {
    const { events, rerender } = track(ROUND);
    rerender({ ...ROUND, activePowerUps: active("invincible", "pierce") });
    rerender({ ...ROUND, roundKey: 2, activePowerUps: [] });
    rerender({ ...ROUND, roundKey: 2, activePowerUps: active("kick") });
    expect(collected(events)).toBe(0);
  });
});

describe("POWER TRIP: every power-up active at once", () => {
  const allActive = (events: AchievementEvent[]) =>
    events.filter((e) => e.type === "earned" && e.id === "everyPowerUpActive").length;

  it("is earned the moment all three are on together", () => {
    const { events, rerender } = track(ROUND);
    rerender({ ...ROUND, activePowerUps: active("invincible", "kick") });
    expect(allActive(events)).toBe(0);
    rerender({ ...ROUND, activePowerUps: active("invincible", "kick", "pierce") });
    expect(allActive(events)).toBe(1);
  });

  it("is reported once a stage, and again in a later stage only if done again", () => {
    const { events, rerender } = track(ROUND);
    rerender({ ...ROUND, activePowerUps: active("invincible", "kick", "pierce") });
    rerender({ ...ROUND, activePowerUps: active("invincible", "kick", "pierce") });
    expect(allActive(events)).toBe(1);
    rerender({ ...ROUND, roundKey: 2, activePowerUps: [] });
    expect(allActive(events)).toBe(1);
    rerender({ ...ROUND, roundKey: 2, activePowerUps: active("invincible", "kick", "pierce") });
    expect(allActive(events)).toBe(2);
  });
});

it("without anyone listening, it just does nothing", () => {
  const hook = renderHook((p: Props) => useAchievementTracker(p, undefined), { initialProps: ROUND });
  expect(() =>
    hook.rerender({ ...ROUND, enemies: [enemy(0, "slime", "dead")], activePowerUps: active("invincible", "pierce", "kick") })
  ).not.toThrow();
});
