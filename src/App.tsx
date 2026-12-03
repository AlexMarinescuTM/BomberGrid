import { useCallback, useEffect, useState } from "react";
import Bomberman from "./bomberman";
import Menu from "./Menu";
import { DEFAULT_AUDIO_SETTINGS, DEFAULT_SETTINGS, STAGES_PER_DIFFICULTY } from "./gameSettings";
import type { AudioSettings, GameSettings } from "./gameSettings";
import {
  FRAME_PADDING,
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  UI_LINE_HEIGHT,
} from "./layout";
import GameShell from "./GameShell";
import { PAL, PIXEL_FONT, panelStyle } from "./pixelArt";
import {
  NO_PROGRESS,
  PROGRESS_STORAGE_KEY,
  isSameProgress,
  loadProgress,
  recordStageCleared,
  saveProgress,
} from "./progress";
import type { Progress } from "./progress";
import {
  ACHIEVEMENTS_STORAGE_KEY,
  applyAchievementEvent,
  loadAchievements,
  newlyUnlocked,
  saveAchievements,
  unlockEarned,
} from "./achievements";
import type { AchievementEvent, AchievementId, AchievementSave } from "./achievements";
import AchievementToast from "./AchievementToast";
import { isDesktopApp } from "./desktop";
import {
  BEATEN_BOARDS_STORAGE_KEY,
  DEFAULT_BACKGROUND,
  isBackgroundUnlocked,
  isSameBeatenBoards,
  loadBeatenBoards,
  recordDifficultyBeaten,
  saveBeatenBoards,
} from "./backgrounds";
import type { BackgroundId, BeatenBoards } from "./backgrounds";

type Screen = "menu" | "playing" | "exited";

/**
 * A browser tab can't actually quit, and calling window.close() is silently
 * ignored on any tab the page didn't open itself via script -- so "Exit" is
 * honest about that instead of pretending to close anything. (The desktop app
 * does quit, and never shows this.)
 */
function ExitScreen({ onBackToMenu }: { onBackToMenu: () => void }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 22,
        padding: FRAME_PADDING,
        background: PAL.void,
        fontFamily: PIXEL_FONT,
        // pinned rather than inherited, for the reasons in layout.ts
        lineHeight: UI_LINE_HEIGHT,
        color: PAL.ui,
        // the same fixed screen as the menu and the game, so leaving one for
        // another never changes the size of anything
        width: SCREEN_WIDTH,
        height: SCREEN_HEIGHT,
        boxSizing: "border-box",
        boxShadow: `0 0 0 4px ${PAL.panelHi}, 0 0 0 8px ${PAL.ink}`,
      }}
    >
      <div
        style={{
          ...panelStyle(),
          padding: "26px 34px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 22,
          width: "100%",
          maxWidth: 420,
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            fontSize: 16,
            lineHeight: 1.6,
            letterSpacing: 1,
            textAlign: "center",
            color: PAL.gold,
            textShadow: `3px 3px 0 ${PAL.ink}`,
          }}
        >
          THANKS FOR
          <br />
          PLAYING!
        </div>
        <button
          onClick={onBackToMenu}
          style={{
            padding: "12px 20px",
            fontSize: 10,
            letterSpacing: 1,
            background: PAL.gold,
            color: PAL.ink,
            border: "none",
            borderRadius: 0,
            cursor: "pointer",
            fontFamily: "inherit",
            boxShadow: [
              `inset 0 0 0 1px ${PAL.ink}`,
              `inset 3px 3px 0 #ffe98a`,
              `inset -3px -3px 0 #b8860b`,
            ].join(", "),
          }}
        >
          BACK TO MENU
        </button>
      </div>
    </div>
  );
}

function App() {
  const [screen, setScreen] = useState<Screen>("menu");
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(DEFAULT_AUDIO_SETTINGS);
  // the player's best on each difficulty, read once from this browser's save
  const [progress, setProgress] = useState<Progress>(() => loadProgress());
  // the grid sizes each difficulty has been beaten on, which unlock the backgrounds
  const [beatenBoards, setBeatenBoards] = useState<BeatenBoards>(() => loadBeatenBoards());
  // the background picked on the menu; not saved, like the other settings
  const [pickedBackground, setPickedBackground] = useState<BackgroundId>(DEFAULT_BACKGROUND);
  // only ever one that's unlocked (a save wiped from another tab could take it away)
  const background = isBackgroundUnlocked(beatenBoards, pickedBackground) ? pickedBackground : DEFAULT_BACKGROUND;

  /**
   * A stage of the current difficulty was cleared: remember it, and save it if
   * it's a new best. Applied to the save as it stands now rather than to this
   * tab's copy: another tab may have saved progress, or reset it, since this
   * one loaded, and writing this tab's stale copy back would undo that.
   *
   * Clearing the last stage beats the difficulty on this grid size, which
   * counts towards its background; that is saved the same way.
   *
   * The game re-reports a cleared stage whenever this function changes, so it
   * is kept stable for the round (it only changes with the settings), and it
   * leaves state untouched when nothing changed. Either one alone stops a
   * report -> re-render -> report loop; both keep it from ever coming back.
   */
  // The achievements, read once from this browser's save. Any that the saved
  // progress already earns -- a difficulty finished before achievements
  // existed -- are unlocked straight away, quietly: the pop-up is for
  // something just done, not for something done on an earlier visit.
  const [achievements, setAchievements] = useState<AchievementSave>(() =>
    unlockEarned(loadAchievements(), loadProgress())
  );
  useEffect(() => {
    // saved here rather than in the initialiser above, which must stay pure
    const saved = loadAchievements();
    const next = unlockEarned(saved, loadProgress());
    if (next !== saved) saveAchievements(next);
  }, []);

  // Achievements just unlocked, waiting their turn for the pop-up. One shows
  // at a time; the next takes its place when it finishes.
  const [toasts, setToasts] = useState<readonly AchievementId[]>([]);
  // stable, or every render of this component would restart the pop-up's timer
  const dismissToast = useCallback(() => setToasts((queue) => queue.slice(1)), []);

  /**
   * Something the achievements care about just happened in the game. Like the
   * progress, it is applied to the save as it stands now, not to this tab's
   * copy, so another tab's kills and unlocks are never written over. Anything
   * it unlocks gets a pop-up. Stable for the whole session.
   */
  const recordAchievementEvent = useCallback((event: AchievementEvent) => {
    const saved = loadAchievements();
    const next = applyAchievementEvent(saved, loadProgress(), event);
    saveAchievements(next);
    setAchievements(next);
    const unlocked = newlyUnlocked(saved, next);
    if (unlocked.length > 0) setToasts((queue) => [...queue, ...unlocked]);
  }, []);

  const recordStageClear = useCallback(
    (stage: number) => {
      const saved = loadProgress();
      const next = recordStageCleared(saved, settings.difficulty, stage);
      if (next !== saved) saveProgress(next);
      setProgress((current) => (isSameProgress(current, next) ? current : next));
      if (stage >= STAGES_PER_DIFFICULTY) {
        const savedBoards = loadBeatenBoards();
        const nextBoards = recordDifficultyBeaten(savedBoards, settings.difficulty, settings.gridSize);
        if (nextBoards !== savedBoards) saveBeatenBoards(nextBoards);
        setBeatenBoards((current) => (isSameBeatenBoards(current, nextBoards) ? current : nextBoards));
      }
      // finishing a difficulty unlocks its achievement; this is idempotent, so
      // the game reporting the same clear again unlocks nothing twice
      recordAchievementEvent({ type: "stageCleared" });
    },
    [settings.difficulty, settings.gridSize, recordAchievementEvent]
  );

  // Another tab saving or resetting progress, unlocking achievements or
  // beating a board: show it here too. (A null key is the whole of storage
  // being cleared.)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === PROGRESS_STORAGE_KEY) setProgress(loadProgress());
      if (e.key === null || e.key === ACHIEVEMENTS_STORAGE_KEY) setAchievements(loadAchievements());
      if (e.key === null || e.key === BEATEN_BOARDS_STORAGE_KEY) setBeatenBoards(loadBeatenBoards());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  /** The menu's RESET PROGRESS, once confirmed: back to nothing cleared, and saved that way. */
  const resetProgress = () => {
    setProgress(NO_PROGRESS);
    saveProgress(NO_PROGRESS);
  };

  // One shell around every screen: it owns the letterboxing and the scale that
  // fits the fixed 800x600 game to whatever monitor it's on, so no screen
  // inside it ever has to think about the viewport.
  return (
    <GameShell>
      {screen === "playing" ? (
        <Bomberman
          settings={settings}
          onBackToMenu={() => setScreen("menu")}
          audioSettings={audioSettings}
          onChangeAudioSettings={setAudioSettings}
          onStageCleared={recordStageClear}
          onAchievementEvent={recordAchievementEvent}
          background={background}
        />
      ) : screen === "exited" ? (
        <ExitScreen onBackToMenu={() => setScreen("menu")} />
      ) : (
        <Menu
          progress={progress}
          achievements={achievements}
          onResetProgress={resetProgress}
          settings={settings}
          onChangeSettings={setSettings}
          audioSettings={audioSettings}
          onChangeAudioSettings={setAudioSettings}
          beatenBoards={beatenBoards}
          background={background}
          onChangeBackground={setPickedBackground}
          onPlay={() => setScreen("playing")}
          // the desktop app can really quit: closing its only window ends it
          onExit={() => (isDesktopApp() ? window.close() : setScreen("exited"))}
        />
      )}
      {/* over whichever screen is up, so leaving for the menu doesn't cut it short */}
      {toasts.length > 0 && <AchievementToast key={toasts[0]} id={toasts[0]} onDone={dismissToast} />}
    </GameShell>
  );
}

export default App;
