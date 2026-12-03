# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**Keep this file current.** Any change that makes something here inaccurate, or that a future agent would need to know (commands, the branch/PR flow, architecture conventions, game rules, testing approach, known open items), updates this file in the same branch and PR.

## What this is

Bomber Grid, a grid-based bomb-dropping arcade game for the browser (repo: `AlexMarinescuTM/BomberGrid`): React 19 + TypeScript + Vite 8, no game engine and no runtime dependencies beyond React and a pixel font. All art is hand-authored pixel sprites rendered as SVG; all sound is six pre-synthesized WAV clips. Node 22+. It also ships as a Windows desktop app (Electron), the same build in its own window; see "Desktop app" below.

## Commands

```bash
npm run dev        # Vite dev server, http://localhost:5173
npm test           # whole suite once (vitest run)
npm run build      # tsc -b (typecheck app + tests + node configs), then vite build
npm run lint       # eslint -- not clean, see "Known open items"
npm run preview    # serve the production build

npm run app        # build, then run the desktop app (Electron) from the build
npm run package    # build, then package release/BomberGrid.exe (portable, unsigned, Windows x64) -- only when the owner asks, from main

npx vitest                                   # watch mode
npx vitest run test/drops.test.ts            # one file
npx vitest run -t "bomb capacity"            # tests whose name matches
npx vitest run --project node                # only the pure-logic suite (or --project dom)
```

**Windows gotcha:** vitest 4.1.12 fails to collect *any* test (`Cannot read properties of undefined (reading 'config')`) when the project path reaches it with a lowercase drive letter (`e:\...`). PowerShell normalises to `E:` and works; Git Bash (`/e/...`) and a `cd e:\` in cmd do not. Run tests from PowerShell or an upper-case `E:` path. CI (Linux) is unaffected.

## How changes land (enforced on GitHub)

A ruleset ("PR gate: dev and main") protects **both `dev` and `main`**: no direct pushes, no force-push or deletion, changes only by pull request, and the PR can merge only once the `tests-and-build` check passes. **Nobody can bypass it**, admins included.

**The owner's PR rules:**

1. Changes reach `main` through a PR **from `dev` into `main`**.
2. Opening a PR runs the gate (the `tests-and-build` check).
3. If the gate passes, the PR can be merged.
4. If the gate fails, the PR cannot be merged. It needs a new commit that fixes the failure.
5. Every new commit added to a PR runs the gate again, and rules 3 and 4 apply to that run.
6. A PR from any other branch is gated the same way, and rules 3 and 4 apply there too.

In practice, because `dev` takes no direct pushes:

- **A change** starts on a branch cut from `dev`, goes through a PR into `dev` (gated, rule 6), and reaches `main` with the next `dev` → `main` PR (rules 1–5).
- **A fix for a failing `dev` → `main` PR** takes the same route: a branch, then a PR into `dev`. Merging it adds a new commit to the open `dev` → `main` PR, so its gate runs again (rule 5).

Notes:

- The check is the job in `.github/workflows/test.yml`: `npm ci`, `npm test`, `npm run build`. The job's `name: tests-and-build` *is* the required check; renaming it leaves every PR waiting forever unless the ruleset is updated too.
- The same workflow also runs on pushes to `dev`/`main`, every Monday 06:00 UTC, and on demand (Actions → Test → Run workflow). The schedule and the button only use `main`'s copy of the file.
- "Require branch up to date" is deliberately **off**: each `dev` → `main` merge commit would otherwise leave `dev` permanently "out of date", and updating `dev` would itself need another PR.
- Lint is not part of the gate (it isn't clean yet).

**Owner's standing rule for every code change:**

1. **Create a new branch first**, cut from an up-to-date `dev`, and change the code only on that branch.
2. **Stage the changed files** (`git add`) when the change is done and verified.
3. **Stop there.** The owner checks the staged files before anything else happens. Don't commit, push, or open/merge PRs unless the owner explicitly asks for it in that turn.

Implementing and verifying a change is not permission to commit it, and neither is a loose phrase like "move it to the branch".

## Architecture

### Screens and layout

`App.tsx` switches between three screens (`Menu`, `Bomberman`, an exit screen) inside `GameShell`. Every screen is a fixed **800×600** (`layout.ts`); `GameShell` scales that one screen to the window by a whole-number factor so the pixel art stays crisp. Nothing measures the DOM or the viewport: every chrome row has a declared height, and the board gets exactly what's left. The grid-size setting changes **tile size, not window size** (`cellSizeFor`). `App` also draws the achievement pop-up over whichever screen is up (see "Achievements" below), positioned on `GameShell`'s screen box.

**The menu** (`Menu.tsx`):
- The main buttons are PLAY, PROGRESS, ACHIEVEMENTS, OPTIONS, CONTROLS and EXIT. Each of the middle four opens a screen in place of the buttons, under the same title, built on `SubScreen`: a heading, its rows, and BACK. Escape also goes back.
- OPTIONS holds the settings (grid size, difficulty, sound) and a BACKGROUNDS button, which opens the BACKGROUNDS screen in place of OPTIONS (see below). PROGRESS shows the saved progress (see `progress.ts` below). ACHIEVEMENTS lists every achievement, one under the other, in a Steam-style layout (the owner's request).
  - Each row has its icon on the left, its name on top beside it, and a few-word `description` underneath. A locked one shows its icon greyed. A counted one that isn't done yet shows how far along it is on the right (`7/25`).
  - Eleven rows don't fit the frame, so the list scrolls inside the declared `ACHIEVEMENT_LIST_H` (`layout.ts`, 380px). It's focusable, so the keyboard can scroll it too.
    - It's the menu's tallest screen. A test in `test/layout.test.ts` adds up its heights against the column under the title and wants some slack, so lowering the title further or growing the list fails there first.
  - There is no hover tooltip any more: everything it showed is on the row.
- **BACKGROUNDS** (`BackgroundsPanel`, opened from OPTIONS; BACK and Escape go back to OPTIONS, not the main buttons) lists the four backgrounds (see "Backgrounds" below), one button-row each, in the declared `BACKGROUND_ROW_H` (`layout.ts`, 56px).
  - Each row shows the background's crate, rock, bomb and player at 32px on a strip of floor, then its name. The bomb and player are their first frame, and the 16px tiles are drawn at 2×.
  - A locked row is disabled, its art greyed with `lockedPalette`. It says what unlocks it on two lines ("BEAT EASY ON" / "EVERY GRID SIZE"), and how many grid sizes are done on the right (`1/3`).
  - The picked row is `aria-pressed`, ringed in gold, and says SELECTED. Picking one stays on the screen.
  - A test in `test/layout.test.ts` checks the screen fits under the title, and that a row has room for its art and its two lines.
- **The menu's background is the board's floor, still** (the owner's pick from a set of still options; the animated backdrop it replaced was turned down: "no more flying objects").
  - `MenuBackdrop.tsx` draws it behind every menu screen; the art is "the menu's floor" in `pixelArt.ts`.
  - The board's own slabs (`FLOOR_SPRITES`), laid out as the board lays them (`floorSlab`, which `floorImage` also uses), at 32px (`MENU_TILE`, a clean 2× of the 16px art).
  - Its colours are `FLOOR_COLORS` tinted 45% of the way to the menu's indigo (`MENU_FLOOR_COLORS` = `tintPalette(..., MENU_INDIGO, MENU_FLOOR_TINT)`).
  - 600px is 18.75 rows, so the rows start at `MENU_FLOOR_TOP` (-4px) and are cut evenly at the top and the bottom.
  - It's one SVG image on one element (`menuFloorImage`: six slabs defined once, then a `<use>` per tile), built once at module load. Nothing on it moves, there are no keyframes, and there's nothing for reduced motion to switch off.
  - Hidden from screen readers and the mouse, at `zIndex` 0 under the title and the buttons' column (both `zIndex` 1).
  - The game and exit screens keep the plain dark.
- **The title sits lower than the frame's padding** (the owner asked for it a bit further down): `MENU_TITLE_DROP` (19px) centres it on the floor's second row of slabs. It's worked out from the floor, so moving the floor moves the title with it. The buttons' column is centred in what's left below.
- Every menu button, including BACK, uses `primaryButtonStyle`'s lettering and size (12px, 16px/24px padding), sized up from the in-game overlay buttons. Only the colour differs. A test pins that they match.
- **Progress, achievements and the beaten boards are saved; settings are not**, and that includes which background is picked. The rest of this list is about progress; achievements and the beaten boards follow the same rules (see "Achievements" and "Backgrounds").
  - `App` loads progress from `localStorage` on start.
  - When `Bomberman` reports a cleared stage through `onStageCleared`, `App` saves only if that stage is a new best for the difficulty.
  - **Several tabs share the one save.** A clear is applied to the save as it stands now (re-read with `loadProgress()`), never to the tab's own copy, so it can't wipe another tab's progress or undo its reset. A `storage` event listener keeps the menu in step with other tabs.
  - `Bomberman` re-reports a cleared stage whenever `onStageCleared` changes identity.
    - `App` keeps that callback stable for the round (`useCallback` on the difficulty and grid size), and leaves state untouched when nothing changed (`isSameProgress`, `isSameBeatenBoards`).
    - Removing both turns a cleared stage into an infinite report → re-render → report loop. That was checked: the test run hangs rather than failing, so CI would hang too.

### Game logic vs rendering

- **`useBombermanGame.ts`** owns all game state and rules: grid, player, enemies, bombs, pickups, power-ups, lives, win/lose, stages, pause, restart. `startStage(n)` builds a fresh round; `restart()` is `startStage(1)` and `nextStage()` is `startStage(stage + 1)`. It also listens for the gameplay keys (arrows/WASD, Space).
- **`bomberman.tsx`** renders that state and owns the *UI-only* keys: P (pause), Esc (quit dialog), M (mute). Both P and the quit dialog pause through the hook's `setPaused`; `pausedByPlayer` remembers whether closing the dialog should land back on the pause.
- **Pure modules** hold the rules the hook calls, each unit-tested on its own: `blast.ts` (footprint), `collision.ts` (walkability, contact on tweened positions), `enemyAI.ts` (how enemies pick a step, and dodging), `enemyKinds.ts` (the three enemy types: speed, chase chance, crate passing, step timing), `bombKick.ts`, `bombPickups.ts` (what crates drop), `powerUps.ts` (power-up kinds, enemy/heart drops, where death drops land), `roamingPowerUps.ts`, `crateBreaks.ts`, `gridGeneration.ts` (the board, the exit door's crate, and the enemy spawn points with their crate-free pockets), `progress.ts` (best stages cleared per difficulty, and loading and saving it under the `localStorage` key `bomber-grid:progress`; a missing, corrupt or blocked save just means no progress), `achievements.ts` (see "Achievements"), `backgrounds.ts` (see "Backgrounds").

### Conventions the hook depends on (read before changing it)

- **One animation-frame loop.** `frameLoop.ts` runs a single shared `requestAnimationFrame` pump; the hook subscribes with `useFrame` (every frame) and `useFrameInterval` (a fixed ms cadence). Every deadline is wall-clock `Date.now()`, so a faster monitor buys sampling resolution, never speed. A **repeating** deadline (enemy steps, the held-key walk) is scheduled from the previous deadline with `nextStepDue`, never from the frame's `now`: `now + period` adds up to a frame of slack to every step, which made the player walk slower at 60Hz than at 75Hz. V-Sync isn't a setting: the browser always ties `requestAnimationFrame` to the display.
- **Deadlines are absolute timestamps** (`placedAt`, `movedAt`, `nextMoveAt`, `dyingSince`, `expiresAt`, death `startedAt`, `invulnerableUntil`). Pausing therefore shifts every one of them forward by the pause length in `setPaused`, and `startStage()` (behind both `restart()` and `nextStage()`) resets them. **Any new timed state must be added to both**, or pausing will silently burn it or a new round will inherit it.
- **State + ref mirrors.** Timed callbacks read refs (`xRef.current`), not render-time state, and writes publish to the ref synchronously *before* `setState`. Several things can happen inside one tick (a bomb placed while an enemy decides, chained detonations), and each must see the previous one's result. The `react-hooks/refs` lint errors come from this idiom and are accepted.
- **Keep updaters pure.** `main.tsx` uses StrictMode, which double-invokes state updaters. Randomness, drops and sounds are computed *outside* updaters (see `detonate` and the death sweeper), otherwise they happen twice.
- **Randomness is injectable.** Pure functions take an optional `roll = Math.random` so tests can force outcomes.
- **Every enemy keeps its own clock.** There is no shared enemy tick. Each enemy steps when its `nextMoveAt` comes due, and records how long that step takes in `moveMs`, which depends on its type and on whether the step passes through a crate. The contact check and the render both tween over `moveMs`. `makeEnemies` is pure and leaves the clock unset; `armEnemies` in the hook starts it at round start and on restart.
- **Contact uses on-screen positions.** Logical position jumps to the next tile instantly while the sprite glides there; a catch is judged on the tweened positions with sub-tile hitboxes (`collision.ts`).
- **A tile holds one thing.** Drops never stack: death drops sidestep to a free neighbour (`placeDeathDrops`), and roaming spawns avoid occupied tiles, including enemies still burning. The exit door counts as occupied for both, and its crate drops nothing.
- **Pause freezes CSS too.** The screen root gets `.px-frozen` while paused, stopping every CSS animation (fuses, death animations); the PAUSED label is exempt.

### Sound

`sfx.ts` plays the WAVs in `src/assets/sfx/` through Web Audio. Clips decode at module load. `unlockAudio()` must run inside a user gesture, so every menu button calls it. Muting is enforced only inside `sfx.ts` (`setSoundEnabled`), so callers just call `playSfx()`. Without Web Audio (jsdom, some tabs) everything no-ops. There is no generator script for the clips; they are committed assets. (`achievement.wav`, the unlock chime, was synthesized offline the same way: a rising G5–C6–E6–G6 arpeggio onto a held C7, a pulse wave softened with a triangle, mono 16-bit 44.1kHz like the rest.) Background music was removed on purpose.

### Achievements

- **`achievements.ts`** (pure, unit-tested) holds the eleven achievements in screen order (`ACHIEVEMENTS`: id, name, and a few-word `description` built from the game's own labels and numbers, at most 7 words and 32 characters so it fits one line; a test enforces that), the save (`AchievementSave`: unlocked ids in unlock order, the lifetime kill count, the enemy types ever killed) under the `localStorage` key `bomber-grid:achievements`, and the rules: `recordKill`, `unlockEarned` (unlocks whatever the saved data and progress now earn, plus any ids it is handed, then COMPLETIONIST once all ten others are in; hands back the same object when nothing changed), `applyAchievementEvent`, `newlyUnlocked`, `achievementProgress` (the `37/50` on a locked row). A corrupt or blocked save just means none.
- **Most are worked out from saved data**, not events: the clears from the progress, the kill goals from the count, FULL BESTIARY from the kinds. That is what makes a player's old progress unlock its achievements on their next visit.
- **`useAchievementTracker`** (called by `bomberman.tsx`) watches the game's rendered state, so the hook's timing code is untouched. A kill is an enemy that is no longer `"alive"` (dead enemies stay in the list), reported once. A collected power-up is one in `activePowerUps` (the heart never is). Everything is tallied per round, keyed on `roundKey`, because "one stage" is the unit and enemy ids repeat between rounds. Enemies already down when a round is first seen don't count, which matters for tests that start with dead enemies.
- **`App`** owns the save. Every event (`onAchievementEvent` from the game, and the stage clear it already gets) is applied to the save as it stands now (`loadAchievements()`), never the tab's copy, like progress; a `storage` listener follows other tabs. Newly unlocked ones queue for the pop-up. Retroactive unlocks at start-up are silent.
- **`AchievementToast`** is the pop-up: top-right corner of the screen, above the title row and clear of the HUD, ignoring the mouse, `ACHIEVEMENT_TOAST_MS` (3.5s) with a slide in and out, the chime once per pop-up. One shows at a time, keyed by id. Its `onDone` must stay stable (`useCallback` in `App`), or every `App` render restarts its timer; a test pins that. It sits outside the game screen's `.px-frozen`, so it keeps going while the game is paused.

### Backgrounds

- A background is a full set of the board's look: the crate, the rock, the bomb and the player. There are four (`BACKGROUND_IDS`):
  - CLASSIC: the game's own art from `pixelArt.ts`.
  - WORKSITE: a pine box, a granite boulder, a cherry bomb and a builder in a hard hat.
  - WAREHOUSE: a taped cardboard box, a riveted steel plate, dynamite and a robot.
  - RUINS: clay bricks, a mossy stone, a spiked mine and a hooded scout.
- **`backgroundArt.ts`** holds the art. Each background is a `BackgroundArt`:
  - two 16×16 builds each of the crate and the rock;
  - the bomb's four 32×32 fuse frames;
  - the player's four 32×32 idle frames;
  - their palettes;
  - the crate's debris colours (`debris`: the shards' outline, the chunks, and three splinter colours).

  `CLASSIC_ART` just points at the `pixelArt.ts` exports.
- **How the frames were made:**
  - The new bombs burn down exactly like the classic one: the fuse and spark pixels of `BOMB_FUSE_FRAMES`, moved down to meet each casing's cap. The spark is the fire's `PAL` colours.
  - The players idle on the classic beat: settle, breathe in, settle, blink. The robot doesn't breathe, so its antenna light comes on instead.
  - Like the rest of the art, the rows were generated offline and then touched up; edit the rows.
- **`backgrounds.ts`** (pure, unit-tested) holds the rest.
  - `BACKGROUNDS`: each background's label, `unlockedBy` difficulty (null for CLASSIC), art, and its tile images made once at load (`crateImages`, `rockImages`).
  - `tileImage(images, x, y)`: which build stands on a tile, the same `(x + 3y) % 2` alternation the classic tiles always used.
  - The save (`BeatenBoards`): for each difficulty, the grid sizes it has been beaten on, in `GRID_SIZE_IDS` order, under the `localStorage` key `bomber-grid:beaten-boards`. `recordDifficultyBeaten` hands back the same object when nothing changed. A corrupt or blocked save means none, and unknown grid sizes are dropped.
  - `isBackgroundUnlocked`, and `backgroundProgress` (the `2/3` on a locked row).
- **`App`** owns the save, like progress:
  - When `Bomberman` reports a clear of the last stage (`STAGES_PER_DIFFICULTY`), `App` records the round's difficulty and grid size on the save as it stands now (`loadBeatenBoards()`).
  - A `storage` listener follows other tabs.
  - `App` also holds the picked background, and only ever passes on one that's unlocked (CLASSIC otherwise, e.g. after another tab wipes storage).
- **The game draws it:** `Bomberman` takes a `background` prop (default CLASSIC).
  - The tiles, the bomb, the player and the crate shards use its art.
  - The splinters keep their classic colours in the particle state (`SPLINTER_COLORS`, from `crateBreakExtras`), and the renderer swaps each for the background's by index, so the hook knows nothing of backgrounds.
  - The HUD's bomb slots keep the classic 16×16 icon on every background.

### Art

All art lives in `pixelArt.ts` (and the backgrounds' sets in `backgroundArt.ts`, see "Backgrounds") as rows of palette letters, drawn by `PixelSprite` (sprites, as SVG rects) or `spriteDataUri` (tiles, as CSS background images). `AnimatedPixelSprite` steps a frame strip with the `px-sprite-strip` keyframe, which any screen that animates sprites must include in its `<style>` (`SPRITE_STRIP_KEYFRAMES`, used by the game screen). A blast tile's fireball is `BLAST_FILL`.

- **Three sizes of art:**
  - **On the board, 32×32:** everything that stands on the board (player, the three enemy types, bombs with their fuse frames, bomb pickups, power-up drops, the exit door). The door is `DOOR_SHUT_SPRITE` and `DOOR_OPEN_SPRITE`: a green stone arch, so it reads as neither the blue rock nor the orange crates. Each enemy type has its own art, palette and idle loop in `ENEMY_ART`: the slime (`ENEMY_*`), the imp (`IMP_*`, a wingbeat) and the ghost (`GHOST_*`, a float). The HUD's enemy counter keeps the slime icon for every type. It is drawn at `spritePx`, a whole multiple of `SPRITE_UNIT` = 32 (`layout.ts`), which is 32 on every grid today, so the art is shown 1:1.
  - **Icons, 16×16, drawn 1:1 at 16px:** the HUD's hearts, bomb slots and enemy counter, and the power-up strip's icons. A 32×32 sprite breaks up when shrunk, so each icon is separate art: `*_ICON_SPRITE`, plus `HEART_SPRITE` (the 32×32 heart drop is `HEART_DROP_SPRITE`). In `bomberman.tsx`, `POWERUP_ART` holds both drawings of each power-up: `rows` for the board and `icon` for the strip. Achievements have one icon each in `ACHIEVEMENT_ICONS`, each with its palette and a greyed `locked` palette made by `lockedPalette`. They're drawn at 32px (a clean 2×) on the ACHIEVEMENTS screen.
    - The three stage clears are doorways that grow grander with the difficulty, so they differ in shape (even greyed), not just colour; the owner found one shared doorway too alike.
      - `ROOKIE_DOOR_ICON`: a plain square-topped doorway in bronze.
      - `RUNNER_DOOR_ICON`: the round stone arch in silver.
      - `MASTER_DOOR_ICON`: that arch crowned, with a ruby, in gold.
      - The metals are `MEDAL_COLORS`. A test pins that the three drawings and their silhouettes all differ.
    - The kill goals climb from a squashed slime (`PEST_ICON`) to a skull, a pair of bombs and a full blast.
    - TREASURE HUNTER is a chest, POWER TRIP a lightning bolt, and FULL BESTIARY a book.
    - COMPLETIONIST keeps the trophy cup (`TROPHY_ICON_SPRITE`, the star's gold ramp), which the unlock pop-up also draws. `TROPHY_COLORS_LOCKED` is just `lockedPalette(TROPHY_COLORS)`.
  - **Tiles, 16×16:** floor, rock and crates (each background has its own rock and crates; the floor is shared), stretched to the tile size (46/38/32px) with `crispEdges`. They stay on the coarser grid because a tile is rarely a whole multiple of its art, and a coarser grid hides an uneven stretch better. The menu's background reuses the floor slabs, tinted (see "The menu" above).
- **The 16-bit style** (everything follows it):
  - each material has its own 4–5 tone ramp, lit from the top-left
  - outlines are a dark shade of the material, not flat black (darkest on the shadow side)
  - a part tucked under another (the body under the head) gets a cast shadow
  - the light-to-mid transition is dithered
  - whatever stands on the floor has a ground shadow
  - tiles are bevelled: lit top-left, dark seam or shadow bottom-right

  Fire (the blast power-up, sparks) glows instead: banded from a white-hot core outwards. New or redrawn art should match.
- **A crate breaking** (`crateBreaks.ts`, drawn by `CrateShards` and the particle loop in `bomberman.tsx`):
  - Each crate falls apart in one of four styles chosen by its tile (shatter, crumble, burst, splinter): four quadrant shards carrying the crate's own art, plus matching chunks and dust.
  - **Every crate also gets** (the owner asked for more when crates go):
    - a pop on its tile (`CRATE_FLASH_MS`) and a shockwave ring growing out of it (`CRATE_RING_MS`). Both are hidden until the flame reaches the crate, and both are over within `CRATE_BREAK_MS`, when the shards are cleared away.
    - thin splinters of light wood (`splinter` particles), flung further than the chunks and spinning, the only particles drawn rotated.
    - embers (`cinder` particles) that drift up and flicker out over about a second.
  - The splinters and embers come from `crateBreakExtras`, which is pure with an injectable `roll`.
  - The shards' outline, the chunks and the splinters take the background's colours (`debris` in "Backgrounds").
  - The owner turned down a scorch mark left on the floor and screen shake.
  - The effects carry `data-fx` attributes, which `test/crateEffects.test.tsx` reads.
- **The mute symbol (`SOUND_OFF_SPRITE`) is deliberately flat:** it's a UI glyph that sits with the text, not an object in the world.
- **How the art was made:** a small offline helper shaded the shapes, and the output was then touched up by hand. The helper isn't in the repo. Only the resulting rows are, and those are what to edit.

### Build note

`vite.config.ts` enables the React Compiler (`@rolldown/plugin-babel` + `reactCompilerPreset`); `vitest.config.ts` does not, so tests run without it.

### Desktop app (Windows, Electron)

The same built game (`dist/`) in its own window. Nothing in the game forks for it beyond two touches (below).

- **`electron/main.ts`** is the main process, built to `dist-electron/main.js` by `vite.electron.config.ts` (an SSR build; `publicDir` off so the web `public/` files don't land there). `package.json`'s `main` points at it. **`electron/appShell.ts`** holds its pure decisions, unit-tested in `test/appShell.test.ts`.
- **The game is served from `app://bomber-grid`,** a privileged custom protocol (`standard`, `secure`, `supportFetchAPI`), never `file://`. Chromium won't `fetch()` local files, and `sfx.ts` loads the clips with `fetch()`, so from disk the game is silent. The fixed address is also the origin `localStorage` is keyed to, so saves survive updates. And the web build's absolute `/assets/...` paths work unchanged, so `vite.config.ts` needs no `base`. `fileForAppUrl` maps a URL to a file in `dist/` and refuses anything outside it. It also refuses any path with a backslash: Windows reads one as a folder separator and Linux as part of a file name, so without that rule the same URL meant different files on the two (CI runs on Linux; that difference once failed the gate).
- **The window:** opens at the largest whole multiple of 800×600 that fits the work area (`initialContentSize`); no menu bar (so no reload/zoom/devtools shortcuts); F11 or Alt+Enter toggle fullscreen (`isFullscreenToggle`, via `before-input-event`), while Escape and Enter still reach the game; sound may play before the first click; navigation and new windows are refused; one copy at a time (a second launch focuses the first).
- **In the game** (`src/desktop.ts`, `isDesktopApp()`: the page's protocol is `app:`): EXIT closes the window, which quits, instead of showing "THANKS FOR PLAYING!"; CONTROLS lists FULLSCREEN. App and menu tests switch it on by mocking `../src/desktop`.
- **Saves** live in `%APPDATA%\Bomber Grid` (`productName` is top-level in `package.json` so `npm run app` and the packaged .exe share it). They are separate from any browser's save.
- **Owner's rule: build the .exe only when the owner asks, and always from `main`.** Don't run `npm run package` on your own, not even after changing the desktop code: check desktop changes with the tests, `npm run build` or `npm run app`. When the owner asks for a rebuild, build it from an up-to-date `main` (fetch first), never from `dev` or a feature branch.
- **Packaging:** electron-builder, configured in `package.json`'s `build`. Target: one portable x64 `release/BomberGrid.exe` (about 106 MB, almost all Electron's runtime; it unpacks itself on each launch, so it takes a few seconds to start). Only `dist/` and `dist-electron/` go in (`!node_modules`: the game's dependencies are already bundled). The icon is `build/icon.ico`: the bomb sprite on an indigo tile in the menu's colour, every size a whole multiple of the pixel art (the 16×16 bomb icon art for 16 and 48). It was made offline from `BOMB_SPRITE`/`BOMB_ICON_SPRITE`; the script isn't in the repo.
- **Not signed:** Windows SmartScreen warns on first run ("More info" → "Run anyway"). Signing needs a certificate (e.g. Microsoft Trusted Signing).
- **CI** sets `ELECTRON_SKIP_BINARY_DOWNLOAD=1`: the gate never runs Electron, and the typecheck only needs its type definitions.
- **Checking the running app:** launch it with `--remote-debugging-port=<n> --user-data-dir=<scratch folder>` (the scratch folder keeps test progress out of the real save) and drive it with Playwright's `connect_over_cdp`. Keys sent that way (or with OS-level SendKeys) do **not** reach `before-input-event`, so the fullscreen keys were checked from a throwaway main entry that imports `electron/main.ts` and calls `webContents.sendInputEvent`. Never send OS-level key presses: if the window isn't focused they land in whatever app is.

## Game rules the owner chose deliberately

Don't "fix" these without asking. Constants live in `bomberman.types.ts`, `powerUps.ts` and `gameSettings.ts`.

- **A round ends through the exit door, and only through it.**
  - The door hides under one random crate (`chooseDoorTile` in `gridGeneration.ts`), picked afresh every round. `makeGrid` always leaves at least one crate so there is somewhere to hide it.
  - Blowing up that crate reveals the door, shut. It opens once every enemy is dead, meaning finished burning, not just hit, so the stage-clear overlay never covers a death animation.
  - Walking onto the open door clears the stage. So does standing in the doorway when the last enemy burns out. Killing every enemy no longer ends the round by itself.
  - The door's crate drops nothing (it gives up the door instead), and no drop or roaming power-up ever lands on the door. Blasts, bombs, enemies and the player all pass over it. The owner chose "opens once the enemies are gone" over "works at any time".
- **Bombs are capacity, not ammo.** Start at `START_BOMBS` (1) on the board at once; a bomb frees its slot when it detonates, so the player can never run out (there is no soft-lock rescue any more). Each bomb pickup raises capacity by one up to `MAX_BOMBS` (5). Capacity is kept through a death and reset by a new round. The HUD draws one bomb per slot, dimmed while that bomb is on the board.
- **Crate drops:** one roll per crate for *anything* (the difficulty's `crateDropChance`: 1/2 easy, 1/3 normal, 1/4 hard), split evenly between a bomb pickup and a random power-up. Bomb pickups only drop while they could still raise capacity (counting ones already on the floor); at the cap that share yields nothing rather than boosting power-ups.
- **Every killed enemy drops a power-up.** First a heart is rolled: hearts come only from kills, only while lives < `MAX_LIVES` (3), at 1/4 easy, 2/4 normal, 3/4 hard (hard is deliberately the most generous).
- **Power-ups** (shield / blast / kick) last 30s on the floor on every difficulty, and once collected the difficulty's `powerUpMs` (40s easy, 30s normal, 20s hard). They stack. A roaming power-up appears every `roamingEveryMs` (8s easy, 10s normal, 15s hard), one at a time; each stays that long before the next replaces it.
- **Fewer shields on easy and normal.** `shieldDropFactor` in `DIFFICULTIES` scales the shield against an even share of the power-ups: 0.7 on easy and normal (30% fewer shields), 1 on hard (unchanged). Blast and kick split the difference, so it never changes *whether* something drops, only which kind.
  - It applies to every source: crates, enemy kills and the roaming power-up, all through `pickPowerUpKind` (`powerUps.ts`).
  - The roaming power-up never repeats a kind, which pulls the long run back towards shields. `nextRoamingKind` corrects for that, so shields there are 30% fewer over a round too. Without the correction, 0.7 would only cut them by about 22%. A test pins the long-run share.
- **Fewer crates on the bigger boards.** Each free tile starts as a crate at `CRATE_CHANCE` (0.62) on the small board. Medium and large scatter 30% fewer (`crateChance` in `GRID_SIZES`, passed to `makeGrid`). Every board still gets at least one, for the exit door. The enemies' spawn pockets take a few more on the bigger lineups (see "Which enemies spawn" below).
- **Respawn grace:** the difficulty's `respawnGraceMs` (4s easy, 3s normal, 2s hard) of invulnerability after respawning from any death. Neither enemies nor blasts can hurt the player during it (`hitPlayer` bails out for both). It's shown with the shield's blink but kept separate from the shield power-up (no HUD chip).
- **The difficulty comes from the setting, not from the enemy types** (the owner's call). Every difficulty spawns the same enemies for a board (see "Which enemies spawn" below); easy, normal and hard differ in how dangerous those enemies are and how much help the player gets. Normal keeps the old fixed values for everything that used to be fixed; only the occasional dodge is new there.

  | `DIFFICULTIES` | easy | normal | hard |
  |---|---|---|---|
  | `enemyMoveMs` (Type 1's step) | 750 | 620 | 380 |
  | `chaseChance` (Type 1's) | 15% | 25% | 40% |
  | `dodgeChance` (per enemy, per bomb) | never | 1 in 4 | 1 in 2 |
  | `lives` | 3 | 3 | 2 |
  | `heartDropChance` | 1/4 | 2/4 | 3/4 |
  | `shieldDropFactor` | 0.7 | 0.7 | 1 |
  | `crateDropChance` | 1/2 | 1/3 | 1/4 |
  | `powerUpMs` (once collected) | 40s | 30s | 20s |
  | `respawnGraceMs` | 4s | 3s | 2s |
  | `roamingEveryMs` | 8s | 10s | 15s |

  - Easy and normal enemies were slowed on request. `enemyMoveMs` and `chaseChance` are **Type 1's** step time and chase chance on that difficulty, and the other types are scaled from them.
  - A test holds every new setting to "each step from easy to hard is harder", and normal to the old fixed values.
- **Enemies dodge bombs they see coming** (`enemyAI.ts`, "Dodging"). When a bomb is laid, each living enemy rolls once against `dodgeChance` (`rollNoticers`, in `placeBomb`, outside any updater); the ones that see it are kept on the bomb (`noticedBy`, carried through kicks). Until it goes off, an enemy that saw it never steps into its blast (it waits rather than do so), and one already in it takes the shortest way out (`firstStepWhere`). It hunts the player around the blast, not through it. With no way out in reach it carries on as if it hadn't seen the bomb. An enemy that didn't see it behaves as every enemy did before.
  - The blast it avoids is `seenDanger`: the bomb's footprint at the size it would go off at now, so the BLAST power-up's reach counts. Fire only kills at the moment of detonation, so the flames afterwards aren't avoided.
  - **Hard is 1 in 2, not "always", on evidence.** The owner approved "never / sometimes / always try". A throwaway simulation (the game's own boards, moves and blasts; not in the repo) showed that enemies who always dodge can't be caught by a bomb laid beside them unless they're trapped: in 6,000 tries on hard a ghost was never caught (5% without dodging), and the door only opens once every enemy is dead. Noticing later didn't help: even with 300ms of fuse left, one step clears a regular blast. At 1 in 2 a bomb beside a slime on hard catches it 28% of the time instead of 41%, and a ghost about half as often. Raising it is one number.
- **Three enemy types** (`enemyKinds.ts`), all killed by a single blast:

  | Type | Art | Speed | Chase chance | Crates |
  |---|---|---|---|---|
  | 1 | red slime | the difficulty's pace | the difficulty's | blocked |
  | 2 | purple imp | 10% faster | +5 points | blocked |
  | 3 | pale ghost | 20% faster | +10 points | walks through them |

  - While a ghost is passing through a crate (stepping in or back out), it moves 20% slower than Type 1. It's back to full speed once a step starts and ends on open floor.
  - The crate stays where it is, and the ghost is drawn see-through while inside it. Blowing up the crate kills the ghost.
- **Which enemies spawn depends only on the grid size** (`enemies` in `GRID_SIZES`), the same on every difficulty. The owner's table: the bigger the board, the more enemies.

  | Small | Medium | Large |
  |---|---|---|
  | 1 slime, 1 imp, 1 ghost | 3 slimes, 2 imps, 2 ghosts | 3 slimes, 3 imps, 2 ghosts |

  - It's the table normal and hard used to share. Easy had its own, gentler lineups (no ghost on the small and medium boards) until the difficulty stopped coming from the enemy types; easy's gentleness now comes from its settings instead.
  - **Spawn order** is a judgement call: `lineup()` (`gameSettings.ts`) deals the types out in turn, slime first (slime, imp, ghost, slime, ...), so every part of the board gets a mix rather than one corner getting all the ghosts.
  - **Spawn points** (`enemySpawnPoints` in `gridGeneration.ts`), filled in this order: the three far corners, the centre, then the middle of the right, bottom, top and left edges. That's at most `MAX_ENEMIES` (8).
    - Each point is a crossing of two corridors. Where the board's middle falls on a pillar row or column, the point is nudged one tile further from the player.
    - The order keeps every enemy a lineup uses at least 6 steps from the player, which is as close as the small board's corner always was. A test holds every lineup to that, so a longer lineup that reaches the left edge on a medium board (4 steps away) fails.
  - **Spawn pockets:** `makeGrid` takes the round's enemy count and keeps each spawn point in use free of crates, together with every open tile beside it (the same rule that gives the corners their three-tile pockets). The three corners are always kept clear, as before.
    - Lineups of three or fewer build exactly the boards they always did.
    - Bigger lineups lose some crates to the pockets: on average about 25% on the medium board and 18% on the large one.
- **Three stages per difficulty** (`STAGES_PER_DIFFICULTY` in `gameSettings.ts`). Clearing all three is finishing the game on that difficulty. The owner chose each of these over the alternatives:
  - **Every stage starts fresh:** a new board and door, the same enemy lineup (the board's) and speed, full lives, one bomb, no power-ups. Nothing carries over from the stage before, and stages don't get harder.
  - **A cleared stage** shows "STAGE n CLEAR" with NEXT STAGE. The HUD shows `STAGE n/3`.
  - **A game over on any stage** goes back to stage 1: PLAY AGAIN restarts the difficulty, and `nextStage()` refuses to move on after a loss.
  - **Clearing stage 3** shows "<DIFFICULTY> COMPLETE" with PLAY AGAIN (back to stage 1).
- **Progress** (the menu's PROGRESS screen): for each difficulty, the most of its stages the player has cleared, shown as `n/3`, plus COMPLETE at 3/3.
  - It's the player's best, so a shorter run later never lowers it.
  - It's saved in the browser, so it's still there next visit.
  - RESET PROGRESS on that screen wipes it back to 0/3 everywhere, saved that way.
    - It always asks first ("RESET ALL PROGRESS?" YES / NO).
    - While it asks, BACK and Escape cancel the question rather than leaving the screen.
    - The button is dimmed and disabled while nothing has been cleared.
  - The owner chose a PROGRESS screen behind its own button over showing it on the main menu, and stages-per-difficulty over a simple finished/not-finished mark.
- **Achievements** (the names are the owner's picks, in this order; `achievements.ts`):

  | Name | How |
  |---|---|
  | GRID ROOKIE / GRID RUNNER / GRID MASTER | clear all 3 stages on easy / normal / hard |
  | PEST CONTROL / EXTERMINATOR / CHAIN REACTION / BIG BANG | 10 / 25 / 50 / 100 kills, added up over every game and saved |
  | TREASURE HUNTER | collect a SHIELD, a BLAST and a KICK in a single stage (not necessarily active at once) |
  | POWER TRIP | have all three active at the same time |
  | FULL BESTIARY | kill a slime, an imp and a ghost, over any number of games |
  | COMPLETIONIST | unlock all ten others |

  - "One game" means a single stage. The heart doesn't count as a power-up.
  - FULL BESTIARY counts across games. The owner chose that back when no stage had all three types. Every lineup has all three now, so one stage could do it, but it still counts across games as chosen.
  - Progress saved before achievements existed unlocks them on the next visit (quietly, no pop-up).
  - Once unlocked, always unlocked: RESET PROGRESS doesn't take any back, and there's no reset for achievements.
  - An unlock shows a small pop-up in the top-right corner with a chime; the owner asked for it to be discreet.
  - The ACHIEVEMENTS screen is the owner's Steam-style design:
    - a list, one under the other
    - each achievement with its own icon on the left, its name top right and a few-word description bottom right
    - locked ones greyed
- **Backgrounds** (OPTIONS → BACKGROUNDS; `backgrounds.ts`): CLASSIC is there from the start. The other three are locked until their difficulty is beaten on every grid size. The owner's mapping, where "medium" means NORMAL:

  | Background | Unlocked by beating |
  |---|---|
  | WORKSITE | EASY on SMALL, MEDIUM and LARGE |
  | WAREHOUSE | NORMAL on SMALL, MEDIUM and LARGE |
  | RUINS | HARD on SMALL, MEDIUM and LARGE |

  - "Beating" a difficulty on a grid size means clearing all 3 of its stages in one run on that grid size, the same as finishing it for its achievement.
  - The owner asked for this design: a BACKGROUNDS button in OPTIONS, showing all four, three of them locked.
  - **Judgement calls, not the owner's explicit choices:**
    - The names WORKSITE, WAREHOUSE and RUINS.
    - Unlocks are permanent: RESET PROGRESS doesn't take one back, and doesn't wipe the beaten boards.
    - The pick isn't saved, like the other settings.
    - Progress saved before backgrounds existed can't count, since it never recorded the grid size.
- **Lives:** easy and normal start with 3, hard with 2. No difficulty may start above `MAX_LIVES` (3): the HUD draws exactly that many hearts and hearts only top up to it, so an extra life would be invisible. A test enforces this.

## Testing

- Two Vitest projects (`vitest.config.ts`): `*.test.ts` run in **node** (pure logic), `*.test.tsx` in **jsdom** (anything rendering React).
- `test/useBombermanGame.test.tsx` drives the hook only through real `keydown`/`keyup` events. It mocks `gridGeneration` so each test builds an explicit board (`testGrid`, with enemies parked off-board via `testEnemies`). `chooseDoorTile` is mocked to return null, so a test has no exit door unless it places one; a door placed on an open tile is uncovered from the start. `testEnemies` always returns three enemies, so a test that needs the door open must mark the unused ones `dead`. It uses fake timers, which also drive `requestAnimationFrame`. `advanceGame(ms)` adds one extra frame because deadlines are only acted on at the next frame. The "same pace on any refresh rate" tests swap the fake 60Hz frames for another rate with `displayAt(hz)` (built on the fake `setTimeout`) and check the held-key walk at 60–240Hz; reuse it for anything else that must not depend on the monitor.
- To make random behaviour deterministic, spy on the pure module the hook calls (`vi.spyOn(bombPickups, "chooseCrateDrops")`, `vi.spyOn(enemyAI, "chooseEnemyMove")`) or on `Math.random`. Component and app tests mock `../src/sfx`.
- **Dodging is a dice roll on normal (1 in 4) and hard (1 in 2).** A test that needs an enemy caught by a bomb, on those difficulties (normal is the default), must not leave it to luck: seal the enemy in, stop it moving (`chooseEnemyMove` mocked), pin `Math.random`, or `vi.spyOn(enemyAI, "rollNoticers").mockReturnValue([])`. An enemy that saw a bomb also calls `computeBlast` (through `seenDanger`) on each of its turns, so a test counting `computeBlast` calls must stop enemies noticing, as the StrictMode detonation test does. To find tests that depend on dodging, set every `dodgeChance` to 1 and run the suite: when this was added, only that StrictMode test failed.
- `test/enemyAI.test.ts` covers dodging on its own (`rollNoticers`, `seenDanger`, and `chooseEnemyMove` with a `danger` function); "enemies that see a bomb coming" in `test/useBombermanGame.test.tsx` checks the wiring, including an enemy that lives because it saw the bomb where one that didn't is caught. "what each difficulty changes" there checks the crate odds, the roaming pace and the power-up time per difficulty; the respawn grace per difficulty is under "respawn invulnerability".
- `test/App.test.tsx` is the integration layer: real menu → game → menu through clicks and keys.
  - The settings are behind OPTIONS, so tests pick them with `inOptions(...)`, which opens OPTIONS, picks, and goes BACK.
  - `localStorage` is cleared before each test, so saved progress never leaks between tests.
  - The progress tests clear stages fast with the same door-beside-spawn trick as `stages.test.tsx`.
  - The background tests use the same trick to beat a difficulty on each grid size, and check that the picked background's art is what the game draws.
  - The achievement tests make a real kill: a fake board with one enemy sealed beside spawn (its only way out is the bomb's tile, and enemies never step on bombs), then Space, two steps south and the fuse. That describe runs on fake timers, unlike the rest of the file, and puts the real `makeGrid` back afterwards because the shared `beforeEach` only clears its calls.
- `test/useAchievementTracker.test.tsx` drives the tracker with plain props (enemies going down, power-ups coming and going, new rounds), including under StrictMode. `test/AchievementToast.test.tsx` checks the chime plays once under StrictMode and the timing.
- `test/MenuBackdrop.test.tsx` decodes the menu's floor image and checks it:
  - every slab is the one the board would lay on that tile, and the slabs cover the screen with the rows cut evenly;
  - each slab is the floor's own art at 2×, in its tone's tinted colours, and the tint is `MENU_FLOOR_TINT` of the way to the indigo;
  - it's still (no children, no animation) and stays behind and out of the way;
  - the title sits centred on the floor's second row.

  How it looks was checked in a browser.
- `test/backgrounds.test.ts` covers the unlock rules, the save and `tileImage`. It also holds every background's art to the art rules:
  - sizes and frame counts, and a colour for every glyph;
  - `#rrggbb` colours (`lockedPalette` needs them);
  - the casing still across the fuse frames (only fuse and spark pixels change), with the spark moving in toward the cap;
  - the idle loop's settle, change, settle, change beat;
  - no two backgrounds sharing a drawing.

  The "BACKGROUNDS" tests in `test/Menu.test.tsx` cover the screen. "backgrounds on screen" in `test/bomberman.test.tsx` checks the board draws each background's tiles, player and bomb, pixel run for pixel run, and the sprite-scale check runs on each one. "a crate breaking, in each background" in `test/crateEffects.test.tsx` checks the shards and debris. How the screen and the boards look was checked in a browser.
- `test/exitDoor.test.tsx` renders the real game with the door placed beside spawn, so it is uncovered from the first frame. It checks the door is drawn shut and open, and at 32×32.
- `test/stages.test.tsx` uses the same trick, plus every enemy already dead, so one step east clears a stage. It drives the HUD counter and the end-of-stage overlays through real clicks.
- **Component tests on fake timers: advance one phase per `act()`.** The game only switches some frame loops on after a render (the death animation, for one). One long `vi.advanceTimersByTime` inside a single `act()` never re-renders, so a death or respawn in the middle silently never happens. The hook tests' `advanceGame` is one phase per call for the same reason.
- **Enemy lineups:** `test/gameSettings.test.ts` pins the owner's table exactly (one lineup per board) and the rules around it: more enemies on bigger boards, no lineup on the difficulty, every lineup fitting its spawn points. It also pins every difficulty's settings. `test/bomberman.test.tsx` checks the screen draws the board's lineup on every difficulty and grid size, in each type's art. `test/gridGeneration.test.ts` covers the spawn points and pockets. Its trick is `makeGrid(cols, rows, 1, n, () => 0)`, which puts a crate on every tile allowed one, so whatever is left open was kept clear on purpose.
- The "sprite scale" tests in `test/bomberman.test.tsx` render the game and check that every sprite on screen is drawn at a whole-number multiple of its art size. This covers the HUD, the power-up strip and everything on the board, so a new sprite or a changed `size` is checked automatically: 32×32 art in a 16px slot, or 16px art at 18px, fails with the offending sizes named.
- `test/PixelSprite.test.tsx` covers how sprites *move*, which the size checks can't see.
  - `AnimatedPixelSprite`'s strip (frames side by side behind a one-frame window), one step per frame over `durationMs`, looping versus `loop={false}` (once, holding the last frame), and `paused`. Note that `paused` draws the first frame still; it doesn't freeze mid-animation.
  - The game's reliance on it: the bomb's fuse plays exactly once over `BOMB_FUSE_MS`, and a dying hero or burning enemy stops idling.
- The "HUD hearts" tests read the hearts row by its accessible name (`Lives: 2 of 3`) and count lit and dim hearts by their colour: a full row at full lives, hard starting a heart down, and a heart dimming when the player is hit.
- Practice in this repo: check each new test by breaking the behaviour it covers and watching it fail. Several old tests turned out to pass only by timing coincidence; long-running hook tests should also expect a roaming power-up to spawn every 10s.

## Known open items

- **Lint:** 21 known problems: 17 `react-hooks/refs` (the ref-mirror idiom above; the exit door's `doorRef` mirror is the 17th), 2 setState-in-effect, 1 exhaustive-deps, 1 prefer-const. That's why lint isn't gated.
- **Deferred major upgrades:** TypeScript 7, Vitest 5, jsdom 31, @babel/core 8, @types/node 26, @rolldown/plugin-babel 0.3. None fixes a security advisory.
- **Desktop app:** unsigned (SmartScreen warning), portable only (no installer or auto-update yet), Windows x64 only. npm's install-script allowlist blocks `electron-winstaller`'s install script; that package is only for Squirrel installers, which aren't used.
- **CI deprecation warning:** `actions/checkout@v4` and `actions/setup-node@v4` target Node 20, which GitHub is retiring (they currently run forced onto Node 24). Moving to `@v5` would remove the warning.
- `src/assets/hero.png`, `src/assets/react.svg`, `src/assets/bomb svg/bomb.jfif` and `public/icons.svg` are Vite-template leftovers that nothing references.
