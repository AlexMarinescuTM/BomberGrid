import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Bomberman from "../src/bomberman";
import { BOMB_FUSE_MS, DEATH_ANIM_MS, RESPAWN_INVULN_MS } from "../src/bomberman.types";
import { DEFAULT_SETTINGS, STAGES_PER_DIFFICULTY } from "../src/gameSettings";
import type { GameSettings } from "../src/gameSettings";

// The stages on screen: the HUD's stage counter and the overlay at the end of
// each stage. The real board, but with the door uncovered beside spawn and
// every enemy already dead, so one step east clears a stage. The rules behind
// it are tested in useBombermanGame.test.tsx.
vi.mock("../src/sfx", () => ({
  playSfx: vi.fn(),
  unlockAudio: vi.fn(),
  setSoundEnabled: vi.fn(),
}));
vi.mock("../src/gridGeneration", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/gridGeneration")>();
  return {
    ...real,
    // (2,1) is in the player's spawn pocket, which is never a crate
    chooseDoorTile: () => ({ x: 2, y: 1 }),
    makeEnemies: (...args: Parameters<typeof real.makeEnemies>) =>
      real.makeEnemies(...args).map((e) => ({ ...e, state: "dead" as const })),
  };
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderGame(settings: GameSettings = DEFAULT_SETTINGS, onStageCleared = vi.fn()) {
  return render(
    <Bomberman
      settings={settings}
      onBackToMenu={vi.fn()}
      audioSettings={{ soundEnabled: false }}
      onChangeAudioSettings={vi.fn()}
      onStageCleared={onStageCleared}
    />
  );
}

function tap(key: string) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key }));
    window.dispatchEvent(new KeyboardEvent("keyup", { key }));
  });
}
const clearStage = () => tap("ArrowRight"); // through the open door
const hudStage = () => screen.getByText(/^\d+\/\d+$/).textContent;

describe("stages on screen", () => {
  it("the HUD shows which stage this is", () => {
    renderGame();
    expect(screen.getByText(/^\d+\/\d+$/).parentElement!.textContent).toBe(`STAGE 1/${STAGES_PER_DIFFICULTY}`);
  });

  it("a cleared stage says so, and NEXT STAGE moves on to the next", () => {
    renderGame();
    clearStage();
    expect(screen.getByText("STAGE 1 CLEAR")).toBeTruthy();
    expect(screen.queryByText("PLAY AGAIN")).toBeNull(); // not yet: there is more to play

    fireEvent.click(screen.getByText("NEXT STAGE"));
    expect(screen.queryByText("STAGE 1 CLEAR")).toBeNull();
    expect(hudStage()).toBe(`2/${STAGES_PER_DIFFICULTY}`);
  });

  it("clearing the last stage finishes the difficulty, and PLAY AGAIN starts over", () => {
    renderGame(); // normal
    for (let s = 1; s < STAGES_PER_DIFFICULTY; s++) {
      clearStage();
      fireEvent.click(screen.getByText("NEXT STAGE"));
    }
    clearStage();

    expect(screen.getByText("NORMAL COMPLETE")).toBeTruthy();
    expect(screen.getByText(`YOU FINISHED ALL ${STAGES_PER_DIFFICULTY} STAGES`)).toBeTruthy();
    expect(screen.queryByText("NEXT STAGE")).toBeNull(); // there is no next one

    fireEvent.click(screen.getByText("PLAY AGAIN"));
    expect(hudStage()).toBe(`1/${STAGES_PER_DIFFICULTY}`);
  });

  it("reports each cleared stage by number, for the menu's progress", () => {
    const onStageCleared = vi.fn();
    renderGame(DEFAULT_SETTINGS, onStageCleared);
    expect(onStageCleared).not.toHaveBeenCalled(); // nothing cleared yet

    for (let s = 1; s <= STAGES_PER_DIFFICULTY; s++) {
      clearStage();
      expect(onStageCleared).toHaveBeenLastCalledWith(s);
      if (s < STAGES_PER_DIFFICULTY) fireEvent.click(screen.getByText("NEXT STAGE"));
    }
    // never a stage that was not cleared
    expect(new Set(onStageCleared.mock.calls.map(([s]) => s))).toEqual(new Set([1, 2, 3]));
  });

  it("names the difficulty that was finished", () => {
    renderGame({ ...DEFAULT_SETTINGS, difficulty: "hard" });
    for (let s = 1; s < STAGES_PER_DIFFICULTY; s++) {
      clearStage();
      fireEvent.click(screen.getByText("NEXT STAGE"));
    }
    clearStage();
    expect(screen.getByText("HARD COMPLETE")).toBeTruthy();
  });

  it("a game over offers PLAY AGAIN, which goes back to stage 1", () => {
    vi.useFakeTimers();
    const onStageCleared = vi.fn();
    renderGame({ ...DEFAULT_SETTINGS, difficulty: "hard" }, onStageCleared); // 2 lives
    clearStage();
    fireEvent.click(screen.getByText("NEXT STAGE"));
    expect(hudStage()).toBe(`2/${STAGES_PER_DIFFICULTY}`);

    // Burned by their own bomb, twice. Each phase gets its own act(), so React
    // renders between them: the game only switches some of its frame loops on
    // (the death animation, for one) after a render, and one long advance
    // inside a single act() would never let it.
    for (let i = 0; i < 2; i++) {
      tap(" ");
      act(() => vi.advanceTimersByTime(BOMB_FUSE_MS + 100)); // it goes off under them
      act(() => vi.advanceTimersByTime(DEATH_ANIM_MS + 100)); // the death plays out
      act(() => vi.advanceTimersByTime(RESPAWN_INVULN_MS + 100)); // and the respawn grace runs out
    }
    expect(screen.getByText("GAME OVER")).toBeTruthy();
    expect(screen.queryByText("NEXT STAGE")).toBeNull();
    // stage 1 was cleared; stage 2, lost, was never reported
    expect(onStageCleared.mock.calls.every(([s]) => s === 1)).toBe(true);

    fireEvent.click(screen.getByText("PLAY AGAIN"));
    expect(hudStage()).toBe(`1/${STAGES_PER_DIFFICULTY}`);
  });
});
