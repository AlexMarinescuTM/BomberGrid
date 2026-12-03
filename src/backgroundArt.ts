import { SPLINTER_COLORS } from "./crateBreaks";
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
} from "./pixelArt";

// ---------------------------------------------------------------------------
// The backgrounds' art: each background is a full set of the things that make
// a board look the way it does -- the crate, the rock, the bomb and the player.
// CLASSIC is the game's own art from pixelArt.ts; the other three are below.
//
// They follow the same rules as everything in pixelArt.ts: tiles are 16x16 art
// stretched to the tile, with two builds alternating by tile; the bomb and the
// player are 32x32, shown 1:1. Each material has its own ramp lit from the
// top-left, outlines are a dark shade of the material, and whatever stands on
// the floor has a ground shadow.
//
// The bombs burn down exactly as the classic one does: the fuse and spark
// pixels of BOMB_FUSE_FRAMES, moved down to meet each casing's cap, so the
// casing stays still while the spark rides in. The players idle on the same
// four-beat loop (settle, breathe in, settle, blink); the robot doesn't
// breathe, so its antenna light blinks on instead.
// ---------------------------------------------------------------------------

export type BackgroundArt = {
  /** The breakable crate: 16x16, two builds that alternate across the board. */
  crates: readonly (readonly string[])[];
  crateColors: Record<string, string>;
  /** The solid rock: 16x16, two builds that alternate across the board. */
  rocks: readonly (readonly string[])[];
  rockColors: Record<string, string>;
  /** The fuse burning down: four 32x32 frames, played once over the fuse. */
  bombFrames: readonly (readonly string[])[];
  bombColors: Record<string, string>;
  /** The idle loop: four 32x32 frames, settle, breathe in, settle, blink. */
  playerFrames: readonly (readonly string[])[];
  playerColors: Record<string, string>;
  /**
   * What a breaking crate leaves: the outline round its four shards, the
   * colour of the chunks, and the splinters' colours, light to dark.
   */
  debris: { ink: string; chunk: string; splinters: readonly string[] };
};

export const CLASSIC_ART: BackgroundArt = {
  crates: CRATE_SPRITES,
  crateColors: CRATE_COLORS,
  rocks: WALL_SPRITES,
  rockColors: WALL_COLORS,
  bombFrames: BOMB_FUSE_FRAMES,
  bombColors: BOMB_COLORS,
  playerFrames: PLAYER_IDLE_FRAMES,
  playerColors: PLAYER_COLORS,
  debris: { ink: PAL.brickInk, chunk: PAL.brickMid, splinters: SPLINTER_COLORS },
};

// --- WORKSITE ----------------------------------------------------------------
// A pine box, a granite boulder, a cherry bomb and a builder in a hard hat
// with a headlamp, a hi-vis vest and work gloves.

const WORKSITE_PLAYER = [
  "................................",
  "................................",
  "................................",
  ".............aaaEaK.............",
  "...........aaEEeEeeaK...........",
  "..........aEEEeeEedddK..........",
  ".........aEeEeLLLKdddcK.........",
  ".........aeEeeLXYKddccK.........",
  "........aeeeeeKKKKdcccbK........",
  ".....aeeeeeeeeeeeeddddddddK.....",
  ".....addddddddddccccccccccK.....",
  ".....aKKKKKKKKKKKKKKKKKKKKK.....",
  ".........oqqqqqqqpppppK.........",
  ".........orrWZqrqqqWZpK.........",
  ".........KrqZZrqrqqZZpK.........",
  "..........KqBqqqppppBK..........",
  ".......K...KqqqoopppK...K.......",
  "......fJK.uxKKKKKKKKvK.fjK......",
  ".....fJjjuyxSxxuxwxTwwKjjiK.....",
  ".....fjjiuxxSxxuwwwTwvKjjiK.....",
  ".....fjiiuSSSSSTSSTTTTKiiiK.....",
  ".....KiihKTTTTTTTTTTTTKiihK.....",
  ".....GGGK.KwwwwuvvvvvK.GGGK.....",
  ".....GIHK.kmmmmYYllllK.GIHK.....",
  ".....KKKKkmmljJjjjihjK.KKKK.....",
  ".........kllKJjffjhhiK..........",
  "..........KKKKKKKKKKKK..........",
  ".........knmmlK..knmmlK.........",
  ".........KmlllK..KmlllK.........",
  ".........zKKKKzzzzKKKKz.........",
  ".......zzzzzzzzzzzzzzzzzz.......",
  "........zzzzzzzzzzzzzzzz........",
] as const;

/** Breathing in. */
const WORKSITE_PLAYER_INHALE = [
  "................................",
  "................................",
  ".............aaaEaK.............",
  "...........aaEEeEeeaK...........",
  "..........aEEEeeEedddK..........",
  ".........aEeEeLLLKdddcK.........",
  ".........aeEeeLXYKddccK.........",
  "........aeeeeeKKKKdcccbK........",
  ".....aeeeeeeeeeeeeddddddddK.....",
  ".....addddddddddccccccccccK.....",
  ".....aKKKKKKKKKKKKKKKKKKKKK.....",
  ".........oqqqqqqqpppppK.........",
  ".........orrWZqrqqqWZpK.........",
  ".........KrqZZrqrqqZZpK.........",
  "..........KqBqqqppppBK..........",
  ".......K...KqqqoopppK...K.......",
  "......fJK.uxKKKKKKKKvK.fjK......",
  ".....fJjjuyxSxxuxwxTwwKjjiK.....",
  ".....fjjiuxxSxxuwwwTwvKjjiK.....",
  ".....fjiiuSSSSSTSSTTTTKiiiK.....",
  ".....KiihKTTTTTTTTTTTTKiihK.....",
  ".....GGGK.KwwwwuvvvvvK.GGGK.....",
  ".....GIHK.kmmmmYYllllK.GIHK.....",
  ".....KKKKkmmljJjjjihjK.KKKK.....",
  ".........kllKJjffjhhiK..........",
  ".........kllKJjffjhhiK..........",
  "..........KKKKKKKKKKKK..........",
  ".........knmmlK..knmmlK.........",
  ".........KmlllK..KmlllK.........",
  ".........zKKKKzzzzKKKKz.........",
  ".......zzzzzzzzzzzzzzzzzz.......",
  "........zzzzzzzzzzzzzzzz........",
] as const;

/** Blink. */
const WORKSITE_PLAYER_BLINK = [
  "................................",
  "................................",
  "................................",
  ".............aaaEaK.............",
  "...........aaEEeEeeaK...........",
  "..........aEEEeeEedddK..........",
  ".........aEeEeLLLKdddcK.........",
  ".........aeEeeLXYKddccK.........",
  "........aeeeeeKKKKdcccbK........",
  ".....aeeeeeeeeeeeeddddddddK.....",
  ".....addddddddddccccccccccK.....",
  ".....aKKKKKKKKKKKKKKKKKKKKK.....",
  ".........oqqqqqqqpppppK.........",
  ".........orrrrqrqqqqqpK.........",
  ".........KrqZZrqrqqZZpK.........",
  "..........KqBqqqppppBK..........",
  ".......K...KqqqoopppK...K.......",
  "......fJK.uxKKKKKKKKvK.fjK......",
  ".....fJjjuyxSxxuxwxTwwKjjiK.....",
  ".....fjjiuxxSxxuwwwTwvKjjiK.....",
  ".....fjiiuSSSSSTSSTTTTKiiiK.....",
  ".....KiihKTTTTTTTTTTTTKiihK.....",
  ".....GGGK.KwwwwuvvvvvK.GGGK.....",
  ".....GIHK.kmmmmYYllllK.GIHK.....",
  ".....KKKKkmmljJjjjihjK.KKKK.....",
  ".........kllKJjffjhhiK..........",
  "..........KKKKKKKKKKKK..........",
  ".........knmmlK..knmmlK.........",
  ".........KmlllK..KmlllK.........",
  ".........zKKKKzzzzKKKKz.........",
  ".......zzzzzzzzzzzzzzzzzz.......",
  "........zzzzzzzzzzzzzzzz........",
] as const;

export const WORKSITE_ART: BackgroundArt = {
  crates: [
    [
      "KKKKKKKKKKKKKKKK",
      "KHHHHHHHHHHHHHhK",
      "KHnhhhhMMhhhhnLK",
      "KHhDDDDDDDDDDMLK",
      "KHhDhhhhDhhhhMLK",
      "KHhDMggMDMMMMMLK",
      "KHMDMMMMDMggMMLK",
      "KHMDLLLLDLLLLMLK",
      "KHnDDDDDDDDDDnLK",
      "KHhDhhDhhhhhhMLK",
      "KHhDMMDMMgDgMLLK",
      "KHhDggDMMMgMMLLK",
      "KHhDLLDLLLLLLMLK",
      "KHnhhhhhhMMhhnLK",
      "KhLLLDLLLLLDLLLK",
      "KKKKKKKKKKKKKKKK",
    ],
    [
      "KKKKKKKKKKKKKKKK",
      "KHHHHHHHHHHHHHhK",
      "KHnhhhMMhhhhhnLK",
      "KHhDDDDDDDDDDMLK",
      "KHhDhhhhhhDhhMLK",
      "KHhDMMMMMMDMMMLK",
      "KHMDMggMMMDMMMLK",
      "KHMDLLLLLLDLLMLK",
      "KHnDDDDDDDDDDnLK",
      "KHhDhhhhDhhhhMLK",
      "KHhDMMMMDMMMMLLK",
      "KHhDMMgMDMMggLLK",
      "KHhDLLLLDLLLLMLK",
      "KHnhhhhhhhhMMnLK",
      "KhLLDLLLLLLDLLLK",
      "KKKKKKKKKKKKKKKK",
    ],
  ],
  crateColors: {
    K: "#3a2410", // outline
    H: "#fff0c2", // pine: highlight
    h: "#f5cf7a", // pine: light
    M: "#dba552", // pine
    L: "#a8732f", // pine: shadow
    D: "#6e4518", // pine: deepest shade, the seams
    n: "#4a3020", // nail heads
    g: "#c08840", // knots
  },
  rocks: [
    [
      "...kkkkkkkkkK...",
      "..keededeedddK..",
      ".keeedeedddddcK.",
      "keeeWeeeddddcdcK",
      "keeeeecedaddddcK",
      "keeededWddadcbcK",
      "keededdddcadcccK",
      "kedecdedddcadcbK",
      "keeeeeeedccccbbK",
      "kccbdcbcbcccWbbK",
      "kedddceccccacbbK",
      "kdcWaccbccbbbbaK",
      "KccaccbccWbbbaaK",
      ".KdcdccccbbbaaK.",
      "..KbbbcbbbaaaK..",
      "...KKKKKKKKKK...",
    ],
    [
      "...kkkkkkkkkK...",
      "..keeeedeeddcK..",
      ".keeWeeeeddddcK.",
      "keeeeedeeddcdccK",
      "kedeeeeddaddcccK",
      "keeedeedddcdcbcK",
      "keedeeeddcdcccbK",
      "kedccdeWdcdccbbK",
      "kedeedcdcccacbbK",
      "kdeeceeedddddcbK",
      "kdccbbbbbbbbaabK",
      "kcdcWcccbcbbbbaK",
      "KccacccbcbbbWaaK",
      ".KdcccbcbbbbaaK.",
      "..KbcbbbbbaaaK..",
      "...KKKKKKKKKK...",
    ],
  ],
  rockColors: {
    K: "#121218", // outline on the shadow side
    k: "#26262f", // outline on the lit side
    a: "#34343e", // deepest shade: pits
    b: "#4e4e5a", // shadow
    c: "#70707c", // granite
    d: "#9a9aa6", // light
    e: "#cacad4", // highlight
    W: "#e6e6ee", // quartz
  },
  bombFrames: [
    [
      "................................",
      "...................S..S..Y......",
      ".....................SYS........",
      "....................SYXYS.......",
      "..................gf.SYS........",
      ".................f....S...S.....",
      "................g...............",
      ".............uuufuu.............",
      "............uppnonou............",
      "............uppnonou............",
      "............kuuuuuu.............",
      "..........kkeeeedddkK...........",
      ".........keWWeededdddK..........",
      "........keWeeededdddccK.........",
      ".......keWeeededdddcdccK........",
      "......keeWeededdddddccccK.......",
      "......keeeededdddddccccbK.......",
      "......kedededdddddccccbbK.......",
      "......kdeddddddddccccbcbK.......",
      ".....KddddddddddccccccbbaK......",
      "......kddddddcdccccccbbbK.......",
      "......kdddddcdccccccbbbqK.......",
      "......kcdcdcdccccbcbbbaqK.......",
      "......KdcdccccccbcbbbaaqK.......",
      ".......KcccccccbcbbbaaqK........",
      "........KcccbcbbbbbaaqK.........",
      ".........KcbbbbbbaaqqK..........",
      "..........KKbbbaqqqKK...........",
      ".......zzzzzKKKKKKKzzzzz........",
      "......zzzzzzzzzzzzzzzzzzz.......",
      ".......zzzzzzzzzzzzzzzzz........",
      "...............z................",
    ],
    [
      "................................",
      "................................",
      ".................S..S..Y........",
      "...................SYS..........",
      "..................SYXYS.........",
      ".................f.SYS..........",
      "................g...S...S.......",
      ".............uuufuu.............",
      "............uppnonou............",
      "............uppnonou............",
      "............kuuuuuu.............",
      "..........kkeeeedddkK...........",
      ".........keWWeededdddK..........",
      "........keWeeededdddccK.........",
      ".......keWeeededdddcdccK........",
      "......keeWeededdddddccccK.......",
      "......keeeededdddddccccbK.......",
      "......kedededdddddccccbbK.......",
      "......kdeddddddddccccbcbK.......",
      ".....KddddddddddccccccbbaK......",
      "......kddddddcdccccccbbbK.......",
      "......kdddddcdccccccbbbqK.......",
      "......kcdcdcdccccbcbbbaqK.......",
      "......KdcdccccccbcbbbaaqK.......",
      ".......KcccccccbcbbbaaqK........",
      "........KcccbcbbbbbaaqK.........",
      ".........KcbbbbbbaaqqK..........",
      "..........KKbbbaqqqKK...........",
      ".......zzzzzKKKKKKKzzzzz........",
      "......zzzzzzzzzzzzzzzzzzz.......",
      ".......zzzzzzzzzzzzzzzzz........",
      "...............z................",
    ],
    [
      "................................",
      "................................",
      "................................",
      "................................",
      ".................S..............",
      "................SYS.............",
      "...............SYXYS............",
      ".............uuuSYS.............",
      "............uppnoSou............",
      "............uppnonou............",
      "............kuuuuuu.............",
      "..........kkeeeedddkK...........",
      ".........keWWeededdddK..........",
      "........keWeeededdddccK.........",
      ".......keWeeededdddcdccK........",
      "......keeWeededdddddccccK.......",
      "......keeeededdddddccccbK.......",
      "......kedededdddddccccbbK.......",
      "......kdeddddddddccccbcbK.......",
      ".....KddddddddddccccccbbaK......",
      "......kddddddcdccccccbbbK.......",
      "......kdddddcdccccccbbbqK.......",
      "......kcdcdcdccccbcbbbaqK.......",
      "......KdcdccccccbcbbbaaqK.......",
      ".......KcccccccbcbbbaaqK........",
      "........KcccbcbbbbbaaqK.........",
      ".........KcbbbbbbaaqqK..........",
      "..........KKbbbaqqqKK...........",
      ".......zzzzzKKKKKKKzzzzz........",
      "......zzzzzzzzzzzzzzzzzzz.......",
      ".......zzzzzzzzzzzzzzzzz........",
      "...............z................",
    ],
    [
      "................................",
      "................................",
      "................................",
      "................................",
      ".............R..S..R............",
      "..............SSYSS.............",
      "..............SYXYS.............",
      ".............SYXXXYS............",
      "............upSYXYSu............",
      "............upSSYSSu............",
      "............kRuuSuuR............",
      "..........kkeeeedddkK...........",
      ".........keWWeededdddK..........",
      "........keWeeededdddccK.........",
      ".......keWeeededdddcdccK........",
      "......keeWeededdddddccccK.......",
      "......keeeededdddddccccbK.......",
      "......kedededdddddccccbbK.......",
      "......kdeddddddddccccbcbK.......",
      ".....KddddddddddccccccbbaK......",
      "......kddddddcdccccccbbbK.......",
      "......kdddddcdccccccbbbqK.......",
      "......kcdcdcdccccbcbbbaqK.......",
      "......KdcdccccccbcbbbaaqK.......",
      ".......KcccccccbcbbbaaqK........",
      "........KcccbcbbbbbaaqK.........",
      ".........KcbbbbbbaaqqK..........",
      "..........KKbbbaqqqKK...........",
      ".......zzzzzKKKKKKKzzzzz........",
      "......zzzzzzzzzzzzzzzzzzz.......",
      ".......zzzzzzzzzzzzzzzzz........",
      "...............z................",
    ],
  ],
  bombColors: {
    K: "#140306", // outline on the shadow side
    k: "#33070d", // outline on the lit side
    a: "#4a0c14", // casing: deepest shade
    b: "#7a1422", // casing: shadow
    c: "#b3202f", // casing
    d: "#e4424f", // casing: light
    e: "#ff8f92", // casing: highlight
    W: "#ffffff", // glint
    u: "#232634", // cap outline
    n: "#575f74", // cap: shadow
    o: "#98a1b6", // cap
    p: "#dfe4ee", // cap: light
    z: "#191a2c", // ground shadow
    f: "#8a6a3a", // fuse cord
    g: "#4f3a1c", // fuse cord, shaded side
    q: "#a8344f", // light bounced up off the floor
    S: PAL.fire2, // spark: edge
    Y: PAL.fire1, // spark
    X: PAL.fire0, // spark: white-hot core
    R: PAL.fire3, // the flare's rays
  },
  playerFrames: [WORKSITE_PLAYER, WORKSITE_PLAYER_INHALE, WORKSITE_PLAYER, WORKSITE_PLAYER_BLINK],
  playerColors: {
    K: "#170d08", // outline
    z: "#191a2c", // ground shadow
    a: "#6b4300", // hat: outline
    b: "#a86b00", // hat: shadow
    c: "#e09a12", // hat
    d: "#ffc73a", // hat: light
    e: "#ffe68a", // hat: highlight
    E: "#fff6cf", // hat: shine
    o: "#6b3a24", // face: outline
    p: "#b0674a", // face: shadow
    q: "#dc9068", // face
    r: "#f6b892", // face: light
    u: "#5a2306", // vest: outline
    v: "#a8420e", // vest: shadow
    w: "#e2661c", // vest
    x: "#ff8f3a", // vest: light
    y: "#ffc28a", // vest: highlight
    S: "#eef1f6", // reflective stripes
    T: "#a9b1bf", // reflective stripes, in shadow
    f: "#161c2c", // sleeves and trousers: outline
    h: "#2a3550", // sleeves and trousers: deepest shade
    i: "#3f5076", // sleeves and trousers: shadow
    j: "#61779f", // sleeves and trousers
    J: "#98abd0", // sleeves and trousers: light
    k: "#2a1608", // boots and belt: outline
    l: "#4f2c12", // boots and belt: shadow
    m: "#7a4520", // boots and belt
    n: "#a3652f", // boots and belt: light
    Z: "#141020", // eyes
    W: "#ffffff", // the glint in each eye
    G: "#7a5428", // gloves: shadow
    H: "#b8864a", // gloves
    I: "#e6bc7a", // gloves: light
    L: "#5a6276", // headlamp
    X: "#fff6d6", // headlamp: glass
    Y: "#ffd23d", // headlamp's glow, and the buckle
    B: "#f0907a", // cheeks
  },
  debris: { ink: "#3a2410", chunk: "#dba552", splinters: ["#fff0c2", "#f5cf7a", "#dba552"] },
};

// --- WAREHOUSE ---------------------------------------------------------------
// A taped cardboard box (FRAGILE, with a barcode), a riveted steel plate,
// a bundle of dynamite and a little robot whose antenna light blinks.

const WAREHOUSE_PLAYER = [
  "...............rrK..............",
  "...............RrK..............",
  "................h...............",
  "...............mhK..............",
  "...........aaaaaaaaaK...........",
  ".........aaEeEeeeededaK.........",
  "........aEEeEeeeededdddK........",
  "........aEeEeeeededdddcK........",
  "......faEeffffffffffffcbKK......",
  ".....fmaefhhjiggggjiggfbKlK.....",
  ".....flmefggiiggggiiggfblkK.....",
  ".....KKkdfggffggggffghfbKK......",
  "........adffffffffffffbK........",
  "........KdcdcghghghbbbbK........",
  ".........KKcccbbbbbbbKK.........",
  "...........KKKKKKKKKK...........",
  "..............mllh..............",
  "...........aaaaaaaaaK...........",
  ".......K..aeEeeeeddddK..K.......",
  "......aeKabeffffffffcaKaeK......",
  "......aeKaeefyygiigfccKaeK......",
  "......fhKadefiiihhhfcbKfhK......",
  "......KeKaddfrgygigfbbKKeK......",
  ".......K.addffffffffbbK.K.......",
  "......llKKdbccccbbbbabKllK......",
  "......K.K.KccbbbbbbbbK.K.K......",
  "..........fKKKKKKKKKKK..........",
  ".........fmllkK..fmllkK.........",
  ".........KlflfK..KlflfK.........",
  ".........zKKKKzzzzKKKKz.........",
  ".......zzzzzzzzzzzzzzzzzz.......",
  "........zzzzzzzzzzzzzzzz........",
] as const;

/** Breathing in -- or, for the robot, its antenna light coming on. */
const WAREHOUSE_PLAYER_LIT = [
  "..............rRRK..............",
  "..............rERK..............",
  "................h...............",
  "...............mhK..............",
  "...........aaaaaaaaaK...........",
  ".........aaEeEeeeededaK.........",
  "........aEEeEeeeededdddK........",
  "........aEeEeeeededdddcK........",
  "......faEeffffffffffffcbKK......",
  ".....fmaefhhjiggggjiggfbKlK.....",
  ".....flmefggiiggggiiggfblkK.....",
  ".....KKkdfggffggggffghfbKK......",
  "........adffffffffffffbK........",
  "........KdcdcghghghbbbbK........",
  ".........KKcccbbbbbbbKK.........",
  "...........KKKKKKKKKK...........",
  "..............mllh..............",
  "...........aaaaaaaaaK...........",
  ".......K..aeEeeeeddddK..K.......",
  "......aeKabeffffffffcaKaeK......",
  "......aeKaeefyygiigfccKaeK......",
  "......fhKadefiiihhhfcbKfhK......",
  "......KeKaddfrgygigfbbKKeK......",
  ".......K.addffffffffbbK.K.......",
  "......llKKdbccccbbbbabKllK......",
  "......K.K.KccbbbbbbbbK.K.K......",
  "..........fKKKKKKKKKKK..........",
  ".........fmllkK..fmllkK.........",
  ".........KlflfK..KlflfK.........",
  ".........zKKKKzzzzKKKKz.........",
  ".......zzzzzzzzzzzzzzzzzz.......",
  "........zzzzzzzzzzzzzzzz........",
] as const;

/** Blink. */
const WAREHOUSE_PLAYER_BLINK = [
  "...............rrK..............",
  "...............RrK..............",
  "................h...............",
  "...............mhK..............",
  "...........aaaaaaaaaK...........",
  ".........aaEeEeeeededaK.........",
  "........aEEeEeeeededdddK........",
  "........aEeEeeeededdddcK........",
  "......faEeffffffffffffcbKK......",
  ".....fmaefhhggggggggggfbKlK.....",
  ".....flmefggiiggggiiggfblkK.....",
  ".....KKkdfggffggggffghfbKK......",
  "........adffffffffffffbK........",
  "........KdcdcghghghbbbbK........",
  ".........KKcccbbbbbbbKK.........",
  "...........KKKKKKKKKK...........",
  "..............mllh..............",
  "...........aaaaaaaaaK...........",
  ".......K..aeEeeeeddddK..K.......",
  "......aeKabeffffffffcaKaeK......",
  "......aeKaeefyygiigfccKaeK......",
  "......fhKadefiiihhhfcbKfhK......",
  "......KeKaddfrgygigfbbKKeK......",
  ".......K.addffffffffbbK.K.......",
  "......llKKdbccccbbbbabKllK......",
  "......K.K.KccbbbbbbbbK.K.K......",
  "..........fKKKKKKKKKKK..........",
  ".........fmllkK..fmllkK.........",
  ".........KlflfK..KlflfK.........",
  ".........zKKKKzzzzKKKKz.........",
  ".......zzzzzzzzzzzzzzzzzz.......",
  "........zzzzzzzzzzzzzzzz........",
] as const;

export const WAREHOUSE_ART: BackgroundArt = {
  crates: [
    [
      "KKKKKKKKKKKKKKKK",
      "KHHHHHTVtUHHHHhK",
      "KHhhhhTVtUhhhhLK",
      "KHhDMDTttULMMMLK",
      "KHhDDDTttUhLMMLK",
      "KHhMDMTttUMhLMLK",
      "KHhDDDTttUMMMMLK",
      "KHhMMMTttUMMMMLK",
      "KHhMMMTttUMMMMLK",
      "KHhMMMTttUSSSsLK",
      "KHhMMMTTUUDSDsLK",
      "KHhMMMTttUDSDsLK",
      "KHhMMMTttUssssLK",
      "KhLLLLTttULLLLLK",
      "KDLDLDUUUULDLDLK",
      "KKKKKKKKKKKKKKKK",
    ],
    [
      "KKKKKKKKKKKKKKKK",
      "KHHHHHTVtUHHHHhK",
      "KHhhhhTVtUhhhhLK",
      "KHhMMMTttUMMMMLK",
      "KHhLMMTttUDMDMLK",
      "KHhhLMTttUDDDMLK",
      "KHhMhLTttUMDMMLK",
      "KHhMMMTttUDDDMLK",
      "KHhMMMTttUMMMMLK",
      "KHSSSsTttUMMMMLK",
      "KHDSDsTTUUMMMMLK",
      "KHDSDsTttUMMMMLK",
      "KHssssTttUMMMMLK",
      "KhLLLLTttULLLLLK",
      "KDLDLDUUUULDLDLK",
      "KKKKKKKKKKKKKKKK",
    ],
  ],
  crateColors: {
    K: "#3d2812", // outline
    H: "#fbe6b8", // cardboard: highlight
    h: "#ecc98a", // cardboard: light
    M: "#d4a868", // cardboard
    L: "#a87d44", // cardboard: shadow
    D: "#7d5a2e", // cardboard: deepest shade, the printing
    T: "#f0c06c", // tape: lit
    t: "#c8903e", // tape
    U: "#94632a", // tape: shadow
    S: "#fffaf0", // label
    s: "#d9d0bd", // label: shadow
    V: "#ffe9b0", // tape: shine
  },
  rocks: [
    [
      ".kkkkkkkkkkkkkK.",
      "keeeeeeeeeeeeeaK",
      "kedddddddddddcaK",
      "kedccccccccccbaK",
      "kedcEdcdccEdcbaK",
      "kedcdaccdcdacbaK",
      "kedccccccccccbaK",
      "kedaaaaaaaaaabaK",
      "kedddddddddddbaK",
      "kedccccccccccbaK",
      "kedcEdccccEdcbaK",
      "kedcdacdccdacbaK",
      "kedcccccdcccRbaK",
      "kecbbbbbbbbbQbaK",
      "KaaaaaaaaaaaaaaK",
      ".KKKKKKKKKKKKKK.",
    ],
    [
      ".kkkkkkkkkkkkkK.",
      "keeeeeeeeeeeeeaK",
      "kedddddddddddcaK",
      "kedccccadccccbaK",
      "kedcEdcadcEdcbaK",
      "kedcdacadcdacbaK",
      "kedccccadccccbaK",
      "kedcdccadccccbaK",
      "kedccdcadcdccbaK",
      "kedccccadccdcbaK",
      "kedcEdcadcEdcbaK",
      "kedcdacadcdacbaK",
      "kedRcccadccccbaK",
      "kecQbbbabbbbbbaK",
      "KaaaaaaaaaaaaaaK",
      ".KKKKKKKKKKKKKK.",
    ],
  ],
  rockColors: {
    K: "#0b161b", // outline on the shadow side
    k: "#16262d", // outline on the lit side
    a: "#1f3038", // deepest shade: the seam
    b: "#2f4955", // shadow
    c: "#456a78", // steel
    d: "#6b97a6", // light
    e: "#a9d0dc", // highlight
    E: "#e2f6fb", // rivet glint
    R: "#7a5a3a", // rust
    Q: "#5a4430", // rust, in shadow
  },
  bombFrames: [
    [
      "................................",
      "................................",
      "................................",
      "......................S.........",
      ".....................SYS........",
      "....................SYXYS.......",
      "..................gf.SYS........",
      ".................f....S.........",
      "................g...............",
      ".............kkkfkK.............",
      ".............kttKTK.............",
      ".......kkkkkKkTddcKkkkkkK.......",
      ".......kttTTKkdedbKkttTTK.......",
      ".......kTddcKkdedbKkTddcK.......",
      ".......kdedbKkdedbKkdedbK.......",
      ".......kdedbKkdedbKkdedbK.......",
      ".......kdedbKkdedbKkdedbK.......",
      ".......kdedbKkdedbKkdedbK.......",
      ".......kdedbKkdedbKkdedbK.......",
      "......mmmmmmmmmmmmmmmmmmmK......",
      "......mNNMMNmMMMMMMNmMMMMK......",
      "......mMMMMMmMMMMMMMmMMMMK......",
      "......KKKKKKKKKKKKKKKKKKKK......",
      ".......kdedbKkdedbKkdedbK.......",
      ".......ktttTKktttTKktttTK.......",
      ".......ktbbTKktbbTKktbbTK.......",
      ".......kTTTTKkTTTTKkTTTTK.......",
      ".......kdedbKkdedbKkdedbK.......",
      "......zKKKKKKKKKKKKKKKKKK.......",
      ".....zzzzzzzzzzzzzzzzzzzzz......",
      ".......zzzzzzzzzzzzzzzzz........",
      "................................",
    ],
    [
      "................................",
      "................................",
      "................................",
      "................................",
      "....................S...........",
      "...................SYS..........",
      "..................SYXYS.........",
      ".................f.SYS..........",
      "................g...S...........",
      ".............kkkfkK.............",
      ".............kttKTK.............",
      ".......kkkkkKkTddcKkkkkkK.......",
      ".......kttTTKkdedbKkttTTK.......",
      ".......kTddcKkdedbKkTddcK.......",
      ".......kdedbKkdedbKkdedbK.......",
      ".......kdedbKkdedbKkdedbK.......",
      ".......kdedbKkdedbKkdedbK.......",
      ".......kdedbKkdedbKkdedbK.......",
      ".......kdedbKkdedbKkdedbK.......",
      "......mmmmmmmmmmmmmmmmmmmK......",
      "......mNNMMNmMMMMMMNmMMMMK......",
      "......mMMMMMmMMMMMMMmMMMMK......",
      "......KKKKKKKKKKKKKKKKKKKK......",
      ".......kdedbKkdedbKkdedbK.......",
      ".......ktttTKktttTKktttTK.......",
      ".......ktbbTKktbbTKktbbTK.......",
      ".......kTTTTKkTTTTKkTTTTK.......",
      ".......kdedbKkdedbKkdedbK.......",
      "......zKKKKKKKKKKKKKKKKKK.......",
      ".....zzzzzzzzzzzzzzzzzzzzz......",
      ".......zzzzzzzzzzzzzzzzz........",
      "................................",
    ],
    [
      "................................",
      "................................",
      "................................",
      "................................",
      "................................",
      "................................",
      ".................S..............",
      "................SYS.............",
      "...............SYXYS............",
      ".............kkkSYS.............",
      ".............kttKSK.............",
      ".......kkkkkKkTddcKkkkkkK.......",
      ".......kttTTKkdedbKkttTTK.......",
      ".......kTddcKkdedbKkTddcK.......",
      ".......kdedbKkdedbKkdedbK.......",
      ".......kdedbKkdedbKkdedbK.......",
      ".......kdedbKkdedbKkdedbK.......",
      ".......kdedbKkdedbKkdedbK.......",
      ".......kdedbKkdedbKkdedbK.......",
      "......mmmmmmmmmmmmmmmmmmmK......",
      "......mNNMMNmMMMMMMNmMMMMK......",
      "......mMMMMMmMMMMMMMmMMMMK......",
      "......KKKKKKKKKKKKKKKKKKKK......",
      ".......kdedbKkdedbKkdedbK.......",
      ".......ktttTKktttTKktttTK.......",
      ".......ktbbTKktbbTKktbbTK.......",
      ".......kTTTTKkTTTTKkTTTTK.......",
      ".......kdedbKkdedbKkdedbK.......",
      "......zKKKKKKKKKKKKKKKKKK.......",
      ".....zzzzzzzzzzzzzzzzzzzzz......",
      ".......zzzzzzzzzzzzzzzzz........",
      "................................",
    ],
    [
      "................................",
      "................................",
      "................................",
      "................................",
      "................................",
      "................................",
      ".............R..S..R............",
      "..............SSYSS.............",
      "..............SYXYS.............",
      ".............SYXXXYS............",
      ".............kSYXYS.............",
      ".......kkkkkKkSSYSSkkkkkK.......",
      ".......kttTTKRdeSbKRttTTK.......",
      ".......kTddcKkdedbKkTddcK.......",
      ".......kdedbKkdedbKkdedbK.......",
      ".......kdedbKkdedbKkdedbK.......",
      ".......kdedbKkdedbKkdedbK.......",
      ".......kdedbKkdedbKkdedbK.......",
      ".......kdedbKkdedbKkdedbK.......",
      "......mmmmmmmmmmmmmmmmmmmK......",
      "......mNNMMNmMMMMMMNmMMMMK......",
      "......mMMMMMmMMMMMMMmMMMMK......",
      "......KKKKKKKKKKKKKKKKKKKK......",
      ".......kdedbKkdedbKkdedbK.......",
      ".......ktttTKktttTKktttTK.......",
      ".......ktbbTKktbbTKktbbTK.......",
      ".......kTTTTKkTTTTKkTTTTK.......",
      ".......kdedbKkdedbKkdedbK.......",
      "......zKKKKKKKKKKKKKKKKKK.......",
      ".....zzzzzzzzzzzzzzzzzzzzz......",
      ".......zzzzzzzzzzzzzzzzz........",
      "................................",
    ],
  ],
  bombColors: {
    K: "#140306", // outline on the shadow side
    k: "#3a0a10", // outline on the lit side
    b: "#851a26", // sticks: shadow
    c: "#bf2c3c", // sticks
    d: "#ec5a62", // sticks: light
    e: "#ffa3a0", // sticks: highlight
    t: "#f1dfb6", // labels
    T: "#bfa271", // labels: shadow
    m: "#15151f", // strap: outline
    M: "#2e2e40", // strap
    N: "#55556e", // strap: light
    z: "#191a2c", // ground shadow
    f: "#8a6a3a", // fuse cord
    g: "#4f3a1c", // fuse cord, shaded side
    S: PAL.fire2, // spark: edge
    Y: PAL.fire1, // spark
    X: PAL.fire0, // spark: white-hot core
    R: PAL.fire3, // the flare's rays
  },
  playerFrames: [WAREHOUSE_PLAYER, WAREHOUSE_PLAYER_LIT, WAREHOUSE_PLAYER, WAREHOUSE_PLAYER_BLINK],
  playerColors: {
    K: "#0b0f1c", // outline
    z: "#191a2c", // ground shadow
    a: "#3a4256", // body: outline
    b: "#5d6780", // body: shadow
    c: "#8d97ae", // body
    d: "#c2cadb", // body: light
    e: "#e8edf6", // body: highlight
    E: "#ffffff", // body: shine
    f: "#0f1424", // visor and screen: outline
    g: "#1f2840", // visor and screen
    h: "#34405f", // visor and screen: light
    i: "#2fb8f0", // eyes and display
    j: "#c8f4ff", // eyes: light
    r: "#e8455a", // antenna light and a button
    R: "#ffb3bb", // antenna light, lit
    y: "#ffd23d", // a button
    k: "#1d2233", // joints: outline
    l: "#3a4258", // joints: shadow
    m: "#566079", // joints
  },
  debris: { ink: "#3d2812", chunk: "#d4a868", splinters: ["#fbe6b8", "#ecc98a", "#c8903e"] },
};

// --- RUINS -------------------------------------------------------------------
// A wall of clay bricks, a mossy stone with flowers in the moss, a spiked
// mine with a warning light, and a hooded scout with glowing eyes.

const RUINS_PLAYER = [
  "................................",
  "................aaK.............",
  "...............aEK..............",
  "............aaaEdeaK............",
  "..........aaEEEedeedaK..........",
  ".........aEEEEeedededdK.........",
  ".........aEeEeeeddeddcK.........",
  "........aEeEeeeededdddcK........",
  "........aeEeeaaaaaaddccK........",
  ".......aeeeeaffffffaccbbK.......",
  ".......aeeeffffffffffbbbK.......",
  ".......KdedffffffffffbbbK.......",
  "........addfOYyOfOYyObbK........",
  "........KddfOyyOfOyyObbK........",
  ".........adffffffffffbK.........",
  ".........KcccffffffbbbK.........",
  "..........KKbccYGccbKK..........",
  ".........aeEKKKGHKKKddK.........",
  ".........ammeeeeedddddK.........",
  "........aellmmeeddddddcK........",
  ".....kkKaeeellmmbddcdccKkkK.....",
  ".....krKmmmmmmllGmmmmmmmkrK.....",
  ".....KKKlllllllGklllllllKKK.....",
  ".......adddcddddbckmmmmkK.......",
  "......acdddcdcdcbckllGlkbK......",
  "......adccdbcdcccbkkkkkkbK......",
  ".....KKKKKKKKKKKKKKKKKKKKKK.....",
  "..........npppK..npppK..........",
  "..........KoooK..KoooK..........",
  ".........zzKKKzzzzKKKzz.........",
  ".......zzzzzzzzzzzzzzzzzz.......",
  "........zzzzzzzzzzzzzzzz........",
] as const;

/** Breathing in. */
const RUINS_PLAYER_INHALE = [
  "................aaK.............",
  "...............aEK..............",
  "............aaaEdeaK............",
  "..........aaEEEedeedaK..........",
  ".........aEEEEeedededdK.........",
  ".........aEeEeeeddeddcK.........",
  "........aEeEeeeededdddcK........",
  "........aeEeeaaaaaaddccK........",
  ".......aeeeeaffffffaccbbK.......",
  ".......aeeeffffffffffbbbK.......",
  ".......KdedffffffffffbbbK.......",
  "........addfOYyOfOYyObbK........",
  "........KddfOyyOfOyyObbK........",
  ".........adffffffffffbK.........",
  ".........KcccffffffbbbK.........",
  "..........KKbccYGccbKK..........",
  ".........aeEKKKGHKKKddK.........",
  ".........ammeeeeedddddK.........",
  "........aellmmeeddddddcK........",
  ".....kkKaeeellmmbddcdccKkkK.....",
  ".....krKmmmmmmllGmmmmmmmkrK.....",
  ".....KKKlllllllGklllllllKKK.....",
  ".......adddcddddbckmmmmkK.......",
  ".......adddcddddbckmmmmkK.......",
  "......acdddcdcdcbckllGlkbK......",
  "......adccdbcdcccbkkkkkkbK......",
  ".....KKKKKKKKKKKKKKKKKKKKKK.....",
  "..........npppK..npppK..........",
  "..........KoooK..KoooK..........",
  ".........zzKKKzzzzKKKzz.........",
  ".......zzzzzzzzzzzzzzzzzz.......",
  "........zzzzzzzzzzzzzzzz........",
] as const;

/** Blink. */
const RUINS_PLAYER_BLINK = [
  "................................",
  "................aaK.............",
  "...............aEK..............",
  "............aaaEdeaK............",
  "..........aaEEEedeedaK..........",
  ".........aEEEEeedededdK.........",
  ".........aEeEeeeddeddcK.........",
  "........aEeEeeeededdddcK........",
  "........aeEeeaaaaaaddccK........",
  ".......aeeeeaffffffaccbbK.......",
  ".......aeeeffffffffffbbbK.......",
  ".......KdedffffffffffbbbK.......",
  "........addffffffffffbbK........",
  "........KddfOyyOfOyyObbK........",
  ".........adffffffffffbK.........",
  ".........KcccffffffbbbK.........",
  "..........KKbccYGccbKK..........",
  ".........aeEKKKGHKKKddK.........",
  ".........ammeeeeedddddK.........",
  "........aellmmeeddddddcK........",
  ".....kkKaeeellmmbddcdccKkkK.....",
  ".....krKmmmmmmllGmmmmmmmkrK.....",
  ".....KKKlllllllGklllllllKKK.....",
  ".......adddcddddbckmmmmkK.......",
  "......acdddcdcdcbckllGlkbK......",
  "......adccdbcdcccbkkkkkkbK......",
  ".....KKKKKKKKKKKKKKKKKKKKKK.....",
  "..........npppK..npppK..........",
  "..........KoooK..KoooK..........",
  ".........zzKKKzzzzKKKzz.........",
  ".......zzzzzzzzzzzzzzzzzz.......",
  "........zzzzzzzzzzzzzzzz........",
] as const;

export const RUINS_ART: BackgroundArt = {
  crates: [
    [
      "KKKKKKKKKKKKKKKK",
      "KHhhhhhDhMMMMMDK",
      "KhMMMMLDMLLLLLNK",
      "KLLLLLLDNNNNNNNK",
      "KDDEDDDDDDDDDDDK",
      "KHHHDHhNhhhDhMDK",
      "KHhMDhMMNMLDMLNK",
      "KMMMDLLLNLLDNNNK",
      "KDDDDDDDDDEDDDDK",
      "KhMMMMMDHhhhhhhK",
      "KMLLLLNDhMMMMMLK",
      "KDNNNNNDLLLLLLLK",
      "KDDDDEDDDDDDDEDK",
      "KHhhDHHHHHHDHhhK",
      "KhMLDHhhDhMDhMLK",
      "KKKKKKKKKKKKKKKK",
    ],
    [
      "KKKKKKKKKKKKKKKK",
      "KDHHDHhhhhhDhMMK",
      "KHhMDhMMMMLDMLNK",
      "KMMMDLLLLLLDNNNK",
      "KDDDDDEDDDDDEDDK",
      "KHhhhhDDhMMMMMMK",
      "KhMMMMLDMLLLLLNK",
      "KLLLLLLDNNNNNNNK",
      "KDEDDDDDDDDDDDDK",
      "KHhhDHHHHHHNHhDK",
      "KhMLDHhhhhNDhMLK",
      "KLLLDMMMMMMNLLLK",
      "KDDDDDDDDEDDDDDK",
      "KhMMMMMDHhhhhhhK",
      "KMLLLLNDhMMMMMDK",
      "KKKKKKKKKKKKKKKK",
    ],
  ],
  crateColors: {
    K: "#2a0f08", // outline
    D: "#4d2414", // mortar
    E: "#74402a", // grit in the mortar
    N: "#7a3016", // brick: deepest shade, cracks
    L: "#97401f", // brick: shadow
    M: "#cf5e33", // brick
    h: "#f08454", // brick: light
    H: "#ffb48a", // brick: highlight
  },
  rocks: [
    [
      "..MMMMMMMMMMMM..",
      ".MonpoooooFoooM.",
      "MoooFoonopooonoM",
      "MonoMMnononMMonM",
      "MnnMccMnnnMccMMK",
      "MmMccdcMmMcadbaK",
      "MmMccbccMdcadbaK",
      "MmMcccccdcdadbaK",
      "MMdcdcccccdadbaK",
      "MedmnoaaaaaaabaK",
      "kedddddddddddbaK",
      "kedcccbcadcbbbaK",
      "kedcccccadcccbaK",
      "KbbbbbbbbbbbbbaK",
      ".KaaaaaaaaaaaaK.",
      "..KKKKKKKKKKKK..",
    ],
    [
      "..MMMMMMMMMMMM..",
      ".MooponooooFooM.",
      "MonoooFonooopnoM",
      "MnoMMonooMMnoonM",
      "MnMccMMMMccMMMMK",
      "MmMccadccdcccbaK",
      "MmMcdadccccdcbaK",
      "MMdccadcdcccdbaK",
      "kedcdadcccdccbaK",
      "kedaaaaaamnoabaK",
      "kedddddddddddbaK",
      "kedcadcccbccbbaK",
      "kedcadcccccdcbaK",
      "KbbbbbbbbbbbbbaK",
      ".KaaaaaaaaaaaaK.",
      "..KKKKKKKKKKKK..",
    ],
  ],
  rockColors: {
    K: "#101215", // outline on the shadow side
    k: "#1d2125", // outline on the lit side
    a: "#2a2e33", // deepest shade: the joints
    b: "#41474f", // shadow
    c: "#5d646e", // stone
    d: "#828a95", // light
    e: "#b2bac4", // highlight
    M: "#0f2a12", // moss: outline
    m: "#1f4a22", // moss: deepest shade
    n: "#2f7a34", // moss: shadow
    o: "#4fae4a", // moss
    p: "#8ee07a", // moss: light
    F: "#ffe066", // flowers
  },
  bombFrames: [
    [
      "................................",
      "................................",
      "................................",
      "......................S.........",
      ".....................SYS........",
      "....................SYXYS.......",
      "..................gf.SYS........",
      ".................f....S.........",
      "................g...............",
      "..............uufu..............",
      ".............upooou.............",
      ".......uuK...kuuuu...uuK........",
      ".......uooKkkeededkKuooK........",
      ".......KonkedeeeddcdKooK........",
      "........KkeWdeedddcccKK.........",
      "........keedeedddddcccK.........",
      "........keedededdddbccK.........",
      ".....uKkdeddddddddcbccbKuK......",
      "....upokedecdddddccbcbbKpoK.....",
      "....uookdddcdddOOccbbbbKooK.....",
      "....KonkdddddcOLrKcbbbbKonK.....",
      ".....KKKdeeeeeOrrKecceqKKK......",
      "........kabaaaaKKaaaaqK.........",
      "........KcccccccbbbbaqK.........",
      "........uKcccbcbbbaaqKK.........",
      ".......upoKcbbbbbaqqKpoK........",
      ".......uooKKKbaaqqKKKooK........",
      ".......KKK...KKKKK...KKK........",
      "........zzzzzzzzzzzzzzz.........",
      "......zzzzzzzzzzzzzzzzzzz.......",
      ".......zzzzzzzzzzzzzzzzz........",
      "................................",
    ],
    [
      "................................",
      "................................",
      "................................",
      "................................",
      "....................S...........",
      "...................SYS..........",
      "..................SYXYS.........",
      ".................f.SYS..........",
      "................g...S...........",
      "..............uufu..............",
      ".............upooou.............",
      ".......uuK...kuuuu...uuK........",
      ".......uooKkkeededkKuooK........",
      ".......KonkedeeeddcdKooK........",
      "........KkeWdeedddcccKK.........",
      "........keedeedddddcccK.........",
      "........keedededdddbccK.........",
      ".....uKkdeddddddddcbccbKuK......",
      "....upokedecdddddccbcbbKpoK.....",
      "....uookdddcdddOOccbbbbKooK.....",
      "....KonkdddddcOLrKcbbbbKonK.....",
      ".....KKKdeeeeeOrrKecceqKKK......",
      "........kabaaaaKKaaaaqK.........",
      "........KcccccccbbbbaqK.........",
      "........uKcccbcbbbaaqKK.........",
      ".......upoKcbbbbbaqqKpoK........",
      ".......uooKKKbaaqqKKKooK........",
      ".......KKK...KKKKK...KKK........",
      "........zzzzzzzzzzzzzzz.........",
      "......zzzzzzzzzzzzzzzzzzz.......",
      ".......zzzzzzzzzzzzzzzzz........",
      "................................",
    ],
    [
      "................................",
      "................................",
      "................................",
      "................................",
      "................................",
      "................................",
      ".................S..............",
      "................SYS.............",
      "...............SYXYS............",
      "..............uuSYS.............",
      ".............upooSu.............",
      ".......uuK...kuuuu...uuK........",
      ".......uooKkkeededkKuooK........",
      ".......KonkedeeeddcdKooK........",
      "........KkeWdeedddcccKK.........",
      "........keedeedddddcccK.........",
      "........keedededdddbccK.........",
      ".....uKkdeddddddddcbccbKuK......",
      "....upokedecdddddccbcbbKpoK.....",
      "....uookdddcdddOOccbbbbKooK.....",
      "....KonkdddddcOLrKcbbbbKonK.....",
      ".....KKKdeeeeeOrrKecceqKKK......",
      "........kabaaaaKKaaaaqK.........",
      "........KcccccccbbbbaqK.........",
      "........uKcccbcbbbaaqKK.........",
      ".......upoKcbbbbbaqqKpoK........",
      ".......uooKKKbaaqqKKKooK........",
      ".......KKK...KKKKK...KKK........",
      "........zzzzzzzzzzzzzzz.........",
      "......zzzzzzzzzzzzzzzzzzz.......",
      ".......zzzzzzzzzzzzzzzzz........",
      "................................",
    ],
    [
      "................................",
      "................................",
      "................................",
      "................................",
      "................................",
      "................................",
      ".............R..S..R............",
      "..............SSYSS.............",
      "..............SYXYS.............",
      ".............SYXXXYS............",
      ".............uSYXYS.............",
      ".......uuK...kSSYSS..uuK........",
      ".......uooKkkRedSdkRuooK........",
      ".......KonkedeeeddcdKooK........",
      "........KkeWdeedddcccKK.........",
      "........keedeedddddcccK.........",
      "........keedededdddbccK.........",
      ".....uKkdeddddddddcbccbKuK......",
      "....upokedecdddddccbcbbKpoK.....",
      "....uookdddcdddOOccbbbbKooK.....",
      "....KonkdddddcOLrKcbbbbKonK.....",
      ".....KKKdeeeeeOrrKecceqKKK......",
      "........kabaaaaKKaaaaqK.........",
      "........KcccccccbbbbaqK.........",
      "........uKcccbcbbbaaqKK.........",
      ".......upoKcbbbbbaqqKpoK........",
      ".......uooKKKbaaqqKKKooK........",
      ".......KKK...KKKKK...KKK........",
      "........zzzzzzzzzzzzzzz.........",
      "......zzzzzzzzzzzzzzzzzzz.......",
      ".......zzzzzzzzzzzzzzzzz........",
      "................................",
    ],
  ],
  bombColors: {
    K: "#0b0e06", // outline on the shadow side
    k: "#1b2110", // outline on the lit side
    a: "#232a14", // casing: deepest shade
    b: "#3b4721", // casing: shadow
    c: "#5a6b31", // casing
    d: "#86994a", // casing: light
    e: "#c1d184", // casing: highlight
    W: "#ffffff", // glint
    u: "#232634", // spikes: outline
    n: "#575f74", // spikes: shadow
    o: "#98a1b6", // spikes
    p: "#dfe4ee", // spikes: light
    r: "#e8455a", // warning light
    z: "#191a2c", // ground shadow
    f: "#8a6a3a", // fuse cord
    g: "#4f3a1c", // fuse cord, shaded side
    q: "#6f8a56", // light bounced up off the floor
    O: "#9a6a3a", // warning light: glow
    L: "#ffb3bb", // warning light: glint
    S: PAL.fire2, // spark: edge
    Y: PAL.fire1, // spark
    X: PAL.fire0, // spark: white-hot core
    R: PAL.fire3, // the flare's rays
  },
  playerFrames: [RUINS_PLAYER, RUINS_PLAYER_INHALE, RUINS_PLAYER, RUINS_PLAYER_BLINK],
  playerColors: {
    K: "#08100a", // outline
    z: "#191a2c", // ground shadow
    a: "#123a1e", // cloak: outline
    b: "#1f5a2c", // cloak: deepest shade
    c: "#2f8a3e", // cloak: shadow
    d: "#4cb85a", // cloak
    e: "#86e08a", // cloak: light
    E: "#c4f7b8", // cloak: highlight
    f: "#070c08", // the dark under the hood
    y: "#ffe066", // eyes
    Y: "#fffbe0", // eyes: light
    k: "#2e1c0e", // strap and satchel: outline
    l: "#5e3a1c", // strap and satchel: shadow
    m: "#8f5c2c", // strap and satchel
    G: "#ffd23d", // clasp and buckles
    n: "#24160c", // boots: outline
    o: "#432a18", // boots: shadow
    p: "#68452c", // boots
    r: "#8f6440", // hands
    H: "#b8860b", // clasp: shadow
    O: "#3d3a1c", // the glow round the eyes
  },
  debris: { ink: "#2a0f08", chunk: "#cf5e33", splinters: ["#ffb48a", "#f08454", "#97401f"] },
};
