import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import type { AchievementEvent } from "./achievements";
import type { Enemy } from "./bomberman.types";
import { POWERUP_KINDS } from "./powerUps";
import type { ActivePowerUp, PowerUpKind } from "./powerUps";

// ---------------------------------------------------------------------------
// Watches a round of the game for what the achievements care about, and
// reports it as AchievementEvents:
//
//   - every enemy that goes down, once, with its type;
//   - the first moment in a stage that each timed power-up has been collected
//     at least once (TREASURE HUNTER);
//   - the first moment in a stage that all of them are active together
//     (POWER TRIP).
//
// It reads the state the game already renders rather than hooking into the
// game loop, so the game's timing code is untouched: a kill shows up as an
// enemy that is no longer "alive" (dying, then dead -- dead enemies stay in the
// list), and a power-up collected shows up in the active list, since that is
// the only way into it. The heart never joins that list, so it never counts,
// which is what the owner asked for.
//
// Everything is per round: roundKey changes with every new stage, restart and
// game over, and the bookkeeping starts again from zero with it. Enemy ids are
// only unique within a round, which is why the kill tally is kept per round.
// ---------------------------------------------------------------------------

type RoundTally = {
  roundKey: number;
  /** Enemies already reported as killed this round. */
  killed: Set<number>;
  /** Timed power-ups collected at least once this round. */
  collected: Set<PowerUpKind>;
  reportedCollected: boolean;
  reportedActive: boolean;
};

/** This round's tally, started afresh when the round changes. */
function tallyFor(ref: RefObject<RoundTally | null>, roundKey: number, enemies: readonly Enemy[]): RoundTally {
  if (ref.current?.roundKey !== roundKey) {
    ref.current = {
      roundKey,
      // anyone already down when the round is first seen was not killed in it
      killed: new Set(enemies.filter((e) => e.state !== "alive").map((e) => e.id)),
      collected: new Set(),
      reportedCollected: false,
      reportedActive: false,
    };
  }
  return ref.current;
}

export function useAchievementTracker(
  {
    enemies,
    activePowerUps,
    roundKey,
  }: {
    enemies: readonly Enemy[];
    activePowerUps: readonly ActivePowerUp[];
    roundKey: number;
  },
  onEvent: ((event: AchievementEvent) => void) | undefined
) {
  const tallyRef = useRef<RoundTally | null>(null);

  // Kills. An enemy is reported the first render it is seen no longer alive;
  // running again over the same list (StrictMode, a new onEvent) reports nothing new.
  useEffect(() => {
    const tally = tallyFor(tallyRef, roundKey, enemies);
    for (const en of enemies) {
      if (en.state === "alive" || tally.killed.has(en.id)) continue;
      tally.killed.add(en.id);
      onEvent?.({ type: "enemyKilled", kind: en.kind });
    }
  }, [enemies, roundKey, onEvent]);

  // Power-ups, collected and active. Each is reported at most once a round.
  useEffect(() => {
    const tally = tallyFor(tallyRef, roundKey, enemies);
    for (const a of activePowerUps) tally.collected.add(a.kind);
    if (!tally.reportedCollected && POWERUP_KINDS.every((k) => tally.collected.has(k))) {
      tally.reportedCollected = true;
      onEvent?.({ type: "earned", id: "everyPowerUpCollected" });
    }
    if (!tally.reportedActive && POWERUP_KINDS.every((k) => activePowerUps.some((a) => a.kind === k))) {
      tally.reportedActive = true;
      onEvent?.({ type: "earned", id: "everyPowerUpActive" });
    }
  }, [activePowerUps, enemies, roundKey, onEvent]);
}
