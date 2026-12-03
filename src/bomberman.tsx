import React, { useEffect, useState } from "react";
import "@fontsource/press-start-2p";
import {
  BOMB_FUSE_MS,
  COLS,
  DEATH_ANIM_MS,
  MAX_LIVES,
  PLAYER_MOVE_MS,
  ROWS,
} from "./bomberman.types";
import type { ExplosionCell } from "./bomberman.types";
import { useBombermanGame } from "./useBombermanGame";
import { DIFFICULTIES, STAGES_PER_DIFFICULTY } from "./gameSettings";
import type { AudioSettings, GameSettings } from "./gameSettings";
import { setSoundEnabled } from "./sfx";
import {
  FOOTER_H,
  FRAME_GAP,
  FRAME_PADDING,
  HUD_H,
  POWERUP_STRIP_H,
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  TITLE_H,
  UI_LINE_HEIGHT,
  boardSizeFor,
} from "./layout";
import { BOMB_KICK_MS } from "./bombKick";
import { CRATE_BREAK_MS, CRATE_FLASH_MS, CRATE_RING_MS, SPLINTER_COLORS, crateShards } from "./crateBreaks";
import type { CrateBreak } from "./crateBreaks";
import { POWERUP_LABEL, secondsLeft } from "./powerUps";
import type { PowerUpKind } from "./powerUps";
import {
  BLAST_COLORS,
  BLAST_FILL,
  BLAST_ICON_SPRITE,
  BLAST_SPRITE,
  BOMB_COLORS,
  BOMB_COLORS_DIM,
  BOMB_ICON_SPRITE,
  BOOT_COLORS,
  BOOT_ICON_SPRITE,
  BOOT_SPRITE,
  STAR_COLORS,
  SOUND_OFF_COLORS,
  SOUND_OFF_SPRITE,
  STAR_ICON_SPRITE,
  STAR_SPRITE,
  ENEMY_ART,
  ENEMY_ICON_COLORS,
  ENEMY_ICON_SPRITE,
  HEART_COLORS,
  HEART_COLORS_DIM,
  HEART_DROP_SPRITE,
  HEART_SPRITE,
  PAL,
  PICKUP_COLORS,
  PICKUP_SPRITE,
  DOOR_COLORS,
  DOOR_OPEN_SPRITE,
  DOOR_SHUT_SPRITE,
  PIXEL_FONT,
  PLAYER_IDLE_MS,
  floorTileStyle,
  panelStyle,
} from "./pixelArt";
import { BACKGROUNDS, DEFAULT_BACKGROUND, tileImage } from "./backgrounds";
import type { BackgroundId } from "./backgrounds";
import { AnimatedPixelSprite, PixelSprite, SPRITE_STRIP_KEYFRAMES } from "./PixelSprite";
import type { AchievementEvent } from "./achievements";
import { useAchievementTracker } from "./useAchievementTracker";

// Everything standing on the board is 32x32 art, drawn at a whole multiple of
// that so every pixel lands on a whole screen pixel, and centred in the tile by
// an inset that is itself a whole number -- see spritePxFor and cellSizeFor in
// layout.ts, which is where the tile size for each grid comes from.


/**
 * The "BOMBER GRID" title's lettering, shared with the PAUSED label so the two
 * can never drift apart.
 */
const TITLE_TEXT_STYLE: React.CSSProperties = {
  fontSize: 16,
  letterSpacing: 2,
  color: PAL.gold,
  textShadow: `3px 3px 0 ${PAL.ink}`,
};

/** One full on-and-off cycle of the PAUSED label's blink. */
const PAUSE_BLINK_MS = 750;

// The two overlay button looks -- gold for the affirmative action (PLAY AGAIN,
// YES), neutral panel for the way back (MAIN MENU, NO). Shared by both the
// game-over overlay and the quit-confirm one below.
function overlayButtonStyle(kind: "primary" | "secondary"): React.CSSProperties {
  const base: React.CSSProperties = {
    padding: "12px 20px",
    fontSize: 10,
    letterSpacing: 1,
    border: "none",
    borderRadius: 0,
    cursor: "pointer",
    fontFamily: "inherit",
  };
  if (kind === "primary") {
    return {
      ...base,
      background: PAL.gold,
      color: PAL.ink,
      boxShadow: [
        `inset 0 0 0 1px ${PAL.ink}`,
        `inset 3px 3px 0 #ffe98a`,
        `inset -3px -3px 0 #b8860b`,
      ].join(", "),
    };
  }
  return {
    ...base,
    background: PAL.panel,
    color: PAL.ui,
    boxShadow: [
      `inset 0 0 0 1px ${PAL.ink}`,
      `inset 3px 3px 0 ${PAL.panelHi}`,
      `inset -3px -3px 0 ${PAL.panelLo}`,
    ].join(", "),
  };
}

// Each power-up has two drawings: `rows`, the 32x32 drop on the board (drawn
// 1:1 at 32px), and `icon`, the 16x16 version for the header strip (1:1 at
// 16px) -- the board art would break up shrunk to that size.
const POWERUP_ART: Record<
  PowerUpKind,
  {
    rows: readonly string[];
    icon: readonly string[];
    palette: Record<string, string>;
    glow: string;
  }
> = {
  invincible: { rows: STAR_SPRITE, icon: STAR_ICON_SPRITE, palette: STAR_COLORS, glow: PAL.gold },
  pierce: { rows: BLAST_SPRITE, icon: BLAST_ICON_SPRITE, palette: BLAST_COLORS, glow: PAL.fire2 },
  kick: { rows: BOOT_SPRITE, icon: BOOT_ICON_SPRITE, palette: BOOT_COLORS, glow: PAL.cyan },
  // The same heart the HUD draws, so what drops is visibly the thing you are short of.
  heart: { rows: HEART_DROP_SPRITE, icon: HEART_SPRITE, palette: HEART_COLORS, glow: PAL.red },
};

/** One header slot: an icon, a label and the seconds ticking down beside it. */
function PowerUpChip({
  kind,
  seconds,
  active,
}: {
  kind: PowerUpKind;
  seconds: number;
  active: boolean;
}) {
  const art = POWERUP_ART[kind];
  // running low reads red whether it's a drop about to vanish or an effect about to lapse
  const urgent = seconds <= 5;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 5,
        padding: "3px 6px",
        fontSize: 8,
        opacity: active ? 1 : 0.75,
        boxShadow: `inset 0 0 0 1px ${active ? art.glow : PAL.panelHi}`,
        animation: urgent ? "px-urgent 400ms steps(2) infinite alternate" : undefined,
      }}
    >
      <PixelSprite rows={art.icon} palette={art.palette} size={16} />
      <span style={{ color: active ? art.glow : PAL.uiDim }}>
        {active ? POWERUP_LABEL[kind] : "DROP"}
      </span>
      <span style={{ color: urgent ? PAL.red : PAL.ui }}>{seconds}</span>
    </div>
  );
}

// Chunky embers that lick upward off whatever is being incinerated. Fixed
// offsets and staggered delays keep it deterministic and cheap; the loop is
// short enough to repeat a few times across the death animation.
const EMBERS = [
  { x: 7, y: 24, size: 6, color: PAL.fire1, delay: 0 },
  { x: 17, y: 28, size: 5, color: PAL.fire2, delay: 170 },
  { x: 25, y: 22, size: 6, color: PAL.fire1, delay: 330 },
  { x: 12, y: 20, size: 4, color: PAL.fire0, delay: 500 },
  { x: 21, y: 30, size: 5, color: PAL.fire3, delay: 250 },
  { x: 29, y: 27, size: 4, color: PAL.fire2, delay: 620 },
];

// A crate coming apart: four quadrant shards, each flying off along the path
// its variant dictates. Each one carries its own quarter of the crate's art --
// the same image the intact tile was drawn with, at the same size, offset so
// the piece shows exactly the corner it broke off from. So the boards, nails
// and bracket ends stay on the pieces as they tumble away, rather than the
// crate becoming four anonymous brown squares the instant it is hit.
function CrateShards({
  cb,
  cell,
  image,
  ink,
}: {
  cb: CrateBreak;
  cell: number;
  /** The image the intact crate was drawn with. */
  image: string;
  /** The dark edge round each piece: the background's crate outline. */
  ink: string;
}) {
  const half = cell / 2;
  return (
    <div
      style={{
        position: "absolute",
        left: cb.x * cell,
        top: cb.y * cell,
        width: cell,
        height: cell,
        pointerEvents: "none",
        zIndex: 3,
      }}
    >
      {crateShards(cb.variant).map((s, i) => (
        <div
          key={i}
          style={
            {
              position: "absolute",
              left: s.qx * half,
              top: s.qy * half,
              width: half,
              height: half,
              backgroundImage: image,
              // the whole crate, drawn at tile size across a half-tile piece,
              // then slid so this quadrant is the part on show
              backgroundSize: `${cell}px ${cell}px`,
              backgroundPosition: `${-s.qx * half}px ${-s.qy * half}px`,
              // a dark edge all round, so the freshly split faces read as
              // broken rather than as a neatly cut tile
              boxShadow: `inset 0 0 0 1px ${ink}`,
              animation: `crate-${cb.variant} ${CRATE_BREAK_MS}ms steps(6) ${cb.delay}ms forwards`,
              "--sx": `${s.sx}px`,
              "--sy": `${s.sy}px`,
              "--sr": `${s.sr}deg`,
            } as React.CSSProperties
          }
        />
      ))}

      {/* The pop as the flame reaches it, over the pieces, then a shockwave
          ring growing out of the tile. Both stay hidden until then: unlike the
          shards, which stand in for the crate until it breaks, they only
          appear when it does. */}
      <div
        data-fx="crate-flash"
        style={{
          position: "absolute",
          inset: -Math.round(cell * 0.15),
          background: CRATE_FLASH_FILL,
          opacity: 0,
          animation: `crate-flash ${CRATE_FLASH_MS}ms steps(3) ${cb.delay}ms forwards`,
        }}
      />
      <div
        data-fx="crate-ring"
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          border: `2px solid ${CRATE_RING_COLOR}`,
          boxSizing: "border-box",
          opacity: 0,
          animation: `crate-ring ${CRATE_RING_MS}ms steps(6) ${cb.delay}ms forwards`,
        }}
      />
    </div>
  );
}

/** A crate's pop: a white-hot centre, banded out through yellow like the rest of the fire. */
const CRATE_FLASH_FILL = `radial-gradient(circle, ${PAL.fire0} 0 30%, ${PAL.fire1} 30% 52%, rgba(255, 146, 38, 0.55) 52% 66%, transparent 66%)`;
/** The shockwave: a pale, warm white, so it reads as a puff of air and dust rather than more fire. */
const CRATE_RING_COLOR = "#fff1c8";

function EmberPlume({ left, top, cell }: { left: number; top: number; cell: number }) {
  return (
    <div
      style={{
        position: "absolute",
        left,
        top,
        width: cell,
        height: cell,
        pointerEvents: "none",
        zIndex: 7,
      }}
    >
      {EMBERS.map((e, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: e.x,
            top: e.y,
            width: e.size,
            height: e.size,
            background: e.color,
            animation: `px-ember 760ms steps(4) ${e.delay}ms infinite`,
          }}
        />
      ))}
    </div>
  );
}

export default function Bomberman({
  settings,
  onBackToMenu,
  audioSettings,
  onChangeAudioSettings,
  onStageCleared,
  onAchievementEvent,
  background = DEFAULT_BACKGROUND,
}: {
  settings: GameSettings;
  onBackToMenu: () => void;
  /** The menu's SOUND setting, which M toggles from in here too. */
  audioSettings: AudioSettings;
  onChangeAudioSettings: (next: AudioSettings) => void;
  /** Told the stage number each time one is cleared, for the menu's progress. */
  onStageCleared?: (stage: number) => void;
  /** Told about kills and power-up feats, for the achievements (see useAchievementTracker). */
  onAchievementEvent?: (event: AchievementEvent) => void;
  /** How the board looks: its crates and rock, the bomb and the player (backgrounds.ts). */
  background?: BackgroundId;
}) {
  const look = BACKGROUNDS[background];
  const { art } = look;
  const {
    grid,
    door,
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
    invulnerable,
    respawnKey,
    roundKey,
    stage,
    restart,
    nextStage,
    paused,
    setPaused,
  } = useBombermanGame(settings);
  // the last stage cleared is the whole difficulty finished
  const finishedDifficulty = status === "won" && stage === STAGES_PER_DIFFICULTY;

  // Report each cleared stage, for the menu's progress. Recording one is
  // idempotent (a best only ever goes up), so it is harmless if this runs
  // again for the same stage.
  useEffect(() => {
    if (status === "won") onStageCleared?.(stage);
  }, [status, stage, onStageCleared]);

  // kills and power-up feats, for the achievements
  useAchievementTracker({ enemies, activePowerUps, roundKey }, onAchievementEvent);

  // The grid's own shape drives layout rather than the fixed COLS/ROWS
  // constants, since the menu's grid-size choice can make it any size.
  const cols = grid[0]?.length ?? COLS;
  const rows = grid.length || ROWS;
  // The screen is a fixed 800x600 whatever the grid; it is the tiles that get
  // smaller as the board gets bigger, not the window. See layout.ts.
  const { cell, spritePx } = boardSizeFor(settings.gridSize);
  const spriteInset = (cell - spritePx) / 2;

  // The shield power-up and the post-respawn grace period both make the player
  // untouchable, so both blink the sprite the same way -- what matters to read
  // off the screen is "nothing can hit me right now", not which one granted it.
  const isInvincible = activePowerUps.some((a) => a.kind === "invincible") || invulnerable;

  // --- pause and quit ---
  // P pauses and resumes. Escape opens the quit confirmation (pausing the game
  // behind it); Escape again or NO cancels, YES or Enter leaves for the menu.
  // The game stays paused while either one is up, so backing out of the quit
  // dialog over a P-pause lands back on the pause, not in live play. A
  // listener of its own rather than folded into useBombermanGame's -- this is
  // UI navigation, not gameplay, and needs onBackToMenu, which the hook doesn't
  // have.
  const [pausedByPlayer, setPausedByPlayer] = useState(false);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const closeQuitDialog = () => {
    setConfirmQuit(false);
    setPaused(pausedByPlayer);
  };
  useEffect(() => {
    if (status !== "playing") return; // the win/lose overlay has its own navigation already
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        const next = !confirmQuit;
        setConfirmQuit(next);
        setPaused(next || pausedByPlayer);
        return;
      }
      // the quit dialog has the floor while it is up
      if ((e.key === "p" || e.key === "P") && !confirmQuit) {
        e.preventDefault();
        // a held key repeats, and would strobe the pause on and off
        if (e.repeat) return;
        const next = !pausedByPlayer;
        setPausedByPlayer(next);
        setPaused(next);
        return;
      }
      if (e.key === "Enter" && confirmQuit) {
        e.preventDefault();
        onBackToMenu();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [status, confirmQuit, pausedByPlayer, setPaused, onBackToMenu]);

  // --- mute ---
  // M turns sound off and on from anywhere on this screen -- paused, behind
  // the quit dialog, or over the game-over overlay -- since it is not gameplay.
  // It is the very same setting as the menu's SOUND row, so it goes back up
  // through onChangeAudioSettings and the menu shows the change on return.
  const soundOn = audioSettings.soundEnabled;
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "m" && e.key !== "M") return;
      e.preventDefault();
      // a held key repeats, and would strobe the sound on and off
      if (e.repeat) return;
      setSoundEnabled(!soundOn);
      onChangeAudioSettings({ ...audioSettings, soundEnabled: !soundOn });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [audioSettings, soundOn, onChangeAudioSettings]);

  const explodedMap = new Map<string, ExplosionCell>();
  explosions.forEach((e) =>
    e.cells.forEach((c) => explodedMap.set(`${c.x},${c.y}`, c))
  );

  return (
    <div
      // While paused, every CSS animation on the screen holds still too (see
      // .px-frozen below): the bombs' fuses, the death animations and so on
      // are timed to the game clock, which a pause stops.
      className={paused ? "px-frozen" : undefined}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: FRAME_GAP,
        padding: FRAME_PADDING,
        background: PAL.void,
        fontFamily: PIXEL_FONT,
        // Pinned, not inherited: every row's height is budgeted in layout.ts
        // against a known line-height, so nothing outside the game -- a page
        // stylesheet, a platform reading the pixel font's metrics differently
        // -- can push a row a few pixels taller and shunt the board around.
        lineHeight: UI_LINE_HEIGHT,
        color: PAL.ui,
        // the fixed screen: the same on every monitor and for every grid size
        width: SCREEN_WIDTH,
        height: SCREEN_HEIGHT,
        boxSizing: "border-box",
        imageRendering: "pixelated",
        boxShadow: `0 0 0 4px ${PAL.panelHi}, 0 0 0 8px ${PAL.ink}`,
      }}
    >
      {/* ---- title ---- */}
      {/* Every chrome row states its own height rather than growing to fit its
          contents, so the space left for the board is the exact figure
          layout.ts budgeted for it. */}
      <h1
        style={{
          ...TITLE_TEXT_STYLE,
          height: TITLE_H,
          lineHeight: `${TITLE_H}px`,
          margin: 0,
        }}
      >
        BOMBER GRID
      </h1>

      {/* ---- HUD ---- */}
      <div
        style={{
          ...panelStyle(),
          display: "flex",
          alignItems: "center",
          gap: 18,
          padding: "0 14px",
          height: HUD_H,
          width: cols * cell - 8,
          boxSizing: "border-box",
        }}
      >
        {/* One heart per possible life: lit for each life left, dim for each
            one lost. Labelled so a screen reader announces the count too. */}
        <div
          role="img"
          aria-label={`Lives: ${lives} of ${MAX_LIVES}`}
          style={{ display: "flex", gap: 4, alignItems: "center" }}
        >
          {Array.from({ length: MAX_LIVES }).map((_, i) => (
            <PixelSprite
              key={i}
              rows={HEART_SPRITE}
              palette={i < lives ? HEART_COLORS : HEART_COLORS_DIM}
              size={16}
            />
          ))}
        </div>

        {/* One bomb per slot of capacity: lit while ready to drop, a dark
            silhouette while its bomb is out on the board. Only the slots the
            player has actually earned are drawn, so the row grows as they
            collect bomb pickups rather than showing empty sockets up front. */}
        <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
          {Array.from({ length: bombCapacity }).map((_, i) => (
            <PixelSprite
              key={i}
              rows={BOMB_ICON_SPRITE}
              palette={i < bombCapacity - bombs.length ? BOMB_COLORS : BOMB_COLORS_DIM}
              size={16}
            />
          ))}
        </div>

        <div style={{ fontSize: 8, marginLeft: "auto", color: PAL.uiDim }}>
          STAGE <span style={{ color: PAL.ui }}>{stage}/{STAGES_PER_DIFFICULTY}</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 8 }}>
          <PixelSprite rows={ENEMY_ICON_SPRITE} palette={ENEMY_ICON_COLORS} size={16} />
          <span>{enemies.filter((e) => e.state === "alive").length}</span>
        </div>

        {/* The slot is always there, so muting never shunts the HUD sideways --
            only the symbol inside it comes and goes. */}
        <div style={{ width: 20, height: 20, flexShrink: 0 }}>
          {!soundOn && (
            <span role="img" aria-label="SOUND OFF" title="SOUND OFF (M)">
              <PixelSprite rows={SOUND_OFF_SPRITE} palette={SOUND_OFF_COLORS} size={20} />
            </span>
          )}
        </div>
      </div>

      {/* ---- power-ups: drops waiting on the floor and effects in hand, both
           counting down in the same strip. The row is always present, even
           when empty, so picking one up never resizes the frame or shunts the
           board around mid-round -- it just fades its panel in. ---- */}
      {(() => {
        const hasAny = powerUpDrops.length > 0 || activePowerUps.length > 0;
        return (
        <div
          style={{
            ...(hasAny ? panelStyle() : null),
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "0 10px",
            width: cols * cell - 8,
            height: POWERUP_STRIP_H,
            boxSizing: "border-box",
          }}
        >
          {activePowerUps.map((a) => (
            <PowerUpChip
              key={`active-${a.kind}`}
              kind={a.kind}
              seconds={secondsLeft(a.expiresAt, now)}
              active
            />
          ))}
          {powerUpDrops.map((d) => (
            <PowerUpChip
              key={`drop-${d.id}`}
              kind={d.kind}
              seconds={secondsLeft(d.expiresAt, now)}
              active={false}
            />
          ))}
        </div>
        );
      })()}

      {/* Absorbs whatever vertical slack the fixed frame height leaves over,
          centring the board in it rather than letting a few stray pixels
          overflow or pile up at the bottom. */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
      {/* ---- board ---- */}
      <div
        style={{
          position: "relative",
          width: cols * cell,
          height: rows * cell,
          background: PAL.floorB,
          overflow: "hidden",
          boxShadow: flash
            ? `0 0 0 4px ${PAL.red}, 0 0 0 8px ${PAL.ink}`
            : `0 0 0 4px ${PAL.panelHi}, 0 0 0 8px ${PAL.ink}`,
        }}
      >
        {/* tiles */}
        {grid.map((row, y) =>
          row.map((type, x) => {
            const key = `${x},${y}`;
            const blast = explodedMap.get(key);
            const tile =
              type === "wall"
                ? { backgroundImage: tileImage(look.rockImages, x, y), backgroundSize: "100% 100%" }
                : type === "brick"
                  ? { backgroundImage: tileImage(look.crateImages, x, y), backgroundSize: "100% 100%" }
                  : floorTileStyle(x, y);
            return (
              <React.Fragment key={key}>
                <div
                  style={{
                    position: "absolute",
                    left: x * cell,
                    top: y * cell,
                    width: cell,
                    height: cell,
                    boxSizing: "border-box",
                    ...tile,
                  }}
                />
                {blast && (
                  <div
                    key={`${key}-${blast.delay}`}
                    style={
                      {
                        position: "absolute",
                        left: x * cell,
                        top: y * cell,
                        width: cell,
                        height: cell,
                        pointerEvents: "none",
                        zIndex: 4,
                        opacity: 0,
                        background: BLAST_FILL,
                        animation: `px-blast 400ms steps(4) ${blast.delay}ms forwards`,
                      } as React.CSSProperties
                    }
                  />
                )}
              </React.Fragment>
            );
          })
        )}

        {/* the exit door, once its crate is gone: under everything that stands
            on the board, since bombs, enemies and the player all pass over it */}
        {door && (
          <div
            role="img"
            aria-label={door.open ? "Exit door, open" : "Exit door, shut"}
            style={{
              position: "absolute",
              left: door.x * cell + spriteInset,
              top: door.y * cell + spriteInset,
              zIndex: 1,
              // open, it glows, so it calls the player over from across the board
              filter: door.open ? `drop-shadow(0 0 6px ${PAL.gold})` : undefined,
            }}
          >
            <PixelSprite
              rows={door.open ? DOOR_OPEN_SPRITE : DOOR_SHUT_SPRITE}
              palette={DOOR_COLORS}
              size={spritePx}
            />
          </div>
        )}

        {/* crates coming apart */}
        {crateBreaks.map((cb) => (
          <CrateShards
            key={cb.id}
            cb={cb}
            cell={cell}
            image={tileImage(look.crateImages, cb.x, cb.y)}
            ink={art.debris.ink}
          />
        ))}

        {/* bombs */}
        {bombs.map((b) => (
          <div
            key={b.id}
            style={{
              position: "absolute",
              left: b.x * cell + spriteInset,
              top: b.y * cell + spriteInset,
              zIndex: 2,
              // a kicked bomb glides between tiles on exactly the tick length
              // the kick loop advances it by, so the slide reads as continuous
              transition: `left ${BOMB_KICK_MS}ms linear, top ${BOMB_KICK_MS}ms linear`,
              animation: "px-bomb 500ms steps(2) infinite alternate",
            }}
          >
            {/* the fuse burns down across the bomb's whole fuse time, so the
                spark reaching the cap lines up with it going off */}
            <AnimatedPixelSprite
              frames={art.bombFrames}
              palette={art.bombColors}
              size={spritePx}
              durationMs={BOMB_FUSE_MS}
              loop={false}
            />
          </div>
        ))}

        {/* power-up drops */}
        {powerUpDrops.map((d) => {
          const art = POWERUP_ART[d.kind];
          const expiring = secondsLeft(d.expiresAt, now) <= 5;
          return (
            <div
              key={d.id}
              style={{
                position: "absolute",
                left: d.x * cell + spriteInset,
                top: d.y * cell + spriteInset,
                zIndex: 1,
                filter: `drop-shadow(0 0 5px ${art.glow})`,
                // blinks out as its 30s runs down, so you know to hurry
                animation: expiring
                  ? "px-urgent 260ms steps(2) infinite alternate"
                  : "px-bob 640ms steps(2) infinite alternate",
              }}
            >
              <PixelSprite rows={art.rows} palette={art.palette} size={spritePx} />
            </div>
          );
        })}

        {/* bomb pickups */}
        {pickups.map((pk) => (
          <div
            key={pk.id}
            style={{
              position: "absolute",
              left: pk.x * cell + spriteInset,
              top: pk.y * cell + spriteInset,
              zIndex: 1,
              animation: "px-bob 640ms steps(2) infinite alternate",
            }}
          >
            <PixelSprite rows={PICKUP_SPRITE} palette={PICKUP_COLORS} size={spritePx} />
          </div>
        ))}

        {/* enemies -- "dying" ones stay on screen to burn away */}
        {enemies
          .filter((e) => e.state !== "dead")
          .map((e) => {
            const burning = e.state === "dying";
            const art = ENEMY_ART[e.kind];
            // a ghost passing through a crate is drawn see-through, so it reads
            // as inside the box rather than standing on top of it
            const phasing = grid[e.y]?.[e.x] === "brick";
            return (
              // keyed by round as well as id: enemy ids repeat every round, so
              // without this the reused DOM node would glide from last round's
              // position to the new spawn instead of just appearing there
              <React.Fragment key={`${roundKey}-${e.id}`}>
                <div
                  style={{
                    position: "absolute",
                    left: e.x * cell + spriteInset,
                    top: e.y * cell + spriteInset,
                    zIndex: 3,
                    transformOrigin: "50% 100%",
                    // each enemy glides over its own step length: the types walk
                    // at different paces, and a ghost slows inside a crate
                    transition: burning
                      ? "none"
                      : `left ${e.moveMs}ms linear, top ${e.moveMs}ms linear, opacity ${e.moveMs}ms steps(2)`,
                    opacity: phasing ? 0.55 : 1,
                    animation: burning
                      ? `px-incinerate ${DEATH_ANIM_MS}ms steps(10) forwards`
                      : undefined,
                  }}
                >
                  <AnimatedPixelSprite
                    frames={art.frames}
                    palette={art.palette}
                    size={spritePx}
                    durationMs={art.idleMs}
                    paused={burning}
                  />
                </div>
                {burning && <EmberPlume left={e.x * cell} top={e.y * cell} cell={cell} />}
              </React.Fragment>
            );
          })}

        {/* player -- respawnKey remounts the sprite so returning to spawn snaps
            instead of sliding along the movement transition */}
        <div
          key={respawnKey}
          style={{
            position: "absolute",
            left: player.x * cell + spriteInset,
            top: player.y * cell + spriteInset,
            zIndex: 5,
            transformOrigin: "50% 100%",
            transition: playerDeath
              ? "none"
              : `left ${PLAYER_MOVE_MS}ms linear, top ${PLAYER_MOVE_MS}ms linear`,
            animation: playerDeath
              ? `${playerDeath.cause === "burn" ? "px-incinerate" : "px-struck"} ${DEATH_ANIM_MS}ms steps(10) forwards`
              : isInvincible
                ? "px-invincible 320ms steps(2) infinite alternate"
                : undefined,
          }}
        >
          <AnimatedPixelSprite
            frames={art.playerFrames}
            palette={art.playerColors}
            size={spritePx}
            durationMs={PLAYER_IDLE_MS}
            paused={playerDeath !== null}
          />
        </div>
        {playerDeath?.cause === "burn" && (
          <EmberPlume left={player.x * cell} top={player.y * cell} cell={cell} />
        )}

        {/* explosion debris -- square, unblurred, stepped */}
        {particles.map((p) => {
          // a crate's splinter: a thin sliver of light wood, lined up with the
          // way it flies and spinning as it goes
          if (p.shape === "splinter") {
            const length = Math.round(p.size);
            return (
              <div
                key={p.id}
                data-fx="splinter"
                style={
                  {
                    position: "absolute",
                    left: Math.round(p.x),
                    top: Math.round(p.y),
                    width: length,
                    height: 2,
                    marginLeft: -length / 2,
                    marginTop: -1,
                    // the classic wood's colours, swapped for this crate's own
                    background: art.debris.splinters[SPLINTER_COLORS.indexOf(p.color)] ?? p.color,
                    boxShadow: `0 1px 0 ${art.debris.ink}`, // its shaded underside
                    pointerEvents: "none",
                    zIndex: 6,
                    opacity: 0,
                    animation: `px-splinter ${p.duration}ms steps(6) ${p.delay}ms forwards`,
                    "--tx": `${Math.round(p.tx)}px`,
                    "--ty": `${Math.round(p.ty)}px`,
                    "--r0": `${Math.round((Math.atan2(p.ty, p.tx) * 180) / Math.PI)}deg`,
                    "--r": `${Math.round(p.rotation)}deg`,
                  } as React.CSSProperties
                }
              />
            );
          }
          // an ember off a broken crate: a speck that glows, drifts up and
          // flickers out
          if (p.shape === "cinder") {
            const speck = p.size >= 3 ? 3 : 2;
            return (
              <div
                key={p.id}
                data-fx="cinder"
                style={
                  {
                    position: "absolute",
                    left: Math.round(p.x),
                    top: Math.round(p.y),
                    width: speck,
                    height: speck,
                    background: p.color,
                    boxShadow: `0 0 3px ${p.color}`,
                    pointerEvents: "none",
                    zIndex: 6,
                    opacity: 0,
                    animation: `px-cinder ${p.duration}ms steps(10) ${p.delay}ms forwards`,
                    "--tx": `${Math.round(p.tx)}px`,
                    "--ty": `${Math.round(p.ty)}px`,
                  } as React.CSSProperties
                }
              />
            );
          }
          const px = Math.max(3, Math.round(p.size / 2) * 2);
          const color =
            p.shape === "smoke"
              ? PAL.smoke
              : p.shape === "chunk"
                ? art.debris.chunk
                : p.color;
          return (
            <div
              key={p.id}
              style={
                {
                  position: "absolute",
                  left: Math.round(p.x),
                  top: Math.round(p.y),
                  width: px,
                  height: px,
                  marginLeft: -px / 2,
                  marginTop: -px / 2,
                  background: color,
                  pointerEvents: "none",
                  zIndex: p.shape === "smoke" ? 3 : 6,
                  animation: `${p.shape === "smoke" ? "px-smoke" : "px-shard"} ${p.duration}ms steps(5) ${p.delay}ms forwards`,
                  "--tx": `${Math.round(p.tx)}px`,
                  "--ty": `${Math.round(p.ty)}px`,
                } as React.CSSProperties
              }
            />
          );
        })}


        {/* CRT scanlines */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            zIndex: 8,
            background: `repeating-linear-gradient(0deg, rgba(0,0,0,0.20) 0 1px, transparent 1px 3px)`,
          }}
        />
      </div>
      </div>

      <div
        style={{
          fontSize: 8,
          height: FOOTER_H,
          lineHeight: `${FOOTER_H / 2}px`, // two lines, exactly filling the row
          color: PAL.uiDim,
          textAlign: "center",
        }}
      >
        ARROWS / WASD - MOVE &nbsp;&nbsp; SPACE - BOMB &nbsp;&nbsp; P - PAUSE &nbsp;&nbsp; M - MUTE &nbsp;&nbsp; ESC - QUIT
        <br />
        BLAST THE CRATES &nbsp;&nbsp; FIND THE DOOR &nbsp;&nbsp; CLEAR ALL {STAGES_PER_DIFFICULTY} STAGES
      </div>

      {status !== "playing" && (
        // Covers the game screen rather than the browser window: GameShell
        // scales the screen with a transform, and a transformed ancestor is
        // what `fixed` resolves against -- so this dims exactly the 800x600
        // the game occupies, and scales with it.
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(10,10,18,0.86)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 22,
            zIndex: 10,
            fontFamily: PIXEL_FONT,
            lineHeight: UI_LINE_HEIGHT,
          }}
        >
          <div
            style={{
              ...panelStyle(),
              padding: "26px 34px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 22,
            }}
          >
            <div
              style={{
                fontSize: 20,
                lineHeight: 1.5,
                letterSpacing: 2,
                color: status === "lost" ? PAL.red : finishedDifficulty ? PAL.gold : PAL.green,
                textShadow: `3px 3px 0 ${PAL.ink}`,
              }}
            >
              {status === "lost"
                ? "GAME OVER"
                : finishedDifficulty
                  ? `${DIFFICULTIES[settings.difficulty].label} COMPLETE`
                  : `STAGE ${stage} CLEAR`}
            </div>
            {finishedDifficulty && (
              <div style={{ fontSize: 10, color: PAL.ui }}>
                YOU FINISHED ALL {STAGES_PER_DIFFICULTY} STAGES
              </div>
            )}
            <div style={{ display: "flex", gap: 12 }}>
              {/* a cleared stage moves on; a game over, or the last stage,
                  starts the difficulty over from stage 1 */}
              {status === "won" && !finishedDifficulty ? (
                <button onClick={nextStage} style={overlayButtonStyle("primary")}>
                  NEXT STAGE
                </button>
              ) : (
                <button onClick={restart} style={overlayButtonStyle("primary")}>
                  PLAY AGAIN
                </button>
              )}
              <button onClick={onBackToMenu} style={overlayButtonStyle("secondary")}>
                MAIN MENU
              </button>
            </div>
          </div>
        </div>
      )}

      {pausedByPlayer && !confirmQuit && (
        // Only a light dim, unlike the overlays here that ask a question: the
        // frozen board stays readable underneath, so the player can take stock
        // of it before resuming. The quit dialog, when opened over a pause,
        // covers this entirely, so it steps aside for it.
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(10,10,18,0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 10,
            fontFamily: PIXEL_FONT,
            lineHeight: UI_LINE_HEIGHT,
          }}
        >
          <div
            role="status"
            // exempt from .px-frozen: this is the one thing that moves while paused
            className="px-pause-label"
            style={{
              ...TITLE_TEXT_STYLE,
              animation: `px-blink ${PAUSE_BLINK_MS}ms steps(1, end) infinite`,
            }}
          >
            PAUSED
          </div>
        </div>
      )}

      {confirmQuit && (
        // Same fixed-to-the-screen treatment as the game-over overlay above,
        // and on top of it (it can only ever show while status === "playing",
        // so the two never actually overlap). The game is paused behind it.
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(10,10,18,0.86)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 22,
            zIndex: 11,
            fontFamily: PIXEL_FONT,
            lineHeight: UI_LINE_HEIGHT,
          }}
        >
          <div
            style={{
              ...panelStyle(),
              padding: "26px 34px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 22,
            }}
          >
            <div
              style={{
                fontSize: 14,
                lineHeight: 1.6,
                letterSpacing: 1,
                textAlign: "center",
                color: PAL.gold,
                textShadow: `3px 3px 0 ${PAL.ink}`,
              }}
            >
              QUIT TO MENU?
            </div>
            <div style={{ display: "flex", gap: 12 }}>
              <button onClick={onBackToMenu} style={overlayButtonStyle("primary")}>
                YES
              </button>
              <button onClick={closeQuitDialog} style={overlayButtonStyle("secondary")}>
                NO
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes px-bomb {
          from { transform: translateY(0); }
          to   { transform: translateY(-2px); }
        }
        @keyframes px-bob {
          from { transform: translateY(0); }
          to   { transform: translateY(-3px); }
        }
        @keyframes px-blast {
          0%   { opacity: 1; transform: scale(0.35); }
          60%  { opacity: 1; transform: scale(1); }
          100% { opacity: 0; transform: scale(1.2); }
        }
        @keyframes px-shard {
          0%   { opacity: 1; transform: translate(0, 0); }
          100% { opacity: 0; transform: translate(var(--tx), var(--ty)); }
        }
        @keyframes px-smoke {
          0%   { opacity: 0.75; transform: translate(0, 0); }
          100% { opacity: 0; transform: translate(var(--tx), var(--ty)); }
        }

        /* Death: burned alive. Flash white, scorch through orange to charcoal,
           then collapse into the floor. */
        @keyframes px-incinerate {
          0%   { filter: none; opacity: 1; transform: scaleY(1); }
          15%  { filter: brightness(6) saturate(0); opacity: 1; transform: scaleY(1.05); }
          35%  { filter: sepia(1) saturate(9) hue-rotate(-20deg) brightness(1.7); transform: scaleY(1); }
          60%  { filter: sepia(1) saturate(9) hue-rotate(-35deg) brightness(1.25); transform: scaleY(0.82); }
          85%  { filter: sepia(1) saturate(6) hue-rotate(-45deg) brightness(0.7); opacity: 0.8; transform: scaleY(0.45); }
          100% { filter: brightness(0.25) saturate(0); opacity: 0; transform: scaleY(0.1); }
        }
        /* Death: caught by an enemy. Hit-flash a few times, topple over, fade. */
        @keyframes px-struck {
          0%   { filter: none; opacity: 1; transform: rotate(0deg); }
          10%  { filter: brightness(6) saturate(0); }
          20%  { filter: none; }
          30%  { filter: brightness(6) saturate(0); }
          40%  { filter: none; transform: rotate(-12deg); }
          50%  { filter: brightness(6) saturate(0); }
          65%  { filter: grayscale(0.6) brightness(0.9); transform: rotate(-45deg); }
          100% { filter: grayscale(1) brightness(0.4); opacity: 0; transform: rotate(-90deg) translateY(6px); }
        }
        @keyframes px-ember {
          0%   { opacity: 1; transform: translateY(0); }
          100% { opacity: 0; transform: translateY(-20px); }
        }

        /* --- crate destruction, one keyframe per variant --- */
        /* blown apart: pieces fly out diagonally, spinning */
        @keyframes crate-shatter {
          0%   { opacity: 1; transform: translate(0, 0) rotate(0deg) scale(1); }
          100% { opacity: 0; transform: translate(var(--sx), var(--sy)) rotate(var(--sr)) scale(0.3); }
        }
        /* collapses: sags, then drops into a flattened heap */
        @keyframes crate-crumble {
          0%   { opacity: 1; transform: translate(0, 0) rotate(0deg) scaleY(1); }
          45%  { opacity: 1; transform: translate(calc(var(--sx) * 0.35), calc(var(--sy) * 0.45)) rotate(calc(var(--sr) * 0.4)) scaleY(0.72); }
          100% { opacity: 0; transform: translate(var(--sx), var(--sy)) rotate(var(--sr)) scaleY(0.12); }
        }
        /* pops: bright flare, swells, then launches upward */
        @keyframes crate-burst {
          0%   { opacity: 1; filter: brightness(2.6); transform: translate(0, 0) scale(1); }
          25%  { opacity: 1; filter: brightness(1.5); transform: translate(calc(var(--sx) * 0.4), calc(var(--sy) * 0.35)) scale(1.18); }
          100% { opacity: 0; filter: brightness(1);   transform: translate(var(--sx), var(--sy)) rotate(var(--sr)) scale(0.28); }
        }
        /* splits: squashes into thin slats that shoot sideways */
        @keyframes crate-splinter {
          0%   { opacity: 1; transform: translate(0, 0) rotate(0deg) scaleX(1); }
          100% { opacity: 0; transform: translate(var(--sx), var(--sy)) rotate(var(--sr)) scaleX(0.18); }
        }

        /* every crate, whatever its variant: a pop on its tile, and a shockwave ring */
        @keyframes crate-flash {
          0%   { opacity: 1;   transform: scale(0.6); }
          50%  { opacity: 0.9; transform: scale(1.1); }
          100% { opacity: 0;   transform: scale(1.3); }
        }
        @keyframes crate-ring {
          0%   { opacity: 0.9; transform: scale(0.35); }
          100% { opacity: 0;   transform: scale(2); }
        }
        /* a splinter: flies out, turning from its line of flight */
        @keyframes px-splinter {
          0%   { opacity: 1; transform: translate(0, 0) rotate(var(--r0)); }
          100% { opacity: 0; transform: translate(var(--tx), var(--ty)) rotate(calc(var(--r0) + var(--r))); }
        }
        /* an ember: glows, drifts up and flickers out */
        @keyframes px-cinder {
          0%   { opacity: 1;    transform: translate(0, 0); }
          30%  { opacity: 1;    transform: translate(calc(var(--tx) * 0.4), calc(var(--ty) * 0.3)); }
          55%  { opacity: 0.45; transform: translate(calc(var(--tx) * 0.7), calc(var(--ty) * 0.6)); }
          70%  { opacity: 0.9;  transform: translate(calc(var(--tx) * 0.85), calc(var(--ty) * 0.75)); }
          100% { opacity: 0;    transform: translate(var(--tx), var(--ty)); }
        }

        /* sprite-sheet stepping, shared with the menu (see PixelSprite.tsx) */
        ${SPRITE_STRIP_KEYFRAMES}

        /* invincible: the classic hard-flashing shield blink */
        @keyframes px-invincible {
          from { filter: none; }
          to   { filter: brightness(2.4) saturate(1.6) drop-shadow(0 0 6px #ffd23d); }
        }
        /* a power-up timer about to run out */
        @keyframes px-urgent {
          from { opacity: 1; }
          to   { opacity: 0.35; }
        }

        /* PAUSED: shown for the first half of each cycle, hidden for the second */
        @keyframes px-blink {
          0%  { opacity: 1; }
          50% { opacity: 0; }
        }

        /* Paused: every animation holds where it is. !important so it wins
           over the play state some sprites set inline for themselves. */
        .px-frozen *:not(.px-pause-label) {
          animation-play-state: paused !important;
        }
      `}</style>
    </div>
  );
}
