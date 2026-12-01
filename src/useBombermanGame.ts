import { useCallback, useEffect, useRef, useState } from "react";
import {
  BOMB_FUSE_MS,
  DEATH_ANIM_MS,
  DIR_KEYS,
  EXPLOSION_MS,
  MAX_BOMBS,
  MAX_LIVES,
  PLAYER_MOVE_MS,
  PLAYER_SPAWN,
  START_BOMBS,
} from "./bomberman.types";
import type {
  Bomb,
  CellType,
  DeathCause,
  Enemy,
  Explosion,
  Particle,
  Pickup,
  PlayerDeath,
  Pos,
} from "./bomberman.types";
import { chooseDoorTile, makeEnemies, makeGrid } from "./gridGeneration";
import { chooseCrateDrops } from "./bombPickups";
import {
  CRATE_BREAK_MS,
  crateBreakExtras,
  crateDebrisSpec,
  crateVariantFor,
} from "./crateBreaks";
import type { CrateBreak } from "./crateBreaks";
import { chooseEnemyMove, recoilFromTile, rollNoticers, seenDanger } from "./enemyAI";
import { canEnemyEnter, enemyChaseChance, enemyStepMs, nextStepDue } from "./enemyKinds";
import { BOMB_KICK_MS, advanceKickedBombs, kickBombAt } from "./bombKick";
import { playSfx } from "./sfx";
import { clearCrates, computeBlast } from "./blast";
import { isCaught, isTileWalkable, tweenPos } from "./collision";
import {
  POWERUP_MS,
  applyPowerUp,
  blastShapeFor,
  hasPowerUp,
  placeDeathDrops,
  rollEnemyDrop,
  rollHeartDrop,
} from "./powerUps";
import type { ActivePowerUp, PowerUpDrop, PowerUpKind } from "./powerUps";
import {
  chooseRoamingTile,
  nextRoamingKind,
  swapRoamingDrop,
} from "./roamingPowerUps";
import { DEFAULT_SETTINGS, DIFFICULTIES, GRID_SIZES, STAGES_PER_DIFFICULTY } from "./gameSettings";
import type { GameSettings } from "./gameSettings";
import { cellSizeFor } from "./layout";
import { useFrame, useFrameInterval } from "./frameLoop";

/**
 * How often the header's countdown is republished. It only ever shows whole
 * seconds, so pushing a new `now` on every frame would re-render the board a
 * hundred-odd times a second to draw the same digits.
 */
const CLOCK_PUBLISH_MS = 250;

/**
 * Starts each enemy's step clock against the real one at the start of a round:
 * its first step comes one of its own steps after `now`. makeEnemies is pure
 * and leaves the clock unset, since it has no business reading the time.
 */
function armEnemies(enemies: Enemy[], now: number, type1Ms: number): Enemy[] {
  return enemies.map((en) => {
    const moveMs = enemyStepMs(en.kind, type1Ms, false);
    return { ...en, moveMs, nextMoveAt: now + moveMs };
  });
}

export function useBombermanGame(settings: GameSettings = DEFAULT_SETTINGS) {
  // Fixed for the hook's lifetime -- changing either means returning to the
  // menu (unmounting this) rather than a mid-round setting change, so reading
  // them once via a ref is enough; no need to react to `settings` changing.
  const gridConfig = GRID_SIZES[settings.gridSize];
  const difficulty = DIFFICULTIES[settings.difficulty];
  // The enemies every stage starts with: the board's lineup, the same on every
  // difficulty (the difficulty decides how dangerous they are, not who comes).
  const enemyLineup = gridConfig.enemies;
  // Particles are positioned in board pixels, so they need the same tile size
  // the board is drawn at -- which depends on the grid, since the window it has
  // to fit into does not change. See layout.ts.
  const cell = cellSizeFor(settings.gridSize);

  const initialGridRef = useRef<CellType[][] | null>(null);
  if (!initialGridRef.current) {
    initialGridRef.current = makeGrid(gridConfig.cols, gridConfig.rows, gridConfig.crateChance, enemyLineup.length);
  }
  const [grid, setGrid] = useState<CellType[][]>(initialGridRef.current);
  // The crate the exit door hides under, fixed for the round (restart picks a
  // new one). Hidden while that crate stands -- see "the exit door" below.
  const [door, setDoor] = useState<Pos | null>(() => chooseDoorTile(grid));
  const [player, setPlayer] = useState<Pos>(PLAYER_SPAWN);
  const [enemies, setEnemies] = useState<Enemy[]>(() =>
    armEnemies(makeEnemies(initialGridRef.current!, enemyLineup), Date.now(), difficulty.enemyMoveMs)
  );
  const [bombs, setBombs] = useState<Bomb[]>([]);
  // How many bombs may be on the board at once -- a limit, not ammo. Nothing is
  // spent: a bomb frees its slot by detonating, so the player can always bomb
  // again once the last one has gone off. Pickups raise it, up to MAX_BOMBS.
  const [bombCapacity, setBombCapacity] = useState(START_BOMBS);
  const [pickups, setPickups] = useState<Pickup[]>([]);
  const [crateBreaks, setCrateBreaks] = useState<CrateBreak[]>([]);
  const [powerUpDrops, setPowerUpDrops] = useState<PowerUpDrop[]>([]);
  const [activePowerUps, setActivePowerUps] = useState<ActivePowerUp[]>([]);
  // ticks only while something is counting down, so the header can show seconds
  const [now, setNow] = useState(() => Date.now());
  const [explosions, setExplosions] = useState<Explosion[]>([]);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [lives, setLives] = useState(difficulty.lives);
  // "won" is this stage cleared; the last stage cleared is the difficulty finished
  const [status, setStatus] = useState<"playing" | "won" | "lost">("playing");
  // which of the difficulty's STAGES_PER_DIFFICULTY stages this is, from 1
  const [stage, setStage] = useState(1);
  const [flash, setFlash] = useState(false);
  // While playerDeath is set the player is mid-animation: frozen, harmless to
  // touch again, and not yet moved back to spawn. respawnKey remounts the
  // player element on respawn so it snaps home instead of sliding across the
  // board on its movement transition.
  const [playerDeath, setPlayerDeath] = useState<PlayerDeath>(null);
  const [respawnKey, setRespawnKey] = useState(0);
  // When the post-respawn grace period runs out; 0 when there isn't one. Held
  // as state as well as a ref because the player sprite blinks while it lasts,
  // so the render has to know about it, not just hitPlayer.
  const [invulnerableUntil, setInvulnerableUntil] = useState(0);
  // bumped once per round, so a restart remounts the entities instead of letting
  // them slide across the board from where the previous round left them
  const [roundKey, setRoundKey] = useState(0);
  // While paused, no gameplay state advances: the keyboard is ignored below,
  // and every timed loop is disabled by the `paused` checks further down.
  const [paused, setPausedState] = useState(false);
  const pausedRef = useRef(false);
  pausedRef.current = paused;
  const pauseStartedAtRef = useRef<number | null>(null);
  const idCounter = useRef(0);
  const gridRef = useRef(grid);
  gridRef.current = grid;
  const doorRef = useRef(door);
  doorRef.current = door;
  const playerRef = useRef(player);
  playerRef.current = player;
  const statusRef = useRef(status);
  statusRef.current = status;
  const bombsRef = useRef(bombs);
  bombsRef.current = bombs;
  const bombCapacityRef = useRef(bombCapacity);
  bombCapacityRef.current = bombCapacity;
  const pickupsRef = useRef(pickups);
  pickupsRef.current = pickups;
  const livesRef = useRef(lives);
  livesRef.current = lives;
  const invulnerableUntilRef = useRef(invulnerableUntil);
  invulnerableUntilRef.current = invulnerableUntil;
  const playerDeathRef = useRef(playerDeath);
  playerDeathRef.current = playerDeath;
  const enemiesRef = useRef(enemies);
  enemiesRef.current = enemies;
  const activePowerUpsRef = useRef(activePowerUps);
  activePowerUpsRef.current = activePowerUps;
  const powerUpDropsRef = useRef(powerUpDrops);
  powerUpDropsRef.current = powerUpDrops;
  // where the player is sliding from, and when that slide started
  const playerFromRef = useRef<Pos>(PLAYER_SPAWN);
  const playerMovedAtRef = useRef(0);
  // the single roaming power-up in play: which drop it is, so it can be swept
  // away when its replacement lands, plus where and what it was so the next one
  // is somewhere else and something else
  const roamingIdRef = useRef<number | null>(null);
  const roamingTileRef = useRef<Pos | null>(null);
  const roamingKindRef = useRef<PowerUpKind | null>(null);

  // --- movement: held direction keys drive a fixed-tick walk, same cadence style as
  // enemies, but the first step of a press fires immediately (no tick to wait out) so
  // taps feel instant; holding the key then keeps stepping every PLAYER_MOVE_MS. ---
  const pressedKeysRef = useRef<string[]>([]);
  // The held-key walk is a deadline the frame loop watches rather than a timer
  // of its own, so a step lands on the first frame it is due on -- at 144Hz
  // that is within 7ms of the cadence instead of whenever a stray timer fires.
  const repeatDirRef = useRef<{ dx: number; dy: number } | null>(null);
  const repeatDueRef = useRef(0);

  const stepPlayer = useCallback((dir: { dx: number; dy: number }) => {
    if (statusRef.current !== "playing") return;
    if (pausedRef.current) return; // frozen behind the quit-confirm overlay
    if (playerDeathRef.current) return; // frozen while the death animation plays
    const p = playerRef.current;
    const nx = p.x + dir.dx;
    const ny = p.y + dir.dy;

    // Walking into a bomb: with the kick power-up in hand it gets booted away
    // in the direction of travel, otherwise it blocks as usual. Either way the
    // player stays put this step -- they follow the bomb on the next one.
    if (bombsRef.current.some((b) => b.x === nx && b.y === ny)) {
      if (!hasPowerUp(activePowerUpsRef.current, "kick")) return;
      const kicked = kickBombAt(bombsRef.current, { x: nx, y: ny }, dir);
      if (kicked) {
        bombsRef.current = kicked; // published synchronously: the kick tick reads this
        setBombs(kicked);
        playSfx("kick");
      }
      return;
    }

    if (!isTileWalkable(gridRef.current, bombsRef.current, nx, ny)) return;
    // record the slide (and keep the ref current) so contact tests can work out
    // where the player actually is mid-glide
    playerFromRef.current = { x: p.x, y: p.y };
    playerMovedAtRef.current = Date.now();
    playerRef.current = { x: nx, y: ny };
    setPlayer({ x: nx, y: ny });
  }, []);

  const stopRepeat = useCallback(() => {
    repeatDirRef.current = null;
  }, []);

  const startRepeat = useCallback(
    (key: string) => {
      const dir = DIR_KEYS[key];
      if (!dir) {
        stopRepeat();
        return;
      }
      stepPlayer(dir); // instant response to the keypress itself
      repeatDirRef.current = dir;
      repeatDueRef.current = Date.now() + PLAYER_MOVE_MS;
    },
    [stepPlayer, stopRepeat]
  );

  // The next step is counted from when this one was *due*, not from the frame
  // that noticed it. Counting from the frame added up to a frame of slack to
  // every step, so walking speed depended on the monitor: about 133ms a step
  // at 60Hz and 125ms at 144Hz instead of PLAYER_MOVE_MS. nextStepDue is the
  // same rule the enemies walk by, backlog guard included.
  useFrame((now) => {
    const dir = repeatDirRef.current;
    if (!dir || now < repeatDueRef.current) return;
    repeatDueRef.current = nextStepDue(repeatDueRef.current, now, PLAYER_MOVE_MS);
    stepPlayer(dir);
  }, status === "playing" && !paused);

  const placeBomb = useCallback(() => {
    if (statusRef.current !== "playing") return;
    if (pausedRef.current) return; // frozen behind the quit-confirm overlay
    if (playerDeathRef.current) return; // no bombing from beyond the grave
    // every slot already has a bomb ticking (or sliding) in it
    if (bombsRef.current.length >= bombCapacityRef.current) return;
    const p = playerRef.current;
    if (bombsRef.current.some((b) => b.x === p.x && b.y === p.y)) return;
    idCounter.current += 1;
    const bomb: Bomb = {
      x: p.x,
      y: p.y,
      id: idCounter.current,
      placedAt: Date.now(),
      dir: null,
      // which enemies see it coming and keep clear of its blast; rolled here,
      // once, and never inside a state updater
      noticedBy: rollNoticers(enemiesRef.current, difficulty.dodgeChance),
    };
    // Publish to the ref synchronously. The enemy AI ticks off bombsRef, so
    // leaving this until the next render opened a window where an enemy could
    // decide its move against a board that did not yet contain this bomb --
    // and walk straight onto it.
    bombsRef.current = [...bombsRef.current, bomb];
    setBombs((bs) => [...bs, bomb]);

    // An enemy that had already committed to this tile is mid-slide onto it and
    // would finish standing on the bomb, so turn it back. Checking walkability
    // at decision time cannot catch this on its own -- the bomb did not exist
    // when the enemy chose.
    const recoiled = recoilFromTile(
      enemiesRef.current,
      { x: p.x, y: p.y },
      bomb.placedAt,
      (x, y, en) => canEnemyEnter(en.kind, gridRef.current, bombsRef.current, x, y)
    );
    if (recoiled !== enemiesRef.current) {
      enemiesRef.current = recoiled as Enemy[];
      setEnemies(recoiled as Enemy[]);
    }
  }, [difficulty]);

  // --- keyboard: movement keys step immediately and then auto-repeat while held; space places a bomb ---
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === " ") {
        e.preventDefault();
        placeBomb();
        return;
      }
      if (DIR_KEYS[e.key]) {
        e.preventDefault();
        if (!pressedKeysRef.current.includes(e.key)) {
          pressedKeysRef.current.push(e.key);
          startRepeat(e.key);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (DIR_KEYS[e.key]) {
        const wasActive =
          pressedKeysRef.current[pressedKeysRef.current.length - 1] === e.key;
        pressedKeysRef.current = pressedKeysRef.current.filter((k) => k !== e.key);
        if (wasActive) {
          const nextKey = pressedKeysRef.current[pressedKeysRef.current.length - 1];
          if (nextKey) startRepeat(nextKey);
          else stopRepeat();
        }
      }
    };
    const onBlur = () => {
      pressedKeysRef.current = [];
      stopRepeat();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      stopRepeat();
    };
  }, [placeBomb, startRepeat, stopRepeat]);

  // stop any in-flight repeat as soon as the game ends, so a held key can't keep stepping
  useEffect(() => {
    if (status !== "playing") stopRepeat();
  }, [status, stopRepeat]);

  // Starts the death animation. The heart is spent immediately (so the HUD
  // reacts at the moment of impact), but respawn / game-over is deferred until
  // the animation finishes -- see the death sweeper effect below.
  const hitPlayer = useCallback((cause: DeathCause) => {
    if (statusRef.current !== "playing") return;
    if (playerDeathRef.current) return; // already dying; ignore further hits
    if (Date.now() < invulnerableUntilRef.current) return; // still in the respawn grace period
    if (hasPowerUp(activePowerUpsRef.current, "invincible")) return; // shrugged off
    const death = { cause, startedAt: Date.now() };
    playerDeathRef.current = death; // set synchronously so same-tick hits bail out
    setPlayerDeath(death);
    setFlash(true);
    setTimeout(() => setFlash(false), 300);
    setLives((l) => Math.max(l - 1, 0));
  }, []);

  const detonate = useCallback((bx: number, by: number) => {
    // Footprint first, as a pure computation off the live grid -- see blast.ts
    // for why this must not happen inside a state updater. The pierce power-up
    // widens the blast and lets each arm break a second crate.
    const pierced = hasPowerUp(activePowerUpsRef.current, "pierce");
    const shape = blastShapeFor(pierced);
    const { cells, destroyed } = computeBlast(
      gridRef.current,
      bx,
      by,
      shape.range,
      shape.crates
    );
    // The bigger sound for the bigger blast -- earned because the blast really
    // is wider, not just because the power-up happens to be active.
    playSfx(pierced ? "bombRumble" : "bombBoom");

    if (destroyed.length > 0) {
      // Keep the ref in step synchronously so a second bomb detonating in this
      // same tick sees the crates this one just cleared.
      const nextGrid = clearCrates(gridRef.current, destroyed);
      gridRef.current = nextGrid;
      setGrid(nextGrid);
    }

    idCounter.current += 1;
    const expId = idCounter.current;
    // clear once the furthest arm has finished igniting, whatever the blast size
    const lastIgnition = cells.reduce((max, c) => Math.max(max, c.delay), 0);
    setExplosions((ex) => [...ex, { cells, id: expId }]);
    setTimeout(() => {
      setExplosions((ex) => ex.filter((e) => e.id !== expId));
    }, EXPLOSION_MS + lastIgnition);

    // richer explosion particles: layered fire, smoke, embers, sparks and debris.
    const fireColors = ["#fff8dc", "#ffe08a", "#ffb347", "#ff7a3c", "#ff4d2e"];
    const smokeColors = ["#b4b0a8", "#8a8a8a", "#6b6b6b", "#4f4f4f"];
    const sparkColors = ["#fff6c8", "#ffe27a", "#ffb347", "#ff7a3c"];
    const brickColors = ["#8a5a3b", "#6b4128", "#a3703f", "#b77a47"];
    const newParticles: Particle[] = [];
    cells.forEach((c) => {
      const cx = c.x * cell + cell / 2;
      const cy = c.y * cell + cell / 2;

      // Dense hot core.
      const fireCount = 8 + Math.floor(Math.random() * 5);
      for (let i = 0; i < fireCount; i++) {
        idCounter.current += 1;
        const angle = Math.random() * Math.PI * 2;
        const dist = 8 + Math.random() * 24;
        newParticles.push({
          id: idCounter.current,
          x: cx,
          y: cy,
          tx: Math.cos(angle) * dist,
          ty: Math.sin(angle) * dist - 4 - Math.random() * 8,
          size: 4 + Math.random() * 7,
          color: fireColors[Math.floor(Math.random() * fireColors.length)],
          delay: c.delay + Math.random() * 45,
          duration: 260 + Math.random() * 260,
          shape: Math.random() < 0.35 ? "ember" : "circle",
          rotation: (Math.random() - 0.5) * 90,
        });
      }

      // Fine sparks shoot farther and faster than the main fire.
      const sparkCount = 6 + Math.floor(Math.random() * 6);
      for (let i = 0; i < sparkCount; i++) {
        idCounter.current += 1;
        const angle = Math.random() * Math.PI * 2;
        const dist = 28 + Math.random() * 34;
        newParticles.push({
          id: idCounter.current,
          x: cx,
          y: cy,
          tx: Math.cos(angle) * dist,
          ty: Math.sin(angle) * dist - 6 - Math.random() * 14,
          size: 2 + Math.random() * 3,
          color: sparkColors[Math.floor(Math.random() * sparkColors.length)],
          delay: c.delay + 30 + Math.random() * 100,
          duration: 280 + Math.random() * 260,
          shape: "spark",
          rotation: angle * (180 / Math.PI),
        });
      }

      // A thick smoke layer rises behind the fire and lingers after it dies.
      const smokeCount = 7 + Math.floor(Math.random() * 4);
      for (let i = 0; i < smokeCount; i++) {
        idCounter.current += 1;
        const angle = Math.random() * Math.PI * 2;
        const dist = 10 + Math.random() * 24;
        newParticles.push({
          id: idCounter.current,
          x: cx + (Math.random() - 0.5) * 18,
          y: cy + (Math.random() - 0.5) * 18,
          tx: Math.cos(angle) * dist,
          ty: -14 - Math.random() * 34,
          size: 9 + Math.random() * 13,
          color: smokeColors[Math.floor(Math.random() * smokeColors.length)],
          delay: c.delay + 80 + Math.random() * 220,
          duration: 780 + Math.random() * 520,
          shape: "smoke",
          rotation: (Math.random() - 0.5) * 35,
        });
      }

      // Crate debris, tuned per break variant so each crate throws its pieces
      // around differently (shatter flings wide, crumble drops in a dusty heap,
      // burst launches upward, splinter sprays sideways).
      if (c.wasBrick) {
        const spec = crateDebrisSpec(crateVariantFor(c.x, c.y));
        for (let i = 0; i < spec.chunkCount; i++) {
          idCounter.current += 1;
          const angle = (Math.PI * 2 * i) / spec.chunkCount + Math.random() * 0.5;
          const dist = spec.distMin + Math.random() * (spec.distMax - spec.distMin);
          newParticles.push({
            id: idCounter.current,
            x: cx,
            y: cy,
            tx: Math.cos(angle) * dist,
            ty: Math.sin(angle) * dist + spec.riseBias + Math.random() * 8,
            size: spec.sizeMin + Math.random() * (spec.sizeMax - spec.sizeMin),
            color: brickColors[Math.floor(Math.random() * brickColors.length)],
            delay: c.delay + Math.random() * 35,
            duration: 520 + Math.random() * 320,
            shape: "chunk",
            rotation: (Math.random() - 0.5) * spec.spin,
          });
        }
        // dust kicked up by the crate itself
        for (let i = 0; i < spec.dustCount; i++) {
          idCounter.current += 1;
          const angle = Math.random() * Math.PI * 2;
          newParticles.push({
            id: idCounter.current,
            x: cx + (Math.random() - 0.5) * 16,
            y: cy + (Math.random() - 0.5) * 16,
            tx: Math.cos(angle) * (6 + Math.random() * 14),
            ty: -spec.dustRise * (0.5 + Math.random()),
            size: 6 + Math.random() * 8,
            color: smokeColors[Math.floor(Math.random() * smokeColors.length)],
            delay: c.delay + Math.random() * 90,
            duration: 520 + Math.random() * 320,
            shape: "smoke",
            rotation: 0,
          });
        }
        // and the flourish every crate gets: splinters and embers (the pop and
        // the shockwave ring are drawn with its shards, from its crateBreak)
        newParticles.push(
          ...crateBreakExtras({
            x: cx,
            y: cy,
            delay: c.delay,
            nextId: () => (idCounter.current += 1),
          })
        );
      }
    });
    const particleIds = new Set(newParticles.map((p) => p.id));
    setParticles((ps) => [...ps, ...newParticles]);
    // Retire them only once the longest-lived one has actually finished, rather
    // than on a fixed guess -- the thicker smoke now outlives the old constant.
    const particleLifetime = newParticles.reduce(
      (max, p) => Math.max(max, p.delay + p.duration),
      0
    );
    setTimeout(() => {
      setParticles((ps) => ps.filter((p) => !particleIds.has(p.id)));
    }, particleLifetime + 80);

    // Crates break apart on their own little timeline, in sync with the flame
    // reaching each tile.
    const newBreaks: CrateBreak[] = cells
      .filter((c) => c.wasBrick)
      .map((c) => {
        idCounter.current += 1;
        return {
          x: c.x,
          y: c.y,
          id: idCounter.current,
          variant: crateVariantFor(c.x, c.y),
          delay: c.delay,
        };
      });
    if (newBreaks.length > 0) {
      const breakIds = new Set(newBreaks.map((b) => b.id));
      setCrateBreaks((cbs) => [...cbs, ...newBreaks]);
      const breakLifetime = newBreaks.reduce(
        (max, b) => Math.max(max, b.delay + CRATE_BREAK_MS),
        0
      );
      setTimeout(() => {
        setCrateBreaks((cbs) => cbs.filter((cb) => !breakIds.has(cb.id)));
      }, breakLifetime + 80);
    }

    // power-up drops caught in the fire are lost, same as bomb pickups
    const survivingDrops = powerUpDropsRef.current.filter(
      (d) => !cells.some((c) => c.x === d.x && c.y === d.y)
    );
    if (survivingDrops.length !== powerUpDropsRef.current.length) {
      powerUpDropsRef.current = survivingDrops;
      setPowerUpDrops(survivingDrops);
    }

    // check player hit -- caught in a blast means incineration
    const p = playerRef.current;
    if (!playerDeathRef.current && cells.some((c) => c.x === p.x && c.y === p.y)) {
      hitPlayer("burn");
    }
    // enemies caught in the blast start incinerating; the sweeper removes them
    // once the animation has run its course
    const killedAt = Date.now();
    let anyKilled = false;
    const nextEnemies = enemiesRef.current.map((en) => {
      if (en.state !== "alive") return en;
      if (!cells.some((c) => c.x === en.x && c.y === en.y)) return en;
      anyKilled = true;
      return { ...en, state: "dying" as const, dyingSince: killedAt };
    });
    if (anyKilled) {
      // synchronous, like every other write to this ref -- see the enemy AI tick
      enemiesRef.current = nextEnemies;
      setEnemies(nextEnemies);
    }

    // Any pickup standing in this blast is consumed by the fire.
    const survivingPickups = pickupsRef.current.filter(
      (pk) => !cells.some((c) => c.x === pk.x && c.y === pk.y)
    );

    // Roll each destroyed crate for a bomb pickup or a power-up. Bomb pickups
    // only while there is a slot left for each one to fill -- counting the ones
    // already lying on the board -- since collecting one past the cap does nothing.
    // The door's own crate drops nothing: it gives up the door instead, and a
    // tile holds one thing.
    const door = doorRef.current;
    const crateDrops = chooseCrateDrops({
      brickCells: cells.filter((c) => c.wasBrick && !(door && c.x === door.x && c.y === door.y)),
      bombPickupBudget: Math.max(
        0,
        MAX_BOMBS - bombCapacityRef.current - survivingPickups.length
      ),
      dropChance: difficulty.crateDropChance,
      shieldFactor: difficulty.shieldDropFactor,
    });

    const newPickups: Pickup[] = [];
    const cratePowerUps: PowerUpDrop[] = [];
    const droppedAt = Date.now();
    for (const drop of crateDrops) {
      idCounter.current += 1;
      if (drop.kind === "bomb") {
        newPickups.push({ x: drop.x, y: drop.y, id: idCounter.current });
      } else {
        cratePowerUps.push({
          id: idCounter.current,
          x: drop.x,
          y: drop.y,
          kind: drop.kind,
          expiresAt: droppedAt + POWERUP_MS,
        });
      }
    }
    if (cratePowerUps.length > 0) {
      const nextDrops = [...powerUpDropsRef.current, ...cratePowerUps];
      powerUpDropsRef.current = nextDrops;
      setPowerUpDrops(nextDrops);
    }

    // Keep the ref in step synchronously: several bombs can detonate within the
    // same tick, and each needs to see what the previous one already dropped.
    const nextPickups = [...survivingPickups, ...newPickups];
    pickupsRef.current = nextPickups;
    setPickups(nextPickups);
  }, [cell, difficulty]);

  // --- bomb fuse -> explosion ---
  // detonate() is deliberately called outside any state updater: updaters must be
  // pure, and StrictMode double-invokes them, which previously fired every blast
  // twice. Ready bombs are pulled from the ref and cleared synchronously so the
  // next frame can't detonate the same bomb again.
  //
  // Checked every frame rather than on a 100ms poll of its own, so a bomb goes
  // off on the first frame its fuse is actually up instead of up to a tenth of
  // a second late -- which is the difference between escaping a blast and not.
  useFrame((now) => {
    if (statusRef.current !== "playing") return; // round's over; leave them be
    const ready = bombsRef.current.filter((b) => now - b.placedAt >= BOMB_FUSE_MS);
    if (ready.length === 0) return;
    const readyIds = new Set(ready.map((b) => b.id));
    bombsRef.current = bombsRef.current.filter((b) => !readyIds.has(b.id));
    setBombs((bs) => bs.filter((b) => !readyIds.has(b.id)));
    ready.forEach((b) => detonate(b.x, b.y));
  }, bombs.length > 0 && !paused);

  // --- kicked bombs: slide a tile at a time until something stops them ---
  // Runs off bombsRef rather than state so a kick landing between renders is
  // picked up on the very next tick. Nothing here touches placedAt, so a bomb
  // being kicked around still goes off exactly BOMB_FUSE_MS after it was laid.
  useFrameInterval(
    () => {
      if (statusRef.current !== "playing") return;
      const grid = gridRef.current;
      const p = playerRef.current;

      // Only the static world is judged here -- bomb-versus-bomb is settled
      // inside advanceKickedBombs, which has to weigh every slide together.
      // enemiesRef is authoritative: every path that moves an enemy publishes
      // to it synchronously, so this cannot read a stale tile and drop a bomb
      // on someone.
      const next = advanceKickedBombs(bombsRef.current, (_bomb, x, y) => {
        if (grid[y]?.[x] !== "empty") return false; // wall, crate or off the board
        if (p.x === x && p.y === y) return false; // never rolls over the player
        return !enemiesRef.current.some(
          (en) => en.state === "alive" && en.x === x && en.y === y
        );
      });
      if (!next) return; // nothing sliding

      bombsRef.current = next; // synchronous: the enemy AI reads this same tick
      setBombs(next);
    },
    BOMB_KICK_MS,
    bombs.length > 0 && !paused
  );

  // --- enemy AI: momentum patrol that hunts some of the time ---
  // Every enemy keeps its own clock, since each type walks at its own pace and
  // a ghost slows while it passes through a crate: one steps whenever its own
  // nextMoveAt comes due. Checked every frame, but the pace is still wall
  // clock -- the frame loop only decides how precisely a deadline is spotted,
  // never how fast enemies walk, so the game plays the same on any panel.
  useFrame((now) => {
    const due = enemiesRef.current.filter((en) => en.state === "alive" && now >= en.nextMoveAt);
    if (due.length === 0) return; // dying enemies burn where they stand

    // snapshot the world once per frame; the moves themselves are pure
    const grid = gridRef.current;
    const liveBombs = bombsRef.current;
    const target = playerRef.current;
    const isCrate = (x: number, y: number) => grid[y]?.[x] === "brick";
    // an enemy that saw a bomb laid judges its blast at the size it would go
    // off at now, the same shape detonate() will use
    const blastShape = blastShapeFor(hasPowerUp(activePowerUpsRef.current, "pierce"));

    // Decide out here, not inside the updater. chooseEnemyMove rolls dice, and
    // updaters must be pure -- StrictMode double-invokes them, so the AI was
    // deciding twice per tick against two different random draws.
    const stepped = new Map<number, Enemy>();
    for (const en of due) {
      const step = chooseEnemyMove({
        pos: { x: en.x, y: en.y },
        facing: en.facing,
        target,
        isOpen: (x, y) => canEnemyEnter(en.kind, grid, liveBombs, x, y),
        danger: seenDanger(grid, liveBombs, en.id, blastShape),
        chaseChance: enemyChaseChance(en.kind, difficulty.chaseChance),
      });
      if (!step) {
        // walled in: try again after one of its ordinary steps
        const wait = enemyStepMs(en.kind, difficulty.enemyMoveMs, isCrate(en.x, en.y));
        stepped.set(en.id, { ...en, nextMoveAt: nextStepDue(en.nextMoveAt, now, wait) });
        continue;
      }
      const x = en.x + step.dx;
      const y = en.y + step.dy;
      // passing through a crate is a step into one or back out of one
      const moveMs = enemyStepMs(en.kind, difficulty.enemyMoveMs, isCrate(en.x, en.y) || isCrate(x, y));
      stepped.set(en.id, {
        ...en,
        x,
        y,
        facing: step,
        fromX: en.x,
        fromY: en.y,
        movedAt: now,
        moveMs,
        nextMoveAt: nextStepDue(en.nextMoveAt, now, moveMs),
      });
    }

    // Published synchronously rather than left to a state updater. Timers that
    // run between renders read enemiesRef -- notably the kick tick, which asks
    // "is an enemy standing here?" before sliding a bomb onto a tile. Leaving
    // the move until the next render opened a window where that answer was one
    // step out of date and a bomb could be slid onto an enemy.
    const nextEnemies = enemiesRef.current.map((en) => stepped.get(en.id) ?? en);
    enemiesRef.current = nextEnemies;
    setEnemies(nextEnemies);
  }, status === "playing" && !paused);

  // --- contact check: enemy catches player ---
  // Sampled rather than run off state changes, because both parties glide
  // between tiles: contact happens partway through a slide, not at the instant
  // the logical tile changes. See collision.ts.
  //
  // This is the loop that gains most from running on frames. It used to sample
  // the tween every 40ms, which on a 144Hz panel meant the drawn sprites could
  // overlap for two or three painted frames before the game noticed. Now it is
  // checked against exactly the positions each frame is about to show.
  useFrame((stamp) => {
    if (playerDeathRef.current) return;
    const here = tweenPos(
      playerFromRef.current,
      playerRef.current,
      playerMovedAtRef.current,
      PLAYER_MOVE_MS,
      stamp
    );
    for (const en of enemiesRef.current) {
      if (en.state !== "alive") continue;
      const there = tweenPos(
        { x: en.fromX, y: en.fromY },
        { x: en.x, y: en.y },
        en.movedAt,
        en.moveMs,
        stamp
      );
      if (isCaught(here, there)) {
        hitPlayer("hit");
        break;
      }
    }
  }, status === "playing" && !paused);

  // --- collision check: player picks up a bomb pickup ---
  useEffect(() => {
    if (status !== "playing") return;
    // looked up in the ref, not the rendered list: a blast since the render may
    // already have burnt it, and a pickup that is gone grants nothing
    const hit = pickupsRef.current.find((pk) => pk.x === player.x && pk.y === player.y);
    if (!hit) return;
    playSfx("pickup"); // same cue as a power-up: collecting anything should be audible
    // One more bomb out at once, for the rest of the round, up to the cap.
    // Both refs are published synchronously, like every other write to them: a
    // bomb going off before the next render reads them, and a stale pickups
    // list would put this pickup straight back under the player (and hand out
    // a second slot), while a stale capacity would refuse the slot just earned.
    const nextCapacity = Math.min(bombCapacityRef.current + 1, MAX_BOMBS);
    bombCapacityRef.current = nextCapacity;
    setBombCapacity(nextCapacity);
    const remaining = pickupsRef.current.filter((pk) => pk.id !== hit.id);
    pickupsRef.current = remaining;
    setPickups(remaining);
  }, [player, pickups, status]);

  // --- collision check: player walks over a power-up drop ---
  useEffect(() => {
    if (status !== "playing") return;
    const hit = powerUpDrops.find((d) => d.x === player.x && d.y === player.y);
    if (!hit) return;
    playSfx("pickup");
    // The heart is spent on contact rather than held: it hands a life straight
    // back (never above the cap) instead of joining the timed effects.
    if (hit.kind === "heart") {
      setLives((l) => Math.min(l + 1, MAX_LIVES));
    } else {
      // timed outside the updater, which StrictMode may run twice
      const collectedAt = Date.now();
      setActivePowerUps((active) => applyPowerUp(active, hit.kind, collectedAt, difficulty.powerUpMs));
    }
    // published synchronously, like every other write to this ref: the roaming
    // power-up timer rebuilds the list from it, so leaving it stale until the
    // next render would let it resurrect a drop that was just collected
    const remaining = powerUpDropsRef.current.filter((d) => d.id !== hit.id);
    powerUpDropsRef.current = remaining;
    setPowerUpDrops(remaining);
  }, [player, powerUpDrops, status, difficulty]);

  // --- roaming power-ups ---
  // One power-up wanders the board on its own clock, independently of anything
  // crates or enemies drop: the first appears the difficulty's roamingEveryMs
  // into the round (8s easy, 10s normal, 15s hard),
  // and each subsequent one replaces it -- a different kind, somewhere else --
  // so exactly one is ever in play. Keyed on roundKey as well as status, so a
  // restart begins the cadence again from zero.
  useFrameInterval(
    (now) => {
      if (statusRef.current !== "playing") return;

      // A tile holds one thing, so everything already standing on the board is
      // off-limits -- including the player, who would otherwise collect a drop
      // the instant it materialised under their feet.
      const blocked: Pos[] = [
        playerRef.current,
        ...bombsRef.current.map((b) => ({ x: b.x, y: b.y })),
        ...pickupsRef.current.map((p) => ({ x: p.x, y: p.y })),
        ...powerUpDropsRef.current
          .filter((d) => d.id !== roamingIdRef.current)
          .map((d) => ({ x: d.x, y: d.y })),
        // dying ones too: an enemy still burning on its tile is about to leave
        // its own drop there
        ...enemiesRef.current
          .filter((e) => e.state !== "dead")
          .map((e) => ({ x: e.x, y: e.y })),
        // the exit door, once revealed (while hidden it is a crate anyway)
        ...(doorRef.current ? [doorRef.current] : []),
      ];

      const tile = chooseRoamingTile({
        grid: gridRef.current,
        blocked,
        avoid: roamingTileRef.current,
      });
      if (!tile) return; // board is full right now; try again next tick

      const kind = nextRoamingKind(roamingKindRef.current, Math.random, difficulty.shieldDropFactor);
      idCounter.current += 1;
      const drop: PowerUpDrop = {
        id: idCounter.current,
        x: tile.x,
        y: tile.y,
        kind,
        expiresAt: now + difficulty.roamingEveryMs,
      };

      // the outgoing one disappears as this one appears -- a single swap, so
      // the board is never briefly empty or briefly holding two
      const next = swapRoamingDrop(powerUpDropsRef.current, roamingIdRef.current, drop);
      roamingIdRef.current = drop.id;
      roamingTileRef.current = tile;
      roamingKindRef.current = kind;
      powerUpDropsRef.current = next;
      setPowerUpDrops(next);
    },
    difficulty.roamingEveryMs,
    status === "playing" && !paused,
    // a restart begins the cadence again from zero rather than inheriting
    // however far through the previous round's cycle we happened to be
    roundKey
  );

  // --- power-up clock: counts the header down and retires anything expired ---
  const hasTimers = powerUpDrops.length > 0 || activePowerUps.length > 0;
  const clockPublishedRef = useRef(0);
  useFrame((stamp) => {
    // Expiry is judged every frame -- a power-up lapsing is a gameplay event,
    // so it should happen on the frame it is due, not up to a quarter-second
    // afterwards. Both lists are read from refs and only written when something
    // has actually expired, so a quiet frame costs one comparison and no render.
    if (powerUpDropsRef.current.some((d) => d.expiresAt <= stamp)) {
      setPowerUpDrops((ds) => ds.filter((d) => d.expiresAt > stamp));
    }
    if (activePowerUpsRef.current.some((a) => a.expiresAt <= stamp)) {
      setActivePowerUps((as) => as.filter((a) => a.expiresAt > stamp));
    }
    // The countdown itself is only redrawn a few times a second: it shows whole
    // seconds, and republishing `now` every frame would re-render the whole
    // board 144 times a second to paint the same digits.
    if (stamp - clockPublishedRef.current >= CLOCK_PUBLISH_MS) {
      clockPublishedRef.current = stamp;
      setNow(stamp);
    }
  }, hasTimers && !paused);

  // --- respawn grace: clears itself the frame it lapses ---
  // Only to stop the blink and let hits land again; hitPlayer reads the
  // timestamp directly, so nothing depends on this firing promptly.
  useFrame(
    (now) => {
      if (now >= invulnerableUntilRef.current) {
        invulnerableUntilRef.current = 0;
        setInvulnerableUntil(0);
      }
    },
    invulnerableUntil > 0 && !paused
  );

  // --- the exit door: the only way to finish a round ---
  // Hidden while its crate stands, and revealed when a blast clears it. It
  // opens once every enemy is dead -- finished burning, not just hit, so the
  // victory overlay never covers a death animation. Killing them all no
  // longer ends the round by itself: the player then has to reach the door.
  const doorRevealed = door !== null && grid[door.y]?.[door.x] !== "brick";
  const doorOpen = doorRevealed && enemies.every((e) => e.state === "dead");

  // --- win check: the player in the open doorway ---
  // Re-checked whenever the door could open or the player could arrive, so
  // standing in the doorway as the last enemy finishes burning counts too.
  //
  // The guards read the refs, not just this render's state: a frame can run
  // between the render this effect belongs to and the effect itself, and a
  // bomb going off in it kills the player before they made it through. And
  // the win is published to statusRef before setStatus, like every other
  // write: the frame loops read the ref, and one landing before the next
  // render would otherwise still see "playing" -- letting a bomb kill the
  // player behind the STAGE CLEAR overlay and turn it into GAME OVER.
  useEffect(() => {
    if (status !== "playing" || playerDeath || !doorOpen || !door) return;
    if (statusRef.current !== "playing" || playerDeathRef.current) return;
    if (player.x !== door.x || player.y !== door.y) return;
    statusRef.current = "won";
    setStatus("won");
  }, [status, playerDeath, doorOpen, door, player]);

  // --- death sweeper: retires finished death animations ---
  // Only runs while something is actually dying. Driven off timestamps rather
  // than per-death setTimeouts so a restart can't leave stale timers pending.
  const hasDyingEnemy = enemies.some((e) => e.state === "dying");
  useFrame(
    (now) => {
      // Work out who has finished burning up front, so the drop roll happens
      // out here rather than inside the updater (updaters must stay pure, and
      // StrictMode double-invokes them -- which would double the drops).
      const finished = enemiesRef.current.filter(
        (en) =>
          en.state === "dying" &&
          en.dyingSince !== null &&
          now - en.dyingSince >= DEATH_ANIM_MS
      );
      if (finished.length > 0) {
        const doneIds = new Set(finished.map((en) => en.id));
        const swept = enemiesRef.current.map((en) =>
          doneIds.has(en.id)
            ? { ...en, state: "dead" as const, dyingSince: null }
            : en
        );
        enemiesRef.current = swept; // synchronous, as everywhere else
        setEnemies(swept);

        // Every one of them leaves a power-up behind -- but a heart is checked
        // first and wins outright when it lands. A tile holds one thing, and
        // when the player is down to their last lives, being handed one back
        // beats any 30-second effect. For the same reason nothing is stacked:
        // an enemy that fell where something already lies -- including another
        // enemy's drop from this same sweep -- drops on a free tile beside it.
        const occupied = [
          ...powerUpDropsRef.current,
          ...pickupsRef.current,
          ...bombsRef.current,
          ...(doorRef.current ? [doorRef.current] : []),
        ];
        const placed = placeDeathDrops(
          finished,
          occupied,
          (x, y) => gridRef.current[y]?.[x] === "empty"
        );
        const drops: PowerUpDrop[] = [];
        for (const { x, y } of placed) {
          const kind = rollHeartDrop({
            lives: livesRef.current,
            chance: difficulty.heartDropChance,
          })
            ? ("heart" as const)
            : rollEnemyDrop(Math.random, difficulty.shieldDropFactor);
          idCounter.current += 1;
          drops.push({
            id: idCounter.current,
            x,
            y,
            kind,
            expiresAt: now + POWERUP_MS,
          });
        }
        if (drops.length > 0) {
          const nextDrops = [...powerUpDropsRef.current, ...drops];
          powerUpDropsRef.current = nextDrops;
          setPowerUpDrops(nextDrops);
        }
      }

      const death = playerDeathRef.current;
      if (death && now - death.startedAt >= DEATH_ANIM_MS) {
        playerDeathRef.current = null;
        setPlayerDeath(null);
        if (livesRef.current <= 0) {
          statusRef.current = "lost"; // synchronous, before setStatus -- see the win check
          setStatus("lost");
        } else {
          // teleport home: no slide, so contact tests don't tween across the board
          playerRef.current = PLAYER_SPAWN;
          playerFromRef.current = PLAYER_SPAWN;
          playerMovedAtRef.current = 0;
          setPlayer(PLAYER_SPAWN);
          setRespawnKey((k) => k + 1);
          // a few seconds of grace, so an enemy loitering on spawn cannot take
          // the next life before the player has even moved
          const graceUntil = now + difficulty.respawnGraceMs;
          invulnerableUntilRef.current = graceUntil; // synchronous: the contact check reads this
          setInvulnerableUntil(graceUntil);
        }
      }
    },
    (playerDeath !== null || hasDyingEnemy) && !paused
  );

  /**
   * Starts stage `n` from scratch: a new board with a new door, the
   * difficulty's lineup for this board, full lives and one bomb. Every stage starts fresh,
   * so this is all a stage change does beyond the stage number itself.
   */
  const startStage = useCallback((n: number) => {
    // fresh procedural board every round
    const newGrid = makeGrid(gridConfig.cols, gridConfig.rows, gridConfig.crateChance, enemyLineup.length);
    const newEnemies = armEnemies(makeEnemies(newGrid, enemyLineup), Date.now(), difficulty.enemyMoveMs);
    const newDoor = chooseDoorTile(newGrid); // the door hides somewhere new each round

    // Every ref is re-pointed synchronously, not just left to the next render.
    // Timers already in flight (the bomb fuse, the enemy AI, the contact check)
    // read these refs, and a tick landing in the gap would otherwise act on the
    // previous round -- including detonating a leftover bomb against the *old*
    // grid and writing that stale board straight back over the new one.
    gridRef.current = newGrid;
    doorRef.current = newDoor;
    enemiesRef.current = newEnemies;
    bombsRef.current = [];
    pickupsRef.current = [];
    powerUpDropsRef.current = [];
    activePowerUpsRef.current = [];
    bombCapacityRef.current = START_BOMBS;
    livesRef.current = difficulty.lives;
    playerRef.current = PLAYER_SPAWN;
    playerFromRef.current = PLAYER_SPAWN;
    playerMovedAtRef.current = 0;
    playerDeathRef.current = null;
    // a fresh round starts clean: the grace period is for respawning mid-round,
    // and leaving one running would carry into the new board
    invulnerableUntilRef.current = 0;
    statusRef.current = "playing";
    // the roaming power-up starts over: no drop in play, and no memory of the
    // last round's kind or tile to steer the first spawn away from
    roamingIdRef.current = null;
    roamingTileRef.current = null;
    roamingKindRef.current = null;

    setGrid(newGrid);
    setDoor(newDoor);
    setPlayer(PLAYER_SPAWN);
    setEnemies(newEnemies);
    setBombs([]);
    setBombCapacity(START_BOMBS);
    setPickups([]);
    setCrateBreaks([]);
    setPowerUpDrops([]);
    setActivePowerUps([]);
    setExplosions([]);
    setParticles([]);
    setLives(difficulty.lives);
    setPlayerDeath(null);
    setInvulnerableUntil(0);
    setRespawnKey((k) => k + 1);
    // bumps the render keys so entities remount at their spawns rather than
    // gliding there from wherever the last round left them
    setRoundKey((k) => k + 1);
    setStage(n);
    setStatus("playing");
  }, [gridConfig, difficulty, enemyLineup]);

  /** PLAY AGAIN: the difficulty over from stage 1, after a game over or after the last stage. */
  const restart = useCallback(() => startStage(1), [startStage]);

  /**
   * NEXT STAGE: on to the next one, but only once this stage is cleared and
   * there is a next one -- clearing the last stage finishes the difficulty.
   */
  const nextStage = useCallback(() => {
    if (status !== "won" || stage >= STAGES_PER_DIFFICULTY) return;
    startStage(stage + 1);
  }, [startStage, status, stage]);

  // Pauses or resumes the whole simulation -- for a "quit?" confirmation, or
  // any other UI that needs the board to hold perfectly still while it's up.
  //
  // Every timed loop above is gated on `!paused`, so nothing advances while
  // paused. But wall-clock time keeps passing regardless, and every deadline
  // in this hook (a bomb's fuse, a power-up's expiry, an enemy's last-step
  // timestamp) is an *absolute* Date.now()-based instant, not a countdown --
  // so without correction, resuming after any pause would find every fuse
  // and timer already however-many-seconds overdue, and everything would fire
  // in one burst the instant play resumes. Instead, every stored deadline is
  // shifted forward by exactly how long the pause lasted, so "400ms were left
  // on this fuse" stays true across a pause of any length in either direction.
  //
  // Computed here rather than inside a setState updater, for the same reason
  // detonate() and the enemy AI tick are: updaters must be pure and StrictMode
  // double-invokes them, which would double-apply the shift.
  const setPaused = useCallback((next: boolean) => {
    if (pausedRef.current === next) return;
    pausedRef.current = next;

    if (next) {
      pauseStartedAtRef.current = Date.now();
    } else if (pauseStartedAtRef.current !== null) {
      const shift = Date.now() - pauseStartedAtRef.current;
      pauseStartedAtRef.current = null;

      const shiftedBombs = bombsRef.current.map((b) => ({ ...b, placedAt: b.placedAt + shift }));
      bombsRef.current = shiftedBombs;
      setBombs(shiftedBombs);

      const shiftedEnemies = enemiesRef.current.map((e) => ({
        ...e,
        movedAt: e.movedAt + shift,
        nextMoveAt: e.nextMoveAt + shift,
        dyingSince: e.dyingSince === null ? null : e.dyingSince + shift,
      }));
      enemiesRef.current = shiftedEnemies;
      setEnemies(shiftedEnemies);

      const shiftedActive = activePowerUpsRef.current.map((a) => ({
        ...a,
        expiresAt: a.expiresAt + shift,
      }));
      activePowerUpsRef.current = shiftedActive;
      setActivePowerUps(shiftedActive);

      const shiftedDrops = powerUpDropsRef.current.map((d) => ({
        ...d,
        expiresAt: d.expiresAt + shift,
      }));
      powerUpDropsRef.current = shiftedDrops;
      setPowerUpDrops(shiftedDrops);

      if (playerDeathRef.current) {
        const shiftedDeath = { ...playerDeathRef.current, startedAt: playerDeathRef.current.startedAt + shift };
        playerDeathRef.current = shiftedDeath;
        setPlayerDeath(shiftedDeath);
      }

      if (playerMovedAtRef.current !== 0) playerMovedAtRef.current += shift;
      if (invulnerableUntilRef.current !== 0) {
        const shiftedGrace = invulnerableUntilRef.current + shift;
        invulnerableUntilRef.current = shiftedGrace;
        setInvulnerableUntil(shiftedGrace);
      }
      setNow(Date.now()); // refresh the header countdown immediately rather than on its next rationed tick
    }

    setPausedState(next);
  }, []);

  return {
    grid,
    /** The exit door once its crate is gone, and whether it has opened; null while hidden. */
    door: door && doorRevealed ? { x: door.x, y: door.y, open: doorOpen } : null,
    player,
    enemies,
    bombs,
    bombCapacity,
    pickups,
    crateBreaks,
    powerUpDrops,
    activePowerUps,
    now,
    explosions,
    particles,
    lives,
    status,
    flash,
    playerDeath,
    /** True through the post-respawn grace period -- drives the blink, same as a shield. */
    invulnerable: invulnerableUntil > 0,
    respawnKey,
    roundKey,
    /** Which stage this is, from 1 to STAGES_PER_DIFFICULTY. */
    stage,
    restart,
    nextStage,
    paused,
    setPaused,
  };
}
