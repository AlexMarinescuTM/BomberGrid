import path from "node:path";

// ---------------------------------------------------------------------------
// The desktop app's pure decisions, kept apart from main.ts so they can be
// unit-tested without Electron: which built file an app:// address means, and
// how big to open the window.
// ---------------------------------------------------------------------------

/**
 * The game is served from its own address, app://bomber-grid, rather than
 * opened as files from disk. Two reasons:
 *   - Chromium won't fetch() file:// URLs, and the sound effects load through
 *     fetch() (sfx.ts), so from disk the game would run silent.
 *   - The address is the origin the browser keys localStorage to. A fixed one
 *     keeps progress and achievements across updates; a file path would change
 *     with the install folder and lose them.
 * It also means the web build's absolute paths (/assets/...) work unchanged.
 */
export const APP_SCHEME = "app";
export const APP_HOST = "bomber-grid";
export const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`;
export const APP_START_URL = `${APP_ORIGIN}/index.html`;

/**
 * The file under `root` (the built game) that an app:// URL asks for, or null
 * for anything that isn't ours: another host, or a path that climbs out of
 * `root`, however it's encoded.
 */
export function fileForAppUrl(root: string, url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== `${APP_SCHEME}:` || parsed.host !== APP_HOST) return null;
  let relative: string;
  try {
    relative = decodeURIComponent(parsed.pathname);
  } catch {
    return null; // malformed escapes
  }
  // A backslash separates folders on Windows but is an ordinary character
  // anywhere else. No built file has one in its name, so it is refused on every
  // platform rather than leaving the answer to depend on which one this is.
  if (relative.includes("\\")) return null;
  if (relative === ""|| relative === "/") relative = "/index.html";
  const base = path.resolve(root);
  const file = path.resolve(base, `.${relative}`);
  return file.startsWith(base + path.sep) ? file : null;
}

/** The game's fixed screen, as in layout.ts. */
const SCREEN = { width: 800, height: 600 };

/** Room left for the window's title bar and frame when sizing it to the work area. */
const FRAME_ALLOWANCE = 48;

/**
 * The window's starting inner size: the game's 800x600 at the largest whole
 * multiple that fits the screen's work area (the desktop minus the taskbar).
 * Whole multiples keep the pixel art crisp, the same rule GameShell uses
 * inside the window, so the game fills it exactly.
 */
export function initialContentSize(workArea: { width: number; height: number }): { width: number; height: number } {
  const fit = Math.min(workArea.width / SCREEN.width, (workArea.height - FRAME_ALLOWANCE) / SCREEN.height);
  const scale = Math.max(1, Math.floor(fit));
  return { width: SCREEN.width * scale, height: SCREEN.height * scale };
}

/** Whether a key press toggles fullscreen: F11, or Alt+Enter as in most PC games. */
export function isFullscreenToggle(input: { type: string; key: string; alt: boolean }): boolean {
  if (input.type !== "keyDown") return false;
  return input.key === "F11" || (input.alt && input.key === "Enter");
}
