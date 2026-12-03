import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { CSSProperties, ReactNode, Ref } from "react";
import "@fontsource/press-start-2p";
import {
  DIFFICULTIES,
  DIFFICULTY_IDS,
  GRID_SIZES,
  GRID_SIZE_IDS,
  STAGES_PER_DIFFICULTY,
} from "./gameSettings";
import type { AudioSettings, DifficultyId, GameSettings, GridSizeId } from "./gameSettings";
import {
  ACHIEVEMENT_LIST_H,
  BACKGROUND_ROW_H,
  FRAME_GAP,
  FRAME_PADDING,
  MENU_TITLE_DROP,
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  TITLE_H,
  UI_LINE_HEIGHT,
} from "./layout";
import { ACHIEVEMENT_ICONS, PAL, PIXEL_FONT, lockedPalette, panelStyle } from "./pixelArt";
import { isDifficultyComplete } from "./progress";
import type { Progress } from "./progress";
import { playSfx, setSoundEnabled, unlockAudio } from "./sfx";
import { ACHIEVEMENTS, achievementProgress, isUnlocked } from "./achievements";
import type { Achievement, AchievementSave } from "./achievements";
import { PixelSprite } from "./PixelSprite";
import MenuBackdrop from "./MenuBackdrop";
import { FULLSCREEN_KEYS, isDesktopApp } from "./desktop";
import { BACKGROUNDS, BACKGROUND_IDS, backgroundProgress, isBackgroundUnlocked } from "./backgrounds";
import type { BackgroundId, BeatenBoards } from "./backgrounds";

/**
 * Every menu button -- PLAY, PROGRESS, ACHIEVEMENTS, OPTIONS, CONTROLS, EXIT and each
 * screen's BACK -- is lettered the same and sized the same, only coloured
 * differently. Sized up from the in-game overlay buttons so the column fills
 * the menu's frame rather than floating small in the middle of it.
 */
function primaryButtonStyle(): CSSProperties {
  return {
    padding: "16px 24px",
    fontSize: 12,
    letterSpacing: 2,
    background: PAL.gold,
    color: PAL.ink,
    border: "none",
    borderRadius: 0,
    cursor: "pointer",
    fontFamily: "inherit",
    width: "100%",
    boxShadow: [
      `inset 0 0 0 1px ${PAL.ink}`,
      `inset 3px 3px 0 #ffe98a`,
      `inset -3px -3px 0 #b8860b`,
    ].join(", "),
  };
}

/** The quieter, panel-coloured button, lettered in `color`. */
function panelButtonStyle(color: string): CSSProperties {
  return {
    ...primaryButtonStyle(),
    background: PAL.panel,
    color,
    boxShadow: [
      `inset 0 0 0 1px ${PAL.ink}`,
      `inset 3px 3px 0 ${PAL.panelHi}`,
      `inset -3px -3px 0 ${PAL.panelLo}`,
    ].join(", "),
  };
}

/** What the CONTROLS screen lists: each action, and the keys that do it. */
const CONTROLS: readonly { action: string; keys: string }[] = [
  { action: "MOVE", keys: "ARROWS / WASD" },
  { action: "BOMB", keys: "SPACE" },
  { action: "PAUSE", keys: "P" },
  { action: "MUTE", keys: "M" },
  { action: "QUIT TO MENU", keys: "ESC" },
];

/**
 * One of the menu's own screens -- PROGRESS, ACHIEVEMENTS, OPTIONS (and the
 * BACKGROUNDS screen it opens), CONTROLS -- standing in for the main buttons
 * under the same title until BACK is pressed. They all share this frame: a
 * heading, their rows, and BACK.
 */
function SubScreen({
  title,
  onBack,
  backRef,
  children,
}: {
  title: string;
  onBack: () => void;
  /** The BACK button, for a screen that needs to move keyboard focus onto it. */
  backRef?: Ref<HTMLButtonElement>;
  children: ReactNode;
}) {
  // Escape backs out too, the way it backs out of everything in the game.
  // Only a fresh press counts: held down, the key's auto-repeat would back out
  // a second time -- out of the reset question and then off the screen.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.repeat) return;
      e.preventDefault();
      onBack();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onBack]);

  return (
    <>
      <h2
        style={{
          fontSize: 12,
          letterSpacing: 2,
          margin: "0 0 4px",
          textAlign: "center",
          color: PAL.gold,
          textShadow: `2px 2px 0 ${PAL.ink}`,
        }}
      >
        {title}
      </h2>
      {children}
      <button ref={backRef} onClick={withClick(onBack)} style={primaryButtonStyle()}>
        BACK
      </button>
    </>
  );
}

/** A row on a menu screen: a label on the left, and whatever it is set to on the right. */
function MenuRow({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        ...panelStyle(),
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "12px 14px",
        gap: 12,
      }}
    >
      {children}
    </div>
  );
}

const rowLabelStyle: CSSProperties = { fontSize: 9, color: PAL.uiDim, letterSpacing: 1 };

/** The controls list: each action, and the keys that do it, plus fullscreen in the desktop app. */
function ControlsPanel({ onBack }: { onBack: () => void }) {
  const rows = isDesktopApp() ? [...CONTROLS, { action: "FULLSCREEN", keys: FULLSCREEN_KEYS }] : CONTROLS;
  return (
    <SubScreen title="CONTROLS" onBack={onBack}>
      {rows.map(({ action, keys }) => (
        <MenuRow key={action}>
          <span style={rowLabelStyle}>{action}</span>
          <span style={{ fontSize: 10, color: PAL.gold }}>{keys}</span>
        </MenuRow>
      ))}
    </SubScreen>
  );
}

/**
 * How far the player has got on each difficulty: the most of its stages they
 * have cleared, and COMPLETE once they have cleared them all.
 *
 * RESET PROGRESS wipes it, but only after asking: it can't be undone, so the
 * button first turns into a YES / NO question. While that question is up,
 * BACK and Escape step back out of the question rather than leaving the
 * screen, the same way Escape closes the quit dialog in the game.
 */
function ProgressPanel({
  progress,
  onResetProgress,
  onBack,
}: {
  progress: Progress;
  onResetProgress: () => void;
  onBack: () => void;
}) {
  const [confirmingReset, setConfirmingReset] = useState(false);
  const nothingToReset = DIFFICULTY_IDS.every((id) => progress[id] === 0);

  // Keyboard focus. The button that was just pressed disappears each time the
  // question opens or closes, which would drop focus back to the page; so it
  // is moved on after the render: to NO when the question opens (the safe
  // answer), back to RESET PROGRESS if it is cancelled, and to BACK once
  // confirmed, since RESET PROGRESS is disabled with nothing left to reset.
  const noRef = useRef<HTMLButtonElement>(null);
  const resetRef = useRef<HTMLButtonElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const focusNext = useRef<"no" | "reset" | "back" | null>(null);
  useEffect(() => {
    const next = focusNext.current;
    if (!next) return;
    focusNext.current = null;
    (next === "no" ? noRef : next === "reset" ? resetRef : backRef).current?.focus();
  });

  const askToReset = () => {
    focusNext.current = "no";
    setConfirmingReset(true);
  };
  const cancelReset = useCallback(() => {
    focusNext.current = "reset";
    setConfirmingReset(false);
  }, []);
  const confirmReset = () => {
    onResetProgress();
    focusNext.current = "back";
    setConfirmingReset(false);
  };

  return (
    <SubScreen title="PROGRESS" onBack={confirmingReset ? cancelReset : onBack} backRef={backRef}>
      {DIFFICULTY_IDS.map((id) => (
        <MenuRow key={id}>
          <span style={rowLabelStyle}>{DIFFICULTIES[id].label}</span>
          <span style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 10 }}>
            {isDifficultyComplete(progress, id) && <span style={{ color: PAL.green }}>COMPLETE</span>}
            <span style={{ color: PAL.gold }}>
              {progress[id]}/{STAGES_PER_DIFFICULTY}
            </span>
          </span>
        </MenuRow>
      ))}

      {confirmingReset ? (
        <div
          role="group"
          aria-label="Reset progress?"
          style={{ ...panelStyle(), padding: 14, display: "flex", flexDirection: "column", gap: 12 }}
        >
          <span style={{ fontSize: 10, color: PAL.red, textAlign: "center", letterSpacing: 1 }}>
            RESET ALL PROGRESS?
          </span>
          {/* These handlers move focus through a ref, so the click sound is
              played inside them rather than by wrapping them in withClick()
              while rendering, which the React Compiler lint can't tell apart
              from touching the ref mid-render. */}
          <div style={{ display: "flex", gap: 12 }}>
            <button
              onClick={() => {
                playClick();
                confirmReset();
              }}
              style={panelButtonStyle(PAL.red)}
            >
              YES
            </button>
            <button
              ref={noRef}
              onClick={() => {
                playClick();
                cancelReset();
              }}
              style={panelButtonStyle(PAL.ui)}
            >
              NO
            </button>
          </div>
        </div>
      ) : (
        <button
          ref={resetRef}
          onClick={() => {
            playClick();
            askToReset();
          }}
          disabled={nothingToReset}
          style={{
            ...panelButtonStyle(PAL.red),
            // nothing cleared yet: shown, so it's clear where reset lives, but dimmed and inert
            ...(nothingToReset ? { opacity: 0.4, cursor: "default" } : null),
          }}
        >
          RESET PROGRESS
        </button>
      )}
    </SubScreen>
  );
}

/**
 * Every achievement, one under the other, laid out like a game store's list:
 * the icon on the left, the name on top beside it, and a few words underneath
 * on what to do. A locked one is greyed, and a counted one that isn't done yet
 * shows how far along it is on the right (7/25 kills, say).
 */
function AchievementsPanel({
  achievements,
  progress,
  onBack,
}: {
  achievements: AchievementSave;
  progress: Progress;
  onBack: () => void;
}) {
  const unlockedCount = ACHIEVEMENTS.filter((a) => isUnlocked(achievements, a.id)).length;

  return (
    <SubScreen title="ACHIEVEMENTS" onBack={onBack}>
      <span style={{ fontSize: 9, color: PAL.uiDim, textAlign: "center", letterSpacing: 1 }}>
        {unlockedCount}/{ACHIEVEMENTS.length} UNLOCKED
      </span>
      {/* focusable, so the keyboard can scroll it too */}
      <div
        role="list"
        aria-label="Achievements"
        tabIndex={0}
        style={{
          height: ACHIEVEMENT_LIST_H,
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: 6,
          paddingRight: 6,
          scrollbarWidth: "thin",
          scrollbarColor: `${PAL.panelHi} ${PAL.panelLo}`,
          outline: "none",
        }}
      >
        {ACHIEVEMENTS.map((a) => (
          <AchievementRow
            key={a.id}
            achievement={a}
            unlocked={isUnlocked(achievements, a.id)}
            count={achievementProgress(a.id, achievements, progress)}
          />
        ))}
      </div>
    </SubScreen>
  );
}

/** One achievement's row: its icon, then its name over its description, and how far along it is. */
function AchievementRow({
  achievement,
  unlocked,
  count,
}: {
  achievement: Achievement;
  unlocked: boolean;
  count: { have: number; need: number } | null;
}) {
  const icon = ACHIEVEMENT_ICONS[achievement.id];
  return (
    <div
      role="listitem"
      aria-label={`${achievement.name}, ${unlocked ? "unlocked" : "locked"}`}
      style={{
        ...panelStyle(),
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "6px 12px 6px 6px",
        flexShrink: 0,
      }}
    >
      {/* 16x16 art at 32px: a clean 2x */}
      <PixelSprite rows={icon.rows} palette={unlocked ? icon.palette : icon.locked} size={32} />
      <div style={{ display: "flex", flexDirection: "column", gap: 7, flex: 1, minWidth: 0 }}>
        <span style={{ fontSize: 10, letterSpacing: 1, color: unlocked ? PAL.gold : PAL.uiDim }}>
          {achievement.name}
        </span>
        <span style={{ fontSize: 8, letterSpacing: 1, color: unlocked ? PAL.ui : PAL.uiDim }}>
          {achievement.description}
        </span>
      </div>
      {!unlocked && count && (
        <span aria-label="progress" style={{ fontSize: 8, color: PAL.gold, flexShrink: 0 }}>
          {count.have}/{count.need}
        </span>
      )}
    </div>
  );
}

/** The settings: board size, difficulty and sound, and the BACKGROUNDS screen. */
function OptionsPanel({
  settings,
  onChangeSettings,
  audioSettings,
  onChangeAudioSettings,
  onOpenBackgrounds,
  onBack,
}: {
  settings: GameSettings;
  onChangeSettings: (next: GameSettings) => void;
  audioSettings: AudioSettings;
  onChangeAudioSettings: (next: AudioSettings) => void;
  onOpenBackgrounds: () => void;
  onBack: () => void;
}) {
  return (
    <SubScreen title="OPTIONS" onBack={onBack}>
      <CyclePicker
        label="GRID SIZE"
        value={GRID_SIZES[settings.gridSize].label}
        onCycle={(dir) =>
          onChangeSettings({
            ...settings,
            gridSize: cycle<GridSizeId>(GRID_SIZE_IDS, settings.gridSize, dir),
          })
        }
      />

      <CyclePicker
        label="DIFFICULTY"
        value={DIFFICULTIES[settings.difficulty].label}
        onCycle={(dir) =>
          onChangeSettings({
            ...settings,
            difficulty: cycle<DifficultyId>(DIFFICULTY_IDS, settings.difficulty, dir),
          })
        }
      />

      {/* Both arrows just flip the one boolean -- `dir` genuinely doesn't
          matter for a two-state toggle, so onCycle ignores it. CyclePicker's
          own click-sound wrapper fires before this runs, which is why
          turning SOUND off still gets an audible click but turning it back
          on doesn't (soundEnabled is still false at that exact moment) -- a
          minor, harmless asymmetry rather than something worth a bespoke
          component to avoid. */}
      <CyclePicker
        label="SOUND"
        value={audioSettings.soundEnabled ? "ON" : "OFF"}
        onCycle={() => {
          const next = !audioSettings.soundEnabled;
          setSoundEnabled(next);
          onChangeAudioSettings({ ...audioSettings, soundEnabled: next });
        }}
      />

      <button onClick={withClick(onOpenBackgrounds)} style={panelButtonStyle(PAL.ui)}>
        BACKGROUNDS
      </button>
    </SubScreen>
  );
}

type PreviewPiece = { rows: readonly string[]; palette: Record<string, string>; locked: Record<string, string> };

/**
 * What each background's row shows, worked out once: its crate, rock, bomb and
 * player, each in colour and greyed for while it's locked.
 */
const BACKGROUND_PREVIEWS = Object.fromEntries(
  BACKGROUND_IDS.map((id) => {
    const { art } = BACKGROUNDS[id];
    const pieces = [
      { rows: art.crates[0], palette: art.crateColors },
      { rows: art.rocks[0], palette: art.rockColors },
      { rows: art.bombFrames[0], palette: art.bombColors },
      { rows: art.playerFrames[0], palette: art.playerColors },
    ];
    return [id, pieces.map((p) => ({ ...p, locked: lockedPalette(p.palette) }))];
  })
) as Record<BackgroundId, PreviewPiece[]>;

/**
 * Every background, one under the other, to pick from. CLASSIC is there from
 * the start; each of the others is greyed out and can't be picked until its
 * difficulty has been beaten on every grid size, and shows how many it has
 * been beaten on so far. The one picked is marked SELECTED. BACK and Escape go
 * back to OPTIONS, where this screen is opened from.
 */
function BackgroundsPanel({
  background,
  onChangeBackground,
  beatenBoards,
  onBack,
}: {
  background: BackgroundId;
  onChangeBackground: (id: BackgroundId) => void;
  beatenBoards: BeatenBoards;
  onBack: () => void;
}) {
  return (
    <SubScreen title="BACKGROUNDS" onBack={onBack}>
      {BACKGROUND_IDS.map((id) => (
        <BackgroundRow
          key={id}
          id={id}
          unlocked={isBackgroundUnlocked(beatenBoards, id)}
          selected={id === background}
          count={backgroundProgress(beatenBoards, id)}
          onPick={() => onChangeBackground(id)}
        />
      ))}
    </SubScreen>
  );
}

/** One background's row: a strip of its art, its name, and whether it's picked or what unlocks it. */
function BackgroundRow({
  id,
  unlocked,
  selected,
  count,
  onPick,
}: {
  id: BackgroundId;
  unlocked: boolean;
  selected: boolean;
  count: { have: number; need: number } | null;
  onPick: () => void;
}) {
  const { label, unlockedBy } = BACKGROUNDS[id];
  const statusId = useId();
  const panel = panelStyle();
  return (
    <button
      onClick={withClick(onPick)}
      disabled={!unlocked}
      aria-label={label}
      aria-pressed={selected}
      aria-describedby={statusId}
      style={{
        ...panel,
        // the picked one is ringed in gold
        boxShadow: selected ? `inset 0 0 0 2px ${PAL.gold}, ${panel.boxShadow}` : panel.boxShadow,
        height: BACKGROUND_ROW_H,
        boxSizing: "border-box",
        width: "100%",
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "0 14px 0 8px",
        border: "none",
        borderRadius: 0,
        fontFamily: "inherit",
        lineHeight: "inherit",
        textAlign: "left",
        cursor: unlocked ? "pointer" : "default",
      }}
    >
      {/* on a strip of floor, the way they're seen on the board */}
      <span
        style={{
          display: "flex",
          gap: 4,
          padding: 4,
          background: PAL.floorB,
          boxShadow: `inset 0 0 0 1px ${PAL.ink}`,
          flexShrink: 0,
        }}
      >
        {/* the 16x16 tiles at a clean 2x, the 32x32 bomb and player 1:1 */}
        {BACKGROUND_PREVIEWS[id].map((piece, i) => (
          <PixelSprite key={i} rows={piece.rows} palette={unlocked ? piece.palette : piece.locked} size={32} />
        ))}
      </span>
      <span style={{ display: "flex", flexDirection: "column", gap: 6, flex: 1, minWidth: 0 }}>
        <span style={{ fontSize: 10, letterSpacing: 1, color: unlocked ? PAL.gold : PAL.uiDim }}>{label}</span>
        <span id={statusId} style={{ fontSize: 8, letterSpacing: 1, color: selected ? PAL.green : PAL.uiDim }}>
          {selected ? (
            "SELECTED"
          ) : !unlocked && unlockedBy ? (
            <>
              {/* two lines, broken where it reads best; the trailing space keeps the words apart when read out */}
              <span style={{ display: "block" }}>BEAT {DIFFICULTIES[unlockedBy].label} ON </span>
              <span style={{ display: "block" }}>EVERY GRID SIZE</span>
            </>
          ) : null}
        </span>
      </span>
      {!unlocked && count && (
        <span aria-label="progress" style={{ fontSize: 8, color: PAL.gold, flexShrink: 0 }}>
          {count.have}/{count.need}
        </span>
      )}
    </button>
  );
}

/** One settings row: a label on the left, and a "< VALUE >" cycle-picker on the right. */
function CyclePicker({
  label,
  value,
  onCycle,
}: {
  label: string;
  value: string;
  onCycle: (dir: -1 | 1) => void;
}) {
  return (
    <div
      style={{
        ...panelStyle(),
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "10px 14px",
        gap: 12,
      }}
    >
      <span style={rowLabelStyle}>{label}</span>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <button
          onClick={withClick(() => onCycle(-1))}
          aria-label={`previous ${label.toLowerCase()}`}
          style={arrowButtonStyle()}
        >
          {"<"}
        </button>
        <span style={{ fontSize: 10, color: PAL.gold, minWidth: 80, textAlign: "center" }}>
          {value}
        </span>
        <button
          onClick={withClick(() => onCycle(1))}
          aria-label={`next ${label.toLowerCase()}`}
          style={arrowButtonStyle()}
        >
          {">"}
        </button>
      </div>
    </div>
  );
}

function arrowButtonStyle(): CSSProperties {
  return {
    width: 24,
    height: 24,
    fontSize: 10,
    background: PAL.panelHi,
    color: PAL.ui,
    border: "none",
    borderRadius: 0,
    cursor: "pointer",
    fontFamily: "inherit",
    boxShadow: `inset 0 0 0 1px ${PAL.ink}`,
  };
}

/** Steps `ids[current]` by `dir`, wrapping at either end. */
function cycle<T extends string>(ids: readonly T[], current: T, dir: -1 | 1): T {
  const i = ids.indexOf(current);
  return ids[(i + dir + ids.length) % ids.length];
}

/**
 * The audio bookkeeping every menu button needs: unlock (a click is a real
 * user gesture, and any button here might be the first one a player ever
 * presses), and the click itself.
 */
function playClick() {
  unlockAudio();
  playSfx("click");
}

/** Wraps a button's own handler with playClick(). */
function withClick(fn: () => void): () => void {
  return () => {
    playClick();
    fn();
  };
}

/**
 * Which of the menu's screens is showing: its main buttons, one of the screens
 * they open, or BACKGROUNDS, which OPTIONS opens.
 */
type MenuView = "main" | "progress" | "achievements" | "options" | "backgrounds" | "controls";

export default function Menu({
  progress,
  achievements,
  onResetProgress,
  settings,
  onChangeSettings,
  audioSettings,
  onChangeAudioSettings,
  beatenBoards,
  background,
  onChangeBackground,
  onPlay,
  onExit,
}: {
  progress: Progress;
  /** What the ACHIEVEMENTS screen shows. */
  achievements: AchievementSave;
  /** Wipes the saved progress back to nothing, after the player has confirmed it. */
  onResetProgress: () => void;
  settings: GameSettings;
  onChangeSettings: (next: GameSettings) => void;
  audioSettings: AudioSettings;
  onChangeAudioSettings: (next: AudioSettings) => void;
  /** The grid sizes each difficulty has been beaten on: what unlocks the backgrounds. */
  beatenBoards: BeatenBoards;
  /** The background picked: always one that's unlocked. */
  background: BackgroundId;
  onChangeBackground: (id: BackgroundId) => void;
  onPlay: () => void;
  onExit: () => void;
}) {
  // each screen takes the main buttons' place, under the same title
  const [view, setView] = useState<MenuView>("main");
  const backToMain = useCallback(() => setView("main"), []);
  const backToOptions = useCallback(() => setView("options"), []);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: FRAME_GAP,
        padding: FRAME_PADDING,
        background: PAL.void,
        fontFamily: PIXEL_FONT,
        // pinned rather than inherited, for the reasons in layout.ts
        lineHeight: UI_LINE_HEIGHT,
        color: PAL.ui,
        // the same fixed screen the game itself runs in -- picking a bigger
        // grid changes the tiles inside the board, never this
        width: SCREEN_WIDTH,
        height: SCREEN_HEIGHT,
        boxSizing: "border-box",
        imageRendering: "pixelated",
        boxShadow: `0 0 0 4px ${PAL.panelHi}, 0 0 0 8px ${PAL.ink}`,
        // the backdrop below fills this box, under the title and the buttons
        position: "relative",
        overflow: "hidden",
      }}
    >
      <MenuBackdrop />

      <h1
        style={{
          position: "relative",
          zIndex: 1,
          fontSize: 16,
          height: TITLE_H,
          lineHeight: `${TITLE_H}px`,
          letterSpacing: 2,
          // a little way down, centred on a row of the floor's slabs
          margin: `${MENU_TITLE_DROP}px 0 0`,
          color: PAL.gold,
          textShadow: `3px 3px 0 ${PAL.ink}`,
        }}
      >
        BOMBER GRID
      </h1>

      {/* Grows to fill the frame, so the controls sit centred in roughly the
          space the board occupies on the game screen rather than bunching up
          under the title. */}
      <div
        style={{
          position: "relative",
          zIndex: 1,
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 14,
          width: "100%",
          maxWidth: 460,
        }}
      >
        {view === "progress" ? (
          <ProgressPanel progress={progress} onResetProgress={onResetProgress} onBack={backToMain} />
        ) : view === "achievements" ? (
          <AchievementsPanel achievements={achievements} progress={progress} onBack={backToMain} />
        ) : view === "options" ? (
          <OptionsPanel
            settings={settings}
            onChangeSettings={onChangeSettings}
            audioSettings={audioSettings}
            onChangeAudioSettings={onChangeAudioSettings}
            onOpenBackgrounds={() => setView("backgrounds")}
            onBack={backToMain}
          />
        ) : view === "backgrounds" ? (
          <BackgroundsPanel
            background={background}
            onChangeBackground={onChangeBackground}
            beatenBoards={beatenBoards}
            onBack={backToOptions}
          />
        ) : view === "controls" ? (
          <ControlsPanel onBack={backToMain} />
        ) : (
          <>
            <button onClick={withClick(onPlay)} style={primaryButtonStyle()}>
              PLAY
            </button>

            <button onClick={withClick(() => setView("progress"))} style={panelButtonStyle(PAL.ui)}>
              PROGRESS
            </button>

            <button onClick={withClick(() => setView("achievements"))} style={panelButtonStyle(PAL.ui)}>
              ACHIEVEMENTS
            </button>

            <button onClick={withClick(() => setView("options"))} style={panelButtonStyle(PAL.ui)}>
              OPTIONS
            </button>

            <button onClick={withClick(() => setView("controls"))} style={panelButtonStyle(PAL.ui)}>
              CONTROLS
            </button>

            <button onClick={withClick(onExit)} style={panelButtonStyle(PAL.red)}>
              EXIT
            </button>
          </>
        )}
      </div>
    </div>
  );
}
