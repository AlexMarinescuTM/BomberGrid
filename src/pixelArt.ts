import type { CSSProperties } from "react";

// ---------------------------------------------------------------------------
// 16-bit (SNES/Genesis era) art kit: a limited palette, hand-authored pixel
// sprites, and the tile styling that goes with them. Everything here is
// deliberately hard-edged -- no blur, no smooth gradients, no antialiasing.
// The sprite renderer itself lives in PixelSprite.tsx.
// ---------------------------------------------------------------------------

export const PIXEL_FONT = "'Press Start 2P', 'Courier New', monospace";

/** The beveled dark panel used for every HUD/menu/overlay surface in the game. */
export function panelStyle(): CSSProperties {
  return {
    background: PAL.panel,
    boxShadow: [
      `inset 0 0 0 1px ${PAL.ink}`,
      `inset 3px 3px 0 ${PAL.panelHi}`,
      `inset -3px -3px 0 ${PAL.panelLo}`,
    ].join(", "),
  };
}

export const PAL = {
  ink: "#0b0b14",
  void: "#0a0a12",
  panel: "#1b1b30",
  panelHi: "#3a3a63",
  panelLo: "#101021",

  floorA: "#2e2e4a",
  floorB: "#282840",
  floorInk: "#21213a",

  wallHi: "#8390bf",
  wallMid: "#525f92",
  wallLo: "#2f3760",
  wallInk: "#171c34",
  /** Deeper than the shaded face but short of the outline: the pits in the rock. */
  wallPit: "#232a4a",

  brickHi: "#e9974a",
  brickMid: "#bd6229",
  brickLo: "#833d18",
  brickInk: "#43200d",

  ui: "#e9e6d6",
  uiDim: "#8785a6",
  gold: "#ffd23d",
  green: "#67e07a",
  red: "#e8455a",
  cyan: "#5ad2ff",

  fire0: "#fff6d6",
  fire1: "#ffd93d",
  fire2: "#ff9226",
  fire3: "#e8451f",
  smoke: "#6a6a80",
} as const;

// --- sprites ---------------------------------------------------------------

export const PLAYER_SPRITE = [
  "................",
  ".....KKKKKK.....",
  "....KhhhhhhK....",
  "...KhwwwwwwhK...",
  "...KwKwwwwKwK...",
  "...KwwwwwwwwK...",
  "...KhwwwwwwhK...",
  "....KKKKKKKK....",
  "...KbbbBBbbbK...",
  "..KbbbBBBBbbbK..",
  "..KbbBBBBBBbbK..",
  "..KbbbBBBBbbbK..",
  "...KbbbbbbbbK...",
  "...KbbbbbbbbK...",
  "....KK....KK....",
  "................",
] as const;

export const PLAYER_COLORS: Record<string, string> = {
  K: PAL.ink,
  h: "#1f5f96",
  w: "#f2f7ff",
  b: "#2f8fd6",
  B: "#7fd4ff",
};

/** Breathing in: head sits a pixel higher and the torso stretches to match. */
const PLAYER_INHALE = [
  ".....KKKKKK.....",
  "....KhhhhhhK....",
  "...KhwwwwwwhK...",
  "...KwKwwwwKwK...",
  "...KwwwwwwwwK...",
  "...KhwwwwwwhK...",
  "....KKKKKKKK....",
  "...KbbbBBbbbK...",
  "..KbbbBBBBbbbK..",
  "..KbbBBBBBBbbK..",
  "..KbbBBBBBBbbK..",
  "..KbbbBBBBbbbK..",
  "...KbbbbbbbbK...",
  "...KbbbbbbbbK...",
  "....KK....KK....",
  "................",
] as const;

/** Blink: the pupils widen into closed lids. */
const PLAYER_BLINK = [
  "................",
  ".....KKKKKK.....",
  "....KhhhhhhK....",
  "...KhwwwwwwhK...",
  "...KwKKwwKKwK...",
  "...KwwwwwwwwK...",
  "...KhwwwwwwhK...",
  "....KKKKKKKK....",
  "...KbbbBBbbbK...",
  "..KbbbBBBBbbbK..",
  "..KbbBBBBBBbbK..",
  "..KbbbBBBBbbbK..",
  "...KbbbbbbbbK...",
  "...KbbbbbbbbK...",
  "....KK....KK....",
  "................",
] as const;

/** Idle loop: settle, breathe in, settle, blink. */
export const PLAYER_IDLE_FRAMES = [
  PLAYER_SPRITE,
  PLAYER_INHALE,
  PLAYER_SPRITE,
  PLAYER_BLINK,
] as const;
export const PLAYER_IDLE_MS = 1000;

export const ENEMY_SPRITE = [
  "................",
  "................",
  "......KKKK......",
  "....KKrrrrKK....",
  "...KrrrrrrrrK...",
  "..KrrrrrrrrrrK..",
  "..KrKwwrrwwKrK..",
  "..KrKwKrrKwKrK..",
  "..KrrrrrrrrrrK..",
  "..KrrdddddrrrK..",
  "..KrrrrrrrrrrK..",
  "..KRrrrrrrrrRK..",
  "..KrrrrrrrrrrK..",
  "...KrrrrrrrrK...",
  "....KK....KK....",
  "................",
] as const;

/** Squash: the blob settles, flattening and bulging out at the waist. */
const ENEMY_SQUASH = [
  "................",
  "................",
  "................",
  "......KKKK......",
  "....KKrrrrKK....",
  "...KrrrrrrrrK...",
  "..KrKwwrrwwKrK..",
  "..KrKwKrrKwKrK..",
  "..KrrrrrrrrrrK..",
  ".KrrdddddddrrrK.",
  ".KrrrrrrrrrrrrK.",
  ".KRrrrrrrrrrrRK.",
  "..KrrrrrrrrrrK..",
  "...KrrrrrrrrK...",
  "....KK....KK....",
  "................",
] as const;

/** Stretch: it bounces up, drawing in at the sides. */
const ENEMY_STRETCH = [
  "................",
  "......KKKK......",
  "....KKrrrrKK....",
  "...KrrrrrrrrK...",
  "..KrrrrrrrrrrK..",
  "..KrKwwrrwwKrK..",
  "..KrKwKrrKwKrK..",
  "..KrrrrrrrrrrK..",
  "...KrdddddrrK...",
  "...KrrrrrrrrK...",
  "...KRrrrrrrRK...",
  "...KrrrrrrrrK...",
  "...KrrrrrrrrK...",
  "....KrrrrrrK....",
  "....KK....KK....",
  "................",
] as const;

/** Idle loop: rest, squash, rest, stretch -- a slow blobby bounce. */
export const ENEMY_IDLE_FRAMES = [
  ENEMY_SPRITE,
  ENEMY_SQUASH,
  ENEMY_SPRITE,
  ENEMY_STRETCH,
] as const;
export const ENEMY_IDLE_MS = 640;

export const ENEMY_COLORS: Record<string, string> = {
  K: PAL.ink,
  r: "#d63a4a",
  R: "#ff7a86",
  d: "#8b1f2e",
  w: "#ffffff",
};

// The fuse burning down. Only the three fuse rows change between frames -- the
// bomb body is identical throughout, so the casing sits perfectly still while
// the spark eats its way toward the cap.
const BOMB_BODY = [
  ".......cc.......",
  "......cccc......",
  ".....KKKKKK.....",
  "....KKhhddKK....",
  "...KhhddddddK...",
  "...KhdddddddK...",
  "...KhdddddddK...",
  "...KddddddddK...",
  "...KddddddddK...",
  "...KddddddddK...",
  "....KKddddKK....",
  ".....KKKKKK.....",
  "................",
] as const;

const bombFrame = (fuse: readonly string[]) => [...fuse, ...BOMB_BODY] as const;

/** Freshly lit: full cord, flame burning at the far tip. */
export const BOMB_SPRITE = bombFrame([
  ".........sSs....",
  "........ff......",
  ".......f........",
]);

export const BOMB_FUSE_FRAMES = [
  BOMB_SPRITE,
  bombFrame([
    "................",
    "........sSs.....",
    ".......f........",
  ]),
  bombFrame([
    "................",
    "................",
    ".......sSs......",
  ]),
  // flame has burned down to the cap and flares -- about to go off
  bombFrame([
    "................",
    "................",
    "......sSSs......",
  ]),
] as const;

export const BOMB_COLORS: Record<string, string> = {
  K: PAL.ink,
  d: "#2b2b3d",
  h: "#6d6d8c",
  c: "#d0a33c",
  f: "#7a5a30", // unlit cord, kept dark so the flame reads against it
  s: PAL.fire2, // flame edge
  S: PAL.fire0, // white-hot core
};

export const PICKUP_SPRITE = [
  "................",
  "..gggggggggggg..",
  ".gGGGGGGGGGGGGg.",
  ".gG.......s..Gg.",
  ".gG.....cc...Gg.",
  ".gG...KKKK...Gg.",
  ".gG..KddddK..Gg.",
  ".gG.KhdddddK.Gg.",
  ".gG.KhdddddK.Gg.",
  ".gG.KddddddK.Gg.",
  ".gG..KddddK..Gg.",
  ".gG...KKKK...Gg.",
  ".gGGGGGGGGGGGGg.",
  "..gggggggggggg..",
  "................",
  "................",
] as const;

export const PICKUP_COLORS: Record<string, string> = {
  g: "#1f6b34",
  G: PAL.green,
  K: PAL.ink,
  d: "#2b2b3d",
  h: "#6d6d8c",
  c: "#d0a33c", // bomb cap, matching BOMB_COLORS
  s: PAL.fire2, // flame, matching BOMB_COLORS
};

/** Invincibility: a five-point star. */
export const STAR_SPRITE = [
  "................",
  ".......KK.......",
  "......KssK......",
  "......KssK......",
  ".....KssssK.....",
  "KKKKKssssssKKKKK",
  "KssssssssssssssK",
  ".KssssssssssssK.",
  "..KssssssssssK..",
  "...KssssssssK...",
  "...KsssKKsssK...",
  "..KsssK..KsssK..",
  ".KsssK....KsssK.",
  ".KssK......KssK.",
  ".KKK........KKK.",
  "................",
] as const;

export const STAR_COLORS: Record<string, string> = {
  K: PAL.ink,
  s: PAL.gold,
};

/** Pierce: the cross a blast carves out, with the arms flared so it reads as a burst. */
export const BLAST_ICON_SPRITE = [
  "................",
  "................",
  ".....KKKKKK.....",
  ".....KffffK.....",
  "......KffK......",
  "..KKKKKffKKKKK..",
  "..KffffffffffK..",
  ".KffffffffffffK.",
  "..KffffffffffK..",
  "..KKKKKffKKKKK..",
  "......KffK......",
  ".....KffffK.....",
  ".....KKKKKK.....",
  "................",
  "................",
  "................",
] as const;

export const BLAST_ICON_COLORS: Record<string, string> = {
  K: PAL.ink,
  f: PAL.fire2,
};

/** Bomb kick: a boot swinging right, with speed lines trailing off its heel. */
export const BOOT_SPRITE = [
  "................",
  "...KKKKKKK......",
  "...KCCCCCK......",
  "...KCCCCCK......",
  "...KhbbbbK......",
  "ss.KhbbbbK......",
  "...KhbbbbK......",
  "...KhbbbbKK.....",
  "ss.KhbbbbbbK....",
  "...KhbbbbbbbbK..",
  "...KhbbbbbbbbbbK",
  "...KBBBBBBBBBBBK",
  "...KKK..KKKKKKKK",
  "................",
  "................",
  "................",
] as const;

export const BOOT_COLORS: Record<string, string> = {
  K: PAL.ink,
  b: PAL.cyan,
  C: "#9be6ff", // cuff band round the top
  h: "#c9f1ff", // highlight down the front of the shaft
  B: "#2b7fae", // sole, in shadow
  s: PAL.gold, // speed lines trailing off the heel
};

export const HEART_SPRITE = [
  ".RR..RR.",
  "RhRRRRRR",
  "RRRRRRRR",
  "RRRRRRRR",
  ".RRRRRR.",
  "..RRRR..",
  "...RR...",
  "........",
] as const;

export const HEART_COLORS: Record<string, string> = { R: PAL.red, h: "#ff9aa8" };
export const HEART_COLORS_DIM: Record<string, string> = { R: "#39293a", h: "#443349" };

/**
 * Sound off: the usual mute symbol -- a speaker, its sound waves dimmed, and a
 * red stroke straight through the lot. Shown in the HUD while sound is muted.
 * 10x10, so it is drawn at 20px to keep every pixel square.
 */
export const SOUND_OFF_SPRITE = [
  "R.........",
  ".R...S....",
  "..R.SS.w..",
  ".SSRSS..w.",
  ".SSSRS..w.",
  ".SSSSR..w.",
  ".SSSSSR.w.",
  "....SS.R..",
  ".....S..R.",
  ".........R",
] as const;

export const SOUND_OFF_COLORS: Record<string, string> = {
  S: PAL.ui,
  w: PAL.uiDim,
  R: PAL.red,
};
/**
 * A bomb slot that is in use -- its bomb is out on the board -- drawn as a
 * shadow of the bomb, in the same muted register as a spent heart. The cord
 * and flame go dark too: an unlit silhouette reads as "not ready yet".
 */
export const BOMB_COLORS_DIM: Record<string, string> = {
  K: PAL.ink,
  d: "#2a2a3e",
  h: "#3c3c56",
  c: "#4a4256",
  f: "#35304a",
  s: "#3e3550",
  S: "#463c58",
};

// --- tile styling ----------------------------------------------------------
// Classic 16-bit tiles are flat fills with a hard 1px ink outline and a chunky
// bevel: light on the top/left, shadow on the bottom/right. Zero blur radius
// keeps every edge on the pixel grid.

// --- solid rock -------------------------------------------------------------
// The unbreakable tiles, drawn the same way as the crates and for the same
// reason: a flat fill with a 4px bevel is a bevel drawn for one tile size, and
// it only ever said "block". Rock instead -- a mass split into facets by dark
// seams, each facet lit along its top and left and shaded along its bottom and
// right, with chips and pitting to break up the faces. The seams are what does
// the work: an unbroken rectangle reads as masonry, a cracked one as stone.

export const WALL_SPRITES = [
  [
    // Corners knocked off rather than square, a lit crown along the top, the
    // shadow climbing diagonally out of the bottom-right, and pitting scattered
    // over the face -- it is the pitting that does most of the work. A clean
    // gradient reads as a pebble; a pocked one reads as stone.
    ".KKKKKKKKKKKKKK.",
    "KHHHHHHHHHHHHMDK",
    "KHMMMMHHHHMMMMDK",
    "KMMMMMMMMHMMMMLK",
    "KMMDMMMMMMMMLMLK",
    "KMMMMMMMMMDMLLLK",
    "KHMMMMMMMDMLMLLK",
    "KMMMMDMMDMLMLDLK",
    "KMMMMMMMMLMLLLLK",
    "KMMDKMMMLMLLLLLK", // a short fissure, not a seam clean through the tile
    "KMMMMMMLMLLLDLLK",
    "KMMMMMLMLLLLLLLK",
    "KMMHMMLMLLDLLLLK",
    "KMMLMLLLLLLLLLLK",
    "KMLLLLLLLLLLLLDK",
    ".KKKKKKKKKKKKKK.",
  ],
  [
    ".KKKKKKKKKKKKKK.",
    "KHHHHHHHHHHHHMDK",
    "KHMMMHHHHMMMMMDK",
    "KMMMMMMMMMMMMMLK",
    "KMDMMMMMDMMMLMLK",
    "KMMMMMDMMMMMMLLK",
    "KMMMDMMMMMMLMLLK",
    "KMMMMMMMDMMDLLLK",
    "KHMMDMMMMLMLLLLK",
    "KMMMMMMMKMLLLDLK", // this one has cracked the other way
    "KMMMMMMKMLLLLLLK",
    "KMMDMMKMMLLMLLLK",
    "KMMMMMMLMLLDLLLK",
    "KMMMLMLLLLLLLLLK",
    "KMLLLLLDLLLLLLLK",
    ".KKKKKKKKKKKKKK.",
  ],
] as const;

export const WALL_COLORS: Record<string, string> = {
  K: PAL.wallInk,
  H: PAL.wallHi,
  M: PAL.wallMid,
  L: PAL.wallLo,
  D: PAL.wallPit,
};

const WALL_IMAGES = WALL_SPRITES.map((rows) => spriteDataUri(rows, WALL_COLORS));

/** Which way the rock on a given tile happens to have split. */
export function wallImage(x: number, y: number): string {
  const n = WALL_IMAGES.length;
  return WALL_IMAGES[(((x + 3 * y) % n) + n) % n];
}

export function wallTileStyle(x: number, y: number): CSSProperties {
  return {
    backgroundImage: wallImage(x, y),
    backgroundSize: "100% 100%",
  };
}

// --- breakable crates -------------------------------------------------------
// Drawn as pixel art rather than as CSS gradients, like every other object in
// the game. The gradients they replaced were pinned to fixed pixel sizes (a
// seam every 9px, a bevel of 3), which only ever lined up on the 60px tile they
// were drawn for; at the tile sizes a fixed 800x600 screen now asks for, the
// seams fell wherever they liked and the crates read as a smear of brickwork.
// This art is authored on the same 16x16 grid as the sprites and stretched to
// whatever the tile is, so the boards, seams, nails and bracket ends land in
// the same places at every grid size.

/**
 * Two builds of the same crate, differing in how the boards are laid out. A
 * field of crates all with their seams in the same place reads as wallpaper;
 * alternating two keeps it looking like a stack of separate boxes.
 */
export const CRATE_SPRITES = [
  [
    "KKKKKKKKKKKKKKKK",
    "KSSHHHHHHHHHHSSK", // top rail, iron bracket wrapping each corner
    "KSsMMsMMMMsMMsSK", // nails where the boards meet the rail
    "KssLLLLLLLLLLssK",
    "KKKKKKKKKKKKKKKK",
    "KHMMLKHMMLKHMMLK", // three boards: lit edge, body, shaded edge
    "KHMMLKHMLLKHMMLK", // grain
    "KHMMLKHMMLKHMMLK",
    "KHMLLKHMMLKHMMLK",
    "KHMMLKHMMLKHMLLK",
    "KHMMLKHMMLKHMMLK",
    "KKKKKKKKKKKKKKKK",
    // The bottom rail gets the body tone where the top rail gets its lit face,
    // so the crate reads as lit from above rather than as a flat symmetrical
    // pattern -- the one thing the old gradient tile never had.
    "KSSMMMMMMMMMMSSK",
    "KSsMMsMMMMsMMsSK",
    "KssLLLLLLLLLLssK",
    "KKKKKKKKKKKKKKKK",
  ],
  [
    "KKKKKKKKKKKKKKKK",
    "KSSHHHHHHHHHHSSK",
    "KSsMsMMMMMsMMsSK",
    "KssLLLLLLLLLLssK",
    "KKKKKKKKKKKKKKKK",
    "KHMLKHMMMLKHMMLK", // boards of uneven width, seams off the first build's
    "KHMLKHMMMLKHMLLK",
    "KHLLKHMMMLKHMMLK",
    "KHMLKHMMLLKHMMLK",
    "KHMLKHMMMLKHMMLK",
    "KHMLKHLMMLKHMMLK",
    "KKKKKKKKKKKKKKKK",
    "KSSMMMMMMMMMMSSK",
    "KSsMsMMMMMsMMsSK",
    "KssLLLLLLLLLLssK",
    "KKKKKKKKKKKKKKKK",
  ],
] as const;

export const CRATE_COLORS: Record<string, string> = {
  K: PAL.brickInk,
  H: PAL.brickHi,
  M: PAL.brickMid,
  L: PAL.brickLo,
  S: "#a89f8d", // iron bracket, lit face
  s: "#5d554a", // iron bracket in shadow, and the nail heads
};

/**
 * Horizontal runs of one colour, merged so a row of identical pixels costs a
 * single rect instead of sixteen. Shared by the sprite renderer and the tile
 * image builder below, which draw the same art through different machinery.
 */
export function spriteRuns(
  rows: readonly string[],
  palette: Record<string, string>
): { x: number; y: number; width: number; fill: string }[] {
  const runs: { x: number; y: number; width: number; fill: string }[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      const fill = palette[ch];
      if (!fill) {
        x++; // "." and anything unmapped is a transparent hole
        continue;
      }
      let width = 1;
      while (x + width < row.length && row[x + width] === ch) width++;
      runs.push({ x, y, width, fill });
      x += width;
    }
  });
  return runs;
}

/**
 * The same art as an SVG data URI, for use as a CSS background.
 *
 * A tile is drawn once per cell and there can be a hundred of them on screen,
 * so they cannot each afford a sprite's worth of DOM: as a background image
 * this is one paint on one div. `crispEdges` is what keeps it pixel art when
 * the tile size is not a whole multiple of the 16px grid -- edges stay hard and
 * land on device pixels instead of being smoothed into mush.
 */
export function spriteDataUri(
  rows: readonly string[],
  palette: Record<string, string>
): string {
  const w = rows[0]?.length ?? 0;
  const h = rows.length;
  const rects = spriteRuns(rows, palette)
    .map((r) => `<path d="M${r.x} ${r.y}h${r.width}v1h-${r.width}z" fill="${r.fill}"/>`)
    .join("");
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" ` +
    `shape-rendering="crispEdges">${rects}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const CRATE_IMAGES = CRATE_SPRITES.map((rows) => spriteDataUri(rows, CRATE_COLORS));

/** Which of the two crate builds stands on a given tile. */
export function crateImage(x: number, y: number): string {
  const n = CRATE_IMAGES.length;
  return CRATE_IMAGES[(((x + 3 * y) % n) + n) % n];
}

export function brickTileStyle(x: number, y: number): CSSProperties {
  return {
    backgroundImage: crateImage(x, y),
    // stretched to the tile, whatever size the grid makes it
    backgroundSize: "100% 100%",
  };
}

export function floorTileStyle(x: number, y: number): CSSProperties {
  return {
    background: (x + y) % 2 === 0 ? PAL.floorA : PAL.floorB,
    boxShadow: `inset 0 0 0 1px ${PAL.floorInk}`,
  };
}
