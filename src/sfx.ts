import bombBoomUrl from "./assets/sfx/bomb-boom.wav";
import bombRumbleUrl from "./assets/sfx/bomb-rumble.wav";
import pickupUrl from "./assets/sfx/pickup.wav";
import kickUrl from "./assets/sfx/kick.wav";
import clickUrl from "./assets/sfx/click.wav";
import achievementUrl from "./assets/sfx/achievement.wav";

// ---------------------------------------------------------------------------
// Sound effects: short, synthesized 8-bit-style clips played through the Web
// Audio API rather than <audio> elements, so overlapping plays (two bombs
// going off close together) don't cut each other off -- every play gets its
// own buffer source.
//
// Browsers refuse to let an AudioContext actually *play* before a real user
// gesture, so nothing here can be heard until unlockAudio() has been called
// from one (a click, a keydown). Call it from every button that might be the
// first thing a player ever clicks -- in practice, every button in the menu.
//
// Decoding, unlike playing, needs no gesture -- so it happens the moment this
// module loads (see the bottom of the file), not when a button is first
// clicked. Without that, the very first click of a session would fire before
// its own sound had finished decoding and come out silent, which is a bad
// first impression for something that's supposed to feel satisfying.
//
// setSoundEnabled backs the menu's SOUND toggle, and this is the only place
// it is enforced -- callers just keep calling playSfx() as normal, and muting
// is invisible to them.
// ---------------------------------------------------------------------------

export type SfxKind = "bombBoom" | "bombRumble" | "pickup" | "kick" | "click" | "achievement";

const SOURCES: Record<SfxKind, string> = {
  bombBoom: bombBoomUrl,
  bombRumble: bombRumbleUrl,
  pickup: pickupUrl,
  kick: kickUrl,
  click: clickUrl,
  // the rising chime under the unlock pop-up (AchievementToast)
  achievement: achievementUrl,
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

/** Creates the context once and reuses it -- constructing one needs no gesture, only resuming it does. */
function ensureContext(): AudioContext | null {
  if (ctx) return ctx;
  const Ctor = getAudioContextCtor();
  if (!Ctor) return null;
  ctx = new Ctor();
  return ctx;
}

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
 * Lets an already-constructed context actually make sound. Call this from
 * inside a real user gesture handler (a click or keydown) -- calling it any
 * other time either does nothing (no AudioContext available) or is silently
 * ignored by the browser (no gesture backing it). Decoding was already
 * started at module load (see the bottom of the file); this only re-kicks it
 * off as a fallback in the unlikely case that never ran.
 */
export function unlockAudio(): void {
  const context = ensureContext();
  if (!context) return;
  if (context.state === "suspended") void context.resume();
  if (!loaded) loaded = decodeAll(context);
}

/** The menu's SOUND toggle. Defaults to on: silence is an opt-out, not the initial state. */
let soundEnabled = true;

export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled;
}

/**
 * Fires a clip. A silent no-op if sound is muted, there's no context yet, or
 * the clip hasn't finished decoding -- but not if the context is still
 * technically "suspended": resume() is asynchronous and hasn't necessarily
 * settled by the time the very same click's own playSfx() call runs, and
 * starting a buffer source against a context mid-resume queues correctly
 * rather than dropping the sound. Requiring "running" here would make the
 * first click of every session silent for no benefit.
 */
export function playSfx(kind: SfxKind): void {
  if (!soundEnabled) return;
  if (!ctx) return;
  const buffer = buffers.get(kind);
  if (!buffer) return;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  source.start();
}

// Kicked off the moment this module loads rather than waiting for a gesture:
// decoding needs no gesture, only resuming the context (inside unlockAudio)
// does, so by the time any button is actually clicked -- including the very
// first one of the session -- every clip is, in practice, already sitting in
// memory ready to play.
{
  const context = ensureContext();
  if (context) loaded = decodeAll(context);
}
