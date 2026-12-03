import { describe, expect, it } from "vitest";
import {
  BACKGROUNDS,
  BACKGROUND_IDS,
  BEATEN_BOARDS_STORAGE_KEY,
  DEFAULT_BACKGROUND,
  NO_BEATEN_BOARDS,
  backgroundProgress,
  isBackgroundUnlocked,
  isSameBeatenBoards,
  loadBeatenBoards,
  recordDifficultyBeaten,
  saveBeatenBoards,
  tileImage,
} from "../src/backgrounds";
import type { BackgroundId, BeatenBoards } from "../src/backgrounds";
import { CLASSIC_ART } from "../src/backgroundArt";
import { DIFFICULTY_IDS, GRID_SIZE_IDS } from "../src/gameSettings";
import type { DifficultyId } from "../src/gameSettings";
import {
  BOMB_COLORS,
  BOMB_FUSE_FRAMES,
  CRATE_COLORS,
  CRATE_SPRITES,
  PAL,
  PLAYER_COLORS,
  PLAYER_IDLE_FRAMES,
  WALL_COLORS,
  WALL_SPRITES,
  spriteDataUri,
} from "../src/pixelArt";
import { SPLINTER_COLORS } from "../src/crateBreaks";

/** A save with `difficulty` beaten on every grid size, and nothing else. */
const beatenEverywhere = (...difficulties: DifficultyId[]): BeatenBoards => ({
  ...NO_BEATEN_BOARDS,
  ...Object.fromEntries(difficulties.map((d) => [d, GRID_SIZE_IDS])),
});

const unlocked = (beaten: BeatenBoards) => BACKGROUND_IDS.filter((id) => isBackgroundUnlocked(beaten, id));

describe("the backgrounds", () => {
  it("are CLASSIC, WORKSITE, WAREHOUSE and RUINS, in that order", () => {
    expect(BACKGROUND_IDS.map((id) => BACKGROUNDS[id].label)).toEqual(["CLASSIC", "WORKSITE", "WAREHOUSE", "RUINS"]);
    for (const id of BACKGROUND_IDS) expect(BACKGROUNDS[id].id).toBe(id);
  });

  it("start on CLASSIC, the game's own look", () => {
    expect(DEFAULT_BACKGROUND).toBe("classic");
    expect(BACKGROUNDS.classic.art).toBe(CLASSIC_ART);
  });

  // The owner's rule: easy unlocks the first, medium (normal) the second, hard the third.
  it("are unlocked by EASY, NORMAL and HARD in turn; CLASSIC needs nothing", () => {
    expect(BACKGROUND_IDS.map((id) => BACKGROUNDS[id].unlockedBy)).toEqual([null, "easy", "normal", "hard"]);
  });
});

describe("unlocking a background", () => {
  it("only CLASSIC can be picked before anything is beaten", () => {
    expect(unlocked(NO_BEATEN_BOARDS)).toEqual(["classic"]);
  });

  // "Beating every difficulty means that you need to beat on all grid sizes."
  it("beating a difficulty on two grid sizes of three isn't enough", () => {
    let beaten = recordDifficultyBeaten(NO_BEATEN_BOARDS, "easy", "small");
    beaten = recordDifficultyBeaten(beaten, "easy", "large");
    expect(isBackgroundUnlocked(beaten, "worksite")).toBe(false);
  });

  it("beating EASY on every grid size unlocks WORKSITE, and only WORKSITE", () => {
    let beaten = NO_BEATEN_BOARDS;
    for (const size of GRID_SIZE_IDS) beaten = recordDifficultyBeaten(beaten, "easy", size);
    expect(unlocked(beaten)).toEqual(["classic", "worksite"]);
  });

  it("NORMAL unlocks WAREHOUSE and HARD unlocks RUINS", () => {
    expect(unlocked(beatenEverywhere("normal"))).toEqual(["classic", "warehouse"]);
    expect(unlocked(beatenEverywhere("hard"))).toEqual(["classic", "ruins"]);
    expect(unlocked(beatenEverywhere("easy", "normal", "hard"))).toEqual([...BACKGROUND_IDS]);
  });

  it("each grid size has to be beaten on the background's own difficulty", () => {
    // every grid size beaten, but spread over the other difficulties
    const beaten: BeatenBoards = { easy: ["small"], normal: ["medium"], hard: ["large"] };
    expect(unlocked(beaten)).toEqual(["classic"]);
  });
});

describe("backgroundProgress", () => {
  it("counts the grid sizes the background's difficulty has been beaten on, out of all of them", () => {
    const beaten: BeatenBoards = { easy: ["small", "large"], normal: [], hard: ["medium"] };
    expect(backgroundProgress(beaten, "worksite")).toEqual({ have: 2, need: GRID_SIZE_IDS.length });
    expect(backgroundProgress(beaten, "warehouse")).toEqual({ have: 0, need: 3 });
    expect(backgroundProgress(beaten, "ruins")).toEqual({ have: 1, need: 3 });
  });

  it("has nothing to count for CLASSIC", () => {
    expect(backgroundProgress(beatenEverywhere("easy"), "classic")).toBeNull();
  });
});

describe("recordDifficultyBeaten", () => {
  it("adds the grid size to that difficulty, and touches no other", () => {
    const beaten = recordDifficultyBeaten(NO_BEATEN_BOARDS, "normal", "medium");
    expect(beaten).toEqual({ easy: [], normal: ["medium"], hard: [] });
  });

  it("hands back the same object when the board was already beaten, so nothing is saved again", () => {
    const once = recordDifficultyBeaten(NO_BEATEN_BOARDS, "hard", "small");
    expect(recordDifficultyBeaten(once, "hard", "small")).toBe(once);
  });

  it("keeps the grid sizes in their usual order, whatever order they were beaten in", () => {
    let beaten = recordDifficultyBeaten(NO_BEATEN_BOARDS, "easy", "large");
    beaten = recordDifficultyBeaten(beaten, "easy", "small");
    beaten = recordDifficultyBeaten(beaten, "easy", "medium");
    expect(beaten.easy).toEqual(["small", "medium", "large"]);
  });

  it("never changes the save it was handed", () => {
    const before = recordDifficultyBeaten(NO_BEATEN_BOARDS, "easy", "small");
    recordDifficultyBeaten(before, "easy", "medium");
    expect(before.easy).toEqual(["small"]);
    expect(NO_BEATEN_BOARDS).toEqual({ easy: [], normal: [], hard: [] });
  });
});

describe("isSameBeatenBoards", () => {
  it("is true for the same boards in fresh objects, false for any difference", () => {
    expect(isSameBeatenBoards(beatenEverywhere("easy"), beatenEverywhere("easy"))).toBe(true);
    expect(isSameBeatenBoards(beatenEverywhere("easy"), beatenEverywhere("normal"))).toBe(false);
    expect(isSameBeatenBoards({ ...NO_BEATEN_BOARDS, hard: ["small"] }, { ...NO_BEATEN_BOARDS, hard: ["large"] })).toBe(false);
    expect(isSameBeatenBoards(NO_BEATEN_BOARDS, { ...NO_BEATEN_BOARDS, easy: ["small"] })).toBe(false);
  });
});

describe("saving and loading the beaten boards", () => {
  /** A stand-in for localStorage, as far as the save uses it. */
  const memoryStorage = (initial: Record<string, string> = {}) => {
    const items = new Map(Object.entries(initial));
    return {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
    };
  };
  const holding = (raw: string) => memoryStorage({ [BEATEN_BOARDS_STORAGE_KEY]: raw });

  it("round-trips", () => {
    const storage = memoryStorage();
    const beaten: BeatenBoards = { easy: GRID_SIZE_IDS, normal: ["medium"], hard: [] };
    saveBeatenBoards(beaten, storage);
    expect(loadBeatenBoards(storage)).toEqual(beaten);
  });

  it("is none when nothing was ever saved, or there is no storage", () => {
    expect(loadBeatenBoards(memoryStorage())).toEqual(NO_BEATEN_BOARDS);
    expect(loadBeatenBoards(null)).toEqual(NO_BEATEN_BOARDS);
  });

  it("is none when the save is corrupt, rather than stopping the game", () => {
    for (const raw of ["{not json", "null", "42", '"easy"']) {
      expect(loadBeatenBoards(holding(raw))).toEqual(NO_BEATEN_BOARDS);
    }
  });

  it("keeps only real grid sizes, once each and in order", () => {
    const raw = JSON.stringify({ easy: ["large", "huge", "small", "small", 3], normal: "medium", hard: null });
    expect(loadBeatenBoards(holding(raw))).toEqual({ easy: ["small", "large"], normal: [], hard: [] });
  });

  it("copes with storage that refuses access", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(loadBeatenBoards(blocked)).toEqual(NO_BEATEN_BOARDS);
    expect(() => saveBeatenBoards(beatenEverywhere("easy"), blocked)).not.toThrow();
  });

  it("lives under its own key, apart from the progress and the achievements", () => {
    expect(BEATEN_BOARDS_STORAGE_KEY).toBe("bomber-grid:beaten-boards");
  });
});

describe("tileImage", () => {
  const images = BACKGROUNDS.worksite.crateImages;

  it("gives neighbouring tiles different builds, so a field is not wallpaper", () => {
    expect(tileImage(images, 0, 0)).not.toBe(tileImage(images, 1, 0));
    expect(tileImage(images, 0, 0)).not.toBe(tileImage(images, 0, 1));
  });

  it("is stable for a given tile", () => {
    expect(tileImage(images, 3, 4)).toBe(tileImage(images, 3, 4));
  });

  it("handles every tile on any board without falling off the list", () => {
    for (let y = 0; y < 20; y++) {
      for (let x = 0; x < 20; x++) expect(images).toContain(tileImage(images, x, y));
    }
  });

  // CLASSIC must look exactly as the board always did before there were backgrounds
  it("lays CLASSIC's builds out as the board always has", () => {
    const crates = CRATE_SPRITES.map((rows) => spriteDataUri(rows, CRATE_COLORS));
    const rocks = WALL_SPRITES.map((rows) => spriteDataUri(rows, WALL_COLORS));
    for (const [x, y] of [[0, 0], [1, 0], [0, 1], [5, 3], [8, 7]]) {
      expect(tileImage(BACKGROUNDS.classic.crateImages, x, y)).toBe(crates[(x + 3 * y) % 2]);
      expect(tileImage(BACKGROUNDS.classic.rockImages, x, y)).toBe(rocks[(x + 3 * y) % 2]);
    }
  });
});

// ---------------------------------------------------------------------------
// The art itself. A stray glyph renders as a hole, a ragged row skews the
// sprite, and a frame out of step makes the casing or the body jump, so every
// background's art is held to the same rules as the classic art.
// ---------------------------------------------------------------------------

const FUSE_GLYPHS = new Set(["f", "g", "S", "Y", "X", "R"]);

const isGrid = (rows: readonly string[], size: number) =>
  rows.length === size && rows.every((r) => r.length === size);

const missingColours = (rows: readonly string[], palette: Record<string, string>) =>
  [...new Set(rows.join("").replace(/\./g, ""))].filter((g) => !palette[g]);

describe.each(BACKGROUND_IDS)("the %s art", (id: BackgroundId) => {
  const { art, crateImages, rockImages } = BACKGROUNDS[id];

  it("has two 16x16 builds of the crate and of the rock, each its own drawing", () => {
    for (const builds of [art.crates, art.rocks]) {
      expect(builds).toHaveLength(2);
      for (const rows of builds) expect(isGrid(rows, 16)).toBe(true);
      expect(builds[0].join()).not.toBe(builds[1].join());
    }
    expect(crateImages).toHaveLength(2);
    expect(rockImages).toHaveLength(2);
  });

  it("has four 32x32 frames of the bomb and of the player", () => {
    for (const frames of [art.bombFrames, art.playerFrames]) {
      expect(frames).toHaveLength(4);
      for (const rows of frames) expect(isGrid(rows, 32)).toBe(true);
    }
  });

  it("has a colour for every glyph it uses", () => {
    for (const rows of art.crates) expect(missingColours(rows, art.crateColors)).toEqual([]);
    for (const rows of art.rocks) expect(missingColours(rows, art.rockColors)).toEqual([]);
    for (const rows of art.bombFrames) expect(missingColours(rows, art.bombColors)).toEqual([]);
    for (const rows of art.playerFrames) expect(missingColours(rows, art.playerColors)).toEqual([]);
  });

  // lockedPalette (the greyed preview on the BACKGROUNDS screen) reads #rrggbb
  it("writes every colour as #rrggbb", () => {
    const palettes = [art.crateColors, art.rockColors, art.bombColors, art.playerColors];
    for (const colour of palettes.flatMap((p) => Object.values(p))) expect(colour).toMatch(/^#[0-9a-f]{6}$/i);
    for (const colour of [art.debris.ink, art.debris.chunk, ...art.debris.splinters]) {
      expect(colour).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it("keeps the casing still while the fuse burns: only fuse and spark pixels change", () => {
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        const casing = new Set(art.bombFrames.map((rows) => rows[y][x]).filter((g) => !FUSE_GLYPHS.has(g)));
        expect(casing.size, `pixel ${x},${y}`).toBeLessThanOrEqual(1);
      }
  });

  it("burns the fuse down: the spark's core gets no further from the cap, frame by frame", () => {
    const sparkTop = art.bombFrames.map((rows) => rows.findIndex((r) => r.includes("X")));
    expect(sparkTop.every((y) => y >= 0)).toBe(true);
    for (let i = 1; i < sparkTop.length; i++) expect(sparkTop[i]).toBeGreaterThanOrEqual(sparkTop[i - 1]);
    expect(sparkTop[3]).toBeGreaterThan(sparkTop[0]);
  });

  it("sparks in the fire's own colours, like the classic bomb", () => {
    expect([art.bombColors.S, art.bombColors.Y, art.bombColors.X, art.bombColors.R]).toEqual([
      PAL.fire2,
      PAL.fire1,
      PAL.fire0,
      PAL.fire3,
    ]);
  });

  it("idles on the classic beat: settle, a change, settle, another change", () => {
    const [settle, second, settleAgain, fourth] = art.playerFrames.map((rows) => rows.join("\n"));
    expect(settleAgain).toBe(settle);
    expect(second).not.toBe(settle);
    expect(fourth).not.toBe(settle);
    expect(fourth).not.toBe(second);
  });

  it("stands the bomb and the player on a ground shadow", () => {
    for (const frames of [art.bombFrames, art.playerFrames]) {
      expect(frames[0].slice(26).join("")).toMatch(/z/);
    }
  });

  it("breaks crates into three splinter colours, one for each of the classic wood's", () => {
    expect(art.debris.splinters).toHaveLength(SPLINTER_COLORS.length);
  });
});

describe("CLASSIC", () => {
  it("is the game's original art, untouched", () => {
    expect(CLASSIC_ART.crates).toBe(CRATE_SPRITES);
    expect(CLASSIC_ART.rocks).toBe(WALL_SPRITES);
    expect(CLASSIC_ART.bombFrames).toBe(BOMB_FUSE_FRAMES);
    expect(CLASSIC_ART.bombColors).toBe(BOMB_COLORS);
    expect(CLASSIC_ART.playerFrames).toBe(PLAYER_IDLE_FRAMES);
    expect(CLASSIC_ART.playerColors).toBe(PLAYER_COLORS);
    expect(CLASSIC_ART.debris).toEqual({ ink: PAL.brickInk, chunk: PAL.brickMid, splinters: SPLINTER_COLORS });
  });
});

describe("every background looks its own", () => {
  it("no two share a crate, a rock, a bomb or a player", () => {
    const art = BACKGROUND_IDS.map((id) => BACKGROUNDS[id].art);
    for (const pick of [
      (a: (typeof art)[number]) => a.crates[0].join(),
      (a: (typeof art)[number]) => a.rocks[0].join(),
      (a: (typeof art)[number]) => a.bombFrames[0].join(),
      (a: (typeof art)[number]) => a.playerFrames[0].join(),
    ]) {
      expect(new Set(art.map(pick)).size).toBe(BACKGROUND_IDS.length);
    }
  });

  it("no two break into the same coloured debris", () => {
    const debris = BACKGROUND_IDS.map((id) => JSON.stringify(BACKGROUNDS[id].art.debris));
    expect(new Set(debris).size).toBe(BACKGROUND_IDS.length);
  });
});

describe("DIFFICULTY_IDS and the backgrounds", () => {
  it("every difficulty unlocks exactly one background", () => {
    for (const d of DIFFICULTY_IDS) {
      expect(BACKGROUND_IDS.filter((id) => BACKGROUNDS[id].unlockedBy === d)).toHaveLength(1);
    }
  });
});
