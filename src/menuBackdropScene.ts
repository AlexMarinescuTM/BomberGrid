import type { EnemyKind } from "./enemyKinds";
import { PAL } from "./pixelArt";

// ---------------------------------------------------------------------------
// What the menu's living background shows (MenuBackdrop.tsx draws it): the
// colour, where the bombs go off and how often, and who flies across.
//
// Positions are fixed rather than random, so the menu looks the same every
// visit and tests can rely on it. Each bomb runs on its own period, so the
// pattern drifts instead of visibly repeating.
// ---------------------------------------------------------------------------

/** Sprites and blast tiles are drawn at 32px, the size of the board's art. */
export const MENU_TILE = 32;

/** The sky: deep indigo fading to near-black, with the board's 32px grid faintly over it. */
export const MENU_BACKGROUND = [
  "repeating-linear-gradient(0deg, rgba(255,255,255,0.035) 0 1px, transparent 1px 32px)",
  "repeating-linear-gradient(90deg, rgba(255,255,255,0.035) 0 1px, transparent 1px 32px)",
  "linear-gradient(180deg, #2b1e66 0%, #1b1548 55%, #0e0b29 100%)",
].join(", ");

/**
 * A bomb that sits and pulses, then goes off in the game's plus-shaped blast,
 * `range` tiles each way, throwing sparks. Centred on (x, y). The bomb shows
 * for the first fifth of each period, the blast takes the next eighth or so,
 * and the rest of the period that spot is quiet.
 */
export type MenuBoom = { x: number; y: number; range: 1 | 2; periodMs: number; delayMs: number };

/** Around the edges, where the menu's buttons don't cover them. */
export const MENU_BOOMS: readonly MenuBoom[] = [
  { x: 72, y: 112, range: 1, periodMs: 4100, delayMs: 0 },
  { x: 728, y: 96, range: 1, periodMs: 4700, delayMs: 1100 },
  { x: 64, y: 336, range: 2, periodMs: 5200, delayMs: 2300 },
  { x: 736, y: 320, range: 1, periodMs: 4400, delayMs: 500 },
  { x: 112, y: 536, range: 1, periodMs: 4900, delayMs: 2900 },
  { x: 688, y: 528, range: 2, periodMs: 5000, delayMs: 1700 },
  { x: 400, y: 552, range: 1, periodMs: 5500, delayMs: 3600 },
  { x: 232, y: 84, range: 1, periodMs: 4600, delayMs: 4000 },
  { x: 568, y: 84, range: 1, periodMs: 4300, delayMs: 2600 },
];

/** Where each spark of a blast ends up, relative to the bomb, and its colour. */
export const MENU_SPARKS: readonly { tx: number; ty: number; color: string }[] = [
  { tx: 0, ty: -60, color: PAL.fire0 },
  { tx: 44, ty: -42, color: PAL.fire1 },
  { tx: 62, ty: 4, color: PAL.fire2 },
  { tx: 40, ty: 46, color: PAL.fire1 },
  { tx: -4, ty: 62, color: PAL.fire3 },
  { tx: -46, ty: 40, color: PAL.fire2 },
  { tx: -60, ty: -6, color: PAL.fire1 },
  { tx: -40, ty: -46, color: PAL.fire0 },
];

/**
 * Someone drifting across the screen at height `y`, bobbing as they go. A
 * negative delay starts them part-way across, so the screen isn't empty the
 * moment the menu opens.
 */
export type MenuFlyer = {
  who: "player" | EnemyKind;
  y: number;
  durationMs: number;
  delayMs: number;
  leftward: boolean;
  bobMs: number;
};

export const MENU_FLYERS: readonly MenuFlyer[] = [
  { who: "player", y: 124, durationMs: 15000, delayMs: -2000, leftward: false, bobMs: 1300 },
  { who: "imp", y: 248, durationMs: 12000, delayMs: -7000, leftward: true, bobMs: 900 },
  { who: "slime", y: 404, durationMs: 19000, delayMs: -11000, leftward: false, bobMs: 1600 },
  { who: "ghost", y: 500, durationMs: 22000, delayMs: -4000, leftward: true, bobMs: 2000 },
  { who: "ghost", y: 56, durationMs: 26000, delayMs: -18000, leftward: false, bobMs: 2200 },
];

/**
 * Every blast tile of a boom, as the top-left corner of a 32px tile: the
 * centre, then each arm outwards. `step` is how far out it is, for staggering
 * the arms a beat behind the centre.
 */
export function blastTiles({ x, y, range }: MenuBoom): { left: number; top: number; step: number }[] {
  const tiles = [{ dx: 0, dy: 0, step: 0 }];
  for (let k = 1; k <= range; k++) {
    for (const [ux, uy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      tiles.push({ dx: ux * k * MENU_TILE, dy: uy * k * MENU_TILE, step: k });
    }
  }
  return tiles.map((t) => ({ left: x + t.dx - MENU_TILE / 2, top: y + t.dy - MENU_TILE / 2, step: t.step }));
}
