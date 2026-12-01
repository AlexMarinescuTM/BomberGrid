# Bomber Grid

A grid-based bomb-dropping arcade game for the browser, built with React, TypeScript and Vite. Bomb your way through a procedurally generated grid, break crates for power-ups, and clear the enemies before they catch you.

## Playing it

Requires [Node.js](https://nodejs.org/) 22 or later.

```bash
git clone https://github.com/AlexMarinescuTM/BomberGrid.git
cd BomberGrid
npm install
npm run dev
```

`npm run dev` starts the Vite dev server and prints a local URL (typically `http://localhost:5173`) — open it in a browser to play.

### Windows desktop app

`npm run package` builds a stand-alone `release/BomberGrid.exe` (Electron, about 105 MB). It needs no install: copy it anywhere and run it. It isn't code-signed, so the first time Windows SmartScreen may warn about it; choose **More info → Run anyway**. In the app, F11 or Alt+Enter toggles fullscreen and EXIT closes it. Its progress and achievements are saved apart from the browser version's. `npm run app` builds the game and opens it in the desktop window without packaging.

**Controls:** Arrow keys / WASD to move, Space to place a bomb, P to pause and resume, M to mute and unmute, Esc to quit to the menu. The same list is under CONTROLS in the main menu. Grid size, difficulty and sound are under OPTIONS, and PROGRESS shows how many stages you've cleared on each difficulty (saved in your browser). ACHIEVEMENTS lists the eleven achievements, locked and unlocked, each with what it takes to earn it. Unlocking one shows a small pop-up with a chime.

**Goal:** one crate on every board hides the exit door. Blow it open, defeat every enemy so the door unlocks, then walk through it to clear the stage. Clear all 3 stages to finish the game on that difficulty; a game over sends you back to stage 1.

## Other commands

| Command | What it does |
|---|---|
| `npm run build` | Type-checks the project and builds a production bundle to `dist/` |
| `npm run preview` | Serves that production build locally |
| `npm test` | Runs the test suite (Vitest) |
| `npm run lint` | Runs ESLint |
| `npm run app` | Builds the game and opens it in the Windows desktop window |
| `npm run package` | Builds the portable Windows app, `release/BomberGrid.exe` |

## Branches

- **`dev`** — active development happens here. Open pull requests against `dev`.
- **`main`** — kept in sync with `dev` and promoted via pull request once changes are ready.

Every push to `dev`, and every pull request into `dev` or `main`, runs the test suite automatically via GitHub Actions (see [`.github/workflows/test.yml`](.github/workflows/test.yml)).
