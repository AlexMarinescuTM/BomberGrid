import { describe, expect, it } from "vitest";
import {
  BLAST_COLORS,
  BLAST_ICON_SPRITE,
  BLAST_SPRITE,
  BOMB_COLORS,
  BOMB_COLORS_DIM,
  BOMB_ICON_SPRITE,
  CRATE_COLORS,
  CRATE_SPRITES,
  DOOR_COLORS,
  DOOR_OPEN_SPRITE,
  DOOR_SHUT_SPRITE,
  WALL_COLORS,
  WALL_SPRITES,
  crateImage,
  wallImage,
  spriteDataUri,
  spriteRuns,
  BOMB_FUSE_FRAMES,
  BOMB_SPRITE,
  BOOT_COLORS,
  BOOT_ICON_SPRITE,
  BOOT_SPRITE,
  ENEMY_COLORS,
  ENEMY_ICON_COLORS,
  ENEMY_ICON_SPRITE,
  ENEMY_ART,
  ENEMY_IDLE_FRAMES,
  ENEMY_SPRITE,
  GHOST_COLORS,
  GHOST_IDLE_FRAMES,
  IMP_COLORS,
  IMP_IDLE_FRAMES,
  FLOOR_COLORS,
  FLOOR_SPRITES,
  floorImage,
  HEART_COLORS,
  HEART_COLORS_DIM,
  HEART_DROP_SPRITE,
  HEART_SPRITE,
  PICKUP_COLORS,
  PICKUP_SPRITE,
  PLAYER_COLORS,
  PLAYER_IDLE_FRAMES,
  PLAYER_SPRITE,
  SOUND_OFF_COLORS,
  SOUND_OFF_SPRITE,
  STAR_COLORS,
  STAR_ICON_SPRITE,
  STAR_SPRITE,
  TROPHY_COLORS,
  TROPHY_COLORS_LOCKED,
  TROPHY_ICON_SPRITE,
} from "../src/pixelArt";
import { ENEMY_KIND_IDS } from "../src/enemyKinds";

// Every hand-authored sprite must be a well-formed rectangular grid, and every
// glyph it uses must resolve to a real colour -- otherwise it silently renders
// as a transparent hole. This is a cheap, generic safety net for any sprite
// added later, not just the ones listed here.
// Animation frames are each authored by hand and are the likeliest place for a
// stray glyph to slip in, so every frame is checked individually rather than
// just the base sprite -- that is exactly the bug class this suite exists for.
const frames = (
  name: string,
  set: readonly (readonly string[])[],
  palette: Record<string, string>
): [string, readonly string[], Record<string, string>][] =>
  set.map((rows, i) => [`${name}[${i}]`, rows, palette]);

const SPRITES: [string, readonly string[], Record<string, string>][] = [
  ["PLAYER", PLAYER_SPRITE, PLAYER_COLORS],
  ["ENEMY", ENEMY_SPRITE, ENEMY_COLORS],
  ["ENEMY_ICON", ENEMY_ICON_SPRITE, ENEMY_ICON_COLORS],
  ["BOMB", BOMB_SPRITE, BOMB_COLORS],
  ["BOMB_ICON", BOMB_ICON_SPRITE, BOMB_COLORS],
  // the HUD draws a bomb slot in use in the dim palette, so it must cover every glyph too
  ["BOMB_ICON(dim)", BOMB_ICON_SPRITE, BOMB_COLORS_DIM],
  ["PICKUP", PICKUP_SPRITE, PICKUP_COLORS],
  ["DOOR_SHUT", DOOR_SHUT_SPRITE, DOOR_COLORS],
  ["DOOR_OPEN", DOOR_OPEN_SPRITE, DOOR_COLORS],
  ["STAR", STAR_SPRITE, STAR_COLORS],
  ["STAR_ICON", STAR_ICON_SPRITE, STAR_COLORS],
  ["BLAST", BLAST_SPRITE, BLAST_COLORS],
  ["BLAST_ICON", BLAST_ICON_SPRITE, BLAST_COLORS],
  ["BOOT", BOOT_SPRITE, BOOT_COLORS],
  ["BOOT_ICON", BOOT_ICON_SPRITE, BOOT_COLORS],
  ["HEART_DROP", HEART_DROP_SPRITE, HEART_COLORS],
  ["HEART", HEART_SPRITE, HEART_COLORS],
  // a spent life in the HUD is the same heart in the dim palette
  ["HEART(dim)", HEART_SPRITE, HEART_COLORS_DIM],
  ["SOUND_OFF", SOUND_OFF_SPRITE, SOUND_OFF_COLORS],
  ["TROPHY_ICON", TROPHY_ICON_SPRITE, TROPHY_COLORS],
  // a locked achievement is the same cup in the greyed palette
  ["TROPHY_ICON(locked)", TROPHY_ICON_SPRITE, TROPHY_COLORS_LOCKED],
  ...CRATE_SPRITES.map(
    (rows, i): [string, readonly string[], Record<string, string>] => [
      `CRATE[${i}]`,
      rows,
      CRATE_COLORS,
    ]
  ),
  ...WALL_SPRITES.map(
    (rows, i): [string, readonly string[], Record<string, string>] => [
      `WALL[${i}]`,
      rows,
      WALL_COLORS,
    ]
  ),
  // every floor layout against both tones, since either can land on any tile
  ...FLOOR_COLORS.flatMap((palette, t) => frames(`FLOOR(tone ${t})`, FLOOR_SPRITES, palette)),
  ...frames("PLAYER_IDLE", PLAYER_IDLE_FRAMES, PLAYER_COLORS),
  ...frames("ENEMY_IDLE", ENEMY_IDLE_FRAMES, ENEMY_COLORS),
  ...frames("IMP_IDLE", IMP_IDLE_FRAMES, IMP_COLORS),
  ...frames("GHOST_IDLE", GHOST_IDLE_FRAMES, GHOST_COLORS),
  ...frames("BOMB_FUSE", BOMB_FUSE_FRAMES, BOMB_COLORS),
];

describe.each(SPRITES)("%s sprite", (_name, rows, palette) => {
  it("is a rectangular grid (every row the same width)", () => {
    const widths = new Set(rows.map((r) => r.length));
    expect(widths.size).toBe(1);
  });

  it("every non-blank glyph has a defined colour", () => {
    const glyphs = new Set(rows.join("").split("").filter((c) => c !== "."));
    for (const g of glyphs) expect(palette[g]).toBeDefined();
  });

  it("is not entirely blank", () => {
    expect(rows.some((r) => [...r].some((c) => c !== "."))).toBe(true);
  });
});

const isSquare = (rows: readonly string[], n: number) =>
  rows.length === n && rows.every((r) => r.length === n);

// Everything that stands on the board is drawn 1:1 at 32px (see spritePxFor in
// layout.ts), so its art must be exactly 32x32 -- every animation frame too, or
// the sprite strip would step by the wrong width and the animation would slide.
describe.each([
  ["PLAYER_IDLE", PLAYER_IDLE_FRAMES],
  ["ENEMY_IDLE", ENEMY_IDLE_FRAMES],
  ["IMP_IDLE", IMP_IDLE_FRAMES],
  ["GHOST_IDLE", GHOST_IDLE_FRAMES],
  ["BOMB_FUSE", BOMB_FUSE_FRAMES],
  ["PICKUP", [PICKUP_SPRITE]],
  ["DOOR", [DOOR_SHUT_SPRITE, DOOR_OPEN_SPRITE]],
  ["STAR", [STAR_SPRITE]],
  ["BLAST", [BLAST_SPRITE]],
  ["BOOT", [BOOT_SPRITE]],
  ["HEART_DROP", [HEART_DROP_SPRITE]],
] as const)("%s (on the board)", (_name, set) => {
  it("is 32x32 in every frame", () => {
    for (const rows of set) expect(isSquare(rows, 32)).toBe(true);
  });
});

// Icons are drawn 1:1 at 16px -- the HUD and the power-up strip are far too
// small for the 32px art, which would break up shrunk that far.
describe.each([
  ["ENEMY_ICON", ENEMY_ICON_SPRITE],
  ["BOMB_ICON", BOMB_ICON_SPRITE],
  ["STAR_ICON", STAR_ICON_SPRITE],
  ["BLAST_ICON", BLAST_ICON_SPRITE],
  ["BOOT_ICON", BOOT_ICON_SPRITE],
  ["HEART", HEART_SPRITE],
  ["TROPHY_ICON", TROPHY_ICON_SPRITE],
] as const)("%s (icon)", (_name, rows) => {
  it("is 16x16", () => {
    expect(isSquare(rows, 16)).toBe(true);
  });
});

// Tiles are stretched to the tile size, and stay on the coarser 16x16 grid so
// an uneven stretch shows less.
describe.each([
  ...FLOOR_SPRITES.map((rows, i) => [`FLOOR[${i}]`, rows] as const),
  ...WALL_SPRITES.map((rows, i) => [`WALL[${i}]`, rows] as const),
  ...CRATE_SPRITES.map((rows, i) => [`CRATE[${i}]`, rows] as const),
])("%s (tile)", (_name, rows) => {
  it("is 16x16", () => {
    expect(isSquare(rows, 16)).toBe(true);
  });
});

describe("floorImage", () => {
  it("alternates tone like a checkerboard, so the grid still reads at a glance", () => {
    expect(floorImage(0, 0)).not.toBe(floorImage(1, 0));
    expect(floorImage(0, 0)).not.toBe(floorImage(0, 1));
  });

  it("is stable for a given tile", () => {
    expect(floorImage(3, 4)).toBe(floorImage(3, 4));
  });

  it("handles every tile on any board without falling off the list, and uses every layout", () => {
    const seen = new Set<string>();
    for (let y = 0; y < 20; y++) {
      for (let x = 0; x < 20; x++) {
        const img = floorImage(x, y);
        expect(img).toBeTruthy();
        seen.add(img);
      }
    }
    expect(seen.size).toBe(FLOOR_COLORS.length * FLOOR_SPRITES.length);
  });
});

describe("spriteRuns", () => {
  it("merges a row of identical pixels into one rect", () => {
    const runs = spriteRuns(["KKKK"], { K: "#000" });
    expect(runs).toEqual([{ x: 0, y: 0, width: 4, fill: "#000" }]);
  });

  it("breaks a run where the colour changes", () => {
    const runs = spriteRuns(["KKHH"], { K: "#000", H: "#fff" });
    expect(runs).toEqual([
      { x: 0, y: 0, width: 2, fill: "#000" },
      { x: 2, y: 0, width: 2, fill: "#fff" },
    ]);
  });

  it("leaves unmapped glyphs as holes rather than painting them", () => {
    const runs = spriteRuns(["K.K"], { K: "#000" });
    expect(runs).toEqual([
      { x: 0, y: 0, width: 1, fill: "#000" },
      { x: 2, y: 0, width: 1, fill: "#000" },
    ]);
  });

  it("keeps rows apart", () => {
    const runs = spriteRuns(["KK", "KK"], { K: "#000" });
    expect(runs.map((r) => r.y)).toEqual([0, 1]);
  });
});

describe("spriteDataUri", () => {
  const uri = spriteDataUri(["KH"], { K: "#000000", H: "#ffffff" });
  const svg = decodeURIComponent(uri.replace(/^url\("data:image\/svg\+xml,/, "").replace(/"\)$/, ""));

  it("is a css url() holding an svg", () => {
    expect(uri.startsWith('url("data:image/svg+xml,')).toBe(true);
    expect(svg).toContain("<svg");
  });

  it("sizes the viewBox to the art, so it stretches to any tile", () => {
    expect(svg).toContain('viewBox="0 0 2 1"');
  });

  // Without this the art is resampled into a smear whenever the tile size is
  // not a whole multiple of the 16px grid -- which, with tile size driven by
  // the grid the player picked, is most of the time.
  it("asks for hard edges", () => {
    expect(svg).toContain('shape-rendering="crispEdges"');
  });

  it("paints every colour of the art", () => {
    expect(svg).toContain('fill="#000000"');
    expect(svg).toContain('fill="#ffffff"');
  });

  // The art is all hex colours, and a raw "#" in a data URI starts the fragment
  // -- the browser would take everything from the first colour onwards as an
  // anchor and paint an empty tile. It fails silently, so it is pinned here on
  // the encoded string rather than on the decoded one, which cannot see it.
  it("percent-encodes the payload, so a hex colour cannot cut the URI short", () => {
    const payload = uri.slice('url("data:image/svg+xml,'.length, -2);
    expect(payload).not.toContain("#");
    expect(payload).toContain("%23"); // the colours are in there, encoded
    expect(payload).not.toContain("<");
  });
});

describe("wallImage", () => {
  it("gives neighbouring rock different splits, so a run of it is not repeated", () => {
    expect(wallImage(0, 0)).not.toBe(wallImage(1, 0));
  });

  it("is stable for a given tile", () => {
    expect(wallImage(3, 4)).toBe(wallImage(3, 4));
  });

  it("handles every tile on any board without falling off the list", () => {
    for (let y = 0; y < 20; y++) {
      for (let x = 0; x < 20; x++) expect(wallImage(x, y)).toBeTruthy();
    }
  });
});

describe("crateImage", () => {
  it("gives neighbouring crates different builds, so a field is not wallpaper", () => {
    expect(crateImage(0, 0)).not.toBe(crateImage(1, 0));
  });

  it("is stable for a given tile", () => {
    expect(crateImage(3, 4)).toBe(crateImage(3, 4));
  });

  it("handles every tile on any board without falling off the list", () => {
    for (let y = 0; y < 20; y++) {
      for (let x = 0; x < 20; x++) expect(crateImage(x, y)).toBeTruthy();
    }
  });
});

describe("SOUND_OFF_SPRITE (the HUD's mute symbol)", () => {
  it("is square, since sprites are always drawn into a square", () => {
    expect(SOUND_OFF_SPRITE).toHaveLength(SOUND_OFF_SPRITE[0].length);
  });

  it("has its red stroke running corner to corner, straight through the speaker", () => {
    SOUND_OFF_SPRITE.forEach((row, i) => expect(row[i]).toBe("R"));
    // and the stroke is the only red in it
    const reds = SOUND_OFF_SPRITE.join("").split("").filter((c) => c === "R");
    expect(reds).toHaveLength(SOUND_OFF_SPRITE.length);
  });
});

describe("ENEMY_ART", () => {
  it("has art for every enemy type, each with its own frames and its own palette", () => {
    expect(Object.keys(ENEMY_ART).sort()).toEqual([...ENEMY_KIND_IDS].sort());
    const frames = new Set(ENEMY_KIND_IDS.map((k) => ENEMY_ART[k].frames));
    const palettes = new Set(ENEMY_KIND_IDS.map((k) => ENEMY_ART[k].palette));
    expect(frames.size).toBe(ENEMY_KIND_IDS.length);
    expect(palettes.size).toBe(ENEMY_KIND_IDS.length);
  });
});
