use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

pub const AUTO_ROBLOX_TOKEN: &str = "AUTO_ROBLOX_STUDIO";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Course {
    pub id: String,
    pub title: String,
    pub progress: u8,
    #[serde(default)]
    pub notes: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct NextClass {
    pub label: String,
    pub time: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct QuickLink {
    pub id: String,
    pub title: String,
    pub url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct GameEntry {
    pub id: String,
    pub title: String,
    pub exe_path: String,
    pub cover: String,
    #[serde(default)]
    pub badge: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ChatMessage {
    pub id: String,
    pub role: String,
    pub text: String,
    pub timestamp: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub wallpaper: String,
    pub reduced_effects: bool,
    pub start_with_windows: bool,
    pub gemini_api_key: String,
    #[serde(default = "default_gemini_model")]
    pub gemini_model: String,
    /// When true, the AI section uses Gemini instead of Ped Bot. Default false.
    #[serde(default)]
    pub gemini_fallback: bool,
}

fn default_gemini_model() -> String {
    "gemini-2.5-flash".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AppState {
    pub courses: Vec<Course>,
    pub next_class: NextClass,
    pub quick_links: Vec<QuickLink>,
    pub games: Vec<GameEntry>,
    pub chat_history: Vec<ChatMessage>,
    pub photo_folders: Vec<String>,
    pub favourite_photos: Vec<String>,
    pub settings: Settings,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct GameStatus {
    pub ready: bool,
    pub drive_missing: bool,
    pub resolved_path: String,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PhotoItem {
    pub path: String,
    pub name: String,
    pub folder: String,
    pub size: u64,
    pub modified_ms: u64,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            courses: vec![
                Course {
                    id: "sql-subqueries".into(),
                    title: "SQL Subqueries".into(),
                    progress: 60,
                    notes: "Practice nested queries & correlated subqueries".into(),
                },
                Course {
                    id: "power-bi".into(),
                    title: "Power BI Dashboards".into(),
                    progress: 35,
                    notes: "DAX measures and interactive KPI visuals".into(),
                },
                Course {
                    id: "python-basics".into(),
                    title: "Python Basics".into(),
                    progress: 80,
                    notes: "Pandas DataFrames, functions, and data cleaning".into(),
                },
            ],
            next_class: NextClass {
                label: "Itvedant".into(),
                time: "7:00 PM".into(),
            },
            quick_links: vec![
                QuickLink {
                    id: "wingz".into(),
                    title: "IT Vedant Wingz".into(),
                    url: "https://wingz.itvedant.com".into(),
                },
                QuickLink {
                    id: "sqlbolt".into(),
                    title: "SQL Practice".into(),
                    url: "https://sqlbolt.com".into(),
                },
                QuickLink {
                    id: "powerbi-docs".into(),
                    title: "Power BI Docs".into(),
                    url: "https://learn.microsoft.com/en-us/power-bi/".into(),
                },
            ],
            games: vec![
                GameEntry {
                    id: "gta-v".into(),
                    title: "GTA V".into(),
                    exe_path: r"F:\gta\Grand Theft Auto V Legacy\PlayGTAV.exe".into(),
                    cover: "/assets/cover-gtav.jpg".into(),
                    badge: "gtav".into(),
                },
                GameEntry {
                    id: "roblox-studio".into(),
                    title: "Roblox Studio".into(),
                    exe_path: AUTO_ROBLOX_TOKEN.into(),
                    cover: "/assets/cover-roblox.jpg".into(),
                    badge: "roblox".into(),
                },
            ],
            chat_history: vec![ChatMessage {
                id: "welcome-1".into(),
                role: "assistant".into(),
                text: "Good to see you, Pedro. Ask me anything about SQL, Power BI, Python, or your projects.".into(),
                timestamp: "Now".into(),
            }],
            photo_folders: vec![],
            favourite_photos: vec![],
            settings: Settings {
                wallpaper: "default".into(),
                reduced_effects: false,
                start_with_windows: false,
                gemini_api_key: String::new(),
                gemini_model: default_gemini_model(),
                gemini_fallback: false,
            },
        }
    }
}

pub fn default_state_path() -> PathBuf {
    let base = dirs::config_dir().unwrap_or_else(|| PathBuf::from("."));
    base.join("PedroOS").join("state.json")
}

pub fn load_state_from_path(path: &Path) -> AppState {
    match fs::read_to_string(path) {
        Ok(raw) => serde_json::from_str::<AppState>(&raw).unwrap_or_default(),
        Err(_) => AppState::default(),
    }
}

pub fn save_state_to_path(path: &Path, state: &AppState) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create config dir: {e}"))?;
    }
    let json = serde_json::to_string_pretty(state)
        .map_err(|e| format!("Failed to serialize state: {e}"))?;
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, &json).map_err(|e| format!("Failed to write temp state: {e}"))?;
    fs::rename(&tmp, path).map_err(|e| format!("Failed to commit state file: {e}"))?;
    Ok(())
}

pub fn extract_windows_drive_letter(path: &str) -> Option<char> {
    let bytes = path.as_bytes();
    if bytes.len() >= 2 && bytes[0].is_ascii_alphabetic() && bytes[1] == b':' {
        Some((bytes[0] as char).to_ascii_uppercase())
    } else {
        None
    }
}

pub fn find_roblox_studio_in_versions_dir(versions_dir: &Path) -> Option<PathBuf> {
    let entries = fs::read_dir(versions_dir).ok()?;
    let mut candidates: Vec<(u128, PathBuf)> = Vec::new();
    for entry in entries.flatten() {
        let dir_path = entry.path();
        if !dir_path.is_dir() {
            continue;
        }
        for exe_name in ["RobloxStudioBeta.exe", "RobloxStudioLauncherBeta.exe"] {
            let candidate = dir_path.join(exe_name);
            if candidate.is_file() {
                let mtime = candidate
                    .metadata()
                    .and_then(|m| m.modified())
                    .ok()
                    .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                    .map(|d| d.as_nanos())
                    .unwrap_or(0);
                candidates.push((mtime, candidate));
                break;
            }
        }
    }
    candidates.sort_by(|a, b| b.0.cmp(&a.0));
    candidates.into_iter().next().map(|(_, p)| p)
}

pub fn detect_roblox_studio_path() -> Option<String> {
    let local_app_data = std::env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .or_else(dirs::data_local_dir)?;
    let versions_dir = local_app_data.join("Roblox").join("Versions");
    find_roblox_studio_in_versions_dir(&versions_dir).map(|p| p.to_string_lossy().into_owned())
}

pub fn check_game_path_status(exe_path: &str, resolved_roblox: Option<&str>) -> GameStatus {
    if exe_path.trim() == AUTO_ROBLOX_TOKEN {
        if let Some(p) = resolved_roblox {
            return GameStatus {
                ready: true,
                drive_missing: false,
                resolved_path: p.to_string(),
                message: "Ready to launch".into(),
            };
        }
        return GameStatus {
            ready: false,
            drive_missing: false,
            resolved_path: String::new(),
            message: "Roblox Studio not found in LocalAppData".into(),
        };
    }

    if let Some(drive) = extract_windows_drive_letter(exe_path) {
        let drive_root = format!("{drive}:\\");
        if cfg!(target_os = "windows") && !Path::new(&drive_root).exists() {
            return GameStatus {
                ready: false,
                drive_missing: true,
                resolved_path: exe_path.to_string(),
                message: format!("{drive}: drive not plugged in"),
            };
        }
    }

    let p = Path::new(exe_path);
    if p.exists() {
        GameStatus {
            ready: true,
            drive_missing: false,
            resolved_path: exe_path.to_string(),
            message: "Ready to launch".into(),
        }
    } else if let Some(drive) = extract_windows_drive_letter(exe_path) {
        GameStatus {
            ready: false,
            drive_missing: true,
            resolved_path: exe_path.to_string(),
            message: format!("{drive}: drive not plugged in"),
        }
    } else {
        GameStatus {
            ready: false,
            drive_missing: false,
            resolved_path: exe_path.to_string(),
            message: "Executable not found".into(),
        }
    }
}

pub fn is_supported_image(path: &Path) -> bool {
    let Some(ext) = path.extension().and_then(|e| e.to_str()) else {
        return false;
    };
    matches!(
        ext.to_ascii_lowercase().as_str(),
        "jpg" | "jpeg" | "png" | "webp" | "gif" | "bmp" | "avif"
    )
}

pub fn scan_photos_in_dirs(dirs_to_scan: &[PathBuf], max_depth: usize) -> Vec<PhotoItem> {
    let mut items = Vec::new();
    let mut seen = std::collections::HashSet::new();

    fn walk(
        dir: &Path,
        root_label: &str,
        depth: usize,
        max_depth: usize,
        seen: &mut std::collections::HashSet<PathBuf>,
        items: &mut Vec<PhotoItem>,
    ) {
        if depth > max_depth {
            return;
        }
        let Ok(entries) = fs::read_dir(dir) else {
            return;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            let file_name = entry.file_name().to_string_lossy().into_owned();
            if file_name.starts_with('.') {
                continue;
            }
            if path.is_dir() {
                walk(&path, root_label, depth + 1, max_depth, seen, items);
            } else if path.is_file() && is_supported_image(&path) && seen.insert(path.clone()) {
                let meta = entry.metadata().ok();
                let size = meta.as_ref().map(|m| m.len()).unwrap_or(0);
                let modified_ms = meta
                    .and_then(|m| m.modified().ok())
                    .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                    .map(|d| d.as_millis() as u64)
                    .unwrap_or(0);
                items.push(PhotoItem {
                    path: path.to_string_lossy().into_owned(),
                    name: file_name,
                    folder: root_label.to_string(),
                    size,
                    modified_ms,
                });
            }
        }
    }

    for dir in dirs_to_scan {
        if dir.exists() && dir.is_dir() {
            let label = dir
                .file_name()
                .map(|n| n.to_string_lossy().into_owned())
                .unwrap_or_else(|| dir.to_string_lossy().into_owned());
            walk(dir, &label, 0, max_depth, &mut seen, &mut items);
        }
    }

    items.sort_by(|a, b| b.modified_ms.cmp(&a.modified_ms).then_with(|| a.name.cmp(&b.name)));
    items
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn temp_dir(tag: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("pedro_core_test_{tag}_{nanos}"));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn test_default_state_has_pedro_courses_and_games() {
        let state = AppState::default();
        assert_eq!(state.courses.len(), 3);
        assert_eq!(state.courses[0].title, "SQL Subqueries");
        assert_eq!(state.courses[0].progress, 60);
        assert_eq!(state.next_class.label, "Itvedant");
        assert!(!state.settings.start_with_windows);
        assert!(state.settings.gemini_api_key.is_empty());
        assert_eq!(state.games.len(), 2);
        assert_eq!(state.games[0].title, "GTA V");
        assert_eq!(state.games[1].title, "Roblox Studio");
    }

    #[test]
    fn test_save_and_load_state_roundtrip() {
        let dir = temp_dir("state");
        let path = dir.join("state.json");
        let mut state = AppState::default();
        state.courses[0].progress = 85;
        state.next_class.time = "8:30 PM".into();
        state.settings.wallpaper = "cyan".into();
        save_state_to_path(&path, &state).unwrap();
        let loaded = load_state_from_path(&path);
        assert_eq!(loaded, state);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_extract_windows_drive_letter() {
        assert_eq!(
            extract_windows_drive_letter(r"F:\gta\PlayGTAV.exe"),
            Some('F')
        );
        assert_eq!(extract_windows_drive_letter("c:/games/a.exe"), Some('C'));
        assert_eq!(extract_windows_drive_letter("/usr/bin/app"), None);
        assert_eq!(extract_windows_drive_letter("AUTO_ROBLOX_STUDIO"), None);
    }

    #[test]
    fn test_check_game_path_status_missing_drive_and_roblox() {
        let missing = check_game_path_status(r"F:\gta\PlayGTAV.exe", None);
        assert!(!missing.ready);
        assert!(missing.drive_missing);
        assert!(missing.message.contains("F: drive not plugged in"));

        let roblox_ok = check_game_path_status(
            AUTO_ROBLOX_TOKEN,
            Some(r"C:\Users\POLASTOWER\AppData\Local\Roblox\Versions\v1\RobloxStudioBeta.exe"),
        );
        assert!(roblox_ok.ready);
        assert!(!roblox_ok.drive_missing);
    }

    #[test]
    fn test_find_roblox_studio_in_versions_dir() {
        let dir = temp_dir("roblox");
        let v1 = dir.join("version-old");
        let v2 = dir.join("version-new");
        fs::create_dir_all(&v1).unwrap();
        fs::create_dir_all(&v2).unwrap();
        fs::write(v1.join("RobloxStudioBeta.exe"), b"old").unwrap();
        std::thread::sleep(std::time::Duration::from_millis(20));
        fs::write(v2.join("RobloxStudioBeta.exe"), b"new").unwrap();
        let found = find_roblox_studio_in_versions_dir(&dir).unwrap();
        assert!(found.ends_with("version-new/RobloxStudioBeta.exe") || found.ends_with("version-new\\RobloxStudioBeta.exe"));
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_scan_photos_filters_and_dedups() {
        let dir = temp_dir("photos");
        fs::write(dir.join("a.jpg"), b"img1").unwrap();
        fs::write(dir.join("b.PNG"), b"img2").unwrap();
        fs::write(dir.join("notes.txt"), b"nope").unwrap();
        fs::write(dir.join(".hidden.jpg"), b"hidden").unwrap();
        let sub = dir.join("album");
        fs::create_dir_all(&sub).unwrap();
        fs::write(sub.join("c.webp"), b"img3").unwrap();

        let photos = scan_photos_in_dirs(&[dir.clone(), dir.clone()], 2);
        assert_eq!(photos.len(), 3);
        assert!(photos.iter().any(|p| p.name == "a.jpg"));
        assert!(photos.iter().any(|p| p.name == "b.PNG"));
        assert!(photos.iter().any(|p| p.name == "c.webp"));
        let _ = fs::remove_dir_all(&dir);
    }
}
