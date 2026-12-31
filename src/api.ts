import { invoke, convertFileSrc } from "@tauri-apps/api/core";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";
import type { AppState, GameStatus, PhotoItem } from "./types";

const STORAGE_KEY = "pedro_os_state_v1";

export function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export const DEFAULT_STATE: AppState = {
  courses: [
    {
      id: "sql-subqueries",
      title: "SQL Subqueries",
      progress: 60,
      notes: "Practice nested queries & correlated subqueries",
    },
    {
      id: "power-bi",
      title: "Power BI Dashboards",
      progress: 35,
      notes: "DAX measures and interactive KPI visuals",
    },
    {
      id: "python-basics",
      title: "Python Basics",
      progress: 80,
      notes: "Pandas DataFrames, functions, and data cleaning",
    },
  ],
  nextClass: {
    label: "Itvedant",
    time: "7:00 PM",
  },
  quickLinks: [
    { id: "wingz", title: "IT Vedant Wingz", url: "https://wingz.itvedant.com" },
    { id: "sqlbolt", title: "SQL Practice", url: "https://sqlbolt.com" },
    {
      id: "powerbi-docs",
      title: "Power BI Docs",
      url: "https://learn.microsoft.com/en-us/power-bi/",
    },
  ],
  games: [
    {
      id: "gta-v",
      title: "GTA V",
      exePath: "F:\\gta\\Grand Theft Auto V Legacy\\PlayGTAV.exe",
      cover: "/assets/cover-gtav.jpg",
      badge: "gtav",
    },
    {
      id: "roblox-studio",
      title: "Roblox Studio",
      exePath: "AUTO_ROBLOX_STUDIO",
      cover: "/assets/cover-roblox.jpg",
      badge: "roblox",
    },
  ],
  chatHistory: [
    {
      id: "welcome-1",
      role: "assistant",
      text: "Good to see you, Pedro. Ask me anything about SQL, Power BI, Python, or your projects.",
      timestamp: "Now",
    },
  ],
  photoFolders: [],
  favouritePhotos: [],
  settings: {
    wallpaper: "default",
    reducedEffects: false,
    startWithWindows: false,
    geminiApiKey: "",
    geminiModel: "gemini-2.5-flash",
    geminiFallback: false,
  },
};

export async function loadAppState(): Promise<AppState> {
  if (isTauri()) {
    try {
      const s = await invoke<AppState>("load_state");
      const autostart = await invoke<boolean>("get_autostart").catch(() => false);
      return {
        ...DEFAULT_STATE,
        ...s,
        settings: {
          ...DEFAULT_STATE.settings,
          ...(s.settings ?? {}),
          startWithWindows: autostart,
        },
      };
    } catch {
      return DEFAULT_STATE;
    }
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      return {
        ...DEFAULT_STATE,
        ...parsed,
        settings: { ...DEFAULT_STATE.settings, ...(parsed.settings ?? {}) },
      };
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_STATE;
}

export async function saveAppState(state: AppState): Promise<void> {
  if (isTauri()) {
    await invoke("save_state", { state });
    return;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export async function checkGamePath(exePath: string): Promise<GameStatus> {
  if (isTauri()) {
    return invoke<GameStatus>("check_game_path", { exePath });
  }
  if (exePath === "AUTO_ROBLOX_STUDIO") {
    return {
      ready: true,
      driveMissing: false,
      resolvedPath: "C:\\Users\\POLASTOWER\\AppData\\Local\\Roblox\\Versions\\RobloxStudioBeta.exe",
      message: "Ready to launch",
    };
  }
  if (exePath.toUpperCase().startsWith("F:")) {
    return {
      ready: true,
      driveMissing: false,
      resolvedPath: exePath,
      message: "Ready to launch",
    };
  }
  return { ready: true, driveMissing: false, resolvedPath: exePath, message: "Ready to launch" };
}

export async function launchGame(exePath: string): Promise<string> {
  if (isTauri()) {
    return invoke<string>("launch_game", { exePath });
  }
  return `Preview mode: would launch ${exePath}`;
}

export async function listPhotos(extraFolders: string[]): Promise<PhotoItem[]> {
  if (isTauri()) {
    return invoke<PhotoItem[]>("list_photos", { extraFolders });
  }
  // Browser preview fallback so screenshots & UI tests show a realistic Photos grid
  return [
    { path: "/assets/aurora-default.jpg", name: "Northern_Lights_Night.jpg", folder: "Pictures", size: 73400, modifiedMs: Date.now() - 100000, previewUrl: "/assets/aurora-default.jpg" },
    { path: "/assets/aurora-cyan.jpg", name: "Ocean_Horizon.jpg", folder: "Pictures", size: 69100, modifiedMs: Date.now() - 200000, previewUrl: "/assets/aurora-cyan.jpg" },
    { path: "/assets/aurora-violet.jpg", name: "Midnight_Glow.jpg", folder: "Pictures", size: 68800, modifiedMs: Date.now() - 300000, previewUrl: "/assets/aurora-violet.jpg" },
    { path: "/assets/cover-gtav.jpg", name: "City_Skyline_Dusk.jpg", folder: "Pictures", size: 16400, modifiedMs: Date.now() - 400000, previewUrl: "/assets/cover-gtav.jpg" },
    { path: "/assets/cover-roblox.jpg", name: "Studio_Blocks_3D.jpg", folder: "Pictures", size: 23500, modifiedMs: Date.now() - 500000, previewUrl: "/assets/cover-roblox.jpg" },
    { path: "/assets/cover-custom.jpg", name: "Neon_Abstract.jpg", folder: "Pictures", size: 11200, modifiedMs: Date.now() - 600000, previewUrl: "/assets/cover-custom.jpg" },
  ];
}

export function resolveMediaSrc(pathOrUrl: string): string {
  if (!pathOrUrl) return "";
  if (pathOrUrl.startsWith("/") || pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://") || pathOrUrl.startsWith("data:")) {
    return pathOrUrl;
  }
  if (isTauri()) {
    return convertFileSrc(pathOrUrl);
  }
  return pathOrUrl;
}

export async function pickGameFile(): Promise<string | null> {
  if (!isTauri()) return null;
  const res = await openDialog({
    multiple: false,
    title: "Select Game Executable or Shortcut",
    filters: [{ name: "Games & Shortcuts", extensions: ["exe", "lnk", "url", "bat"] }],
  });
  return typeof res === "string" ? res : null;
}

export async function pickImageFile(): Promise<string | null> {
  if (!isTauri()) return null;
  const res = await openDialog({
    multiple: false,
    title: "Select Cover Image",
    filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "webp"] }],
  });
  return typeof res === "string" ? res : null;
}

export async function pickFolder(): Promise<string | null> {
  if (!isTauri()) return null;
  const res = await openDialog({
    directory: true,
    multiple: false,
    title: "Add Photo Folder",
  });
  return typeof res === "string" ? res : null;
}

export async function openExternalUrl(url: string): Promise<void> {
  if (isTauri()) {
    await openUrl(url);
  } else {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

export async function setAutostart(enabled: boolean): Promise<boolean> {
  if (isTauri()) {
    return invoke<boolean>("set_autostart", { enabled });
  }
  return enabled;
}

export async function minimizeToWindows(): Promise<void> {
  if (isTauri()) {
    await invoke("minimize_to_windows");
  }
}

export async function exitApp(): Promise<void> {
  if (isTauri()) {
    await invoke("exit_app");
  }
}

export interface PedBotStatus {
  running: boolean;
  needsSignIn: boolean;
  busy: boolean;
  paused: boolean;
  port: number;
  message: string;
}

export interface PedBotChatResult {
  ok: boolean;
  reply: string;
  needsSignIn: boolean;
  notRunning: boolean;
  error: string;
}

export async function pedbotStatus(): Promise<PedBotStatus> {
  if (isTauri()) return invoke<PedBotStatus>("pedbot_status");
  const preview = new URLSearchParams(window.location.search).get("pedbot");
  if (preview === "signin") {
    return { running: true, needsSignIn: true, busy: false, paused: false, port: 8765, message: "Open Ped Bot and sign in" };
  }
  if (preview === "ready") {
    return { running: true, needsSignIn: false, busy: false, paused: false, port: 8765, message: "Ped Bot is ready" };
  }
  return { running: false, needsSignIn: false, busy: false, paused: false, port: 8765, message: "Ped Bot isn't running" };
}

export async function pedbotChat(text: string): Promise<PedBotChatResult> {
  if (isTauri()) return invoke<PedBotChatResult>("pedbot_chat", { text });
  return { ok: false, reply: "", needsSignIn: false, notRunning: true, error: "Ped Bot isn't running" };
}

export async function openPedBot(): Promise<string> {
  if (isTauri()) return invoke<string>("open_ped_bot");
  return "preview";
}
