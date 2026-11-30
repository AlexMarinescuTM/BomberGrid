import { describe, expect, it } from "vitest";
import { STAGES_PER_DIFFICULTY } from "../src/gameSettings";
import {
  NO_PROGRESS,
  PROGRESS_STORAGE_KEY,
  isDifficultyComplete,
  isSameProgress,
  loadProgress,
  recordStageCleared,
  saveProgress,
} from "../src/progress";

/** A stand-in for localStorage that keeps what is saved in a Map. */
function memoryStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    items,
  };
}

describe("recordStageCleared", () => {
  it("counts the stage just cleared, for its own difficulty only", () => {
    expect(recordStageCleared(NO_PROGRESS, "normal", 1)).toEqual({ easy: 0, normal: 1, hard: 0 });
  });

  it("keeps the best: a shorter run later never lowers it", () => {
    const best = { easy: 0, normal: 2, hard: 0 };
    expect(recordStageCleared(best, "normal", 1)).toBe(best); // the same object: nothing to save
  });

  it("never counts past the last stage", () => {
    expect(recordStageCleared(NO_PROGRESS, "hard", STAGES_PER_DIFFICULTY + 5).hard).toBe(STAGES_PER_DIFFICULTY);
  });
});

describe("isSameProgress", () => {
  it("compares difficulty by difficulty, not by object", () => {
    expect(isSameProgress({ easy: 1, normal: 2, hard: 0 }, { easy: 1, normal: 2, hard: 0 })).toBe(true);
    expect(isSameProgress({ easy: 1, normal: 2, hard: 0 }, { easy: 1, normal: 2, hard: 1 })).toBe(false);
  });
});

describe("isDifficultyComplete", () => {
  it("only once every stage is cleared", () => {
    expect(isDifficultyComplete({ easy: STAGES_PER_DIFFICULTY - 1, normal: 0, hard: 0 }, "easy")).toBe(false);
    expect(isDifficultyComplete({ easy: STAGES_PER_DIFFICULTY, normal: 0, hard: 0 }, "easy")).toBe(true);
  });
});

describe("saving and loading", () => {
  it("what is saved loads back", () => {
    const storage = memoryStorage();
    saveProgress({ easy: 3, normal: 1, hard: 0 }, storage);
    expect(loadProgress(storage)).toEqual({ easy: 3, normal: 1, hard: 0 });
  });

  it("nothing saved yet is no progress", () => {
    expect(loadProgress(memoryStorage())).toEqual(NO_PROGRESS);
  });

  it("a corrupt save is no progress, not a crash", () => {
    for (const raw of ["{not json", "null", "42", '"text"', "[]"]) {
      expect(loadProgress(memoryStorage({ [PROGRESS_STORAGE_KEY]: raw }))).toEqual(NO_PROGRESS);
    }
  });

  it("keeps what it can of a damaged save, and drops the rest", () => {
    const raw = JSON.stringify({ easy: 99, normal: -4, hard: "2", extra: 1 });
    // out of range is pulled back into range; a non-number is ignored; unknown keys are dropped
    expect(loadProgress(memoryStorage({ [PROGRESS_STORAGE_KEY]: raw }))).toEqual({
      easy: STAGES_PER_DIFFICULTY,
      normal: 0,
      hard: 0,
    });
  });

  it("a browser that refuses storage just doesn't remember", () => {
    const refusing = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(loadProgress(refusing)).toEqual(NO_PROGRESS);
    expect(() => saveProgress({ easy: 1, normal: 0, hard: 0 }, refusing)).not.toThrow();
    expect(loadProgress(null)).toEqual(NO_PROGRESS); // and no storage at all
  });
});
