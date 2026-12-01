/**
 * Whether the game is running as the Windows desktop app rather than in a
 * browser tab. The app serves the game from its own app:// address
 * (electron/appShell.ts), which no browser ever does, so the page's protocol
 * says which one it is. A test pins the two together.
 *
 * What changes in the app: EXIT really quits, and CONTROLS lists the
 * fullscreen key.
 */
export function isDesktopApp(protocol: string = typeof location === "undefined" ? "" : location.protocol): boolean {
  return protocol === DESKTOP_PROTOCOL;
}

/** The desktop app's address scheme, with the colon `location.protocol` reports. */
export const DESKTOP_PROTOCOL = "app:";

/** In the desktop app, the keys that switch fullscreen on and off (see electron/appShell.ts). */
export const FULLSCREEN_KEYS = "F11 / ALT+ENTER";
