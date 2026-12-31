import React from "react";
import type { Settings } from "../types";
import { CloseIcon } from "./Icons";
import { setAutostart } from "../api";

interface Props {
  settings: Settings;
  onUpdateSettings: (patch: Partial<Settings>) => void;
  onClose: () => void;
}

const WALLPAPERS: { id: Settings["wallpaper"]; label: string; src: string }[] = [
  { id: "default", label: "Teal & Amber", src: "/assets/aurora-default.jpg" },
  { id: "cyan", label: "Deep Ocean", src: "/assets/aurora-cyan.jpg" },
  { id: "violet", label: "Midnight Violet", src: "/assets/aurora-violet.jpg" },
];

export const SettingsModal: React.FC<Props> = ({ settings, onUpdateSettings, onClose }) => {
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div className="sheet-title">Pedro OS Settings</div>
          <button className="close-btn" onClick={onClose} aria-label="Close Settings">
            <CloseIcon size={14} />
          </button>
        </div>

        <div className="field-label">
          Aurora Wallpaper
          <div className="wallpaper-swatches">
            {WALLPAPERS.map((w) => (
              <button
                key={w.id}
                className={`swatch-btn ${settings.wallpaper === w.id ? "swatch-btn--active" : ""}`}
                onClick={() => onUpdateSettings({ wallpaper: w.id })}
              >
                <img src={w.src} alt={w.label} />
                <span>{w.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="toggle-row">
          <div>
            <div style={{ fontSize: 13.5, fontWeight: 500 }}>Reduced Effects</div>
            <div style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>
              Disables glass blur for extra speed on low-power GPUs
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.reducedEffects}
            onChange={(e) => onUpdateSettings({ reducedEffects: e.target.checked })}
            style={{ width: 18, height: 18, accentColor: "#38bdf8", cursor: "pointer" }}
          />
        </div>

        <div className="toggle-row">
          <div>
            <div style={{ fontSize: 13.5, fontWeight: 500 }}>Start with Windows</div>
            <div style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>
              Launch Pedro OS automatically on sign-in (default off)
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.startWithWindows}
            onChange={async (e) => {
              const next = e.target.checked;
              const actual = await setAutostart(next).catch(() => !next);
              onUpdateSettings({ startWithWindows: actual });
            }}
            style={{ width: 18, height: 18, accentColor: "#38bdf8", cursor: "pointer" }}
          />
        </div>

        <div className="toggle-row">
          <div>
            <div style={{ fontSize: 13.5, fontWeight: 500 }}>Use Gemini instead of Ped Bot</div>
            <div style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>
              Optional fallback. Off by default, so the AI section talks to Ped Bot.
            </div>
          </div>
          <input
            type="checkbox"
            checked={!!settings.geminiFallback}
            onChange={(e) => onUpdateSettings({ geminiFallback: e.target.checked })}
            style={{ width: 18, height: 18, accentColor: "#38bdf8", cursor: "pointer" }}
          />
        </div>

        <div style={{ fontSize: 11.5, color: "var(--text-muted)", textAlign: "center" }}>
          Hotkey: Press Ctrl + Alt + P anytime to show or hide Pedro OS.
        </div>
      </div>
    </div>
  );
};
