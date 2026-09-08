import type { CSSProperties } from "react";
import "@fontsource/press-start-2p";
import {
  DIFFICULTIES,
  DIFFICULTY_IDS,
  GRID_SIZES,
  GRID_SIZE_IDS,
} from "./gameSettings";
import type { AudioSettings, DifficultyId, GameSettings, GridSizeId } from "./gameSettings";
import {
  FOOTER_H,
  FRAME_GAP,
  FRAME_PADDING,
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  TITLE_H,
  UI_LINE_HEIGHT,
} from "./layout";
import { PAL, PIXEL_FONT, panelStyle } from "./pixelArt";
import { playSfx, setMusicEnabled, setSoundEnabled, startMusic, unlockAudio } from "./sfx";

function primaryButtonStyle(): CSSProperties {
  return {
    padding: "12px 20px",
    fontSize: 10,
    letterSpacing: 1,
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

function dangerButtonStyle(): CSSProperties {
  return {
    ...primaryButtonStyle(),
    background: PAL.panel,
    color: PAL.red,
    boxShadow: [
      `inset 0 0 0 1px ${PAL.ink}`,
      `inset 3px 3px 0 ${PAL.panelHi}`,
      `inset -3px -3px 0 ${PAL.panelLo}`,
    ].join(", "),
  };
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
      <span style={{ fontSize: 9, color: PAL.uiDim, letterSpacing: 1 }}>{label}</span>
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
 * Wraps a button's own handler with the audio bookkeeping every menu button
 * needs: unlock (a click is a real user gesture, and any button here might be
 * the first one a player ever presses), the theme starting if it hasn't
 * already, and the click itself.
 */
function withClick(fn: () => void): () => void {
  return () => {
    unlockAudio();
    startMusic();
    playSfx("click");
    fn();
  };
}

export default function Menu({
  settings,
  onChangeSettings,
  audioSettings,
  onChangeAudioSettings,
  onPlay,
  onExit,
}: {
  settings: GameSettings;
  onChangeSettings: (next: GameSettings) => void;
  audioSettings: AudioSettings;
  onChangeAudioSettings: (next: AudioSettings) => void;
  onPlay: () => void;
  onExit: () => void;
}) {
  const gridConfig = GRID_SIZES[settings.gridSize];
  const difficulty = DIFFICULTIES[settings.difficulty];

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
      }}
    >
      <h1
        style={{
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
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 12,
          width: "100%",
          maxWidth: 420,
        }}
      >
        <button onClick={withClick(onPlay)} style={primaryButtonStyle()}>
          PLAY
        </button>

        <CyclePicker
          label="GRID SIZE"
          value={gridConfig.label}
          onCycle={(dir) =>
            onChangeSettings({
              ...settings,
              gridSize: cycle<GridSizeId>(GRID_SIZE_IDS, settings.gridSize, dir),
            })
          }
        />

        <CyclePicker
          label="DIFFICULTY"
          value={difficulty.label}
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
            turning MUSIC/SOUND off still gets an audible click but turning
            SOUND back on doesn't (soundEnabled is still false at that exact
            moment) -- a minor, harmless asymmetry rather than something worth
            a bespoke component to avoid. */}
        <CyclePicker
          label="MUSIC"
          value={audioSettings.musicEnabled ? "ON" : "OFF"}
          onCycle={() => {
            const next = !audioSettings.musicEnabled;
            setMusicEnabled(next); // starts or stops the theme immediately
            onChangeAudioSettings({ ...audioSettings, musicEnabled: next });
          }}
        />

        <CyclePicker
          label="SOUND"
          value={audioSettings.soundEnabled ? "ON" : "OFF"}
          onCycle={() => {
            const next = !audioSettings.soundEnabled;
            setSoundEnabled(next);
            onChangeAudioSettings({ ...audioSettings, soundEnabled: next });
          }}
        />

        <button onClick={withClick(onExit)} style={dangerButtonStyle()}>
          EXIT
        </button>
      </div>

      <div
        style={{
          fontSize: 8,
          height: FOOTER_H,
          lineHeight: `${FOOTER_H}px`,
          color: PAL.uiDim,
          textAlign: "center",
        }}
      >
        ARROWS / WASD - MOVE &nbsp;&nbsp; SPACE - BOMB
      </div>
    </div>
  );
}
