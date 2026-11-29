import { useState } from "react";
import Bomberman from "./bomberman";
import Menu from "./Menu";
import { DEFAULT_AUDIO_SETTINGS, DEFAULT_SETTINGS } from "./gameSettings";
import type { AudioSettings, GameSettings } from "./gameSettings";
import {
  FRAME_PADDING,
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  UI_LINE_HEIGHT,
} from "./layout";
import GameShell from "./GameShell";
import { PAL, PIXEL_FONT, panelStyle } from "./pixelArt";

type Screen = "menu" | "playing" | "exited";

/**
 * A browser tab can't actually quit, and calling window.close() is silently
 * ignored on any tab the page didn't open itself via script -- so "Exit" is
 * honest about that instead of pretending to close anything.
 */
function ExitScreen({ onBackToMenu }: { onBackToMenu: () => void }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 22,
        padding: FRAME_PADDING,
        background: PAL.void,
        fontFamily: PIXEL_FONT,
        // pinned rather than inherited, for the reasons in layout.ts
        lineHeight: UI_LINE_HEIGHT,
        color: PAL.ui,
        // the same fixed screen as the menu and the game, so leaving one for
        // another never changes the size of anything
        width: SCREEN_WIDTH,
        height: SCREEN_HEIGHT,
        boxSizing: "border-box",
        boxShadow: `0 0 0 4px ${PAL.panelHi}, 0 0 0 8px ${PAL.ink}`,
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
          width: "100%",
          maxWidth: 420,
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            fontSize: 16,
            lineHeight: 1.6,
            letterSpacing: 1,
            textAlign: "center",
            color: PAL.gold,
            textShadow: `3px 3px 0 ${PAL.ink}`,
          }}
        >
          THANKS FOR
          <br />
          PLAYING!
        </div>
        <button
          onClick={onBackToMenu}
          style={{
            padding: "12px 20px",
            fontSize: 10,
            letterSpacing: 1,
            background: PAL.gold,
            color: PAL.ink,
            border: "none",
            borderRadius: 0,
            cursor: "pointer",
            fontFamily: "inherit",
            boxShadow: [
              `inset 0 0 0 1px ${PAL.ink}`,
              `inset 3px 3px 0 #ffe98a`,
              `inset -3px -3px 0 #b8860b`,
            ].join(", "),
          }}
        >
          BACK TO MENU
        </button>
      </div>
    </div>
  );
}

function App() {
  const [screen, setScreen] = useState<Screen>("menu");
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(DEFAULT_AUDIO_SETTINGS);

  // One shell around every screen: it owns the letterboxing and the scale that
  // fits the fixed 800x600 game to whatever monitor it's on, so no screen
  // inside it ever has to think about the viewport.
  return (
    <GameShell>
      {screen === "playing" ? (
        <Bomberman
          settings={settings}
          onBackToMenu={() => setScreen("menu")}
          audioSettings={audioSettings}
          onChangeAudioSettings={setAudioSettings}
        />
      ) : screen === "exited" ? (
        <ExitScreen onBackToMenu={() => setScreen("menu")} />
      ) : (
        <Menu
          settings={settings}
          onChangeSettings={setSettings}
          audioSettings={audioSettings}
          onChangeAudioSettings={setAudioSettings}
          onPlay={() => setScreen("playing")}
          onExit={() => setScreen("exited")}
        />
      )}
    </GameShell>
  );
}

export default App;
