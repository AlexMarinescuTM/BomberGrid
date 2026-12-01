import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  APP_ORIGIN,
  APP_SCHEME,
  APP_START_URL,
  fileForAppUrl,
  initialContentSize,
  isFullscreenToggle,
} from "../electron/appShell.ts";
import { DESKTOP_PROTOCOL, isDesktopApp } from "../src/desktop.ts";

// The desktop app's main process (electron/main.ts) needs Electron to run, so
// its decisions live in appShell.ts and are tested here on their own. The
// window itself -- fullscreen keys, EXIT quitting, sounds loading, the save
// surviving a restart -- was checked by running the app.

const ROOT = path.resolve("/games/bomber-grid/dist");
const inRoot = (...parts: string[]) => path.join(ROOT, ...parts);

describe("the app's own address", () => {
  it("is app://bomber-grid, starting at index.html", () => {
    expect(APP_ORIGIN).toBe("app://bomber-grid");
    expect(APP_START_URL).toBe("app://bomber-grid/index.html");
  });

  // The game tells it is in the desktop app from the page's protocol.
  it("is the protocol the game recognises as the desktop app", () => {
    expect(`${APP_SCHEME}:`).toBe(DESKTOP_PROTOCOL);
    expect(new URL(APP_START_URL).protocol).toBe(DESKTOP_PROTOCOL);
  });
});

describe("fileForAppUrl", () => {
  it("serves the page and the built assets from the game's folder", () => {
    expect(fileForAppUrl(ROOT, "app://bomber-grid/index.html")).toBe(inRoot("index.html"));
    expect(fileForAppUrl(ROOT, "app://bomber-grid/assets/index-abc123.js")).toBe(inRoot("assets", "index-abc123.js"));
    expect(fileForAppUrl(ROOT, "app://bomber-grid/assets/achievement-BdYPdhvz.wav")).toBe(
      inRoot("assets", "achievement-BdYPdhvz.wav")
    );
  });

  it("treats the bare address as the page", () => {
    expect(fileForAppUrl(ROOT, "app://bomber-grid/")).toBe(inRoot("index.html"));
    expect(fileForAppUrl(ROOT, "app://bomber-grid")).toBe(inRoot("index.html"));
  });

  it("ignores the query string and fragment", () => {
    expect(fileForAppUrl(ROOT, "app://bomber-grid/index.html?x=1#top")).toBe(inRoot("index.html"));
  });

  it("decodes escaped characters in a file name", () => {
    expect(fileForAppUrl(ROOT, "app://bomber-grid/assets/bomb%20svg.png")).toBe(inRoot("assets", "bomb svg.png"));
  });

  // The URL itself resolves a leading .. (escaped or not) before the path is
  // read, so it can only ever land back inside the folder.
  it.each([
    ["..", "app://bomber-grid/../secret.txt"],
    ["escaped ..", "app://bomber-grid/%2e%2e/secret.txt"],
    ["several", "app://bomber-grid/assets/../../../secret.txt"],
  ])("can't climb out of the folder with %s: it stops at the top", (_label, url) => {
    expect(fileForAppUrl(ROOT, url)).toBe(inRoot("secret.txt"));
  });

  it.each([
    ["climbing out with an escaped slash", "app://bomber-grid/assets/..%2f..%2fsecret.txt"],
    ["climbing out with an escaped backslash", "app://bomber-grid/assets/..%5c..%5csecret.txt"],
    ["climbing out with a plain backslash", "app://bomber-grid/assets/..\\..\\secret.txt"],
    // refused even where it stays inside: on Windows this would be a real
    // file, elsewhere a file with a backslash in its name, and the same URL
    // must mean the same thing on every platform
    ["a backslash anywhere, even one that stays inside", "app://bomber-grid/assets%5cindex.js"],
    ["another host", "app://elsewhere/index.html"],
    ["another scheme", "https://bomber-grid/index.html"],
    ["broken escapes", "app://bomber-grid/%E0%A4%A"],
    ["not a URL at all", "not a url"],
  ])("refuses anything that isn't the game's own file: %s", (_label, url) => {
    expect(fileForAppUrl(ROOT, url)).toBeNull();
  });
});

describe("initialContentSize", () => {
  it.each([
    // [work area, expected]
    [{ width: 1920, height: 1040 }, { width: 800, height: 600 }], // 1080p: 2x would be 1200 tall
    [{ width: 2560, height: 1392 }, { width: 1600, height: 1200 }], // 1440p
    [{ width: 3840, height: 2112 }, { width: 2400, height: 1800 }], // 4K at 100%
    [{ width: 2560, height: 1600 }, { width: 1600, height: 1200 }], // 16:10, limited by height
  ])("opens at the largest whole multiple of 800x600 that fits %o", (workArea, expected) => {
    expect(initialContentSize(workArea)).toEqual(expected);
  });

  it("never opens smaller than the game's own 800x600, even on a tiny screen", () => {
    expect(initialContentSize({ width: 1024, height: 600 })).toEqual({ width: 800, height: 600 });
  });

  it("leaves room for the window's title bar", () => {
    // exactly 1200 tall would fit 2x only by hiding the title bar off-screen
    expect(initialContentSize({ width: 3000, height: 1200 })).toEqual({ width: 800, height: 600 });
  });
});

describe("isFullscreenToggle", () => {
  const key = (k: string, alt = false, type = "keyDown") => ({ type, key: k, alt });

  it("is F11, or Alt+Enter", () => {
    expect(isFullscreenToggle(key("F11"))).toBe(true);
    expect(isFullscreenToggle(key("Enter", true))).toBe(true);
  });

  // Enter alone confirms the game's quit dialog, and Escape opens it.
  it("leaves the game's own keys alone: Enter without Alt, Escape", () => {
    expect(isFullscreenToggle(key("Enter"))).toBe(false);
    expect(isFullscreenToggle(key("Escape"))).toBe(false);
    expect(isFullscreenToggle(key("F11", false, "keyUp"))).toBe(false);
  });
});

describe("isDesktopApp", () => {
  it("is true only on the app's own protocol", () => {
    expect(isDesktopApp("app:")).toBe(true);
    expect(isDesktopApp("http:")).toBe(false);
    expect(isDesktopApp("https:")).toBe(false);
    expect(isDesktopApp("file:")).toBe(false);
  });
});
