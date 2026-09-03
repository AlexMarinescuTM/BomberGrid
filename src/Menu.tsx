import type { CSSProperties } from "react";
import "@fontsource/press-start-2p";
import {
  DIFFICULTIES,
  DIFFICULTY_IDS,
  GRID_SIZES,
  GRID_SIZE_IDS,
} from "./gameSettings";
import type { DifficultyId, GameSettings, GridSizeId } from "./gameSettings";
import { FRAME_GAP, FRAME_PADDING, frameSize } from "./layout";
import { PAL, PIXEL_FONT, panelStyle } from "./pixelArt";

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
          onClick={() => onCycle(-1)}
          aria-label={`previous ${label.toLowerCase()}`}
          style={arrowButtonStyle()}
        >
          {"<"}
        </button>
        <span style={{ fontSize: 10, color: PAL.gold, minWidth: 80, textAlign: "center" }}>
          {value}
        </span>
        <button
          onClick={() => onCycle(1)}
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

export default function Menu({
  settings,
  onChangeSettings,
  onPlay,
  onExit,
}: {
  settings: GameSettings;
  onChangeSettings: (next: GameSettings) => void;
  onPlay: () => void;
  onExit: () => void;
}) {
  const gridConfig = GRID_SIZES[settings.gridSize];
  const difficulty = DIFFICULTIES[settings.difficulty];
  // Identical to the game screen this leads into, and re-sized live as the
  // grid-size picker is cycled -- so the menu previews the window you get.
  const frame = frameSize(settings.gridSize);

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
        // index.css's :root sets a 145% line-height for the marketing page;
        // inherited as-is it's a fixed ~23px regardless of this UI's smaller
        // font sizes. Reset it so line-height scales with each element's own.
        lineHeight: "normal",
        color: PAL.ui,
        width: frame.width,
        height: frame.height,
        boxSizing: "border-box",
        imageRendering: "pixelated",
        boxShadow: `0 0 0 4px ${PAL.panelHi}, 0 0 0 8px ${PAL.ink}`,
      }}
    >
      <h1
        style={{
          fontSize: 16,
          lineHeight: 1.4,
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
        <button onClick={onPlay} style={primaryButtonStyle()}>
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

        <button onClick={onExit} style={dangerButtonStyle()}>
          EXIT
        </button>
      </div>

      <div
        style={{
          fontSize: 8,
          lineHeight: 2,
          color: PAL.uiDim,
          textAlign: "center",
        }}
      >
        ARROWS / WASD - MOVE &nbsp;&nbsp; SPACE - BOMB
      </div>
    </div>
  );
}
