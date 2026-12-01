import { describe, expect, it } from "vitest";
import {
  ACHIEVEMENTS,
  ACHIEVEMENTS_STORAGE_KEY,
  ACHIEVEMENT_BY_ID,
  KILL_GOALS,
  NO_ACHIEVEMENTS,
  achievementProgress,
  applyAchievementEvent,
  loadAchievements,
  newlyUnlocked,
  recordKill,
  saveAchievements,
  unlockEarned,
} from "../src/achievements";
import type { AchievementId, AchievementSave } from "../src/achievements";
import { ENEMY_KIND_IDS } from "../src/enemyKinds";
import { DIFFICULTY_IDS, STAGES_PER_DIFFICULTY } from "../src/gameSettings";
import { POWERUP_KINDS, POWERUP_LABEL } from "../src/powerUps";
import { NO_PROGRESS } from "../src/progress";
import type { Progress } from "../src/progress";

const save = (over: Partial<AchievementSave> = {}): AchievementSave => ({ ...NO_ACHIEVEMENTS, ...over });
const ALL_BUT_COMPLETIONIST = ACHIEVEMENTS.map((a) => a.id).filter((id) => id !== "everyAchievement");
const FINISHED: Progress = { easy: STAGES_PER_DIFFICULTY, normal: STAGES_PER_DIFFICULTY, hard: STAGES_PER_DIFFICULTY };

describe("the achievements", () => {
  // The owner picked these names; the list order is the ACHIEVEMENTS screen's.
  it("are the eleven the owner chose, in order", () => {
    expect(ACHIEVEMENTS.map((a) => a.name)).toEqual([
      "GRID ROOKIE",
      "GRID RUNNER",
      "GRID MASTER",
      "PEST CONTROL",
      "EXTERMINATOR",
      "CHAIN REACTION",
      "BIG BANG",
      "TREASURE HUNTER",
      "POWER TRIP",
      "FULL BESTIARY",
      "COMPLETIONIST",
    ]);
  });

  it("each have their own id", () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    for (const a of ACHIEVEMENTS) expect(ACHIEVEMENT_BY_ID[a.id]).toBe(a);
  });

  // The owner asked for only a few words: the description sits on one line
  // under the name, beside the icon, so it has to stay short.
  it("each say what to do in a few words, short enough for one line", () => {
    for (const a of ACHIEVEMENTS) {
      expect(a.description.split(" ").length).toBeGreaterThanOrEqual(3);
      expect(a.description.split(" ").length).toBeLessThanOrEqual(7);
      expect(a.description.length).toBeLessThanOrEqual(32);
      expect(a.description).toBe(a.description.toUpperCase()); // lettered like the rest of the menu
    }
  });

  it("the kill goals are 10, 25, 50 and 100, and each says its number", () => {
    expect(KILL_GOALS.map((g) => g.kills)).toEqual([10, 25, 50, 100]);
    for (const g of KILL_GOALS) expect(ACHIEVEMENT_BY_ID[g.id].description).toContain(`${g.kills} MONSTERS`);
  });

  // Worded from the game's own labels and numbers, so a renamed difficulty or
  // another power-up can't leave a description saying something the game no
  // longer does.
  it("the descriptions name what the game actually calls things", () => {
    expect(ACHIEVEMENT_BY_ID.clearEasy.description).toBe(`CLEAR ALL ${STAGES_PER_DIFFICULTY} EASY STAGES`);
    expect(ACHIEVEMENT_BY_ID.clearNormal.description).toContain("NORMAL");
    expect(ACHIEVEMENT_BY_ID.clearHard.description).toContain("HARD");
    expect(ACHIEVEMENT_BY_ID.everyPowerUpCollected.description).toContain(`${POWERUP_KINDS.length} POWER-UPS`);
    expect(ACHIEVEMENT_BY_ID.everyPowerUpCollected.description).toContain("ONE STAGE");
    expect(ACHIEVEMENT_BY_ID.everyPowerUpActive.description).toContain(`${POWERUP_KINDS.length} POWER-UPS`);
    for (const kind of ENEMY_KIND_IDS) {
      expect(ACHIEVEMENT_BY_ID.everyEnemyKind.description).toContain(kind.toUpperCase());
    }
  });

  it("the heart is not one of the power-ups TREASURE HUNTER counts", () => {
    expect(POWERUP_KINDS).not.toContain("heart");
    expect(ACHIEVEMENT_BY_ID.everyPowerUpCollected.description).not.toContain(POWERUP_LABEL.heart);
  });
});

describe("recordKill", () => {
  it("adds one to the kill count", () => {
    expect(recordKill(save({ kills: 4 }), "slime").kills).toBe(5);
  });

  it("remembers each enemy type once", () => {
    let s = recordKill(save(), "imp");
    s = recordKill(s, "imp");
    s = recordKill(s, "ghost");
    expect(s.killedKinds).toEqual(["imp", "ghost"]);
  });

  it("unlocks nothing by itself -- that is unlockEarned's job", () => {
    expect(recordKill(save({ kills: 9 }), "slime").unlocked).toEqual([]);
  });
});

describe("unlockEarned", () => {
  it.each(KILL_GOALS.map((g) => [g.id, g.kills] as const))("%s unlocks at %i kills, not one before", (id, kills) => {
    expect(unlockEarned(save({ kills: kills - 1 }), NO_PROGRESS).unlocked).not.toContain(id);
    expect(unlockEarned(save({ kills }), NO_PROGRESS).unlocked).toContain(id);
  });

  it("passing several goals at once unlocks each of them", () => {
    expect(unlockEarned(save({ kills: 60 }), NO_PROGRESS).unlocked).toEqual(["kills10", "kills25", "kills50"]);
  });

  it.each(DIFFICULTY_IDS.map((d) => [d] as const))("finishing every stage of %s unlocks its achievement", (difficulty) => {
    const id = { easy: "clearEasy", normal: "clearNormal", hard: "clearHard" }[difficulty];
    const almost = { ...NO_PROGRESS, [difficulty]: STAGES_PER_DIFFICULTY - 1 };
    const done = { ...NO_PROGRESS, [difficulty]: STAGES_PER_DIFFICULTY };
    expect(unlockEarned(save(), almost).unlocked).not.toContain(id);
    expect(unlockEarned(save(), done).unlocked).toEqual([id]);
  });

  // A player who finished a difficulty before achievements existed gets it
  // on their next visit: the progress was already saved.
  it("unlocks what already-saved progress has earned", () => {
    expect(unlockEarned(NO_ACHIEVEMENTS, { easy: 3, normal: 3, hard: 1 }).unlocked).toEqual([
      "clearEasy",
      "clearNormal",
    ]);
  });

  it("FULL BESTIARY needs every enemy type, in any number of games", () => {
    expect(unlockEarned(save({ killedKinds: ["slime", "imp"] }), NO_PROGRESS).unlocked).not.toContain(
      "everyEnemyKind"
    );
    expect(unlockEarned(save({ killedKinds: ["ghost", "slime", "imp"] }), NO_PROGRESS).unlocked).toContain(
      "everyEnemyKind"
    );
  });

  it("unlocks the in-stage ones only when the game says they were just done", () => {
    expect(unlockEarned(save({ kills: 1000 }), FINISHED).unlocked).not.toContain("everyPowerUpCollected");
    expect(unlockEarned(save(), NO_PROGRESS, ["everyPowerUpCollected"]).unlocked).toEqual(["everyPowerUpCollected"]);
    expect(unlockEarned(save(), NO_PROGRESS, ["everyPowerUpActive"]).unlocked).toEqual(["everyPowerUpActive"]);
  });

  it("COMPLETIONIST waits for every other achievement, then follows the last one", () => {
    const allButOne = ALL_BUT_COMPLETIONIST.filter((id) => id !== "everyPowerUpActive");
    const nearly = unlockEarned(save({ unlocked: allButOne }), NO_PROGRESS);
    expect(nearly.unlocked).not.toContain("everyAchievement");

    const done = unlockEarned(nearly, NO_PROGRESS, ["everyPowerUpActive"]);
    expect(done.unlocked.slice(-2)).toEqual(["everyPowerUpActive", "everyAchievement"]);
  });

  it("can't be handed COMPLETIONIST directly", () => {
    expect(unlockEarned(save(), NO_PROGRESS, ["everyAchievement"]).unlocked).toEqual([]);
  });

  it("keeps what was already unlocked, in its order, and adds the new ones after it", () => {
    const before = save({ unlocked: ["everyPowerUpActive", "clearHard"], kills: 10 });
    expect(unlockEarned(before, NO_PROGRESS).unlocked).toEqual(["everyPowerUpActive", "clearHard", "kills10"]);
  });

  // Once won, always won: resetting the stage progress takes nothing back.
  it("never locks anything again, even when the progress behind it is gone", () => {
    const won = save({ unlocked: ["clearEasy", "kills10"] });
    expect(unlockEarned(won, NO_PROGRESS).unlocked).toEqual(["clearEasy", "kills10"]);
  });

  it("hands back the very same save when nothing new unlocked", () => {
    const s = save({ unlocked: ["kills10"], kills: 12 });
    expect(unlockEarned(s, NO_PROGRESS)).toBe(s);
    expect(unlockEarned(s, NO_PROGRESS, ["kills10"])).toBe(s);
  });
});

describe("applyAchievementEvent", () => {
  it("a kill is counted, and unlocks whatever the new count earns", () => {
    const next = applyAchievementEvent(save({ kills: 9, killedKinds: ["imp", "ghost"] }), NO_PROGRESS, {
      type: "enemyKilled",
      kind: "slime",
    });
    expect(next.kills).toBe(10);
    // one kill, two achievements: the tenth kill and the last type missing
    expect(next.unlocked).toEqual(["kills10", "everyEnemyKind"]);
  });

  it("a stage clear unlocks a difficulty the progress now shows finished", () => {
    const next = applyAchievementEvent(save(), { ...NO_PROGRESS, hard: 3 }, { type: "stageCleared" });
    expect(next.unlocked).toEqual(["clearHard"]);
  });

  it("an earned event unlocks that achievement", () => {
    const next = applyAchievementEvent(save(), NO_PROGRESS, { type: "earned", id: "everyPowerUpCollected" });
    expect(next.unlocked).toEqual(["everyPowerUpCollected"]);
  });

  it("a repeated event unlocks nothing twice", () => {
    const once = applyAchievementEvent(save(), NO_PROGRESS, { type: "earned", id: "everyPowerUpActive" });
    expect(applyAchievementEvent(once, NO_PROGRESS, { type: "earned", id: "everyPowerUpActive" })).toBe(once);
  });
});

describe("newlyUnlocked", () => {
  it("is what the later save has that the earlier one didn't, in unlock order", () => {
    const before = save({ unlocked: ["kills10"] });
    const after = save({ unlocked: ["kills10", "kills25", "everyEnemyKind"] });
    expect(newlyUnlocked(before, after)).toEqual(["kills25", "everyEnemyKind"]);
    expect(newlyUnlocked(after, after)).toEqual([]);
  });
});

describe("achievementProgress", () => {
  const s = save({ unlocked: ["kills10", "clearEasy"], kills: 37, killedKinds: ["slime", "ghost"] });
  const progress: Progress = { easy: 3, normal: 2, hard: 0 };

  it("counts kills toward each goal, never past it", () => {
    expect(achievementProgress("kills10", s, progress)).toEqual({ have: 10, need: 10 });
    expect(achievementProgress("kills50", s, progress)).toEqual({ have: 37, need: 50 });
  });

  it("counts stages cleared toward each difficulty", () => {
    expect(achievementProgress("clearNormal", s, progress)).toEqual({ have: 2, need: STAGES_PER_DIFFICULTY });
  });

  it("counts enemy types, and the other achievements for COMPLETIONIST", () => {
    expect(achievementProgress("everyEnemyKind", s, progress)).toEqual({ have: 2, need: ENEMY_KIND_IDS.length });
    expect(achievementProgress("everyAchievement", s, progress)).toEqual({
      have: 2,
      need: ACHIEVEMENTS.length - 1,
    });
  });

  it("has nothing to count for the ones done in one go", () => {
    expect(achievementProgress("everyPowerUpCollected", s, progress)).toBeNull();
    expect(achievementProgress("everyPowerUpActive", s, progress)).toBeNull();
  });
});

describe("saving and loading", () => {
  /** A stand-in for localStorage. */
  function memoryStorage(initial: Record<string, string> = {}) {
    const data = { ...initial };
    return {
      data,
      getItem: (k: string) => (k in data ? data[k] : null),
      setItem: (k: string, v: string) => {
        data[k] = v;
      },
    };
  }

  it("round-trips", () => {
    const storage = memoryStorage();
    const s = save({ unlocked: ["kills25", "clearEasy"], kills: 31, killedKinds: ["ghost"] });
    saveAchievements(s, storage);
    expect(loadAchievements(storage)).toEqual(s);
  });

  it("is saved under its own key, next to the progress", () => {
    const storage = memoryStorage();
    saveAchievements(save({ kills: 1 }), storage);
    expect(Object.keys(storage.data)).toEqual([ACHIEVEMENTS_STORAGE_KEY]);
  });

  it("with nothing saved, is nothing unlocked and no kills", () => {
    expect(loadAchievements(memoryStorage())).toEqual(NO_ACHIEVEMENTS);
    expect(loadAchievements(null)).toEqual(NO_ACHIEVEMENTS);
  });

  it.each([
    ["not JSON", "{oops"],
    ["not an object", "42"],
    ["null", "null"],
  ])("a corrupt save (%s) counts as none rather than breaking the game", (_label, raw) => {
    expect(loadAchievements(memoryStorage({ [ACHIEVEMENTS_STORAGE_KEY]: raw }))).toEqual(NO_ACHIEVEMENTS);
  });

  it("drops anything it doesn't recognise, and repeats, keeping the rest", () => {
    const raw = JSON.stringify({
      unlocked: ["kills10", "nonsense", "kills10", 7, "clearHard"],
      kills: 12,
      killedKinds: ["imp", "dragon", "imp"],
    });
    expect(loadAchievements(memoryStorage({ [ACHIEVEMENTS_STORAGE_KEY]: raw }))).toEqual({
      unlocked: ["kills10", "clearHard"] satisfies AchievementId[],
      kills: 12,
      killedKinds: ["imp"],
    });
  });

  it.each([[-3], [2.5], ["12"], [null]])("a kill count of %j is read as 0", (kills) => {
    const raw = JSON.stringify({ unlocked: [], kills, killedKinds: [] });
    expect(loadAchievements(memoryStorage({ [ACHIEVEMENTS_STORAGE_KEY]: raw })).kills).toBe(0);
  });

  it("survives storage that refuses access, both ways", () => {
    const refusing = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("full");
      },
    };
    expect(loadAchievements(refusing)).toEqual(NO_ACHIEVEMENTS);
    expect(() => saveAchievements(save({ kills: 3 }), refusing)).not.toThrow();
  });
});
