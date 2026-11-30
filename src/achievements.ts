import { DIFFICULTIES, STAGES_PER_DIFFICULTY } from "./gameSettings";
import type { DifficultyId } from "./gameSettings";
import { ENEMY_KIND_IDS } from "./enemyKinds";
import type { EnemyKind } from "./enemyKinds";
import { POWERUP_KINDS, POWERUP_LABEL } from "./powerUps";
import { browserStorage, isDifficultyComplete } from "./progress";
import type { Progress } from "./progress";

// ---------------------------------------------------------------------------
// Achievements: what they are, what earns each one, and the save that
// remembers them.
//
// Most are worked out from what is saved -- the stage progress (progress.ts),
// a running kill count and which enemy types have ever been killed -- so they
// unlock whenever that data says they should, including for a player whose
// progress was saved before achievements existed. Two can only be seen as they
// happen, inside a single stage (every power-up collected, every power-up
// active at once); the game reports those as `earned` events.
//
// Once unlocked, an achievement stays unlocked: resetting the stage progress
// does not take any back. Like the progress, everything here is applied to the
// save as it stands now (see App.tsx), so two open tabs never undo each other.
// ---------------------------------------------------------------------------

export type AchievementId =
  | "clearEasy"
  | "clearNormal"
  | "clearHard"
  | "kills10"
  | "kills25"
  | "kills50"
  | "kills100"
  | "everyPowerUpCollected"
  | "everyPowerUpActive"
  | "everyEnemyKind"
  | "everyAchievement";

export type Achievement = {
  id: AchievementId;
  name: string;
  /** What to do to unlock it, shown when the player hovers over it. */
  how: string;
};

/** Which achievement clearing every stage of each difficulty unlocks. */
export const CLEAR_ACHIEVEMENT: Record<DifficultyId, AchievementId> = {
  easy: "clearEasy",
  normal: "clearNormal",
  hard: "clearHard",
};

/** The kill-count achievements, and how many kills each one needs. */
export const KILL_GOALS: readonly { id: AchievementId; kills: number }[] = [
  { id: "kills10", kills: 10 },
  { id: "kills25", kills: 25 },
  { id: "kills50", kills: 50 },
  { id: "kills100", kills: 100 },
];

/** "A, B and C" */
const listOf = (items: readonly string[]) => `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

const POWERUP_NAMES = POWERUP_KINDS.map((k) => POWERUP_LABEL[k]);

const clearHow = (id: DifficultyId) => `Clear all ${STAGES_PER_DIFFICULTY} stages on ${DIFFICULTIES[id].label}.`;
const killHow = (n: number) => `Defeat ${n} monsters. Kills add up over every game you play.`;

/** Every achievement, in the order the ACHIEVEMENTS screen lists them. */
export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: "clearEasy", name: "GRID ROOKIE", how: clearHow("easy") },
  { id: "clearNormal", name: "GRID RUNNER", how: clearHow("normal") },
  { id: "clearHard", name: "GRID MASTER", how: clearHow("hard") },
  { id: "kills10", name: "PEST CONTROL", how: killHow(10) },
  { id: "kills25", name: "EXTERMINATOR", how: killHow(25) },
  { id: "kills50", name: "CHAIN REACTION", how: killHow(50) },
  { id: "kills100", name: "BIG BANG", how: killHow(100) },
  {
    id: "everyPowerUpCollected",
    name: "TREASURE HUNTER",
    how: `Collect ${listOf(POWERUP_NAMES.map((n) => `a ${n}`))} in a single stage.`,
  },
  {
    id: "everyPowerUpActive",
    name: "POWER TRIP",
    how: `Have ${listOf(POWERUP_NAMES)} all active at the same time.`,
  },
  {
    id: "everyEnemyKind",
    name: "FULL BESTIARY",
    how: "Defeat a slime, an imp and a ghost. They don't have to be in the same game.",
  },
  { id: "everyAchievement", name: "COMPLETIONIST", how: "Unlock every other achievement." },
];

export const ACHIEVEMENT_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a])) as Record<
  AchievementId,
  Achievement
>;

const ACHIEVEMENT_IDS = ACHIEVEMENTS.map((a) => a.id);

/** Everything the achievements need remembering between visits. */
export type AchievementSave = {
  /** Unlocked so far, in the order they were unlocked. */
  unlocked: readonly AchievementId[];
  /** Enemies killed, over every game ever played. */
  kills: number;
  /** Every enemy type that has ever been killed, each once. */
  killedKinds: readonly EnemyKind[];
};

export const NO_ACHIEVEMENTS: AchievementSave = { unlocked: [], kills: 0, killedKinds: [] };

export const ACHIEVEMENTS_STORAGE_KEY = "bomber-grid:achievements";

/** What the game tells the achievements about. */
export type AchievementEvent =
  /** An enemy was killed. */
  | { type: "enemyKilled"; kind: EnemyKind }
  /** A stage was cleared (the progress already has it). */
  | { type: "stageCleared" }
  /** Something only visible as it happens, inside one stage, was just done. */
  | { type: "earned"; id: "everyPowerUpCollected" | "everyPowerUpActive" };

export const isUnlocked = (save: AchievementSave, id: AchievementId) => save.unlocked.includes(id);

/** One more kill of `kind`, counted toward the kill goals and the bestiary. */
export function recordKill(save: AchievementSave, kind: EnemyKind): AchievementSave {
  return {
    ...save,
    kills: save.kills + 1,
    killedKinds: save.killedKinds.includes(kind) ? save.killedKinds : [...save.killedKinds, kind],
  };
}

/** Whether the saved data alone says this achievement is earned. */
function earnedBySave(id: AchievementId, save: AchievementSave, progress: Progress): boolean {
  for (const [difficulty, clearId] of Object.entries(CLEAR_ACHIEVEMENT) as [DifficultyId, AchievementId][]) {
    if (clearId === id) return isDifficultyComplete(progress, difficulty);
  }
  const goal = KILL_GOALS.find((g) => g.id === id);
  if (goal) return save.kills >= goal.kills;
  if (id === "everyEnemyKind") return ENEMY_KIND_IDS.every((k) => save.killedKinds.includes(k));
  return false;
}

/**
 * The save with every achievement it has now earned unlocked: those the saved
 * data says are earned, any in `earnedNow`, and COMPLETIONIST once all the rest
 * are. Newly unlocked ones are added in list order. Hands back the very same
 * object when nothing new unlocked, so a caller can skip saving.
 */
export function unlockEarned(
  save: AchievementSave,
  progress: Progress,
  earnedNow: readonly AchievementId[] = []
): AchievementSave {
  const unlocked = [...save.unlocked];
  for (const id of ACHIEVEMENT_IDS) {
    if (id === "everyAchievement" || unlocked.includes(id)) continue;
    if (earnedNow.includes(id) || earnedBySave(id, save, progress)) unlocked.push(id);
  }
  const allTheRest = ACHIEVEMENT_IDS.every((id) => id === "everyAchievement" || unlocked.includes(id));
  if (allTheRest && !unlocked.includes("everyAchievement")) unlocked.push("everyAchievement");
  return unlocked.length === save.unlocked.length ? save : { ...save, unlocked };
}

/** The save after `event`, with whatever it unlocked. */
export function applyAchievementEvent(
  save: AchievementSave,
  progress: Progress,
  event: AchievementEvent
): AchievementSave {
  switch (event.type) {
    case "enemyKilled":
      return unlockEarned(recordKill(save, event.kind), progress);
    case "earned":
      return unlockEarned(save, progress, [event.id]);
    case "stageCleared":
      return unlockEarned(save, progress);
  }
}

/** What `after` has unlocked that `before` hadn't, in the order they unlocked. */
export const newlyUnlocked = (before: AchievementSave, after: AchievementSave): AchievementId[] =>
  after.unlocked.filter((id) => !before.unlocked.includes(id));

/**
 * How far along a counted achievement is, for the hover text -- e.g. 37 of 50
 * kills. Null for the ones that are done in one go inside a stage.
 */
export function achievementProgress(
  id: AchievementId,
  save: AchievementSave,
  progress: Progress
): { have: number; need: number } | null {
  for (const [difficulty, clearId] of Object.entries(CLEAR_ACHIEVEMENT) as [DifficultyId, AchievementId][]) {
    if (clearId === id) return { have: progress[difficulty], need: STAGES_PER_DIFFICULTY };
  }
  const goal = KILL_GOALS.find((g) => g.id === id);
  if (goal) return { have: Math.min(save.kills, goal.kills), need: goal.kills };
  if (id === "everyEnemyKind") return { have: save.killedKinds.length, need: ENEMY_KIND_IDS.length };
  if (id === "everyAchievement") {
    const others = ACHIEVEMENT_IDS.filter((a) => a !== "everyAchievement");
    return { have: others.filter((a) => save.unlocked.includes(a)).length, need: others.length };
  }
  return null;
}

/**
 * The saved achievements. Anything missing, unreadable or unrecognised is
 * dropped -- a corrupt save must never stop the game from starting.
 */
export function loadAchievements(storage: Pick<Storage, "getItem"> | null = browserStorage()): AchievementSave {
  try {
    const raw = storage?.getItem(ACHIEVEMENTS_STORAGE_KEY);
    if (!raw) return NO_ACHIEVEMENTS;
    const saved: unknown = JSON.parse(raw);
    if (typeof saved !== "object" || saved === null) return NO_ACHIEVEMENTS;
    const { unlocked, kills, killedKinds } = saved as Record<string, unknown>;
    const known = <T extends string>(list: unknown, ids: readonly T[]): T[] =>
      Array.isArray(list) ? ids.filter((id) => list.includes(id)) : [];
    return {
      // kept in the order they were saved, minus anything unknown or repeated
      unlocked: Array.isArray(unlocked)
        ? unlocked.filter((id, i): id is AchievementId => ACHIEVEMENT_IDS.includes(id) && unlocked.indexOf(id) === i)
        : [],
      kills: Number.isInteger(kills) && (kills as number) > 0 ? (kills as number) : 0,
      killedKinds: known(killedKinds, ENEMY_KIND_IDS),
    };
  } catch {
    return NO_ACHIEVEMENTS;
  }
}

/** Saves the achievements for next time. A browser that refuses storage just doesn't remember them. */
export function saveAchievements(
  save: AchievementSave,
  storage: Pick<Storage, "setItem"> | null = browserStorage()
): void {
  try {
    storage?.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // storage full or blocked: they last until the tab closes, which is fine
  }
}
