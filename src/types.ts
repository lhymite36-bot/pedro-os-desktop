export type SectionId = "learning" | "games" | "ai" | "photos";

export interface Course {
  id: string;
  title: string;
  progress: number;
  notes: string;
}

export interface NextClass {
  label: string;
  time: string;
}

export interface QuickLink {
  id: string;
  title: string;
  url: string;
}

export interface GameEntry {
  id: string;
  title: string;
  exePath: string;
  cover: string;
  badge: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
}

export interface Settings {
  wallpaper: "default" | "cyan" | "violet";
  reducedEffects: boolean;
  startWithWindows: boolean;
  geminiApiKey: string;
  geminiModel: string;
  geminiFallback: boolean;
}

export interface AppState {
  courses: Course[];
  nextClass: NextClass;
  quickLinks: QuickLink[];
  games: GameEntry[];
  chatHistory: ChatMessage[];
  photoFolders: string[];
  favouritePhotos: string[];
  settings: Settings;
}

export interface GameStatus {
  ready: boolean;
  driveMissing: boolean;
  resolvedPath: string;
  message: string;
}

export interface PhotoItem {
  path: string;
  name: string;
  folder: string;
  size: number;
  modifiedMs: number;
  previewUrl?: string;
}
