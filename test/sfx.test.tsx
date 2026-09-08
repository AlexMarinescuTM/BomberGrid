import { describe, expect, it } from "vitest";
import {
  playSfx,
  setMusicEnabled,
  setSoundEnabled,
  startMusic,
  stopMusic,
  unlockAudio,
} from "../src/sfx";

// jsdom has no Web Audio API at all (confirmed: window.AudioContext is
// undefined here), which stands in for the real case of a browser declining
// to give one out. Everything in sfx.ts has to survive that silently, since
// callers -- bomb detonation, a pickup, a kick -- must never let "is sound
// available" leak into their own logic.
describe("sfx without a Web Audio API", () => {
  it("does not throw when unlocking", () => {
    expect(() => unlockAudio()).not.toThrow();
  });

  it("does not throw playing any clip, unlocked or not", () => {
    expect(() => playSfx("bombBoom")).not.toThrow();
    expect(() => playSfx("bombRumble")).not.toThrow();
    expect(() => playSfx("pickup")).not.toThrow();
    expect(() => playSfx("kick")).not.toThrow();
    expect(() => playSfx("click")).not.toThrow();

    unlockAudio();
    expect(() => playSfx("bombBoom")).not.toThrow();
  });

  it("does not throw starting or stopping the theme, called any number of times", () => {
    expect(() => startMusic()).not.toThrow();
    expect(() => startMusic()).not.toThrow(); // every menu button calls this; must be idempotent
    expect(() => stopMusic()).not.toThrow();
    expect(() => stopMusic()).not.toThrow(); // stopping twice must not throw either
  });

  // The two toggles' actual effect (a muted playSfx()/a stopped theme) needs a
  // real AudioContext to observe and is verified live in a browser instead --
  // see the PR/commit notes. This just pins that flipping them, in any order
  // or combination, and then using audio normally, never throws.
  it("does not throw toggling MUSIC/SOUND on or off, before or after other calls", () => {
    expect(() => setSoundEnabled(false)).not.toThrow();
    expect(() => playSfx("click")).not.toThrow();
    expect(() => setSoundEnabled(true)).not.toThrow();

    expect(() => setMusicEnabled(false)).not.toThrow();
    expect(() => startMusic()).not.toThrow(); // must not override an explicit "off"
    expect(() => setMusicEnabled(true)).not.toThrow();
  });
});
