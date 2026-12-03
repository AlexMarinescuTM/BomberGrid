import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Bomberman from "../src/bomberman";
import { BOMB_FUSE_MS, MAX_LIVES } from "../src/bomberman.types";
import { DEFAULT_SETTINGS, DIFFICULTY_IDS, GRID_SIZES, GRID_SIZE_IDS } from "../src/gameSettings";
import type { AudioSettings, GameSettings } from "../src/gameSettings";
import { ENEMY_COLORS, GHOST_COLORS, HEART_COLORS, HEART_COLORS_DIM, IMP_COLORS } from "../src/pixelArt";
import type { DifficultyId, GridSizeId } from "../src/gameSettings";
import { ROAMING_POWERUP_MS } from "../src/roamingPowerUps";
import { BACKGROUNDS, BACKGROUND_IDS } from "../src/backgrounds";
import type { BackgroundId } from "../src/backgrounds";
import { BOMB_COLORS, BOMB_ICON_SPRITE, spriteRuns } from "../src/pixelArt";

// jsdom has no Web Audio, and sound has its own tests (sfx.test.tsx). Mocked
// so the mute key's effect on it can be seen.
vi.mock("../src/sfx", () => ({
  playSfx: vi.fn(),
  unlockAudio: vi.fn(),
  setSoundEnabled: vi.fn(),
}));
import { setSoundEnabled } from "../src/sfx";

// A real, unmocked grid -- none of these tests care what's actually on the
// board, only about the overlays and keys layered over it, which are
// independent of tile layout, enemies, or anything else in play. Real timers
// throughout: nothing here advances the clock, so the game's own frame loops
// never get far enough to change `status` mid-test.
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

/**
 * Renders the game with its sound setting held in state above it, the way App
 * holds it -- so a change the game sends up comes straight back down as a prop.
 */
function renderGame(
  onBackToMenu = vi.fn(),
  {
    soundEnabled = true,
    settings = DEFAULT_SETTINGS,
    background,
  }: { soundEnabled?: boolean; settings?: GameSettings; background?: BackgroundId } = {}
) {
  const onChangeAudioSettings = vi.fn();
  function WithAudioSettings() {
    const [audioSettings, setAudioSettings] = useState<AudioSettings>({ soundEnabled });
    return (
      <Bomberman
        settings={settings}
        onBackToMenu={onBackToMenu}
        audioSettings={audioSettings}
        onChangeAudioSettings={(next) => {
          onChangeAudioSettings(next);
          setAudioSettings(next);
        }}
        background={background}
      />
    );
  }
  const view = render(<WithAudioSettings />);
  return { onBackToMenu, onChangeAudioSettings, ...view };
}

function pressKey(key: string, { repeat = false } = {}) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key, repeat, cancelable: true }));
  });
}

describe("quit confirmation", () => {
  it("is not shown until Escape is pressed", () => {
    renderGame();
    expect(screen.queryByText("QUIT TO MENU?")).toBeNull();
  });

  it("Escape opens it", () => {
    renderGame();
    pressKey("Escape");
    expect(screen.getByText("QUIT TO MENU?")).not.toBeNull();
  });

  it("pressing Escape again closes it without leaving", () => {
    const { onBackToMenu } = renderGame();
    pressKey("Escape");
    pressKey("Escape");
    expect(screen.queryByText("QUIT TO MENU?")).toBeNull();
    expect(onBackToMenu).not.toHaveBeenCalled();
  });

  it("clicking NO closes it and resumes, without leaving", () => {
    const { onBackToMenu } = renderGame();
    pressKey("Escape");
    fireEvent.click(screen.getByText("NO"));
    expect(screen.queryByText("QUIT TO MENU?")).toBeNull();
    expect(onBackToMenu).not.toHaveBeenCalled();
  });

  it("clicking YES leaves for the menu", () => {
    const { onBackToMenu } = renderGame();
    pressKey("Escape");
    fireEvent.click(screen.getByText("YES"));
    expect(onBackToMenu).toHaveBeenCalledTimes(1);
  });

  it("pressing Enter while it's open leaves for the menu", () => {
    const { onBackToMenu } = renderGame();
    pressKey("Escape");
    pressKey("Enter");
    expect(onBackToMenu).toHaveBeenCalledTimes(1);
  });

  it("Enter does nothing while the dialog isn't open", () => {
    const { onBackToMenu } = renderGame();
    pressKey("Enter");
    expect(onBackToMenu).not.toHaveBeenCalled();
    expect(screen.queryByText("QUIT TO MENU?")).toBeNull();
  });

  it("closing the overlay leaves no trace of it for a fresh Escape to reopen cleanly", () => {
    renderGame();
    pressKey("Escape");
    fireEvent.click(screen.getByText("NO"));
    pressKey("Escape");
    expect(screen.getByText("QUIT TO MENU?")).not.toBeNull();
  });
});

describe("pause", () => {
  /**
   * Whether the game itself is paused, read off the screen: the root carries
   * px-frozen exactly while the game hook reports paused, which is what stops
   * the clock (the hook's own pause behaviour is pinned in its tests).
   */
  const gameFrozen = (container: HTMLElement) =>
    (container.firstElementChild as HTMLElement).classList.contains("px-frozen");

  it("is not shown until P is pressed", () => {
    const { container } = renderGame();
    expect(screen.queryByText("PAUSED")).toBeNull();
    expect(gameFrozen(container)).toBe(false);
  });

  it("P pauses the game and shows PAUSED", () => {
    const { container } = renderGame();
    pressKey("p");
    expect(screen.getByText("PAUSED")).not.toBeNull();
    expect(gameFrozen(container)).toBe(true);
  });

  it("P again resumes it", () => {
    const { container } = renderGame();
    pressKey("p");
    pressKey("p");
    expect(screen.queryByText("PAUSED")).toBeNull();
    expect(gameFrozen(container)).toBe(false);
  });

  it("works with a capital P too (Shift or Caps Lock)", () => {
    const { container } = renderGame();
    pressKey("P");
    expect(gameFrozen(container)).toBe(true);
    pressKey("P");
    expect(gameFrozen(container)).toBe(false);
  });

  it("holding P down does not flicker it on and off", () => {
    const { container } = renderGame();
    pressKey("p");
    // the key's own auto-repeat -- checked after every one, since an even
    // number of stray toggles would cancel out and hide the flicker
    for (let i = 0; i < 3; i++) {
      pressKey("p", { repeat: true });
      expect(screen.getByText("PAUSED")).not.toBeNull();
      expect(gameFrozen(container)).toBe(true);
    }
  });

  it("PAUSED is lettered exactly like the BOMBER GRID title", () => {
    renderGame();
    pressKey("p");
    const label = screen.getByText("PAUSED").style;
    const title = screen.getByText("BOMBER GRID").style;
    expect(label.fontSize).toBe(title.fontSize);
    expect(label.letterSpacing).toBe(title.letterSpacing);
    expect(label.color).toBe(title.color);
    expect(label.textShadow).toBe(title.textShadow);
  });

  it("PAUSED blinks on a 0.75 second cycle, for as long as it is up", () => {
    renderGame();
    pressKey("p");
    const label = screen.getByText("PAUSED");
    expect(label.style.animation).toContain("px-blink");
    expect(label.style.animation).toContain("750ms");
    expect(label.style.animation).toContain("infinite");
    // and it is the one thing the pause does not freeze
    expect(label.classList.contains("px-pause-label")).toBe(true);
  });

  it("Escape over a pause opens the quit dialog in its place, and NO goes back to the pause", () => {
    const { container, onBackToMenu } = renderGame();
    pressKey("p");
    pressKey("Escape");
    expect(screen.getByText("QUIT TO MENU?")).not.toBeNull();
    expect(screen.queryByText("PAUSED")).toBeNull(); // the dialog covers it
    expect(gameFrozen(container)).toBe(true);

    fireEvent.click(screen.getByText("NO"));
    expect(screen.queryByText("QUIT TO MENU?")).toBeNull();
    expect(screen.getByText("PAUSED")).not.toBeNull(); // still paused, not back in play
    expect(gameFrozen(container)).toBe(true);
    expect(onBackToMenu).not.toHaveBeenCalled();
  });

  it("closing that quit dialog with Escape goes back to the pause as well", () => {
    const { container } = renderGame();
    pressKey("p");
    pressKey("Escape");
    pressKey("Escape");
    expect(screen.getByText("PAUSED")).not.toBeNull();
    expect(gameFrozen(container)).toBe(true);
  });

  it("P does nothing while the quit dialog is up", () => {
    const { container } = renderGame();
    pressKey("Escape");
    pressKey("p");
    expect(screen.queryByText("PAUSED")).toBeNull();

    pressKey("Escape"); // close the dialog: nothing paused it but the dialog
    expect(screen.queryByText("PAUSED")).toBeNull();
    expect(gameFrozen(container)).toBe(false);
  });

  it("the quit dialog on its own still resumes the game when closed", () => {
    const { container } = renderGame();
    pressKey("Escape");
    expect(gameFrozen(container)).toBe(true);
    fireEvent.click(screen.getByText("NO"));
    expect(gameFrozen(container)).toBe(false);
  });

  it("the footer lists P alongside the other keys", () => {
    renderGame();
    expect(screen.getByText(/P - PAUSE/)).not.toBeNull();
  });
});

describe("mute", () => {
  const soundOffSymbol = () => screen.queryByRole("img", { name: "SOUND OFF" });
  const gameFrozen = (container: HTMLElement) =>
    (container.firstElementChild as HTMLElement).classList.contains("px-frozen");

  it("shows no sound-off symbol while sound is on", () => {
    renderGame();
    expect(soundOffSymbol()).toBeNull();
  });

  it("M mutes: the symbol appears, sound goes off, and the setting goes back up", () => {
    const { onChangeAudioSettings } = renderGame();
    pressKey("m");
    expect(soundOffSymbol()).not.toBeNull();
    expect(setSoundEnabled).toHaveBeenCalledWith(false);
    expect(onChangeAudioSettings).toHaveBeenCalledWith({ soundEnabled: false });
  });

  it("M again unmutes: the symbol goes and sound comes back", () => {
    const { onChangeAudioSettings } = renderGame();
    pressKey("m");
    pressKey("m");
    expect(soundOffSymbol()).toBeNull();
    expect(setSoundEnabled).toHaveBeenLastCalledWith(true);
    expect(onChangeAudioSettings).toHaveBeenLastCalledWith({ soundEnabled: true });
  });

  it("works with a capital M too (Shift or Caps Lock)", () => {
    renderGame();
    pressKey("M");
    expect(soundOffSymbol()).not.toBeNull();
    pressKey("M");
    expect(soundOffSymbol()).toBeNull();
  });

  it("holding M down does not flicker the sound on and off", () => {
    renderGame();
    pressKey("m");
    pressKey("m", { repeat: true }); // the key's own auto-repeat
    pressKey("m", { repeat: true });
    expect(setSoundEnabled).toHaveBeenCalledTimes(1);
    expect(soundOffSymbol()).not.toBeNull();
  });

  it("shows the symbol from the start when SOUND was already off in the menu", () => {
    renderGame(vi.fn(), { soundEnabled: false });
    expect(soundOffSymbol()).not.toBeNull();
    pressKey("m"); // and M turns it back on from there
    expect(setSoundEnabled).toHaveBeenCalledWith(true);
    expect(soundOffSymbol()).toBeNull();
  });

  it("does not pause the game, or touch anything else", () => {
    const { container, onBackToMenu } = renderGame();
    pressKey("m");
    expect(gameFrozen(container)).toBe(false);
    expect(screen.queryByText("PAUSED")).toBeNull();
    expect(screen.queryByText("QUIT TO MENU?")).toBeNull();
    expect(onBackToMenu).not.toHaveBeenCalled();
  });

  it("works while paused, and leaves the pause as it was", () => {
    const { container } = renderGame();
    pressKey("p");
    pressKey("m");
    expect(soundOffSymbol()).not.toBeNull();
    expect(screen.getByText("PAUSED")).not.toBeNull();
    expect(gameFrozen(container)).toBe(true);
  });

  it("works behind the quit dialog, without closing it", () => {
    renderGame();
    pressKey("Escape");
    pressKey("m");
    expect(setSoundEnabled).toHaveBeenCalledWith(false);
    expect(screen.getByText("QUIT TO MENU?")).not.toBeNull();
  });

  it("the footer lists M alongside the other keys", () => {
    renderGame();
    expect(screen.getByText(/M - MUTE/)).not.toBeNull();
  });
});

describe("sprite scale", () => {
  // Pixel art only stays crisp drawn at a whole multiple of its own size: 16px
  // art at 18px, or 32px art squeezed into a 16px slot, resamples into mush.
  // The art and the size it is drawn at are chosen in different places -- the
  // sprite in pixelArt.ts, the size wherever it is drawn -- so nothing else
  // ties them together, and getting it wrong changes no behaviour at all.
  // Every sprite on screen goes through PixelSprite, so this checks them all.
  function offenders(container: HTMLElement): string[] {
    return [...container.querySelectorAll("svg[viewBox]")].flatMap((svg) => {
      const [, , w, h] = svg.getAttribute("viewBox")!.split(" ").map(Number);
      const width = Number(svg.getAttribute("width"));
      const height = Number(svg.getAttribute("height"));
      const sx = width / w;
      const sy = height / h;
      return Number.isInteger(sx) && sx >= 1 && sx === sy
        ? []
        : [`${w}x${h} art drawn at ${width}x${height}px`];
    });
  }

  /** The viewBox sizes on screen, i.e. which sizes of art are being drawn. */
  const artSizes = (container: HTMLElement) =>
    new Set([...container.querySelectorAll("svg[viewBox]")].map((s) => s.getAttribute("viewBox")));

  beforeEach(() => {
    vi.useFakeTimers();
    // a fixed board and fixed enemy moves, so the test sees the same screen every run
    let seed = 12345;
    vi.spyOn(Math, "random").mockImplementation(() => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("draws the HUD, the player, the enemies and a bomb at a whole multiple of their art", () => {
    const { container } = renderGame();
    pressKey(" "); // a bomb on the board, and its HUD slot dimmed
    expect(offenders(container)).toEqual([]);
    // and the check really did see both sizes of art: the 16px HUD icons and
    // the 32px sprites on the board
    expect(artSizes(container)).toContain("0 0 16 16");
    expect(artSizes(container)).toContain("0 0 32 32");
  });

  it("draws a power-up drop and its strip icon at a whole multiple of their art", () => {
    const { container } = renderGame();
    // the first roaming power-up turns up ten seconds in
    act(() => {
      vi.advanceTimersByTime(ROAMING_POWERUP_MS + 100);
    });
    const chip = screen.getByText("DROP").parentElement!;
    const icon = chip.querySelector("svg")!;
    // the strip takes the 16x16 icon, drawn 1:1 -- not the 32x32 board drawing shrunk
    expect(icon.getAttribute("viewBox")).toBe("0 0 16 16");
    expect(icon.getAttribute("width")).toBe("16");
    expect(offenders(container)).toEqual([]);
  });

  it.each(BACKGROUND_IDS)("in %s, draws the player and a bomb at a whole multiple of their art", (background) => {
    const { container } = renderGame(undefined, { background });
    pressKey(" ");
    expect(offenders(container)).toEqual([]);
  });

  it("would catch a sprite drawn at a size that does not suit its art", () => {
    // the check itself, against a deliberately wrong drawing
    const bad = document.createElement("div");
    bad.innerHTML = '<svg viewBox="0 0 16 16" width="18" height="18"></svg>';
    expect(offenders(bad)).toEqual(["16x16 art drawn at 18x18px"]);
  });
});

describe("HUD hearts", () => {
  /**
   * The HUD's row of hearts, read off the screen: how many are drawn, and how
   * many are lit (a life left) or dim (a life lost). Lit and dim are told
   * apart by the heart's body colour, which is what the player actually sees.
   */
  function hudHearts() {
    const row = screen.getByRole("img", { name: /^Lives:/ });
    const hearts = [...row.querySelectorAll("svg")];
    const painted = (svg: Element, colour: string) =>
      [...svg.querySelectorAll("rect")].some((r) => r.getAttribute("fill") === colour);
    return {
      label: row.getAttribute("aria-label"),
      drawn: hearts.length,
      lit: hearts.filter((h) => painted(h, HEART_COLORS.c)).length,
      dim: hearts.filter((h) => painted(h, HEART_COLORS_DIM.c)).length,
    };
  }

  it("draws a full row of lit hearts at full lives", () => {
    renderGame(); // normal: 3 lives
    expect(hudHearts()).toEqual({ label: "Lives: 3 of 3", drawn: MAX_LIVES, lit: 3, dim: 0 });
  });

  it("on hard, which starts a heart down, shows two lit and one dim", () => {
    renderGame(undefined, { settings: { ...DEFAULT_SETTINGS, difficulty: "hard" } });
    expect(hudHearts()).toEqual({ label: "Lives: 2 of 3", drawn: MAX_LIVES, lit: 2, dim: 1 });
  });

  it("on easy, every starting life is on show -- no heart beyond the row", () => {
    renderGame(undefined, { settings: { ...DEFAULT_SETTINGS, difficulty: "easy" } });
    expect(hudHearts()).toEqual({ label: "Lives: 3 of 3", drawn: MAX_LIVES, lit: 3, dim: 0 });
  });

  describe("losing a life", () => {
    beforeEach(() => {
      vi.useFakeTimers();
      // a fixed board and fixed enemy moves, so the test sees the same game every run
      let seed = 12345;
      vi.spyOn(Math, "random").mockImplementation(() => {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        return seed / 2147483648;
      });
    });

    afterEach(() => {
      vi.useRealTimers();
      vi.restoreAllMocks();
    });

    it("dims one heart the moment the player is hit", () => {
      renderGame();
      pressKey(" "); // a bomb at the spawn, with the player standing on it
      act(() => {
        vi.advanceTimersByTime(BOMB_FUSE_MS + 100);
      });
      expect(hudHearts()).toEqual({ label: "Lives: 2 of 3", drawn: MAX_LIVES, lit: 2, dim: 1 });
    });
  });
});

describe("enemy types on screen", () => {
  /**
   * How many enemies of each type are drawn, read off the screen. Each type is
   * told apart by a colour only its own art uses, and an enemy is drawn as a
   * strip of four animation frames, each its own sprite.
   */
  function enemiesDrawn(difficulty: DifficultyId, gridSize: GridSizeId) {
    const { container } = renderGame(undefined, { settings: { gridSize, difficulty } });
    const sprites = [...container.querySelectorAll("svg")];
    const count = (colour: string) =>
      sprites.filter((svg) => [...svg.querySelectorAll("rect")].some((r) => r.getAttribute("fill") === colour))
        .length / 4;
    return {
      slime: count(ENEMY_COLORS.e), // the slime's eye shading
      imp: count(IMP_COLORS.c), // the imp's purple
      ghost: count(GHOST_COLORS.c), // the ghost's pale blue
    };
  }

  const tally = (kinds: readonly string[]) => ({
    slime: kinds.filter((k) => k === "slime").length,
    imp: kinds.filter((k) => k === "imp").length,
    ghost: kinds.filter((k) => k === "ghost").length,
  });

  // The lineups themselves are pinned in gameSettings.test.ts; this checks
  // the screen draws each one, every enemy in its own type's art, and that
  // the difficulty leaves it alone: it's the board's lineup on every one.
  it.each(DIFFICULTY_IDS.flatMap((d) => GRID_SIZE_IDS.map((s) => [d, s] as const)))(
    "%s on the %s board draws the board's lineup, each type in its own art",
    (difficulty, gridSize) => {
      expect(enemiesDrawn(difficulty, gridSize)).toEqual(tally(GRID_SIZES[gridSize].enemies));
    }
  );

  it("the three types really are three different colour schemes", () => {
    const bodies = [ENEMY_COLORS.R, IMP_COLORS.c, GHOST_COLORS.c];
    expect(new Set(bodies).size).toBe(3);
  });
});

describe("backgrounds on screen", () => {
  /** Every background image on the board's tiles (and anything else drawn as one). */
  const imagesDrawn = (container: HTMLElement) =>
    new Set([...container.querySelectorAll<HTMLElement>("div")].map((d) => d.style.backgroundImage).filter(Boolean));

  /** Whether some sprite on screen is exactly this drawing in these colours, pixel run for pixel run. */
  const drawn = (container: HTMLElement, rows: readonly string[], palette: Record<string, string>) => {
    const want = JSON.stringify(spriteRuns(rows, palette).map(({ x, y, width, fill }) => [x, y, width, fill]));
    return [...container.querySelectorAll("svg")].some(
      (svg) =>
        JSON.stringify(
          [...svg.querySelectorAll("rect")].map((r) => [
            Number(r.getAttribute("x")),
            Number(r.getAttribute("y")),
            Number(r.getAttribute("width")),
            r.getAttribute("fill"),
          ])
        ) === want
    );
  };

  const others = (id: BackgroundId) => BACKGROUND_IDS.filter((other) => other !== id);

  it.each(BACKGROUND_IDS)("in %s, the rock and the crates are its own", (id) => {
    const { container } = renderGame(undefined, { background: id });
    const images = imagesDrawn(container);
    const { rockImages, crateImages } = BACKGROUNDS[id];
    // the rock stands in the same places on every board, so both builds show
    for (const image of rockImages) expect(images.has(image)).toBe(true);
    expect(crateImages.some((image) => images.has(image))).toBe(true);
    for (const other of others(id)) {
      for (const image of [...BACKGROUNDS[other].rockImages, ...BACKGROUNDS[other].crateImages]) {
        expect(images.has(image)).toBe(false);
      }
    }
  });

  it.each(BACKGROUND_IDS)("in %s, the player and the bomb are its own", (id) => {
    const { container } = renderGame(undefined, { background: id });
    pressKey(" ");
    const { art } = BACKGROUNDS[id];
    // every frame of the idle loop and the fuse is on screen, in a strip
    for (const frame of art.playerFrames) expect(drawn(container, frame, art.playerColors)).toBe(true);
    for (const frame of art.bombFrames) expect(drawn(container, frame, art.bombColors)).toBe(true);
    for (const other of others(id).map((o) => BACKGROUNDS[o].art)) {
      expect(drawn(container, other.playerFrames[0], other.playerColors)).toBe(false);
      expect(drawn(container, other.bombFrames[0], other.bombColors)).toBe(false);
    }
  });

  it("without a background picked, the board is CLASSIC", () => {
    const { container } = renderGame();
    pressKey(" ");
    const { art, rockImages } = BACKGROUNDS.classic;
    expect(imagesDrawn(container).has(rockImages[0])).toBe(true);
    expect(drawn(container, art.playerFrames[0], art.playerColors)).toBe(true);
    expect(drawn(container, art.bombFrames[0], art.bombColors)).toBe(true);
  });

  // the HUD's icons are their own 16x16 art, not the board's sprites shrunk
  it("keeps the HUD's bomb slots in the classic bomb icon, whatever the background", () => {
    const { container } = renderGame(undefined, { background: "warehouse" });
    expect(drawn(container, BOMB_ICON_SPRITE, BOMB_COLORS)).toBe(true);
  });
});
