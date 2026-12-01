import { defineConfig } from "vite";

// Builds the desktop app's main process (electron/main.ts) to
// dist-electron/main.js. An SSR build: it runs in Node inside Electron, so
// Node's built-ins and `electron` stay as imports rather than being bundled.
// The game itself is still built by the regular vite.config.ts, to dist/.
export default defineConfig({
  // the web build's public/ files belong to the game in dist/, not here
  publicDir: false,
  build: {
    ssr: "electron/main.ts",
    outDir: "dist-electron",
    emptyOutDir: true,
    target: "node22",
    rollupOptions: {
      output: { format: "es", entryFileNames: "main.js" },
    },
  },
  ssr: {
    // never bundle Electron itself: it is provided by the runtime
    external: ["electron"],
  },
});
