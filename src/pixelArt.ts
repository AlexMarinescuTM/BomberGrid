import type { CSSProperties } from "react";
import type { AchievementId } from "./achievements";
import type { EnemyKind } from "./enemyKinds";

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

  /** Behind the board's tiles -- the darker of the two floor tones. */
  floorB: "#292942",

  // The crate's outline and its main wood tones. Kept here rather than only in
  // CRATE_COLORS because the crate's debris and its broken shards use them too.
  brickHi: "#f4ad62",
  brickMid: "#ad5f24",
  brickLo: "#7d4015",
  brickInk: "#2b1306",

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

/**
 * One tile of blast: a hard-banded fireball, concentric rings with no soft
 * falloff anywhere. The game's explosions use it.
 */
export const BLAST_FILL = `radial-gradient(circle, ${PAL.fire0} 0 20%, ${PAL.fire1} 20% 42%, ${PAL.fire2} 42% 64%, ${PAL.fire3} 64% 84%, transparent 84%)`;

// --- sprites ---------------------------------------------------------------

// The player and the enemies are drawn on a 32x32 grid -- twice the detail
// of the tiles -- and shown at 32px on every grid size, so each art pixel is
// exactly one screen pixel (see spritePxFor in layout.ts). So are the bombs,
// pickups and power-up drops further down.
//
// The 16-bit look comes from how they are shaded, not just the extra pixels:
// every material has its own 4-5 tone ramp lit from the top-left, outlines
// are a dark shade of the material rather than flat black (darkest on the
// shadow side), a part tucked under another (the body under the head) picks
// up a cast shadow, the light-to-mid transition is dithered, and a ground
// shadow sits them on the floor. Keep to those rules when editing them.

export const PLAYER_SPRITE = [
  "................................",
  "................................",
  "............qqqqqqqq............",
  "..........qqBlBllllbKq..........",
  ".........qlBBBllllbbbdK.........",
  "........qBBBBBBllllbbddK........",
  ".......qlBBBllllllbbbddnK.......",
  ".......qBBBlqqqqqqqqbddnK.......",
  "......qllllqWWWWwwwwqddnnK......",
  "......qllqqWWWWwwwwwsqqnnK......",
  "......qlqWWWWKwwwwWKssgqnK......",
  "......qbWWWwKKwwwsKKsgggnK......",
  "......qqwwwwKKwwssKKggggqK......",
  "......oswwwwwwwssssggggggK......",
  ".......KswswssssssggggggK.......",
  "........KssssssggggggggK........",
  ".........KggggggggggggK.........",
  "..........KoooggggoooK..........",
  ".........qlnnnoooonnndK.........",
  ".......oolBBBlnnnnbbbdnKo.......",
  "......oWWllBllllbbbbddnWwK......",
  ".....oWWWwllllllbbbddnWWwsK.....",
  ".....oWWwsglllbbbbdddWWWwsK.....",
  ".....owwsgoblbbbbdddnowwsgK.....",
  ".....ossgonbbbbyyddnnnogggK.....",
  "......KKKqqqqqqyyqqqqqqKKK......",
  ".........KqdddddnnnnnqK.........",
  "........KPpqqnnnnnnqqppK........",
  "........KPPppqqnnqqppppK........",
  "........KPPppppKKppppppK........",
  ".......zzKKppKKzzKKppKKzz.......",
  "..........zKKzzzzzzKKz..........",
] as const;

export const PLAYER_COLORS: Record<string, string> = {
  K: "#0b0f22", // outline on the shadow side, pupils
  q: "#0f2752", // suit and cap outline on the lit side, the belt, the cap's brim
  n: "#1b4887", // suit: deepest shade
  d: "#2766b0", // suit: shadow
  b: "#3189d4", // suit
  l: "#5fb6f1", // suit: light
  B: "#b0e4ff", // suit: highlight
  o: "#2a3258", // head and gloves: outline on the lit side
  g: "#7f8bb2", // head and gloves: deepest shade
  s: "#b7c0dc", // head and gloves: shadow
  w: "#e7ecf7", // head and gloves
  W: "#ffffff", // head and gloves: light, and the glint in each eye
  p: "#2a2156", // boots: shadow
  P: "#4b3f98", // boots
  y: "#ffd23d", // belt buckle
  z: "#191a2c", // ground shadow
};

/** Breathing in: head and hands a pixel higher, the suit stretching to match. */
const PLAYER_INHALE = [
  "................................",
  "............qqqqqqqq............",
  "..........qqlBllllbbKq..........",
  ".........qBBBBBllllbbdK.........",
  "........qBBBBBllllbbbbdK........",
  ".......qBBBBBlllllbbbddnK.......",
  ".......qlBlBqqqqqqqqbddnK.......",
  "......qlllBqWWWWWwwwqddnnK......",
  "......qllqqWWWWWwwwwsqqnnK......",
  "......qlqWWWWKWwwwWKssgqnK......",
  "......qbwWwWKKwwwwKKsgggnK......",
  "......qqwwwwKKwwwsKKggggqK......",
  "......oswwwwwwssssgggggggK......",
  ".......KsswswssssgggggggK.......",
  "........KsssssssgggggggK........",
  ".........KggsgggggggggK.........",
  "..........KoooggggoooK..........",
  ".........qBnnnoooonnndK.........",
  ".......ooqBBBBnnnnbbddKoo.......",
  "......oWWlBBBllllbbbddnWwK......",
  ".....oWWWwllllllbbbbddWWwsK.....",
  ".....oWWwsgllllbbbbddWWWwsK.....",
  ".....owwsgolblbbbbddnowwsgK.....",
  ".....ossgonbbbbyyddnnnogggK.....",
  "......KKKqqqqqqyyqqqqqqKKK......",
  "........qdbdbddddnnnnnnK........",
  ".........KqdddnnnnnnnqK.........",
  "........KPpqqnnnnnnqqppK........",
  "........KPPppqqnnqqppppK........",
  "........KPPppppKKppppppK........",
  ".......zzKKppKKzzKKppKKzz.......",
  "..........zKKzzzzzzKKz..........",
] as const;

/** Blink: the eyes close to a line. */
const PLAYER_BLINK = [
  "................................",
  "................................",
  "............qqqqqqqq............",
  "..........qqBlBllllbKq..........",
  ".........qlBBBllllbbbdK.........",
  "........qBBBBBBllllbbddK........",
  ".......qlBBBllllllbbbddnK.......",
  ".......qBBBlqqqqqqqqbddnK.......",
  "......qllllqWWWWwwwwqddnnK......",
  "......qllqqWWWWwwwwwsqqnnK......",
  "......qlqWWWWWwwwwssssgqnK......",
  "......qbWWWwWwwwwssssgggnK......",
  "......qqwwwwKKwwssKKggggqK......",
  "......oswwwwwwwssssggggggK......",
  ".......KswswssssssggggggK.......",
  "........KssssssggggggggK........",
  ".........KggggggggggggK.........",
  "..........KoooggggoooK..........",
  ".........qlnnnoooonnndK.........",
  ".......oolBBBlnnnnbbbdnKo.......",
  "......oWWllBllllbbbbddnWwK......",
  ".....oWWWwllllllbbbddnWWwsK.....",
  ".....oWWwsglllbbbbdddWWWwsK.....",
  ".....owwsgoblbbbbdddnowwsgK.....",
  ".....ossgonbbbbyyddnnnogggK.....",
  "......KKKqqqqqqyyqqqqqqKKK......",
  ".........KqdddddnnnnnqK.........",
  "........KPpqqnnnnnnqqppK........",
  "........KPPppqqnnqqppppK........",
  "........KPPppppKKppppppK........",
  ".......zzKKppKKzzKKppKKzz.......",
  "..........zKKzzzzzzKKz..........",
] as const;

/** Idle loop: settle, breathe in, settle, blink. */
export const PLAYER_IDLE_FRAMES = [
  PLAYER_SPRITE,
  PLAYER_INHALE,
  PLAYER_SPRITE,
  PLAYER_BLINK,
] as const;
export const PLAYER_IDLE_MS = 1000;

// --- Type 1: the slime -------------------------------------------------------
// The ENEMY_* art: a red slime, the slowest and simplest of the three.

export const ENEMY_SPRITE = [
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "............mmmmmmmm............",
  "..........mmLLLLLLLRKm..........",
  "........mmLHLHLLLLRRRRKm........",
  ".......mHHHHHLHLLLLRRRRrK.......",
  "......mLHHHHLHLLLLRRRRrrmK......",
  ".....mLHKKHHHLLLLLLRRRKKrmK.....",
  ".....mLHLHKKKLLLLLRKKKrrrmK.....",
  "....mLHLHLwwLLLLLRRRwwrrrmmK....",
  "....mLLLLwwwwLLLRRRwwwwrmmmK....",
  "....mLLLLwwKKLLRRRRKKwwrmmmK....",
  "....mLLLLewKKLRRRRRKKwemmmmK....",
  "....mRLLLLeeLRRRRRRreermmmmK....",
  "....mRRRRRRRRRRRrrrrrrmmmmmK....",
  "....mRRRRRRRKKKKKKKKrmmmmmmK....",
  ".....KrRRRRRrKwKKwKmmmmmmmK.....",
  ".....mrrRrRrrrwrrwmmmmmmmmK.....",
  "......KrrrrrrrmrmmmmmmmmmK......",
  ".......KmmrmrmmmmmmmmmmmK.......",
  "........KmmmmmmmmmmmmmmK........",
  ".......mLLRmmmmmmmmmmRrmK.......",
  ".......mRRrrmKKKKKKRRrrmK.......",
  ".......mmmmmmKzzzzmmmmmmK.......",
  ".....zzzKKKKKzzzzzzKKKKKzzz.....",
  ".........zzzzzzzzzzzzzz.........",
] as const;

/** Squash: the blob settles, flattening and spreading at the base. */
const ENEMY_SQUASH = [
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "............mmmmmmmm............",
  ".........mmmLLLLLLLRKmm.........",
  ".......mmHLHLHLLLLLRRRrKm.......",
  "......mLHHHHHLHLLLLRRRRrrK......",
  ".....mLHHHHHLLLLLLRRRRRrrrK.....",
  "....mLHHKKHLHLLLLLLRRRKKrrmK....",
  "....mLLHLHKKKLLLLLRKKKrrrrmK....",
  "...mLLHLHLwwLLLLLRRRwwrrrmmmK...",
  "...mLLLLLwwwwLRRRRRwwwwrmmmmK...",
  "...mLLLLLwwKKRRRRRRKKwwrmmmmK...",
  "...mRLLLLewKKRRRRRrKKwemmmmmK...",
  "...mRRRRRReeRRRRRrrreemmmmmmK...",
  "...mrRRRRRRRRRrrrrrrmmmmmmmmK...",
  "....KrRRRRRrKKKKKKKKmmmmmmmK....",
  ".....KrrrrrrrKwKKwKmmmmmmmK.....",
  "......KrrrrrrmwmmwmmmmmmmK......",
  ".......KmmmmmmmmmmmmmmmmK.......",
  ".......mLLmmmmmmmmmmmmrmK.......",
  ".......mRRrrmKKKKKKRRrrmK.......",
  ".......mmmmmmKzzzzmmmmmmK.......",
  "....zzzzKKKKKzzzzzzKKKKKzzzz....",
  "........zzzzzzzzzzzzzzzz........",
] as const;

/** Stretch: it bounces up, drawing in at the sides. */
const ENEMY_STRETCH = [
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "............mmmmmmmm............",
  "..........mmLLLLLLLRKm..........",
  ".........mLHLHLLLLRRRrK.........",
  "........mHHHHHHLLLLRRRrK........",
  ".......mLHHHHHLLLLRRRRrrK.......",
  "......mLHHHHHLLLLLLRRRrrmK......",
  "......mLKKHHLLLLLLRRRRKKmK......",
  "......mLHHKKKLLLLRRKKKrrmK......",
  ".....mLLLLwwLLLLRRRRwwrrmmK.....",
  ".....mLLLwwwwLLLLRRwwwwmmmK.....",
  ".....mLLLwwKKLRRRRRKKwwmmmK.....",
  ".....mLLLewKKRRRRRRKKwemmmK.....",
  ".....mRLLLeeRRRRRRrreemmmmK.....",
  ".....mRRLRRRRRRRRrrrrmmmmmK.....",
  ".....mRRRRRRKKKKKKKKmmmmmmK.....",
  "......KRRRRRRKwKKwKmmmmmmK......",
  "......mrrRrRrrwrrwmmmmmmmK......",
  "......mrrrrrrrrrrmmmmmmmmK......",
  ".......KmrrrrrmmmmmmmmmmK.......",
  "........KmrmmmmmmmmmmmmK........",
  "........mKmmmmmmmmmmmmKm........",
  ".......mLLRrmmmmmmmmLRrmK.......",
  ".......mRRrrmKKKKKKRRrrmK.......",
  ".......mmmmmmKzzzzmmmmmmK.......",
  "......zzKKKKKzzzzzzKKKKKzz......",
  ".........zzzzzzzzzzzzzz.........",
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
  K: "#1a0610", // outline on the shadow side, pupils, brows, mouth
  m: "#5c1020", // outline on the lit side, deepest shade
  r: "#9c2031", // shadow
  R: "#d33b4c", // body
  L: "#f26b78", // light
  H: "#ffc0c7", // highlight
  w: "#ffffff", // eye whites, fangs
  e: "#bfc6dd", // eye whites in shadow
  z: "#191a2c", // ground shadow
};

// --- Type 2: the imp -----------------------------------------------------------
// A purple horned imp on bat wings: it hovers rather than walks, so it has no
// feet and its ground shadow sits small and well below it. Its idle loop is a
// wingbeat -- up, level, down, level -- with the body lifting as they push down.

export const IMP_SPRITE = [
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "....qqq..................qqq....",
  "..qqoonK..q..........q..qoonKq..",
  ".qoooomK.qjK........qjK.qoononK.",
  ".qooonnnKqiK..qqqq.qjhKqoonnnmK.",
  ".qnnnnnnnKjiKqdddcKqjhKoonmmmmK.",
  "..KmmmnnmKjideddddccihKonmmmmK..",
  "...KKKonnnieeeedddccchonmmKKK...",
  ".....qnmmneeeeddddccbbnmmK......",
  "......KKKdeeeddddcccbbaKK.......",
  "........qddKKdddcccKKbaK........",
  ".......qdddddKKccKKbbaaaK.......",
  ".......qcddYYKccccKYYaaaK.......",
  ".......qccdyyKcccbKyyaaaK.......",
  "........KcccccccbbbaaaaK........",
  "........qbcccKKKKKKaaaaK........",
  ".........KbbbKWKKWKaaaK.........",
  "..........KbbaWaaWaaaK..........",
  "...........KaaaaaaaaK...........",
  "............KKaaaaKK............",
  "..............KKKK..............",
  "................................",
  "................................",
  "..............zzzz..............",
  "..........zzzzzzzzzzzz..........",
  "............zzzzzzzz............",
] as const;

/** Wings level, on the way down or back up. */
const IMP_WINGS_LEVEL = [
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "..........q..........q..........",
  ".........qjK........qjK.........",
  ".........qjiKqqqqqqqjhK.........",
  ".qqqqqqq.qjiidedddcjihK.qqqqqq..",
  "qoooooonKqjeeeddddccbhKqooooomK.",
  ".KooooonnKeeeeedddcccbKooonnnmK.",
  ".qoonnnnndeededdddccbbaonnmmmmK.",
  ".qnnmmnondeKKddddccKKbannmmmmK..",
  "..KmKKoonddddKKdcKKcbbammmKKmK..",
  "...K.qnndddYYKdcccKYYaaammK.K...",
  "......KmcddyyKccccKyyaaamK......",
  ".......KKccccccccbbaaaaKK.......",
  "........qccccKKKKKKaaaaK........",
  "........qbcbcKWKKWKaaaaK........",
  ".........KbbbbWaaWaaaaK.........",
  "..........KaaaaaaaaaaK..........",
  "...........KKaaaaaaKK...........",
  ".............KKKKKK.............",
  "................................",
  "................................",
  "................................",
  "..............zzzz..............",
  "..........zzzzzzzzzzzz..........",
  "............zzzzzzzz............",
] as const;

/** Wings down, the body lifted by the stroke. */
const IMP_WINGS_DOWN = [
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "..........q..........q..........",
  ".........qjK........qjK.........",
  ".........qiK..qqqq.qjhK.........",
  ".........qjiKqdddcKqjhK.........",
  ".........qjieeedddccihK.........",
  ".........qieeeddddccbhK.........",
  ".........qeeeeedddcccbK.........",
  "....qqqqqddedddddcccbbaKqqqq....",
  "..qqooooodeKKddddccKKbaoooonKq..",
  ".qoooooocddddKKdcKKbbaaannnnomK.",
  ".qooonnndddYYKdcccKYYaaannnnnmK.",
  ".qnnnnnnqccyyKcccbKyyaaqnnmmmmK.",
  "..KmmmnnncccccccbbbaaaanmmmmmK..",
  "...KKKonmccccKKKKKKaaaammmKKK...",
  ".....qmmmKbbbKWKKWKaaaKmmK......",
  "......KKK.KbabWaaWaaaK.KK.......",
  "...........KaaaaaaaaK...........",
  "............KKaaaaKK............",
  "..............KKKK..............",
  "................................",
  "................................",
  "................................",
  "..............zzzz..............",
  "..........zzzzzzzzzzzz..........",
  "............zzzzzzzz............",
] as const;

export const IMP_IDLE_FRAMES = [IMP_SPRITE, IMP_WINGS_LEVEL, IMP_WINGS_DOWN, IMP_WINGS_LEVEL] as const;
/** A quick wingbeat: an imp is never still. */
export const IMP_IDLE_MS = 420;

export const IMP_COLORS: Record<string, string> = {
  K: "#12061c", // outline on the shadow side, pupils, brows, mouth
  q: "#2a0c42", // outline on the lit side
  a: "#3d1460", // body: deepest shade
  b: "#5e2390", // body: shadow
  c: "#8240bd", // body
  d: "#ad74e6", // body: light
  e: "#dcbcff", // body: highlight
  m: "#2a0f3f", // wing membrane: shadow
  n: "#4b1d6b", // wing membrane
  o: "#6f3296", // wing membrane: light
  h: "#6b5a3c", // horns: shadow
  i: "#b09a70", // horns
  j: "#eadcb6", // horns: light
  Y: PAL.gold, // glowing eyes
  y: "#c98a12", // eyes, lower half
  W: "#ffffff", // fangs
  z: "#191a2c", // ground shadow
};

// --- Type 3: the ghost ---------------------------------------------------------
// Pale and rounded, with a ragged hem instead of feet -- the one that drifts
// through crates. Its idle loop is a slow float: it bobs while the hem ripples
// along, so all four frames differ.

export const GHOST_SPRITE = [
  "................................",
  "................................",
  "................................",
  ".............qqqqqq.............",
  "...........qqeddddcKq...........",
  ".........qqeeeededcdcKq.........",
  "........qeeeeeddddddcdbK........",
  "........qdeeeddddcdcdcaK........",
  ".......qeeeeddcccccccbcbK.......",
  "......qeeeeddccccccccccbbK......",
  "......qdeeddccccccccccbbaK......",
  "......qddddcccccccccccbaaK......",
  "......qdddccccccccccccbaaK......",
  "......qddddcccccccccccbaaK......",
  "......qdddcnnccccccnncbaaK......",
  ".....qeeeddnnccccccnncbbbbK.....",
  ".....qdeddcnnccccccnnccbaaK.....",
  ".....qdddppccccccccccppbaaK.....",
  ".....qddddcccccnncccccbbaaK.....",
  ".....qdddccccccnnccccccbaaK.....",
  ".....qdddcccccccbcccccbbaaK.....",
  ".....qdddbbbccbbbbccbbbaaaK.....",
  ".....qddcaabccaaabbbaaaaaaK.....",
  "....qeedaaabbbaaabbbaaabbbbK....",
  "....qbcbaaKbbaaaKbbaaaKabbaK....",
  ".....KbaaK.KbaaK.KbaaK.KaaaK....",
  "......KaK...KaK...KaK...KaK.....",
  ".......K.....K.....K.....K......",
  "................................",
  ".............zzzzzz.............",
  "..........zzzzzzzzzzzz..........",
  "............zzzzzzzz............",
] as const;

const GHOST_FLOAT_1 = [
  "................................",
  "................................",
  "...............qq...............",
  "...........qqqqecKqqq...........",
  "..........qeddeeddddcK..........",
  ".........qeeededddddcbK.........",
  "........qeeeddddddddccbK........",
  ".......qeeeedddddddccccbK.......",
  ".......qdeddccccccccccbaK.......",
  "......qeeeddccccccccccbbbK......",
  "......qdeedcccccccccccbbaK......",
  "......qddddcccccccccccbaaK......",
  "......qdddccccccccccccbaaK......",
  "......qddddnnccccccnncbaaK......",
  ".....qeeddcnnccccccnncbbbbK.....",
  ".....qdeedcnnccccccnnccbbaK.....",
  ".....qdddppccccccccccppbaaK.....",
  ".....qdddccccccnnccccccbaaK.....",
  ".....qddddcccccnncccccbbaaK.....",
  ".....qdddccccccccccccccbaaK.....",
  ".....qdddcccccbcccccbcbbaaK.....",
  ".....qddcbbcbbbbbcbbbbbbaaK.....",
  ".....qdcaabcbaaaabaaaaabaaK.....",
  "....qeeaaabbaaaabbaaaabbaaaK....",
  "....qdbaKKbbaaKKabaaKKaaaaK.....",
  "....qbaK..KaaK..KaaK..KaaK......",
  ".....KK....KK....KK....KK.......",
  "................................",
  "................................",
  ".............zzzzzz.............",
  "..........zzzzzzzzzzzz..........",
  "............zzzzzzzz............",
] as const;

const GHOST_FLOAT_2 = [
  "................................",
  "................................",
  ".............qqqqqq.............",
  "...........qqeedddcKq...........",
  ".........qqeeeedddcdcKq.........",
  "........qeeeeeeddddccdcK........",
  "........qeeeedddcddcccaK........",
  ".......qeeeedddcccdccbcbK.......",
  "......qeeeddccccccccccccbK......",
  "......qdedddcccccccccccbaK......",
  "......qddddcccccccccccbaaK......",
  "......qddddcccccccccccbaaK......",
  "......qdddccccccccccccbaaK......",
  "......qddddnnccccccnncbaaK......",
  ".....qeeddcnnccccccnncbbbbK.....",
  ".....qdeedcnnccccccnnccbbaK.....",
  ".....qdddppccccccccccppbaaK.....",
  ".....qdddccccccnnccccccbaaK.....",
  ".....qddddcccccnncccccbbaaK.....",
  ".....qdddccccccccccbcccbaaK.....",
  ".....qddcccbbbbccbbbbcbbaaK.....",
  ".....qdbbccaaabccaaabbbaaaK.....",
  "....qecabbbaaabbbaaabbbaaabK....",
  "....qdaKbbbaaKbbaaaKbbaaaKaK....",
  "....qaK.KbaaK.KbaaK.KaaaK.K.....",
  ".....K...KaK...KaK...KaK........",
  "..........K.....K.....K.........",
  "................................",
  "................................",
  ".............zzzzzz.............",
  "..........zzzzzzzzzzzz..........",
  "............zzzzzzzz............",
] as const;

const GHOST_FLOAT_3 = [
  "................................",
  "................................",
  "...............qq...............",
  "...........qqqqecKqqq...........",
  "..........qeddeeddddcK..........",
  ".........qeeededddddcbK.........",
  "........qeeeddddddddccbK........",
  ".......qeeeedddddddccccbK.......",
  ".......qdeddccccccccccbaK.......",
  "......qeeeddccccccccccbbbK......",
  "......qdeedcccccccccccbbaK......",
  "......qddddcccccccccccbaaK......",
  "......qdddccccccccccccbaaK......",
  "......qddddnnccccccnncbaaK......",
  ".....qeeddcnnccccccnncbbbbK.....",
  ".....qdeedcnnccccccnnccbbaK.....",
  ".....qdddppccccccccccppbaaK.....",
  ".....qdddccccccnnccccccbaaK.....",
  ".....qddddcccccnncccccbbaaK.....",
  ".....qdddccccccccccccccbaaK.....",
  ".....qdddcccccccccbcccbbaaK.....",
  ".....qdddcbbbbcbbbbbcbbaaaK.....",
  ".....qdccbaaabbbaaabbbaaaaK.....",
  "....qdabbaaaabbaaaabbaaaacbK....",
  ".....KKbbaaKKbaaaKKbaaaKKaaK....",
  ".......KbaK..KaaK..KaaK..KaK....",
  "........KK....KK....KK....K.....",
  "................................",
  "................................",
  ".............zzzzzz.............",
  "..........zzzzzzzzzzzz..........",
  "............zzzzzzzz............",
] as const;

export const GHOST_IDLE_FRAMES = [GHOST_SPRITE, GHOST_FLOAT_1, GHOST_FLOAT_2, GHOST_FLOAT_3] as const;
/** An unhurried drift. */
export const GHOST_IDLE_MS = 900;

export const GHOST_COLORS: Record<string, string> = {
  K: "#0e1c34", // outline on the shadow side
  q: "#23406a", // outline on the lit side
  a: "#41678f", // deepest shade
  b: "#6f9bc6", // shadow
  c: "#aed5f0", // body
  d: "#e2f4ff", // light
  e: "#ffffff", // highlight
  n: "#16244a", // hollow eyes and mouth
  p: "#ffb3cf", // cheeks
  z: "#191a2c", // ground shadow
};

/**
 * The art for each enemy type: its idle frames, palette and how fast the idle
 * loop runs. Type 1 is the slime above (ENEMY_*), Type 2 the imp, Type 3 the
 * ghost -- each its own shape and its own colour, so the three tell apart at a
 * glance.
 */
export const ENEMY_ART: Record<
  EnemyKind,
  { frames: readonly (readonly string[])[]; palette: Record<string, string>; idleMs: number }
> = {
  slime: { frames: ENEMY_IDLE_FRAMES, palette: ENEMY_COLORS, idleMs: ENEMY_IDLE_MS },
  imp: { frames: IMP_IDLE_FRAMES, palette: IMP_COLORS, idleMs: IMP_IDLE_MS },
  ghost: { frames: GHOST_IDLE_FRAMES, palette: GHOST_COLORS, idleMs: GHOST_IDLE_MS },
};

/**
 * The enemy as a 16x16 icon, for the HUD's enemy counter, which is far too
 * small for the 32x32 sprite. Hand-placed: symmetric about the middle, brows
 * slanting in, pupils turned in, fangs -- the same face, at a glance.
 */
export const ENEMY_ICON_SPRITE = [
  "................",
  ".....mmmmmm.....",
  "...mmLLLRRRmm...",
  "..mLHLLRRRRRrK..",
  ".mLLRRRRRRRRrrK.",
  ".mLRKRRRRRRKRrK.",
  ".mRRRKKRRKKRRrK.",
  ".mRRRwwRRwwRrrK.",
  ".mRRRwKRRKwRrrK.",
  ".mRRRRRRRRRRrrK.",
  ".mrRRKKKKKKRrrK.",
  ".mrrRRwRRwRrrrK.",
  "..mrrrrrrrrrrK..",
  "...KrrKKKKrrK...",
  "...KKK....KKK...",
  "................",
] as const;

export const ENEMY_ICON_COLORS: Record<string, string> = {
  K: "#1a0610", // outline on the shadow side, brows, mouth
  m: "#5c1020", // outline on the lit side
  r: "#9c2031", // shadow
  R: "#d33b4c", // body
  L: "#f26b78", // light
  H: "#ffc0c7", // highlight
  w: "#ffffff", // eyes, fangs
};

// --- objects on the board ----------------------------------------------------
// Bombs, bomb pickups and power-up drops are drawn at 32px like the characters,
// so they are 32x32 art at 1:1 and follow the same rules: a ramp per material
// lit from the top-left, dark coloured outlines, a ground shadow under anything
// that stands on the floor. Each power-up also has a 16x16 icon for the header
// strip, drawn 1:1 at 16px -- the 32px art would break up shrunk that far.

// The fuse burning down: the cord shortens and the spark rides it in toward
// the cap, then flares as it gets there. The casing is the same in every frame,
// so it sits perfectly still while the spark moves.
export const BOMB_FUSE_FRAMES = [
  [
    "......................S.........",
    ".....................SYS........",
    "....................SYXYS.......",
    "..................gf.SYS........",
    ".................f....S.........",
    "................g...............",
    "............uuuufuu.............",
    "...........uppppppou............",
    "...........uppppponu............",
    "...........kpoooonnu............",
    ".........kkduuuuuuucKk..........",
    "........kdeeeddddddccbK.........",
    ".......kdeeededdddccccbK........",
    "......kdeWWeeddddddccbbaK.......",
    "......keeWeeddddddccccbbK.......",
    ".....kddeeeddddddccccbbbaK......",
    ".....kddddddddddccccbbbbaK......",
    "....kddddddddddccccccbbaaaK.....",
    "....kdddddddddccccccbbaaaaK.....",
    "....kcdddddddccccccbbbaaaaK.....",
    "....kccdddccccccccbbbaaaaaK.....",
    "....kcccdccccccccbbbbaaaaaK.....",
    ".....KccccccccbbbbbbaaaaaK......",
    ".....kcccccccbbbbbbaaaaaaK......",
    "......KbbcbbbbbbaaaaaaaaK.......",
    "......kbbbbbbbbaaaaaaaaaK.......",
    ".......KababaaaaaaaaaaaK........",
    "........KaaaaaaaaaaaaaK.........",
    ".........KKaaaaaaaaaKK..........",
    "........zzzKKKaaaKKKzzz.........",
    "......zzzzzzzzKKKzzzzzzzz.......",
    ".........zzzzzzzzzzzzz..........",
  ],
  [
    "................................",
    "....................S...........",
    "...................SYS..........",
    "..................SYXYS.........",
    ".................f.SYS..........",
    "................g...S...........",
    "............uuuufuu.............",
    "...........uppppppou............",
    "...........uppppponu............",
    "...........kpoooonnu............",
    ".........kkduuuuuuucKk..........",
    "........kdeeeddddddccbK.........",
    ".......kdeeededdddccccbK........",
    "......kdeWWeeddddddccbbaK.......",
    "......keeWeeddddddccccbbK.......",
    ".....kddeeeddddddccccbbbaK......",
    ".....kddddddddddccccbbbbaK......",
    "....kddddddddddccccccbbaaaK.....",
    "....kdddddddddccccccbbaaaaK.....",
    "....kcdddddddccccccbbbaaaaK.....",
    "....kccdddccccccccbbbaaaaaK.....",
    "....kcccdccccccccbbbbaaaaaK.....",
    ".....KccccccccbbbbbbaaaaaK......",
    ".....kcccccccbbbbbbaaaaaaK......",
    "......KbbcbbbbbbaaaaaaaaK.......",
    "......kbbbbbbbbaaaaaaaaaK.......",
    ".......KababaaaaaaaaaaaK........",
    "........KaaaaaaaaaaaaaK.........",
    ".........KKaaaaaaaaaKK..........",
    "........zzzKKKaaaKKKzzz.........",
    "......zzzzzzzzKKKzzzzzzzz.......",
    ".........zzzzzzzzzzzzz..........",
  ],
  [
    "................................",
    "................................",
    "................................",
    ".................S..............",
    "................SYS.............",
    "...............SYXYS............",
    "............uuuuSYS.............",
    "...........upppppSou............",
    "...........uppppponu............",
    "...........kpoooonnu............",
    ".........kkduuuuuuucKk..........",
    "........kdeeeddddddccbK.........",
    ".......kdeeededdddccccbK........",
    "......kdeWWeeddddddccbbaK.......",
    "......keeWeeddddddccccbbK.......",
    ".....kddeeeddddddccccbbbaK......",
    ".....kddddddddddccccbbbbaK......",
    "....kddddddddddccccccbbaaaK.....",
    "....kdddddddddccccccbbaaaaK.....",
    "....kcdddddddccccccbbbaaaaK.....",
    "....kccdddccccccccbbbaaaaaK.....",
    "....kcccdccccccccbbbbaaaaaK.....",
    ".....KccccccccbbbbbbaaaaaK......",
    ".....kcccccccbbbbbbaaaaaaK......",
    "......KbbcbbbbbbaaaaaaaaK.......",
    "......kbbbbbbbbaaaaaaaaaK.......",
    ".......KababaaaaaaaaaaaK........",
    "........KaaaaaaaaaaaaaK.........",
    ".........KKaaaaaaaaaKK..........",
    "........zzzKKKaaaKKKzzz.........",
    "......zzzzzzzzKKKzzzzzzzz.......",
    ".........zzzzzzzzzzzzz..........",
  ],
  [
    "................................",
    "................................",
    "................................",
    ".............R..S..R............",
    "..............SSYSS.............",
    "..............SYXYS.............",
    "............uSYXXXYS............",
    "...........uppSYXYSu............",
    "...........uppSSYSSu............",
    "...........kpRooSnnR............",
    ".........kkduuuuuuucKk..........",
    "........kdeeeddddddccbK.........",
    ".......kdeeededdddccccbK........",
    "......kdeWWeeddddddccbbaK.......",
    "......keeWeeddddddccccbbK.......",
    ".....kddeeeddddddccccbbbaK......",
    ".....kddddddddddccccbbbbaK......",
    "....kddddddddddccccccbbaaaK.....",
    "....kdddddddddccccccbbaaaaK.....",
    "....kcdddddddccccccbbbaaaaK.....",
    "....kccdddccccccccbbbaaaaaK.....",
    "....kcccdccccccccbbbbaaaaaK.....",
    ".....KccccccccbbbbbbaaaaaK......",
    ".....kcccccccbbbbbbaaaaaaK......",
    "......KbbcbbbbbbaaaaaaaaK.......",
    "......kbbbbbbbbaaaaaaaaaK.......",
    ".......KababaaaaaaaaaaaK........",
    "........KaaaaaaaaaaaaaK.........",
    ".........KKaaaaaaaaaKK..........",
    "........zzzKKKaaaKKKzzz.........",
    "......zzzzzzzzKKKzzzzzzzz.......",
    ".........zzzzzzzzzzzzz..........",
  ],
] as const;

/** Freshly lit: full cord, the spark at its far end. */
export const BOMB_SPRITE = BOMB_FUSE_FRAMES[0];

/** The bomb as a 16x16 icon, for the HUD's row of bomb slots. */
export const BOMB_ICON_SPRITE = [
  "..........Y.....",
  ".........YXY....",
  "........f.Y.....",
  "......uuu.......",
  ".....kppou......",
  "...kkeuuucKk....",
  "..kdeedddccbK...",
  "..keWedddccbK...",
  ".kddddddccbbaK..",
  ".kdddddcccbaaK..",
  ".kcddccccbbaaK..",
  ".kcccccbbbaaaK..",
  "..KbcbbbaaaaK...",
  "..kabbaaaaaaK...",
  "...KKaaaaaKK....",
  ".....KKKKK......",
] as const;

export const BOMB_COLORS: Record<string, string> = {
  K: "#06060c", // outline on the shadow side
  k: "#11111c", // outline on the lit side
  a: "#1a1a2a", // casing: deepest shade
  b: "#28283f", // casing: shadow
  c: "#3a3a59", // casing
  d: "#5a5a86", // casing: light
  e: "#9d9dcb", // casing: highlight
  W: "#ffffff", // glint
  u: "#3d2a08", // cap outline
  n: "#8a6420", // cap: shadow
  o: "#c8942e", // cap
  p: "#f2c75a", // cap: light
  f: "#8a6a3a", // fuse cord
  g: "#4f3a1c", // fuse cord, shaded side
  S: PAL.fire2, // spark: edge
  Y: PAL.fire1, // spark
  X: PAL.fire0, // spark: white-hot core
  R: PAL.fire3, // the flare's rays
  z: "#191a2c", // ground shadow
};

/** A bomb pickup: a bevelled green panel with an unlit bomb in its well, and a "+". */
export const PICKUP_SPRITE = [
  "................................",
  "................................",
  "......GGGGGGGGGGGGGGGGGGGG......",
  "....GGllllllllljljljjjjjjiGG....",
  "...GlllllllljljljjjjjjjjjijhG...",
  "...GlllljjjjjjjjjjjjjjjjijihG...",
  "..GllljjjjjjijijiiiiiiiiiihihG..",
  "..GjljjjmmmmmmmmmmmmmmmmiiihhG..",
  "..GjjjjmmmmmmmmmmmmmmmmmqihhhG..",
  "..GjljjmmmmmmmmmmgmmmmmmqihhhG..",
  "..GjjjimmmmmmuuufmmmmmmmqihhhG..",
  "..GjjjjmmmmmupppoummmmmmqihhhG..",
  "..GjjjimmmmkkuuuuukmmmmmqihhhG..",
  "..GjjjjmmmkeeedddcbKmmmmqihhhG..",
  "..GjjjimmkdeedddccbaKmmmqihhhG..",
  "..GjjjjmmkdeWdddccbaKmmmqihhhG..",
  "..GjjjimkddddddccbbaaKmmqihhhG..",
  "..GjjjjmkcddddcccbbaaKmmqihhhG..",
  "..GjjjimkcccccccbbaaaKmmqihhhG..",
  "..GjjjimmKccccbbbaaaKPKmqihhhG..",
  "..GjjjimmkbbbbbaaaaKPPPKqihhhG..",
  "..GjjjimmmKaaaaaaaaKKPKmqihhhG..",
  "..GjjjimmmmKKaaaaKKmmKmmqihhhG..",
  "..GjjjimmmmmmKKKKmmmmmmqqihhhG..",
  "..GjiiiiqqqqqqqqqqqqqqqqihhhhG..",
  "..GhiiiiiiiiiiiiiiiiiiiiihhhhG..",
  "...GihhihhhhhhhhhhhhhhhhhhhhG...",
  "...GhhhhhhhhhhhhhhhhhhhhhhhhG...",
  "....GGhhhhhhhhhhhhhhhhhhhhGG....",
  "......GGGGGGGGGGGGGGGGGGGG......",
  "................................",
  "................................",
] as const;

export const PICKUP_COLORS: Record<string, string> = {
  ...BOMB_COLORS, // the bomb in the well
  G: "#0a2b16", // panel outline
  h: "#145a2b", // panel: shadow
  i: "#21843d", // panel
  j: "#46b85b", // panel: light
  l: "#a8f0a8", // panel: highlight
  m: "#0d2a17", // the well
  q: "#1a4a2a", // the well's lit lower edge
  P: "#fff1a8", // the "+"
};

/**
 * The exit door, hidden under one random crate until a blast breaks it open.
 * A green stone archway -- the rock is blue stone and the crates orange wood,
 * so it reads as neither -- holding an iron double door. Shut while any enemy
 * is left, with a red lock light; once they are all gone the leaves swing back
 * and the arch fills with light.
 */
export const DOOR_SHUT_SPRITE = [
  "................................",
  "................................",
  "................................",
  ".............qqqqqq.............",
  "..........qqqeddddcKqq..........",
  ".........qedqeecddcqdcK.........",
  "........qeeeqdcccccqdcbK........",
  ".......qeedcqqbbbbqqcccbK.......",
  "......qeedccbqaaaaqbccccbK......",
  ".....qeqdcbaaaspmobaccccqbK.....",
  ".....qddqqaassppmopobcqqbaK.....",
  ".....qedcqqspppomopooqqcbaK.....",
  "....qeedcaappooomooombccccbK....",
  "....qddcbannsnsnnnsnsnddcbaK....",
  "....qddcbappoooomoooomddcbaK....",
  "....qddcbappoooomoooomddcbaK....",
  "....qddcbappoooomooonmddcbaK....",
  "....qddcbappoommmmooomddcbaK....",
  "....qdqqqqppoomRRmoonmdqqqqK....",
  "....qddcbappoomrrmoonmddcbaK....",
  "....qddcbappoommmmoonmddcbaK....",
  "....qddcbapooooomooonmddcbaK....",
  "....qddcbappoooomooonmddcbaK....",
  "....qdqqqqpooooomooonmdqqqqK....",
  "....qddcbannsnsnnnsnsncdcbaK....",
  "....qddcbapooooomooonmdccbaK....",
  "....qdcbaaponnnnmnnnmmcbaaaK....",
  "....qbaaaanmmmmmmmmmmmbaaaaK....",
  "...qeddddddddddddddddddddddcK...",
  "...qcbbbbbbbbbbbbbbbbbbbbbbaK...",
  "...zKKKKKKKKKKKKKKKKKKKKKKKKz...",
  ".........zzzzzzzzzzzzzz.........",
] as const;

/** The same arch with the door open, ready to walk through. */
export const DOOR_OPEN_SPRITE = [
  "................................",
  "................................",
  "................................",
  ".............qqqqqq.............",
  "..........qqqeddddcKqq..........",
  ".........qedqeecddcqdcK.........",
  "........qeeeqdcccccqdcbK........",
  ".......qeedcqqbbbbqqcccbK.......",
  "......qeedccbqaaaaqbccccbK......",
  ".....qeqdcbaaaOOOObaccccqbK.....",
  ".....qddqqaaOOOOOOOObcqqbaK.....",
  ".....qedcqqnOOOOOOOOoqqcbaK.....",
  "....qeedcaanOOyyyyOOobccccbK....",
  "....qddcbaOsOyyyyyyOsOddcbaK....",
  "....qddcbaOnyyyyyyyyoOddcbaK....",
  "....qddcbaOnyyyYYyyyoOddcbaK....",
  "....qddcbaOnyyYYYYyyoOddcbaK....",
  "....qddcbaOnyYYYYYYyoOddcbaK....",
  "....qdqqqqOnyYYWWYYyoOdqqqqK....",
  "....qddcbaOsYYWWWWYYsOddcbaK....",
  "....qddcbaOnYYWWWWYYoOddcbaK....",
  "....qddcbaOnYYWWWWYYoOddcbaK....",
  "....qddcbaOnYYWWWWYYoOddcbaK....",
  "....qdqqqqOnYYWWWWYYoOdqqqqK....",
  "....qddcbaOnyYWWWWYyoOcdcbaK....",
  "....qddcbaOsyYWWWWYysOdccbaK....",
  "....qdcbaaOnyyYWWYyyoOcbaaaK....",
  "....qbaaaaOnyyyYYyyyoObaaaaK....",
  "...qedddddddddyYYydddddddddcK...",
  "...qcbbbbbbbbbbbbbbbbbbbbbbaK...",
  "...zKKKKKKKKKKKKKKKKKKKKKKKKz...",
  ".........zzzzzzzzzzzzzz.........",
] as const;

export const DOOR_COLORS: Record<string, string> = {
  K: "#0a1a16", // stone: outline on the shadow side
  q: "#163a30", // stone: outline on the lit side, mortar
  a: "#1f4a3d", // stone: deepest shade
  b: "#2f6b55", // stone: shadow
  c: "#4a9474", // stone
  d: "#7cc49a", // stone: light
  e: "#c4efcf", // stone: highlight
  m: "#221d29", // iron: deepest shade, seams
  n: "#3a3343", // iron: shadow
  o: "#575063", // iron
  p: "#7d7689", // iron: light
  s: "#aaa3b5", // iron: rivets and highlights
  R: "#ff5a6a", // lock light
  r: "#9c1f31", // lock light, lower half
  W: PAL.fire0, // light: white-hot core
  Y: "#ffe27a", // light
  y: "#ffc23d", // light: outer
  O: "#f08a24", // light: rim against the stone
  z: "#191a2c", // ground shadow
};

/** Invincibility: a five-point star, inflated and lit like the rest. */
export const STAR_SPRITE = [
  "................................",
  "................................",
  "................................",
  "...............kk...............",
  "..............kecK..............",
  "..............kdaK..............",
  "..............kebK..............",
  ".............keedbK.............",
  ".............kdebaK.............",
  "............keedccbK............",
  "............WdddcbaK............",
  "....kkkkkkkkWWddcaaKkkkkkkkk....",
  "...keddddddddeddcbcddddddddbK...",
  "...kcdededddeeedccdddddddcaaK...",
  "....KbccdddddddccccdddcbaaaK....",
  ".....KbbbbccdccccccccbaaaaK.....",
  "......KbabbccccccccbaaaaaK......",
  ".......KKbbcdccccccbaaaKK.......",
  ".........KcddccccccbaaK.........",
  ".........kdddccccccbaaK.........",
  ".........kdddcbbbbbbaaK.........",
  ".........kdddbaaabcbaaK.........",
  "........keedbaaaabbbbbbK........",
  "........kddbaaaKKbbabbaK........",
  "........kdcaaaK..KaabaaK........",
  ".......kedaaKK....KKbbbaK.......",
  ".......kdaaK........KaaaK.......",
  ".......kaKK..........KKaK.......",
  "........K..............K........",
  "................................",
  "................................",
  "................................",
] as const;
export const STAR_ICON_SPRITE = [
  "................",
  "................",
  ".......kk.......",
  "......kecK......",
  "......kdbK......",
  "..kkkkWdccKkkk..",
  ".kdddeedccdddaK.",
  "..KcdddccccbaK..",
  "...KbcccccaaK...",
  "....KddccbaK....",
  "....kdcbbaaK....",
  "....kdaaaaaK....",
  "...keaKKKKbbK...",
  "...kaK....KaK...",
  "....K......K....",
  "................",
] as const;

export const STAR_COLORS: Record<string, string> = {
  K: "#1c1200", // outline on the shadow side
  k: "#5a3c00", // outline on the lit side
  a: "#7a5406", // deepest shade
  b: "#b8820c", // shadow
  c: "#f0b81a", // gold
  d: "#ffe066", // light
  e: "#fff8cc", // highlight
  W: "#ffffff", // twinkle
};

/**
 * Pierce: a burst of flame with its four arms flared, banded from a white-hot
 * core out to red. Fire gives off light rather than catching it, so it is
 * banded by distance from the centre instead of lit from the top-left.
 */
export const BLAST_SPRITE = [
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
  "...............KK...............",
  "..............KRRK..............",
  ".............KRRRRK.............",
  ".............KRRSRK.............",
  ".............KRSSSK.............",
  "............KRSSSSRK............",
  "...........KRSSYYSRRK...........",
  "......KKKKKRSSSYYSSRRKKKKK......",
  "..KKKKRRRRRSSSYXYYSSRRRRRRKKKK..",
  ".KRRRRSSSSSSYYYXXYYSSSSSSRRRRRK.",
  "KRRRRSSSSYYYYXXXXXXXYYYYSSSSRRRK",
  "KRRRSSSSYYYYXXXXXXXYYYYSSSSRRRRK",
  ".KRRRRRSSSSSSYYXXYYYSSSSSSRRRRK.",
  "..KKKKRRRRRRSSYYXYSSSRRRRRKKKK..",
  "......KKKKKRRSSYYSSSRKKKKK......",
  "...........KRRSYYSSRK...........",
  "............KRSSSSRK............",
  ".............KSSSRK.............",
  ".............KRSRRK.............",
  ".............KRRRRK.............",
  "..............KRRK..............",
  "...............KK...............",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
] as const;
export const BLAST_ICON_SPRITE = [
  "................",
  "................",
  ".......KK.......",
  "......KRRK......",
  "......KSSK......",
  ".....KRSSRK.....",
  ".KKKKRSYYSRKKKK.",
  "KRRSSYYXXYYSSRRK",
  "KRRSSYYXXYYSSRRK",
  ".KKKKRSYYSRKKKK.",
  ".....KRSSRK.....",
  "......KSSK......",
  "......KRRK......",
  ".......KK.......",
  "................",
  "................",
] as const;

export const BLAST_COLORS: Record<string, string> = {
  K: "#3a0a04", // outline
  R: "#d63a1a", // outer flame
  S: PAL.fire2, // flame
  Y: PAL.fire1, // inner flame
  X: PAL.fire0, // white-hot core
};

/** Bomb kick: a boot, cuff and sole picked out, with speed lines trailing off its heel. */
export const BOOT_SPRITE = [
  "................................",
  "................................",
  "................................",
  "..........kkkkkkkkk.............",
  ".........kwwwwwwwwwK............",
  ".........kwwwwwwwwvK............",
  ".........kwwwwwwwvvK............",
  ".........kwwwwwwvvvK............",
  ".........kddddccbaaK............",
  "........keeedcccbaaK............",
  "........kdeddcccbaaK............",
  ".YYYYY..kddddcccbaaK............",
  "........kdddccccbaaK............",
  "........kddddcccbaaK............",
  "........kdddccccbaaKk...........",
  "...YYY..kdddcccccbcdcKkk........",
  "........kdddcccccccccddcK.......",
  "........kdddcccccccccddcbKk.....",
  "........kdddcccccccccdccbcbK....",
  ".YYYYY..kdddcccccccccccccccbK...",
  "........kdddccccccccccccccaaK...",
  "........kdddcccccccccccccbaaK...",
  "........kdddccccccccccbcbbaaK...",
  "........KttsssssssssssssssssK...",
  "........KtssssssssssssssssssK...",
  "........KsssssssssssssssssssK...",
  ".........KKKKKKKKKKKKKKKKKKK....",
  "................................",
  "................................",
  "................................",
  "................................",
  "................................",
] as const;
export const BOOT_ICON_SPRITE = [
  "................",
  ".....kkkk.......",
  "....kwwwwK......",
  "....kwwwvK......",
  "....kddbaK......",
  "....kddbaK......",
  "YY..kddbaK......",
  "...keedbaKkk....",
  "...kddcccddcKk..",
  "YYYkddcccdccdbK.",
  "...kddcccccccaK.",
  "...kdcbbbbbbaaK.",
  "...KssssssssssK.",
  "....KKKKKKKKKK..",
  "................",
  "................",
] as const;

export const BOOT_COLORS: Record<string, string> = {
  K: "#04121f", // outline on the shadow side
  k: "#0c2f4a", // outline on the lit side
  a: "#0f4466", // leather: deepest shade
  b: "#1d6c9c", // leather: shadow
  c: "#2fa3d6", // leather
  d: "#73d3f5", // leather: light
  e: "#cdf3ff", // leather: highlight
  w: "#e8f6ff", // cuff
  v: "#9fd0ea", // cuff in shadow
  s: "#16243f", // sole
  t: "#2c3d63", // sole, lit edge
  Y: PAL.gold, // speed lines
};

/** A heart dropped on the board, 32x32 like every other drop. */
export const HEART_DROP_SPRITE = [
  "................................",
  "................................",
  "................................",
  "................................",
  "......kkkkkkkk....kkkkkkkk......",
  ".....kedededecK..keddddddcK.....",
  "....keeedededcbKkeeeddddccbK....",
  "...keeeeededdccdeeeeddddccbbK...",
  "...kdeeeddddccdddeddddddcbbaK...",
  "..keeeedWWdcccdddddddccccbbbbK..",
  "..kdeeddWccccdddddccccccccbaaK..",
  "..kdddddcccccccccccccccccbbaaK..",
  "..kdddddcccccccccccccccccbaaaK..",
  "..kddddccccccccccccccccccbbaaK..",
  "..kddddccccccccccccccccccbaaaK..",
  "..kddcdccccccccccccccccccbaaaK..",
  "..kbccccccccccccccccccccbaaaaK..",
  "...KdccccccccccccccccccbbaaaK...",
  "...kbccccccccccccccccccbaaaaK...",
  "....KcccccccccccccccccbaaaaK....",
  "....kbbbcccccccccccccbbaaaaK....",
  ".....KbbcccccccccccccbaaaaK.....",
  "......KccccccccccccbbaaaaK......",
  "......kbbbbbccccccbbaaaaaK......",
  ".......KbbabbccccbaaaaaaK.......",
  "........KaabbbcbbaaaaaaK........",
  ".........KKbbbbbaaaaaKK.........",
  "...........KbbaaaaaaK...........",
  "............KaaaaaaK............",
  ".............KKaaKK.............",
  "...............KK...............",
  "................................",
] as const;

/**
 * The HUD's heart, and the heart power-up's header icon. Hand-placed: at 16px
 * the notch between the lobes does not survive being traced from the curve.
 */
export const HEART_SPRITE = [
  "................",
  "..kkkk....kkkk..",
  ".kddddk..kcccck.",
  "kdeWddckkccccbbK",
  "kdWdddcccccccbbK",
  "kdddcccccccccbbK",
  "kddcccccccccbbaK",
  "kccccccccccbbbaK",
  ".kcccccccccbbaK.",
  "..kccccccbbbaK..",
  "...kccccbbbaK...",
  "....kccbbbaK....",
  ".....kcbbaK.....",
  "......kbaK......",
  ".......KK.......",
  "................",
] as const;

export const HEART_COLORS: Record<string, string> = {
  K: "#2a050c", // outline on the shadow side
  k: "#5a0f1c", // outline on the lit side
  a: "#7a1424", // deepest shade
  b: "#b0223a", // shadow
  c: PAL.red, // heart
  d: "#ff7a8c", // light
  e: "#ffc8d0", // highlight
  W: "#ffffff", // glint
};

/** A spent life in the HUD: the same heart, sunk into the panel. */
export const HEART_COLORS_DIM: Record<string, string> = {
  K: "#120d18",
  k: "#1f1726",
  a: "#271d2e",
  b: "#2e2336",
  c: "#382a3f",
  d: "#433349",
  e: "#4c3b52",
  W: "#4c3b52",
};

/**
 * An achievement: a two-handled cup on a stem and base, in the star's gold
 * ramp, lit from the top-left. Shown on the ACHIEVEMENTS screen and in the
 * unlock pop-up; a locked one is the same cup in TROPHY_COLORS_LOCKED.
 */
export const TROPHY_ICON_SPRITE = [
  "................",
  "..kkkkkkkkkkkK..",
  "kkkeWdddcccbaKKK",
  "k.kedddcccbbaK.K",
  "k.kddddcccbbaK.K",
  ".kkdddcccbbbaKK.",
  "..kddcccccbbaK..",
  "...kdccccbbaK...",
  "....kdccbbaK....",
  ".....kcbbaK.....",
  "......kcaK......",
  "......kcaK......",
  ".....kdcbaK.....",
  "...kdeddccbaK...",
  "...kdcccbbbaK...",
  "....KKKKKKKK....",
] as const;

export const TROPHY_COLORS: Record<string, string> = { ...STAR_COLORS };

/** A locked achievement: the cup greyed by the same rule as every other achievement icon. */
export const TROPHY_COLORS_LOCKED: Record<string, string> = lockedPalette(TROPHY_COLORS);

// --- achievement icons -------------------------------------------------------
// One icon per achievement, 16x16 like the HUD icons and drawn at 32px (a clean
// 2x) on the ACHIEVEMENTS screen. Related ones share a shape: the three stage
// clears are doorways growing grander, in bronze, silver and gold; the four kill
// goals climb from a squashed slime to a skull, a pair of bombs and a full
// blast. A locked achievement shows its icon greyed (lockedPalette).

/**
 * The stage clears: a doorway full of light for each difficulty, growing
 * grander as it gets harder, so the three tell apart by shape as well as by
 * metal. GRID ROOKIE's is a plain square-topped doorway...
 */
export const ROOKIE_DOOR_ICON = [
  "................",
  "...kkkkkkkkkk...",
  "..keedddddddcK..",
  "..kdadcccccaaK..",
  "..kdbbbbbbbbaK..",
  "..kdcaOOOOdcaK..",
  "..kdcbOOOOdcaK..",
  "..kdcbOOOOdcaK..",
  "..kdcbYYYYdcaK..",
  "..kdcaYYYYdcaK..",
  "..kdcaYYYYdcaK..",
  "..kdcaYXXYdcaK..",
  "..kdcaYXXYdcaK..",
  "..kdcaYXXYdbaK..",
  "..kbaaYXXYbaaK..",
  "...KKK....KKK...",
] as const;

/** ...GRID RUNNER's the round stone arch... */
export const RUNNER_DOOR_ICON = [
  "................",
  ".....kkkkkk.....",
  "....keddddcK....",
  "...kedccccccK...",
  "..kedcaaaaccbK..",
  "..kdcaOOOObcbK..",
  ".kedaOYYYYOccbK.",
  ".kdcbOYYYYOdcaK.",
  ".kdcaOYYYYOdcaK.",
  ".kdcaOYXXYOdcaK.",
  ".kdcaOYXXYOdcaK.",
  ".kdcaOYXXYOdcaK.",
  ".kdcaOYXXYOdcaK.",
  ".kdcaOYXXYOcbaK.",
  ".kbaaOYXXYObaaK.",
  "..KKK......KKK..",
] as const;

/** ...and GRID MASTER's that arch crowned, a ruby set in the crown. */
export const MASTER_DOOR_ICON = [
  "....k..keK..k...",
  "...keKkedcKkdK..",
  "...keeedddddbK..",
  "...kcccbRbbbaK..",
  "....KKedddcKK...",
  "...keedddccdcK..",
  "..keddcccccccbK.",
  "..kddcbaaacccaK.",
  ".kedcbaOOOccbaK.",
  ".kddcaOYYYdcbaK.",
  ".kddcaOYYYdcbaK.",
  ".kdccaOYYYdcbaK.",
  ".kdccaOYXYdcbaK.",
  ".kdcbaOYXYdcbaK.",
  ".kbaaaOYXYbaaaK.",
  "..KKKK....KKKK..",
] as const;

/** The doorway's light, the same in every metal. */
const DOORWAY_LIGHT = { X: PAL.fire0, Y: "#ffe27a", O: "#f08a24" };

/** The door frame's three metals: bronze for easy, silver for normal, gold for hard. */
export const MEDAL_COLORS: Record<"bronze" | "silver" | "gold", Record<string, string>> = {
  bronze: { K: "#1e0e04", k: "#4a2410", a: "#6e3818", b: "#9a5428", c: "#c87a3c", d: "#e8a466", e: "#ffd6a8", ...DOORWAY_LIGHT },
  silver: { K: "#101420", k: "#2c3448", a: "#4a5468", b: "#6e7a92", c: "#9ca8bf", d: "#c8d2e4", e: "#f4f8ff", ...DOORWAY_LIGHT },
  gold: { ...STAR_COLORS, ...DOORWAY_LIGHT, R: PAL.red }, // R: the ruby in the master's crown
};

/** PEST CONTROL: a slime, squashed flat, eyes crossed out. */
export const PEST_ICON = [
  "................",
  "................",
  "................",
  "................",
  ".....kkkkkk.....",
  "....keddddcK....",
  "...keeddddcbK...",
  "..keeddcccccbK..",
  ".keeKdKccKcKbbK.",
  ".kdddKccccKcbaK.",
  ".kddKcKccKcKaaK.",
  ".kddcccccbcbaaK.",
  "kedbaaKKKKaaaaaK",
  "kbaaaaaaaaaaaaaK",
  ".KKKKKKKKKKKKKK.",
  "................",
] as const;
export const PEST_COLORS: Record<string, string> = {
  K: "#1a0610", // outline on the shadow side, the eyes and mouth
  k: "#5c1020", // outline on the lit side
  a: "#7a1828", // deepest shade
  b: "#9c2031", // shadow
  c: "#d33b4c", // body
  d: "#f26b78", // light
  e: "#ffc0c7", // highlight
};

/** EXTERMINATOR: a skull. */
export const SKULL_ICON = [
  "................",
  ".....kkkkkK.....",
  "...kkdeeddcKK...",
  "..kdeeddddccbK..",
  ".kdeddddddcccbK.",
  ".kddddddddccbbK.",
  ".kdnnnddddnnnbK.",
  ".kdnnnndcnnnnbK.",
  ".kdnnnndcnnnnaK.",
  ".kddnnddccnnbaK.",
  "..kddddnnccbaK..",
  "...kdccnncbbK...",
  "...kcccccbbaK...",
  "...kcncncncaK...",
  "....KKKKKKKK....",
  "................",
] as const;
export const SKULL_COLORS: Record<string, string> = {
  K: "#1a1408", // outline on the shadow side
  k: "#4a3e28", // outline on the lit side
  a: "#6b5d44", // deepest shade
  b: "#9c8b6a", // shadow
  c: "#cbbb94", // bone
  d: "#e8dcc0", // light
  e: "#fffbea", // highlight
  n: "#1a1408", // the sockets, nose and the gaps between the teeth
};

/** CHAIN REACTION: two bombs, a spark leaping from one fuse to the next. */
export const CHAIN_ICON = [
  "................",
  ".......SYS......",
  "...kuokYXY......",
  "..keddcSYS...Y..",
  ".keeddcbK...YX..",
  ".kdddccbaKuo....",
  ".kddccbadddcK...",
  ".kcccbbeeddccK..",
  ".kbbbaeedddccbK.",
  "..KaaaddddccbaK.",
  "...KKddddccbbaaK",
  "....kccccccbaaaK",
  ".....KccbbbaaaK.",
  ".....kbbbaaaaaK.",
  "......KKaaaaKK..",
  "........KKKK....",
] as const;
export const CHAIN_COLORS: Record<string, string> = {
  ...BOMB_COLORS, // the casings and caps
};

/** BIG BANG: a full blast, banded from a white-hot core like all the fire. */
export const BIG_BANG_ICON = [
  "................",
  ".......KK.......",
  "...KK.KRRK.KK...",
  "..KRRKKSSKKRRK..",
  "..KRSSSYYSSSRK..",
  "...KSYYYYYYSK...",
  "..KKSYXXXXYSKK..",
  ".KRSYYXXXXYYSRK.",
  ".KRSYYXXXXYYSRK.",
  "..KKSYXXXXYSKK..",
  "...KSYYYYYYSK...",
  "..KRSSSYYSSSRK..",
  "..KRRKKSSKKRRK..",
  "...KK.KRRK.KK...",
  ".......KK.......",
  "................",
] as const;
export const BIG_BANG_COLORS: Record<string, string> = { ...BLAST_COLORS };

/** TREASURE HUNTER: a chest, banded and locked in gold. */
export const CHEST_ICON = [
  "................",
  "................",
  "....kkkkkkkk....",
  "..kkhedddddhKk..",
  ".keWhdddddchdcK.",
  ".kddhcccccchcaK.",
  ".kdchcccccchbaK.",
  ".kcahaaiiaahaaK.",
  ".kkkkkkhgkkkkkK.",
  ".kddhddggcchcaK.",
  ".kddhcccccchbaK.",
  ".kdchcccccchbaK.",
  ".kdchcbbbbbhbaK.",
  ".kbahaaaaaahaaK.",
  "..KKKKKKKKKKKK..",
  "................",
] as const;
export const CHEST_COLORS: Record<string, string> = {
  K: PAL.brickInk, // outline on the shadow side
  k: "#3a1c08", // outline on the lit side, the lid's seam
  a: "#552a0c", // wood: deepest shade
  b: PAL.brickLo, // wood: shadow
  c: PAL.brickMid, // wood
  d: "#d9843d", // wood: light
  e: PAL.brickHi, // wood: highlight
  g: "#7a5406", // gold: shadow
  h: "#f0b81a", // gold
  i: "#ffe066", // gold: light
  W: "#ffffff", // glint
};

/** POWER TRIP: a lightning bolt. */
export const BOLT_ICON = [
  "........kedK....",
  "........keaK....",
  ".......kecK.....",
  "......kedaK.....",
  "......kebK......",
  ".....kedbKkk....",
  "....keedddecK...",
  "....keddddcaK...",
  "...kebbcccaK....",
  "....KKKdcaK.....",
  "......kdbK......",
  "......kdaK......",
  ".....keaK.......",
  ".....kbK........",
  "......K.........",
  "................",
] as const;
export const BOLT_COLORS: Record<string, string> = {
  K: "#04202e", // outline on the shadow side
  k: "#0d4a63", // outline on the lit side
  a: "#1a7aa0", // deepest shade
  b: "#2fb0d8", // shadow
  c: PAL.cyan, // bolt
  d: "#a8ecff", // light
  e: "#ffffff", // highlight
};

/** FULL BESTIARY: a closed book, its spine down the left, a slime on the cover. */
export const BOOK_ICON = [
  "................",
  "..kkkkkkkkkK....",
  ".kbeeeddddcaK...",
  ".kbeddddddcaPK..",
  ".kbdddRRddcaPK..",
  ".kbddRRRRdcaPK..",
  ".kbdRwRRwRcaPK..",
  ".kbdRRRRRRcaPK..",
  ".kbddrrrrdcaPK..",
  ".kbdddddddcaPK..",
  ".kbddddddccaPK..",
  ".kbcccccccbaPK..",
  ".kbaaaaaaaaaPK..",
  "..KPpPpPpPpPpK..",
  "...KKKKKKKKKKK..",
  "................",
] as const;
export const BOOK_COLORS: Record<string, string> = {
  K: "#12061c", // outline on the shadow side
  k: "#2a0c42", // outline on the lit side
  a: "#3d1460", // cover: deepest shade
  b: "#5e2390", // cover: shadow, and the spine
  c: "#8240bd", // cover
  d: "#ad74e6", // cover: light
  e: "#dcbcff", // cover: highlight
  p: "#cfc3a4", // pages, in shadow
  P: "#f4ecd6", // pages
  R: "#d33b4c", // the slime
  r: "#9c2031", // the slime, in shadow
  w: "#ffffff", // its eyes
};

/**
 * A locked achievement's look: every colour turned to a grey by its
 * brightness, squeezed into a dim band and tinted cool like the panel, so the
 * icon still reads but is plainly not won.
 */
export function lockedPalette(palette: Record<string, string>): Record<string, string> {
  const hex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return Object.fromEntries(
    Object.entries(palette).map(([key, color]) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
      const grey = 22 + (0.299 * r + 0.587 * g + 0.114 * b) * 0.52;
      return [key, `#${hex(grey)}${hex(grey)}${hex(grey + 14)}`];
    })
  );
}

export type AchievementIcon = {
  rows: readonly string[];
  /** Unlocked: in colour. */
  palette: Record<string, string>;
  /** Locked: the same icon greyed. */
  locked: Record<string, string>;
};

const achievementIcon = (rows: readonly string[], palette: Record<string, string>): AchievementIcon => ({
  rows,
  palette,
  locked: lockedPalette(palette),
});

/** Each achievement's icon. COMPLETIONIST keeps the trophy. */
export const ACHIEVEMENT_ICONS: Record<AchievementId, AchievementIcon> = {
  clearEasy: achievementIcon(ROOKIE_DOOR_ICON, MEDAL_COLORS.bronze),
  clearNormal: achievementIcon(RUNNER_DOOR_ICON, MEDAL_COLORS.silver),
  clearHard: achievementIcon(MASTER_DOOR_ICON, MEDAL_COLORS.gold),
  kills10: achievementIcon(PEST_ICON, PEST_COLORS),
  kills25: achievementIcon(SKULL_ICON, SKULL_COLORS),
  kills50: achievementIcon(CHAIN_ICON, CHAIN_COLORS),
  kills100: achievementIcon(BIG_BANG_ICON, BIG_BANG_COLORS),
  everyPowerUpCollected: achievementIcon(CHEST_ICON, CHEST_COLORS),
  everyPowerUpActive: achievementIcon(BOLT_ICON, BOLT_COLORS),
  everyEnemyKind: achievementIcon(BOOK_ICON, BOOK_COLORS),
  everyAchievement: achievementIcon(TROPHY_ICON_SPRITE, TROPHY_COLORS),
};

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
 * shadow of the bomb, in the same muted register as a spent heart. The cap
 * and spark go dark too: an unlit silhouette reads as "not ready yet".
 */
export const BOMB_COLORS_DIM: Record<string, string> = {
  K: "#0b0b14",
  k: "#13131f",
  a: "#1e1e2e",
  b: "#242436",
  c: "#2a2a3e",
  d: "#33334a",
  e: "#3c3c56",
  W: "#3c3c56",
  u: "#1e1a26",
  n: "#2c2636",
  o: "#3a3348",
  p: "#463c58",
  f: "#35304a",
  g: "#2a2638",
  S: "#3e3550",
  Y: "#463c58",
  X: "#4d4260",
  R: "#3e3550",
  z: "#191a2c",
};

// --- tile styling ----------------------------------------------------------
// The tiles -- rock, crates and floor -- are 16x16 art stretched to whatever
// size the grid makes a tile (46, 38 or 32px), with crispEdges keeping every
// edge hard. They stay on the coarser 16x16 grid on purpose: a tile is rarely
// a whole multiple of its art, and the coarser the grid, the less an uneven
// stretch shows. They are shaded by the same rules as the sprites.

// --- solid rock -------------------------------------------------------------
// The unbreakable tiles: a stone block with its corners knocked off, bevelled
// so it is lit along its top and left and falls into shadow along its bottom
// and right, with a grain of lighter and darker flecks, a crack (dark, with a
// lit lip along its lower edge) and a few pits catching the light. Two blocks,
// cracked differently, alternate so a run of wall does not repeat.

export const WALL_SPRITES = [
  [
    "...kkkkkkkkkk...",
    "..keeeededddcK..",
    ".kkeeededddcaKk.",
    "keeeeeddeddbcdbK",
    "kdeedacdcacccbaK",
    "kdeedcdbacdccaaK",
    "kdddccccadccbaaK",
    "kddddccacdccbaaK",
    "kdddccacdcbcaaaK",
    "kddddccdccbabaaK",
    "kddcaccccccbdaaK",
    "kdcbcdbcccbaaaaK",
    "kbabcbbbbbaaaaaK",
    ".KKcbaaaaaaaaKK.",
    "..kbaaaaaaaaaK..",
    "...KKKKKKKKKK...",
  ],
  [
    "...kkkkkkkkkk...",
    "..keeeededddcK..",
    ".kkeeededcdcaKk.",
    "keeeeedddddacdbK",
    "kdeeeecdccaccbaK",
    "kdeedddccccdcaaK",
    "kdddcaccccccbaaK",
    "kddddcaaccccbaaK",
    "kdddbccdacccbaaK",
    "kdddeccccacdbaaK",
    "kdccccdcccdbaaaK",
    "kdcbacccccbaaaaK",
    "kbaacdaabbaaadaK",
    ".KKcaaaaaaaaaKK.",
    "..kbaaaaaaaaaK..",
    "...KKKKKKKKKK...",
  ],
] as const;

export const WALL_COLORS: Record<string, string> = {
  K: "#11152a", // outline on the shadow side
  k: "#1c2240", // outline on the lit side
  a: "#232b4d", // deepest shade: cracks and pits
  b: "#323d6c", // shadow
  c: "#4b5890", // stone
  d: "#6c7bb3", // light
  e: "#a1aedb", // highlight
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
// A wooden crate: a frame of boards lit along the top and left, horizontal
// planks inside it each lit along its top edge with a dark seam beneath, a
// diagonal brace across the lot, and an iron bracket with a nail at each
// corner. Two builds, braced in opposite directions, alternate so a field of
// crates reads as a stack of separate boxes rather than as wallpaper.

export const CRATE_SPRITES = [
  [
    "KKKKKKKKKKKKKKKK",
    "KSSsHHHHHHHHSSsK",
    "KStshhhhhhhhStsK",
    "KsstDDDDDDDHsstK",
    "KHhDDDDDDDHhLMLK",
    "KHhhhhhhhHhLhMLK",
    "KHhMMMMMHhLMMMLK",
    "KHhDDDDHhLDDDMLK",
    "KHhhhhHhLhhhhMLK",
    "KHhMMHhLMMMMMMLK",
    "KHhDHhLDDDDDDMLK",
    "KHhHhLhhhhhhhMLK",
    "KSSsLMMMMMMMSSsK",
    "KStsMMMMMMMMStsK",
    "KsstLLLLLLLLsstK",
    "KKKKKKKKKKKKKKKK",
  ],
  [
    "KKKKKKKKKKKKKKKK",
    "KSSsHHHHHHHHSSsK",
    "KStshhhhhhhhStsK",
    "KsstHDDDDDDDsstK",
    "KHhLhHMMMMMMMMLK",
    "KHhDLhHDDDDDDMLK",
    "KHhhhLhHhhhhhMLK",
    "KHhMMMLhHMMMMMLK",
    "KHhDDDDLhHDDDMLK",
    "KHhhhhhhLhHhhMLK",
    "KHhMMMMMMLhHMMLK",
    "KHhDDDDDDDLhHMLK",
    "KSSshhhhhhhLSSsK",
    "KStsMMMMMMMMStsK",
    "KsstLLLLLLLLsstK",
    "KKKKKKKKKKKKKKKK",
  ],
] as const;

export const CRATE_COLORS: Record<string, string> = {
  K: PAL.brickInk, // outline
  H: PAL.brickHi, // wood: highlight
  h: "#d9843d", // wood: light
  M: PAL.brickMid, // wood
  L: PAL.brickLo, // wood: shadow
  D: "#552a0c", // wood: deepest shade, the seams
  S: "#d6cfbf", // iron: lit
  s: "#8a8173", // iron
  t: "#4f483e", // iron: shadow, and the nail heads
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

// --- floor -------------------------------------------------------------------
// Stone slabs rather than flat squares: each tile is lit along its top and
// left edge, sinks into a dark seam along its bottom and right (the seam is
// what draws the grid now), and dithers darker into its bottom-right corner,
// with a few chips and cracks so a run of floor does not read as wallpaper.
// Kept low in contrast on purpose -- the floor is what everything else is
// read against. 16x16 like the rock and the crates, and stretched the same way.

export const FLOOR_SPRITES = [
  [
    "EEEEEEEEEEEEEEEG",
    "EbbbbbbbbbbbbbbG",
    "EbbbbbbbbbbbbbbG",
    "EbbbddbbbbbbbbbG",
    "EbbbbsbbbbbbbbbG",
    "EbbbbbbbbbbbbbbG",
    "EbbbbbbbbbbsbbbG",
    "EbbbbbbbbbbbbbbG",
    "EbbbbbbbbbbbbbbG",
    "EbbbbbbbbbbbbbbG",
    "EbbbbbbbbbbbbbdG",
    "EbbdbbbbbbbbbdbG",
    "EbbbbbbbbsbbdbdG",
    "EbbbbbbbbbbdbddG",
    "EbbbbbbbbbdbdddG",
    "GGGGGGGGGGGGGGGG",
  ],
  [
    "EEEEEEEEEEEEEEEG",
    "EbbbbbbbbdbbbbbG",
    "EbbbbbbbbdbbbbbG",
    "EbbbbbbbbbdbbbbG",
    "EbbbbbbbbbdbbbbG",
    "EbbbbbbbbbbdbbbG",
    "EbbbbbbbbbbsbbbG",
    "EbbbbbbbbbbbbbbG",
    "EbbbbbbbbbbbbbbG",
    "EbbbsbbbbbbbbbbG",
    "EbbbbdbbbbbbbbdG",
    "EbbbbbbbbbbbsdbG",
    "EbbbbbbbbbbbdbdG",
    "EbbbbbbbbbbdbddG",
    "EbbbbbbbbbdbdddG",
    "GGGGGGGGGGGGGGGG",
  ],
  [
    "EEEEEEEEEEEEEEEG",
    "EbbbbbbbbbbbbbbG",
    "EbbbbbbbbbbbbbbG",
    "EbsbbbbbbbbbdbbG",
    "EbbbbbbbbbbbbbbG",
    "EbbbbbbbbbbbbbbG",
    "EbbbbbssbbbbbbbG",
    "EbbbbsdddbbbbbbG",
    "EbbbbbddbbbbbbbG",
    "EbbbbbbbbbbbbbbG",
    "EbbbbbbbbbbbbbdG",
    "EbbbbbbbbbbbbdbG",
    "EbbbbbbbbbbsdbdG",
    "EbbbbbbbbbbdbddG",
    "EbbbbbbbbbdbdddG",
    "GGGGGGGGGGGGGGGG",
  ],
] as const;

/** Two tones, alternating like a checkerboard, so the grid still reads at a glance. */
export const FLOOR_COLORS: readonly Record<string, string>[] = [
  { G: "#17172a", E: "#44446c", b: "#2e2e4a", d: "#24243e", s: "#3b3b5c" },
  { G: "#141425", E: "#3c3c61", b: "#292942", d: "#1f1f38", s: "#343454" },
];

const FLOOR_IMAGES = FLOOR_COLORS.map((palette) =>
  FLOOR_SPRITES.map((rows) => spriteDataUri(rows, palette))
);

/**
 * Which slab lies on a given tile: its tone (FLOOR_COLORS) by checkerboard, and
 * its layout (FLOOR_SPRITES) scattered so it does not run in diagonals.
 */
export function floorSlab(x: number, y: number): { tone: number; layout: number } {
  const n = FLOOR_SPRITES.length;
  return {
    tone: (((x + y) % 2) + 2) % 2,
    layout: (((x * 7 + y * 11 + ((x * y) % 5)) % n) + n) % n,
  };
}

/** The slab on a given tile. */
export function floorImage(x: number, y: number): string {
  const { tone, layout } = floorSlab(x, y);
  return FLOOR_IMAGES[tone][layout];
}

export function floorTileStyle(x: number, y: number): CSSProperties {
  return {
    backgroundImage: floorImage(x, y),
    backgroundSize: "100% 100%",
  };
}

// --- the menu's floor ----------------------------------------------------------
// The menu stands on the board's own floor: the same slabs, laid out the same
// way, tinted towards the menu's indigo so the screen keeps its colour and the
// floor stays quiet behind the buttons. It is still: nothing on it moves.

/** The menu's colour, which its floor is tinted towards. */
export const MENU_INDIGO = "#1e164f";
/** How far the floor's colours are pulled towards MENU_INDIGO. */
export const MENU_FLOOR_TINT = 0.45;

/** Every colour of a palette moved `amount` of the way (0 to 1) towards `toward`. */
export function tintPalette(
  palette: Record<string, string>,
  toward: string,
  amount: number
): Record<string, string> {
  const channels = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const target = channels(toward);
  return Object.fromEntries(
    Object.entries(palette).map(([key, color]) => [
      key,
      "#" +
        channels(color)
          .map((v, i) => Math.round(v + (target[i] - v) * amount).toString(16).padStart(2, "0"))
          .join(""),
    ])
  );
}

/** FLOOR_COLORS, tone for tone, tinted to the menu. */
export const MENU_FLOOR_COLORS: readonly Record<string, string>[] = FLOOR_COLORS.map((palette) =>
  tintPalette(palette, MENU_INDIGO, MENU_FLOOR_TINT)
);

/**
 * The menu's whole floor as one SVG image, `width` x `height`: slabs `tile`px
 * square (a whole multiple of the 16px art), laid out as the board lays them,
 * with the first row starting `top`px down. One image rather than hundreds of
 * tiles, so the background is a single element; each slab is drawn once and
 * placed with <use>.
 */
export function menuFloorImage(width: number, height: number, tile: number, top: number): string {
  const scale = tile / 16;
  const slabs = MENU_FLOOR_COLORS.flatMap((palette, tone) =>
    FLOOR_SPRITES.map((rows, layout) => {
      const byColor = new Map<string, string>();
      for (const r of spriteRuns(rows, palette)) {
        const d = `M${r.x * scale} ${r.y * scale}h${r.width * scale}v${scale}h-${r.width * scale}z`;
        byColor.set(r.fill, (byColor.get(r.fill) ?? "") + d);
      }
      const paths = [...byColor].map(([fill, d]) => `<path fill="${fill}" d="${d}"/>`).join("");
      return `<g id="f${tone}${layout}">${paths}</g>`;
    })
  ).join("");
  const uses: string[] = [];
  for (let row = 0; top + row * tile < height; row++) {
    for (let col = 0; col * tile < width; col++) {
      const { tone, layout } = floorSlab(col, row);
      uses.push(`<use href="#f${tone}${layout}" x="${col * tile}" y="${top + row * tile}"/>`);
    }
  }
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" ` +
    `shape-rendering="crispEdges"><defs>${slabs}</defs>${uses.join("")}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
