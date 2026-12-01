import { useCallback, useEffect, useRef, useState } from "react";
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
  FRAME_GAP,
  FRAME_PADDING,
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  TITLE_H,
  UI_LINE_HEIGHT,
} from "./layout";
import { PAL, PIXEL_FONT, TROPHY_COLORS, TROPHY_COLORS_LOCKED, TROPHY_ICON_SPRITE, panelStyle } from "./pixelArt";
import { isDifficultyComplete } from "./progress";
import type { Progress } from "./progress";
import { playSfx, setSoundEnabled, unlockAudio } from "./sfx";
import { ACHIEVEMENTS, achievementProgress, isUnlocked } from "./achievements";
import type { Achievement, AchievementId, AchievementSave } from "./achievements";
import { PixelSprite } from "./PixelSprite";
import MenuBackdrop from "./MenuBackdrop";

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
 * One of the menu's own screens -- PROGRESS, OPTIONS, CONTROLS -- standing in
 * for the main buttons under the same title until BACK is pressed. All three
 * share this frame: a heading, their rows, and BACK.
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

/** The controls list: each action, and the keys that do it. */
function ControlsPanel({ onBack }: { onBack: () => void }) {
  return (
    <SubScreen title="CONTROLS" onBack={onBack}>
      {CONTROLS.map(({ action, keys }) => (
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
 * Every achievement, unlocked or not, two to a row. Hovering over one -- or
 * reaching it with Tab -- shows what it takes to unlock, and for the counted
 * ones how far along the player is (37/50 kills, say).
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
  const [shown, setShown] = useState<AchievementId | null>(null);
  const unlockedCount = ACHIEVEMENTS.filter((a) => isUnlocked(achievements, a.id)).length;

  return (
    <SubScreen title="ACHIEVEMENTS" onBack={onBack}>
      <span style={{ fontSize: 9, color: PAL.uiDim, textAlign: "center", letterSpacing: 1 }}>
        {unlockedCount}/{ACHIEVEMENTS.length} UNLOCKED
      </span>
      <div
        role="list"
        aria-label="Achievements"
        style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}
      >
        {ACHIEVEMENTS.map((a, i) => (
          <AchievementTile
            key={a.id}
            achievement={a}
            // the top row's text opens downwards, over the tiles, rather than over the heading
            tooltipBelow={i < 2}
            unlocked={isUnlocked(achievements, a.id)}
            count={achievementProgress(a.id, achievements, progress)}
            showing={shown === a.id}
            onShow={() => setShown(a.id)}
            onHide={() => setShown((current) => (current === a.id ? null : current))}
          />
        ))}
      </div>
    </SubScreen>
  );
}

/** One achievement: its trophy and name, and the hover text beside it while `showing`. */
function AchievementTile({
  achievement,
  tooltipBelow,
  unlocked,
  count,
  showing,
  onShow,
  onHide,
}: {
  achievement: Achievement;
  /** Opens the hover text under the tile instead of above it. */
  tooltipBelow: boolean;
  unlocked: boolean;
  count: { have: number; need: number } | null;
  showing: boolean;
  onShow: () => void;
  onHide: () => void;
}) {
  const tooltipId = `achievement-how-${achievement.id}`;
  return (
    <div
      role="listitem"
      aria-label={`${achievement.name}, ${unlocked ? "unlocked" : "locked"}`}
      aria-describedby={showing ? tooltipId : undefined}
      tabIndex={0}
      onMouseEnter={onShow}
      onMouseLeave={onHide}
      onFocus={onShow}
      onBlur={onHide}
      style={{
        ...panelStyle(),
        position: "relative",
        display: "flex",
        alignItems: "center",
        gap: 10,
        height: 34,
        padding: "0 10px",
        boxSizing: "border-box",
        cursor: "default",
        outline: showing ? `1px solid ${PAL.gold}` : "none",
      }}
    >
      <PixelSprite
        rows={TROPHY_ICON_SPRITE}
        palette={unlocked ? TROPHY_COLORS : TROPHY_COLORS_LOCKED}
        size={16}
      />
      <span style={{ fontSize: 9, letterSpacing: 1, color: unlocked ? PAL.gold : PAL.uiDim }}>
        {achievement.name}
      </span>

      {showing && (
        <div
          role="tooltip"
          id={tooltipId}
          style={{
            ...panelStyle(),
            position: "absolute",
            left: 0,
            right: 0,
            ...(tooltipBelow ? { top: "calc(100% + 6px)" } : { bottom: "calc(100% + 6px)" }),
            zIndex: 10,
            padding: "10px 12px",
            display: "flex",
            flexDirection: "column",
            gap: 8,
            fontSize: 8,
            lineHeight: 1.5,
            letterSpacing: 1,
            textTransform: "uppercase",
            outline: `1px solid ${PAL.gold}`,
            pointerEvents: "none",
          }}
        >
          <span style={{ color: PAL.ui }}>{achievement.how}</span>
          {unlocked ? (
            <span style={{ color: PAL.green }}>UNLOCKED</span>
          ) : count ? (
            <span style={{ color: PAL.gold }}>
              {count.have}/{count.need}
            </span>
          ) : (
            <span style={{ color: PAL.uiDim }}>LOCKED</span>
          )}
        </div>
      )}
    </div>
  );
}

/** The settings: board size, difficulty and sound. */
function OptionsPanel({
  settings,
  onChangeSettings,
  audioSettings,
  onChangeAudioSettings,
  onBack,
}: {
  settings: GameSettings;
  onChangeSettings: (next: GameSettings) => void;
  audioSettings: AudioSettings;
  onChangeAudioSettings: (next: AudioSettings) => void;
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
    </SubScreen>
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

/** Which of the menu's screens is showing: its main buttons, or one of the screens they open. */
type MenuView = "main" | "progress" | "achievements" | "options" | "controls";

export default function Menu({
  progress,
  achievements,
  onResetProgress,
  settings,
  onChangeSettings,
  audioSettings,
  onChangeAudioSettings,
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
  onPlay: () => void;
  onExit: () => void;
}) {
  // each screen takes the main buttons' place, under the same title
  const [view, setView] = useState<MenuView>("main");
  const backToMain = useCallback(() => setView("main"), []);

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
          margin: 0,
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
            onBack={backToMain}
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
