import bombBoomUrl from "./assets/sfx/bomb-boom.wav";
import bombRumbleUrl from "./assets/sfx/bomb-rumble.wav";
import pickupUrl from "./assets/sfx/pickup.wav";
import kickUrl from "./assets/sfx/kick.wav";

// ---------------------------------------------------------------------------
// Sound effects. Short, synthesized 8-bit-style clips played through the Web
// Audio API rather than <audio> elements, so overlapping plays (two bombs
// going off close together) don't cut each other off -- every play() gets its
// own buffer source.
//
// Browsers refuse to run an AudioContext before a real user gesture, so
// nothing here can play until unlockAudio() has been called from one (a
// click, a keydown). Call it once, from the menu's PLAY button.
// ---------------------------------------------------------------------------

export type SfxKind = "bombBoom" | "bombRumble" | "pickup" | "kick";

const SOURCES: Record<SfxKind, string> = {
  bombBoom: bombBoomUrl,
  bombRumble: bombRumbleUrl,
  pickup: pickupUrl,
  kick: kickUrl,
};

/**
 * jsdom (the test environment) has no Web Audio API at all, and a real
 * browser tab can decline to give one out too. Every entry point below checks
 * this once and no-ops rather than throwing, so sound is additive: nothing
 * that plays a sound effect needs to know whether audio actually works here.
 */
function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  return window.AudioContext ?? null;
}

let ctx: AudioContext | null = null;
const buffers = new Map<SfxKind, AudioBuffer>();
let loaded: Promise<void> | null = null;

function decodeAll(context: AudioContext): Promise<void> {
  const kinds = Object.keys(SOURCES) as SfxKind[];
  return Promise.all(
    kinds.map(async (kind) => {
      const response = await fetch(SOURCES[kind]);
      const bytes = await response.arrayBuffer();
      buffers.set(kind, await context.decodeAudioData(bytes));
    })
  ).then(() => undefined);
}

/**
 * Unlocks audio and starts decoding every clip. Call this from inside a real
 * user gesture handler (a click or keydown) -- calling it any other time
 * either does nothing (no AudioContext available) or is silently ignored by
 * the browser (no gesture backing it).
 */
export function unlockAudio(): void {
  const Ctor = getAudioContextCtor();
  if (!Ctor) return;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === "suspended") void ctx.resume();
  if (!loaded) loaded = decodeAll(ctx);
}

/** Fires a clip. A silent no-op if audio isn't unlocked yet or the clip hasn't finished decoding. */
export function playSfx(kind: SfxKind): void {
  if (!ctx || ctx.state !== "running") return;
  const buffer = buffers.get(kind);
  if (!buffer) return;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  source.start();
}
