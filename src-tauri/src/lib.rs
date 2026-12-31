use pedro_core::{
    check_game_path_status, default_state_path, detect_roblox_studio_path, load_state_from_path,
    save_state_to_path, scan_photos_in_dirs, AppState, GameStatus, PhotoItem, AUTO_ROBLOX_TOKEN,
};
mod pedbot;

use std::path::PathBuf;
use std::process::Command;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager,
};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

#[tauri::command]
fn load_state() -> AppState {
    let path = default_state_path();
    load_state_from_path(&path)
}

#[tauri::command]
fn save_state(state: AppState) -> Result<(), String> {
    let path = default_state_path();
    save_state_to_path(&path, &state)
}

#[tauri::command]
fn check_game_path(exe_path: String) -> GameStatus {
    let roblox = if exe_path.trim() == AUTO_ROBLOX_TOKEN {
        detect_roblox_studio_path()
    } else {
        None
    };
    check_game_path_status(&exe_path, roblox.as_deref())
}

#[tauri::command]
fn launch_game(exe_path: String) -> Result<String, String> {
    let status = check_game_path(exe_path);
    if !status.ready {
        return Err(status.message);
    }
    let target = status.resolved_path;

    #[cfg(target_os = "windows")]
    {
        let lower = target.to_ascii_lowercase();
        if lower.ends_with(".lnk") || lower.ends_with(".url") {
            Command::new("cmd")
                .args(["/C", "start", "", &target])
                .creation_flags(CREATE_NO_WINDOW)
                .spawn()
                .map_err(|e| format!("Failed to launch shortcut: {e}"))?;
        } else {
            let mut cmd = Command::new(&target);
            if let Some(parent) = std::path::Path::new(&target).parent() {
                cmd.current_dir(parent);
            }
            cmd.spawn()
                .map_err(|e| format!("Failed to launch game: {e}"))?;
        }
        Ok(format!("Launched {target}"))
    }

    #[cfg(not(target_os = "windows"))]
    {
        Err(format!("Game launch is Windows-only ({target})"))
    }
}

#[tauri::command]
fn get_default_pictures_dir() -> String {
    dirs::picture_dir()
        .map(|p| p.to_string_lossy().into_owned())
        .unwrap_or_default()
}

#[tauri::command]
fn list_photos(extra_folders: Vec<String>) -> Vec<PhotoItem> {
    let mut dirs_to_scan: Vec<PathBuf> = Vec::new();
    if let Some(pic) = dirs::picture_dir() {
        dirs_to_scan.push(pic);
    }
    for f in extra_folders {
        let trimmed = f.trim();
        if !trimmed.is_empty() {
            dirs_to_scan.push(PathBuf::from(trimmed));
        }
    }
    scan_photos_in_dirs(&dirs_to_scan, 2)
}

#[tauri::command]
fn get_autostart() -> bool {
    #[cfg(target_os = "windows")]
    {
        let out = Command::new("reg")
            .args([
                "query",
                r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run",
                "/v",
                "PedroOS",
            ])
            .creation_flags(CREATE_NO_WINDOW)
            .output();
        matches!(out, Ok(o) if o.status.success())
    }
    #[cfg(not(target_os = "windows"))]
    {
        false
    }
}

#[tauri::command]
fn set_autostart(enabled: bool) -> Result<bool, String> {
    #[cfg(target_os = "windows")]
    {
        if enabled {
            let exe = std::env::current_exe()
                .map_err(|e| format!("Cannot determine exe path: {e}"))?;
            let exe_str = format!("\"{}\"", exe.to_string_lossy());
            let status = Command::new("reg")
                .args([
                    "add",
                    r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run",
                    "/v",
                    "PedroOS",
                    "/t",
                    "REG_SZ",
                    "/d",
                    &exe_str,
                    "/f",
                ])
                .creation_flags(CREATE_NO_WINDOW)
                .status()
                .map_err(|e| format!("Failed to update registry: {e}"))?;
            if status.success() {
                Ok(true)
            } else {
                Err("Registry add failed".into())
            }
        } else {
            let _ = Command::new("reg")
                .args([
                    "delete",
                    r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run",
                    "/v",
                    "PedroOS",
                    "/f",
                ])
                .creation_flags(CREATE_NO_WINDOW)
                .status();
            Ok(false)
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok(enabled)
    }
}


#[tauri::command]
fn pedbot_status() -> pedbot::PedBotStatus {
    pedbot::probe_status()
}

#[tauri::command]
async fn pedbot_chat(app: AppHandle, text: String) -> pedbot::PedBotChatResult {
    tauri::async_runtime::spawn_blocking(move || pedbot::chat(&app, &text))
        .await
        .unwrap_or_else(|e| pedbot::PedBotChatResult {
            ok: false,
            reply: String::new(),
            needs_sign_in: false,
            not_running: false,
            error: format!("Ped Bot request failed: {e}"),
        })
}

#[tauri::command]
fn open_ped_bot() -> Result<String, String> {
    pedbot::launch_ped_bot()
}

#[tauri::command]
fn minimize_to_windows(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("main") {
        window.hide().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn exit_app(app: AppHandle) {
    app.exit(0);
}

fn show_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_fullscreen(true);
        let _ = window.set_focus();
    }
}

fn toggle_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let visible = window.is_visible().unwrap_or(false);
        let focused = window.is_focused().unwrap_or(false);
        if visible && focused {
            let _ = window.hide();
        } else {
            show_main_window(app);
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let toggle_shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyP);

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(move |app, shortcut, event| {
                    if shortcut == &toggle_shortcut && event.state() == ShortcutState::Pressed {
                        toggle_main_window(app);
                    }
                })
                .build(),
        )
        .setup(move |app| {
            // Register Ctrl+Alt+P global hotkey
            let _ = app.global_shortcut().register(toggle_shortcut);

            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_decorations(false);
                if let Ok(Some(monitor)) = window.current_monitor() {
                    let size = monitor.size();
                    let pos = monitor.position();
                    let _ = window.set_position(tauri::PhysicalPosition::new(pos.x, pos.y));
                    let _ = window.set_size(tauri::PhysicalSize::new(size.width, size.height));
                }
                let _ = window.set_fullscreen(true);
            }

            // System tray so Pedro can restore or exit anytime
            let show_i = MenuItem::with_id(app, "show", "Show Pedro OS (Ctrl+Alt+P)", true, None::<&str>)?;
            let quit_i = MenuItem::with_id(app, "quit", "Exit Pedro OS", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_i, &quit_i])?;

            let mut tray_builder = TrayIconBuilder::new()
                .tooltip("Pedro OS (Ctrl+Alt+P)")
                .menu(&menu)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => show_main_window(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main_window(tray.app_handle());
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }
            let _ = tray_builder.build(app)?;

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            load_state,
            save_state,
            check_game_path,
            launch_game,
            get_default_pictures_dir,
            list_photos,
            get_autostart,
            set_autostart,
            minimize_to_windows,
            exit_app,
            pedbot_status,
            pedbot_chat,
            open_ped_bot,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Pedro OS");
}
