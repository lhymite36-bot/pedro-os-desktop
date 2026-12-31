import React, { useCallback, useEffect, useRef, useState } from "react";
import type { AppState, SectionId, Settings } from "./types";
import {
  DEFAULT_STATE,
  exitApp,
  loadAppState,
  minimizeToWindows,
  saveAppState,
} from "./api";
import {
  AiIcon,
  GamesIcon,
  GearIcon,
  LearningIcon,
  PhotosIcon,
  PowerIcon,
  WaterDropLogo,
} from "./components/Icons";
import { LearningWindow } from "./components/LearningWindow";
import { GamesWindow } from "./components/GamesWindow";
import { AiWindow } from "./components/AiWindow";
import { PhotosWindow } from "./components/PhotosWindow";
import { SettingsModal } from "./components/SettingsModal";

const WALLPAPER_MAP: Record<Settings["wallpaper"], string> = {
  default: "/assets/aurora-default.jpg",
  cyan: "/assets/aurora-cyan.jpg",
  violet: "/assets/aurora-violet.jpg",
};

const DOCK_ITEMS: { id: SectionId; label: string; icon: React.ReactNode }[] = [
  { id: "learning", label: "Learning", icon: <LearningIcon /> },
  { id: "games", label: "Games", icon: <GamesIcon /> },
  { id: "ai", label: "AI", icon: <AiIcon /> },
  { id: "photos", label: "Photos", icon: <PhotosIcon /> },
];

export const App: React.FC = () => {
  const [state, setState] = useState<AppState>(DEFAULT_STATE);
  const [loaded, setLoaded] = useState(false);
  const [activeSection, setActiveSection] = useState<SectionId | null>("learning");
  const [powerMenuOpen, setPowerMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [hidden, setHidden] = useState(() => document.hidden);
  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    // Allow URL query ?section=home|learning|games|ai|photos for automated visual testing
    const params = new URLSearchParams(window.location.search);
    const sec = params.get("section");
    if (sec === "home") setActiveSection(null);
    else if (sec === "learning" || sec === "games" || sec === "ai" || sec === "photos") {
      setActiveSection(sec);
    }

    loadAppState().then((s) => {
      setState(s);
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const t = window.setTimeout(() => {
      saveAppState(state).catch(() => {});
    }, 180);
    return () => window.clearTimeout(t);
  }, [state, loaded]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000 * 15);
    const onVisibility = () => {
      setHidden(document.hidden);
      if (!document.hidden) setNow(new Date());
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (settingsOpen) setSettingsOpen(false);
        else if (powerMenuOpen) setPowerMenuOpen(false);
        else if (activeSection) setActiveSection(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeSection, powerMenuOpen, settingsOpen]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }, []);

  const timeStr = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const hour = now.getHours();
  const greeting = hour >= 5 && hour < 12 ? "Good morning" : hour >= 12 && hour < 18 ? "Good afternoon" : hour < 5 ? "Good evening" : "Good evening";
  const homeDate = now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
  const dateStr = now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });

  return (
    <div
      className={`desktop-root ${state.settings.reducedEffects ? "reduced-effects" : ""} ${activeSection ? "desktop-root--window" : ""} ${hidden ? "desktop-root--hidden" : ""}`}
      onClick={() => powerMenuOpen && setPowerMenuOpen(false)}
    >
      <div className="wallpaper-layer">
        <img
          className="wallpaper-img"
          src={WALLPAPER_MAP[state.settings.wallpaper] || WALLPAPER_MAP.default}
          alt=""
        />
      </div>

      {/* Thin liquid-glass top bar */}
      <header className="top-bar">
        <div className="top-brand">
          <WaterDropLogo size={20} />
          <span>Pedro OS</span>
        </div>

        <div className="top-right">
          <div className="top-clock">
            <span className="top-date">{dateStr}</span>
            <span>{timeStr}</span>
          </div>
          <button
            className="top-icon-btn"
            aria-label="Power & Settings"
            onClick={(e) => {
              e.stopPropagation();
              setPowerMenuOpen((o) => !o);
            }}
          >
            <PowerIcon size={15} />
          </button>
        </div>
      </header>

      {powerMenuOpen && (
        <div className="power-menu" onClick={(e) => e.stopPropagation()}>
          <button
            className="power-menu-item"
            onClick={() => {
              setPowerMenuOpen(false);
              setSettingsOpen(true);
            }}
          >
            <span>Settings</span>
            <GearIcon size={14} />
          </button>
          <button
            className="power-menu-item"
            onClick={() => {
              setPowerMenuOpen(false);
              minimizeToWindows();
              notify("Minimized to tray — press Ctrl+Alt+P to return");
            }}
          >
            <span>Back to Windows</span>
            <span style={{ fontSize: 11, opacity: 0.6 }}>Hide</span>
          </button>
          <div className="power-menu-divider" />
          <button
            className="power-menu-item power-menu-item--danger"
            onClick={() => {
              setPowerMenuOpen(false);
              exitApp();
            }}
          >
            <span>Exit Pedro OS</span>
          </button>
          <div className="power-menu-hint">Ctrl+Alt+P toggles Pedro OS anytime</div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}

      {/* Center Stage */}
      <main className="stage">
        {activeSection === null && (
          <div className="home-greeting">
            <h1>{greeting}, Pedro</h1>
            <p>{homeDate}</p>
          </div>
        )}
        {activeSection === "learning" && (
          <LearningWindow
            courses={state.courses}
            nextClass={state.nextClass}
            quickLinks={state.quickLinks}
            onUpdateCourses={(courses) => setState((s) => ({ ...s, courses }))}
            onUpdateNextClass={(nextClass) => setState((s) => ({ ...s, nextClass }))}
            onUpdateQuickLinks={(quickLinks) => setState((s) => ({ ...s, quickLinks }))}
            onClose={() => setActiveSection(null)}
          />
        )}
        {activeSection === "games" && (
          <GamesWindow
            games={state.games}
            onUpdateGames={(games) => setState((s) => ({ ...s, games }))}
            onNotify={notify}
            onClose={() => setActiveSection(null)}
          />
        )}
        {activeSection === "ai" && (
          <AiWindow
            history={state.chatHistory}
            settings={state.settings}
            onUpdateHistory={(chatHistory) => setState((s) => ({ ...s, chatHistory }))}
            onUpdateSettings={updateSettings}
            onClose={() => setActiveSection(null)}
          />
        )}
        {activeSection === "photos" && (
          <PhotosWindow
            photoFolders={state.photoFolders}
            favouritePhotos={state.favouritePhotos}
            onUpdateFolders={(photoFolders) => setState((s) => ({ ...s, photoFolders }))}
            onUpdateFavourites={(favouritePhotos) => setState((s) => ({ ...s, favouritePhotos }))}
            onClose={() => setActiveSection(null)}
          />
        )}
      </main>

      {/* Floating liquid-glass bottom dock — EXACTLY 4 sections */}
      <nav className="dock-wrap" aria-label="Pedro OS Dock">
        <div className="dock">
          {DOCK_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                className={`dock-item ${isActive ? "dock-item--active" : ""}`}
                onClick={() => setActiveSection(isActive ? null : item.id)}
                aria-pressed={isActive}
              >
                <div className="dock-icon-tile">{item.icon}</div>
                <span className="dock-label">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {settingsOpen && (
        <SettingsModal
          settings={state.settings}
          onUpdateSettings={updateSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
};

export default App;
