import { useState } from "react";
import Bomberman from "./bomberman";
import Menu from "./Menu";
import { DEFAULT_SETTINGS } from "./gameSettings";
import type { GameSettings, GridSizeId } from "./gameSettings";
import { FRAME_PADDING, frameSize } from "./layout";
import { PAL, PIXEL_FONT, panelStyle } from "./pixelArt";

type Screen = "menu" | "playing" | "exited";

/**
 * A browser tab can't actually quit, and calling window.close() is silently
 * ignored on any tab the page didn't open itself via script -- so "Exit" is
 * honest about that instead of pretending to close anything.
 */
function ExitScreen({
  gridSize,
  onBackToMenu,
}: {
  gridSize: GridSizeId;
  onBackToMenu: () => void;
}) {
  // Same frame as the menu and the game, so leaving never resizes the window.
  const frame = frameSize(gridSize);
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
        // See bomberman.tsx / Menu.tsx: resets the marketing page's inherited
        // 145% line-height, which computes to a fixed ~23px regardless of
        // this UI's smaller font sizes.
        lineHeight: "normal",
        color: PAL.ui,
        width: frame.width,
        height: frame.height,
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

  if (screen === "playing") {
    return <Bomberman settings={settings} onBackToMenu={() => setScreen("menu")} />;
  }
  if (screen === "exited") {
    return (
      <ExitScreen gridSize={settings.gridSize} onBackToMenu={() => setScreen("menu")} />
    );
  }
  return (
    <Menu
      settings={settings}
      onChangeSettings={setSettings}
      onPlay={() => setScreen("playing")}
      onExit={() => setScreen("exited")}
    />
  );
}

export default App;
