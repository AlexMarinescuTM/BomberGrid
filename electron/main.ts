import { BrowserWindow, Menu, app, net, protocol, screen } from "electron";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { APP_ORIGIN, APP_SCHEME, APP_START_URL, fileForAppUrl, initialContentSize, isFullscreenToggle } from "./appShell.ts";

// ---------------------------------------------------------------------------
// The Windows desktop app: one window running the same built game the web
// version serves (dist/), from its own app://bomber-grid address (see
// appShell.ts for why). Built to dist-electron/main.js by
// vite.electron.config.ts and packaged by electron-builder (`npm run package`).
// ---------------------------------------------------------------------------

/** The built game: dist/ next to dist-electron/, inside the app's package once installed. */
const GAME_ROOT = path.join(app.getAppPath(), "dist");

// Must be declared before the app is ready. "standard" makes /assets/... resolve
// like on the web, "secure" gives it a proper origin for localStorage, and
// supportFetchAPI is what lets sfx.ts fetch() the sound clips.
protocol.registerSchemesAsPrivileged([
  { scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

// One copy at a time: a second launch just brings the first window back. Two
// copies would also fight over the same save.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let window: BrowserWindow | null = null;

  app.on("second-instance", () => {
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });

  app.whenReady().then(() => {
    protocol.handle(APP_SCHEME, (request) => {
      const file = fileForAppUrl(GAME_ROOT, request.url);
      if (!file) return new Response("Not found", { status: 404 });
      return net.fetch(pathToFileURL(file).toString());
    });

    // No menu bar, and with it none of its shortcuts (reload, zoom, devtools):
    // a game has no use for them, and Ctrl+R mid-round would lose the round.
    Menu.setApplicationMenu(null);

    const size = initialContentSize(screen.getPrimaryDisplay().workAreaSize);
    window = new BrowserWindow({
      ...size,
      useContentSize: true,
      minWidth: 400,
      minHeight: 300,
      title: "Bomber Grid",
      backgroundColor: "#0a0a12", // PAL.void, so there's no white flash before the first frame
      show: false,
      webPreferences: {
        // a desktop game can make sound from the start, without a first click
        autoplayPolicy: "no-user-gesture-required",
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
      },
    });
    const win = window;
    win.once("ready-to-show", () => win.show());

    win.webContents.on("before-input-event", (event, input) => {
      if (!isFullscreenToggle(input)) return;
      event.preventDefault();
      win.setFullScreen(!win.isFullScreen());
    });

    // The game never leaves its own pages or opens windows; refuse anything that tries.
    win.webContents.on("will-navigate", (event, url) => {
      if (!url.startsWith(`${APP_ORIGIN}/`)) event.preventDefault();
    });
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));

    // EXIT in the menu closes the window (see desktop.ts); that ends the app.
    win.on("closed", () => {
      window = null;
    });

    void win.loadURL(APP_START_URL);
  });

  app.on("window-all-closed", () => app.quit());
}
