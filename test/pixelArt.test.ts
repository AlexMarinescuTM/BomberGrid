import { describe, expect, it } from "vitest";
import {
  BLAST_ICON_COLORS,
  BLAST_ICON_SPRITE,
  BOMB_COLORS,
  CRATE_COLORS,
  CRATE_SPRITES,
  WALL_COLORS,
  WALL_SPRITES,
  crateImage,
  wallImage,
  spriteDataUri,
  spriteRuns,
  BOMB_FUSE_FRAMES,
  BOMB_SPRITE,
  BOOT_COLORS,
  BOOT_SPRITE,
  ENEMY_COLORS,
  ENEMY_IDLE_FRAMES,
  ENEMY_SPRITE,
  HEART_COLORS,
  HEART_SPRITE,
  PICKUP_COLORS,
  PICKUP_SPRITE,
  PLAYER_COLORS,
  PLAYER_IDLE_FRAMES,
  PLAYER_SPRITE,
  SOUND_OFF_COLORS,
  SOUND_OFF_SPRITE,
  STAR_COLORS,
  STAR_SPRITE,
} from "../src/pixelArt";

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
  ["BOMB", BOMB_SPRITE, BOMB_COLORS],
  ["PICKUP", PICKUP_SPRITE, PICKUP_COLORS],
  ["STAR", STAR_SPRITE, STAR_COLORS],
  ["BLAST_ICON", BLAST_ICON_SPRITE, BLAST_ICON_COLORS],
  ["BOOT", BOOT_SPRITE, BOOT_COLORS],
  ["HEART", HEART_SPRITE, HEART_COLORS],
  ["SOUND_OFF", SOUND_OFF_SPRITE, SOUND_OFF_COLORS],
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
  ...frames("PLAYER_IDLE", PLAYER_IDLE_FRAMES, PLAYER_COLORS),
  ...frames("ENEMY_IDLE", ENEMY_IDLE_FRAMES, ENEMY_COLORS),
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

describe("BOOT_SPRITE (kick power-up icon)", () => {
  it("is a 16x16 grid, matching the other power-up icons", () => {
    expect(BOOT_SPRITE).toHaveLength(16);
    expect(BOOT_SPRITE.every((r) => r.length === 16)).toBe(true);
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
