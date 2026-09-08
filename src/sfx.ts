import bombBoomUrl from "./assets/sfx/bomb-boom.wav";
import bombRumbleUrl from "./assets/sfx/bomb-rumble.wav";
import pickupUrl from "./assets/sfx/pickup.wav";
import kickUrl from "./assets/sfx/kick.wav";
import clickUrl from "./assets/sfx/click.wav";
import themeUrl from "./assets/music/theme.wav";

// ---------------------------------------------------------------------------
// Audio. Short, synthesized 8-bit-style clips and a looping theme, all played
// through the Web Audio API rather than <audio> elements -- one-shot clips so
// overlapping plays (two bombs going off close together) don't cut each other
// off, and the theme so it can loop sample-accurately with no gap at the seam.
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
// ---------------------------------------------------------------------------

export type SfxKind = "bombBoom" | "bombRumble" | "pickup" | "kick" | "click";

const SOURCES: Record<SfxKind, string> = {
  bombBoom: bombBoomUrl,
  bombRumble: bombRumbleUrl,
  pickup: pickupUrl,
  kick: kickUrl,
  click: clickUrl,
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

/**
 * Fires a clip. A silent no-op if there's no context yet or the clip hasn't
 * finished decoding -- but not if the context is still technically
 * "suspended": resume() is asynchronous and hasn't necessarily settled by the
 * time the very same click's own playSfx() call runs, and starting a buffer
 * source against a context mid-resume queues correctly rather than dropping
 * the sound. Requiring "running" here would make the first click of every
 * session silent for no benefit.
 */
export function playSfx(kind: SfxKind): void {
  if (!ctx) return;
  const buffer = buffers.get(kind);
  if (!buffer) return;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  source.start();
}

// --- background music -------------------------------------------------------
// A single looping theme, independent of the one-shot clips above: it needs
// to start once and keep playing across screens (menu, gameplay, the game-over
// overlay) rather than fire-and-forget, so it gets its own small bit of state
// instead of living in `buffers`.

/** Quieter than the effects, so a bomb going off still cuts through it. */
const MUSIC_VOLUME = 0.35;

let musicLoading: Promise<AudioBuffer> | null = null;
let musicSource: AudioBufferSourceNode | null = null;
let musicGain: GainNode | null = null;

function decodeMusic(context: AudioContext): Promise<AudioBuffer> {
  if (!musicLoading) {
    musicLoading = fetch(themeUrl)
      .then((response) => response.arrayBuffer())
      .then((bytes) => context.decodeAudioData(bytes));
  }
  return musicLoading;
}

/**
 * Starts the theme looping, if it isn't already. Safe to call repeatedly --
 * every menu button does, since any of them might be the click that first
 * unlocks audio -- only the first call that actually lands starts anything.
 */
export function startMusic(): void {
  const context = ensureContext();
  if (!context) return;
  if (context.state === "suspended") void context.resume();
  if (musicSource) return; // already playing

  decodeMusic(context).then((buffer) => {
    if (musicSource) return; // a concurrent call already started it while this one was decoding
    musicGain = context.createGain();
    musicGain.gain.value = MUSIC_VOLUME;
    musicGain.connect(context.destination);
    musicSource = context.createBufferSource();
    musicSource.buffer = buffer;
    musicSource.loop = true; // the buffer is exactly one bar-aligned phrase, so this loops seamlessly
    musicSource.connect(musicGain);
    musicSource.start();
  });
}

/** Stops the theme. Exposed for symmetry (a future mute toggle, tests) -- nothing calls it yet. */
export function stopMusic(): void {
  musicSource?.stop();
  musicSource?.disconnect();
  musicSource = null;
  musicGain?.disconnect();
  musicGain = null;
}

// Kicked off the moment this module loads rather than waiting for a gesture:
// decoding needs no gesture, only resuming the context (inside
// unlockAudio/startMusic) does, so by the time any button is actually
// clicked -- including the very first one of the session -- everything is, in
// practice, already sitting in memory ready to play.
{
  const context = ensureContext();
  if (context) {
    loaded = decodeAll(context);
    void decodeMusic(context);
  }
}
