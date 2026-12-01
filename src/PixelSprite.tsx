import React from "react";
import { spriteRuns } from "./pixelArt";

/**
 * The keyframe AnimatedPixelSprite steps its strip with. The strip is
 * frames*size wide, so -100% of its own width divided into steps(frames) lands
 * exactly one frame per step. Shared by every screen that animates sprites.
 */
export const SPRITE_STRIP_KEYFRAMES = `
  @keyframes px-sprite-strip {
    from { transform: translateX(0); }
    to   { transform: translateX(-100%); }
  }`;

// Draws a pixel-art sprite as crisp SVG rects.
//
// Rows are strings of palette keys; "." (or any key absent from the palette) is
// transparent. Horizontally adjacent same-colour pixels are merged into a single
// rect, so a 16x16 sprite costs a handful of nodes rather than 256.
/**
 * Plays a looping frame animation, sprite-sheet style: the frames sit side by
 * side in a strip and the strip is stepped one frame-width at a time behind a
 * fixed-size window. That runs entirely on the compositor -- no per-frame React
 * state, so an idling character costs no re-renders.
 *
 * Pair with the `px-sprite-strip` keyframe (translateX 0 -> -100%); because the
 * offset is a percentage of the strip's own width, `steps(n)` lands exactly on
 * each frame boundary whatever the frame count. Any screen that animates
 * sprites must include SPRITE_STRIP_KEYFRAMES in its <style>.
 */
export function AnimatedPixelSprite({
  frames,
  palette,
  size,
  durationMs,
  paused = false,
  loop = true,
  style,
}: {
  frames: readonly (readonly string[])[];
  palette: Record<string, string>;
  size: number;
  durationMs: number;
  paused?: boolean;
  /** false plays the frames once and holds the last one -- used for the bomb fuse */
  loop?: boolean;
  style?: React.CSSProperties;
}) {
  if (paused || frames.length <= 1) {
    return <PixelSprite rows={frames[0]} palette={palette} size={size} style={style} />;
  }
  return (
    <div style={{ width: size, height: size, overflow: "hidden", ...style }}>
      <div
        style={{
          display: "flex",
          width: size * frames.length,
          height: size,
          animation: `px-sprite-strip ${durationMs}ms steps(${frames.length}) ${
            loop ? "infinite" : "1 forwards"
          }`,
        }}
      >
        {frames.map((rows, i) => (
          <PixelSprite
            key={i}
            rows={rows}
            palette={palette}
            size={size}
            style={{ flexShrink: 0 }}
          />
        ))}
      </div>
    </div>
  );
}

export function PixelSprite({
  rows,
  palette,
  size,
  style,
}: {
  rows: readonly string[];
  palette: Record<string, string>;
  size: number;
  style?: React.CSSProperties;
}) {
  const h = rows.length;
  const w = rows[0]?.length ?? 0;
  const rects = spriteRuns(rows, palette).map((r) => (
    <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.width} height={1} fill={r.fill} />
  ));
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      width={size}
      height={size}
      shapeRendering="crispEdges"
      style={{ display: "block", ...style }}
      aria-hidden
    >
      {rects}
    </svg>
  );
}
