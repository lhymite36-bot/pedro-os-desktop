use serde::Serialize;
use serde_json::Value;
use std::io::{Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::path::PathBuf;
use std::process::Command;
use std::time::Duration;
use tauri::{AppHandle, Emitter};

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PedBotStatus {
    pub running: bool,
    pub needs_sign_in: bool,
    pub busy: bool,
    pub paused: bool,
    pub port: u16,
    pub message: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PedBotEvent {
    pub kind: String,
    pub text: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PedBotChatResult {
    pub ok: bool,
    pub reply: String,
    pub needs_sign_in: bool,
    pub not_running: bool,
    pub error: String,
}

fn pedbot_port() -> u16 {
    std::env::var("PEDRO_OS_PEDBOT_PORT")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(8765)
}

struct HttpResponse {
    status: u16,
    body: Vec<u8>,
}

fn connect(port: u16, timeout: Duration) -> Result<TcpStream, String> {
    let addr: SocketAddr = format!("127.0.0.1:{port}")
        .parse()
        .map_err(|e| format!("bad address: {e}"))?;
    let stream = TcpStream::connect_timeout(&addr, Duration::from_millis(700))
        .map_err(|e| format!("not running: {e}"))?;
    stream
        .set_read_timeout(Some(timeout))
        .map_err(|e| e.to_string())?;
    stream
        .set_write_timeout(Some(Duration::from_secs(8)))
        .map_err(|e| e.to_string())?;
    Ok(stream)
}

fn request(
    port: u16,
    method: &str,
    path: &str,
    body: Option<&str>,
    timeout: Duration,
) -> Result<HttpResponse, String> {
    let mut stream = connect(port, timeout)?;
    let payload = body.unwrap_or("");
    let mut req = format!(
        "{method} {path} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nOrigin: http://127.0.0.1:{port}\r\nConnection: close\r\nAccept: application/json, text/event-stream\r\n"
    );
    if body.is_some() {
        req.push_str("Content-Type: application/json\r\n");
        req.push_str(&format!("Content-Length: {}\r\n", payload.len()));
    }
    req.push_str("\r\n");
    req.push_str(payload);
    stream
        .write_all(req.as_bytes())
        .map_err(|e| format!("write failed: {e}"))?;

    let mut raw = Vec::new();
    stream
        .read_to_end(&mut raw)
        .map_err(|e| format!("read failed: {e}"))?;
    parse_http(&raw)
}

fn parse_http(raw: &[u8]) -> Result<HttpResponse, String> {
    let split = raw
        .windows(4)
        .position(|w| w == b"\r\n\r\n")
        .ok_or_else(|| "invalid HTTP response".to_string())?;
    let header = String::from_utf8_lossy(&raw[..split]);
    let mut lines = header.split("\r\n");
    let status_line = lines.next().unwrap_or("");
    let status = status_line
        .split_whitespace()
        .nth(1)
        .and_then(|s| s.parse().ok())
        .unwrap_or(0);
    let chunked = header.to_ascii_lowercase().contains("transfer-encoding: chunked");
    let mut body = raw[split + 4..].to_vec();
    if chunked {
        body = decode_chunked(&body)?;
    }
    Ok(HttpResponse { status, body })
}

fn decode_chunked(input: &[u8]) -> Result<Vec<u8>, String> {
    let mut out = Vec::new();
    let mut i = 0;
    while i < input.len() {
        let Some(rel) = input[i..].windows(2).position(|w| w == b"\r\n") else {
            break;
        };
        let size_line = String::from_utf8_lossy(&input[i..i + rel]);
        let size = usize::from_str_radix(size_line.trim().split(';').next().unwrap_or("0"), 16)
            .map_err(|e| format!("bad chunk: {e}"))?;
        i += rel + 2;
        if size == 0 {
            break;
        }
        if i + size > input.len() {
            out.extend_from_slice(&input[i..]);
            break;
        }
        out.extend_from_slice(&input[i..i + size]);
        i += size + 2;
    }
    Ok(out)
}

fn json_body(body: &[u8]) -> Value {
    serde_json::from_slice(body).unwrap_or(Value::Null)
}

fn auth_requires_sign_in(port: u16) -> bool {
    match request(port, "GET", "/api/auth/config", None, Duration::from_secs(4)) {
        Ok(res) if res.status == 200 => {
            let v = json_body(&res.body);
            let configured = v.get("configured").and_then(|x| x.as_bool()).unwrap_or(false);
            let bypass = v.get("bypass").and_then(|x| x.as_bool()).unwrap_or(false);
            configured && !bypass
        }
        _ => false,
    }
}


fn bridge_needs_sign_in(port: u16) -> bool {
    match request(port, "GET", "/api/pedro-os/status", None, Duration::from_secs(4)) {
        Ok(res) if res.status == 200 => {
            let v = json_body(&res.body);
            !v.get("signedIn").and_then(|x| x.as_bool()).unwrap_or(false)
        }
        // Older Ped Bot without the local bridge: keep the previous rule.
        _ => auth_requires_sign_in(port),
    }
}

pub fn probe_status() -> PedBotStatus {
    let port = pedbot_port();
    match request(port, "GET", "/api/status", None, Duration::from_secs(4)) {
        Ok(res) if res.status == 200 => {
            let v = json_body(&res.body);
            let needs_sign_in = bridge_needs_sign_in(port);
            let busy = v.get("busy").and_then(|x| x.as_bool()).unwrap_or(false);
            let paused = v.get("paused").and_then(|x| x.as_bool()).unwrap_or(false);
            let message = if needs_sign_in {
                "Open Ped Bot and sign in".into()
            } else if paused {
                "Ped Bot is paused".into()
            } else if busy {
                "Ped Bot is working".into()
            } else {
                "Ped Bot is ready".into()
            };
            PedBotStatus {
                running: true,
                needs_sign_in,
                busy,
                paused,
                port,
                message,
            }
        }
        Ok(res) => PedBotStatus {
            running: false,
            needs_sign_in: false,
            busy: false,
            paused: false,
            port,
            message: format!("Ped Bot answered with status {}", res.status),
        },
        Err(_) => PedBotStatus {
            running: false,
            needs_sign_in: false,
            busy: false,
            paused: false,
            port,
            message: "Ped Bot isn't running".into(),
        },
    }
}

fn emit_event(app: &AppHandle, kind: &str, text: &str) {
    let _ = app.emit(
        "pedbot-event",
        PedBotEvent {
            kind: kind.to_string(),
            text: text.to_string(),
        },
    );
}

fn status_text(ev: &Value) -> Option<(String, String)> {
    let kind = ev.get("event").and_then(|v| v.as_str()).unwrap_or("");
    match kind {
        "step" => ev
            .get("label")
            .and_then(|v| v.as_str())
            .map(|t| ("status".into(), t.to_string())),
        "update" => {
            let k = ev.get("kind").and_then(|v| v.as_str()).unwrap_or("");
            if k == "final" {
                None
            } else {
                ev.get("text")
                    .and_then(|v| v.as_str())
                    .map(|t| ("status".into(), t.to_string()))
            }
        }
        "terminal" => {
            let k = ev.get("kind").and_then(|v| v.as_str()).unwrap_or("");
            if k == "start" {
                ev.get("command")
                    .and_then(|v| v.as_str())
                    .map(|t| ("status".into(), format!("Running: {t}")))
            } else {
                None
            }
        }
        "tool_end" => ev
            .get("detail")
            .and_then(|v| v.as_str())
            .filter(|t| !t.is_empty())
            .map(|t| ("status".into(), t.to_string())),
        "token" => ev
            .get("text")
            .and_then(|v| v.as_str())
            .map(|t| ("token".into(), t.to_string())),
        "done" => ev
            .get("text")
            .and_then(|v| v.as_str())
            .map(|t| ("done".into(), t.to_string())),
        "error" => ev
            .get("text")
            .and_then(|v| v.as_str())
            .map(|t| ("error".into(), t.to_string())),
        _ => None,
    }
}

pub fn chat(app: &AppHandle, text: &str) -> PedBotChatResult {
    let port = pedbot_port();
    let status = probe_status();
    if !status.running {
        return PedBotChatResult {
            ok: false,
            reply: String::new(),
            needs_sign_in: false,
            not_running: true,
            error: "Ped Bot isn't running".into(),
        };
    }
    if status.needs_sign_in {
        return PedBotChatResult {
            ok: false,
            reply: String::new(),
            needs_sign_in: true,
            not_running: false,
            error: "Open Ped Bot and sign in".into(),
        };
    }

    let body = serde_json::json!({
        "text": text,
        "session": "pedro-os",
        "client": "pedro-os",
    })
    .to_string();

    let res = match request(
        port,
        "POST",
        "/api/pedro-os/chat",
        Some(&body),
        Duration::from_secs(60 * 20),
    ) {
        Ok(r) => r,
        Err(_) => {
            return PedBotChatResult {
                ok: false,
                reply: String::new(),
                needs_sign_in: false,
                not_running: true,
                error: "Ped Bot isn't running".into(),
            };
        }
    };

    if res.status == 401 || res.status == 403 {
        let v = json_body(&res.body);
        let code = v.get("code").and_then(|x| x.as_str()).unwrap_or("");
        let needs = code == "auth_required" || res.status == 401 || res.status == 403;
        return PedBotChatResult {
            ok: false,
            reply: String::new(),
            needs_sign_in: needs,
            not_running: false,
            error: if needs {
                "Open Ped Bot and sign in".into()
            } else {
                format!("Ped Bot refused the message ({})", res.status)
            },
        };
    }
    if res.status != 200 {
        let v = json_body(&res.body);
        let err = v
            .get("error")
            .and_then(|x| x.as_str())
            .unwrap_or("Ped Bot could not answer");
        return PedBotChatResult {
            ok: false,
            reply: String::new(),
            needs_sign_in: false,
            not_running: false,
            error: err.to_string(),
        };
    }

    let text_body = String::from_utf8_lossy(&res.body);
    // Side-message replies are plain JSON, not SSE.
    if !text_body.contains("data:") {
        let v = json_body(&res.body);
        let reply = v
            .get("text")
            .or_else(|| v.get("message"))
            .and_then(|x| x.as_str())
            .unwrap_or("")
            .to_string();
        if !reply.is_empty() {
            emit_event(app, "done", &reply);
        }
        return PedBotChatResult {
            ok: !reply.is_empty(),
            reply: reply.clone(),
            needs_sign_in: false,
            not_running: false,
            error: if reply.is_empty() {
                "Ped Bot sent no reply".into()
            } else {
                String::new()
            },
        };
    }

    let mut reply = String::new();
    let mut tokens = String::new();
    let mut error = String::new();
    for line in text_body.lines() {
        let line = line.trim();
        if !line.starts_with("data:") {
            continue;
        }
        let payload = line[5..].trim();
        if payload.is_empty() {
            continue;
        }
        let Ok(ev) = serde_json::from_str::<Value>(payload) else {
            continue;
        };
        if let Some((kind, text)) = status_text(&ev) {
            match kind.as_str() {
                "token" => {
                    if !tokens.is_empty() {
                        tokens.push(' ');
                    }
                    tokens.push_str(&text);
                    emit_event(app, "token", &tokens);
                }
                "done" => {
                    reply = text.clone();
                    emit_event(app, "done", &text);
                }
                "error" => {
                    error = text.clone();
                    emit_event(app, "error", &text);
                }
                _ => emit_event(app, "status", &text),
            }
        }
    }
    if reply.is_empty() {
        reply = tokens;
    }
    if reply.is_empty() && error.is_empty() {
        error = "Ped Bot sent no reply".into();
    }
    PedBotChatResult {
        ok: error.is_empty() && !reply.is_empty(),
        reply,
        needs_sign_in: false,
        not_running: false,
        error,
    }
}

fn candidate_launchers() -> Vec<PathBuf> {
    let mut out = Vec::new();
    if let Some(desktop) = dirs::desktop_dir() {
        out.push(desktop.join("Ped Bot.lnk"));
    }
    if let Some(roaming) = dirs::config_dir() {
        out.push(
            roaming
                .join("Microsoft")
                .join("Windows")
                .join("Start Menu")
                .join("Programs")
                .join("Ped Bot")
                .join("Ped Bot.lnk"),
        );
    }
    if let Some(local) = dirs::data_local_dir() {
        out.push(local.join("PedroAgent").join("Start Ped Bot.cmd"));
    }
    out
}

pub fn launch_ped_bot() -> Result<String, String> {
    let target = candidate_launchers()
        .into_iter()
        .find(|p| p.exists())
        .ok_or_else(|| "Could not find the Ped Bot shortcut".to_string())?;

    #[cfg(target_os = "windows")]
    {
        // If Ped Bot is already running hidden in the tray, bring its window forward.
        let script = r##"
Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public class PBShow {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int n);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
}
"@
$script:found = [IntPtr]::Zero
$cb = [PBShow+EnumProc]{ param($h, $l)
  $sb = New-Object System.Text.StringBuilder 256
  [PBShow]::GetWindowText($h, $sb, 256) | Out-Null
  if ($sb.ToString() -eq 'Ped Bot') { $script:found = $h }
  return $true
}
[PBShow]::EnumWindows($cb, [IntPtr]::Zero) | Out-Null
if ($script:found -ne [IntPtr]::Zero) {
  [PBShow]::ShowWindow($script:found, 9) | Out-Null
  [PBShow]::ShowWindow($script:found, 5) | Out-Null
  [PBShow]::SetForegroundWindow($script:found) | Out-Null
  exit 0
}
exit 2
"##;
        let shown = Command::new("powershell")
            .args(["-NoProfile", "-WindowStyle", "Hidden", "-Command", script])
            .creation_flags(CREATE_NO_WINDOW)
            .status();
        if matches!(shown, Ok(st) if st.success()) {
            return Ok("Ped Bot window".into());
        }
        Command::new("cmd")
            .args(["/C", "start", "", &target.to_string_lossy()])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| format!("Could not open Ped Bot: {e}"))?;
        Ok(target.to_string_lossy().into_owned())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = target;
        Err("Opening Ped Bot is Windows-only".into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_sse_status_and_done() {
        let step = serde_json::json!({"event":"step","label":"Thinking…"});
        assert_eq!(
            status_text(&step),
            Some(("status".into(), "Thinking…".into()))
        );
        let done = serde_json::json!({"event":"done","text":"Hi Pedro"});
        assert_eq!(
            status_text(&done),
            Some(("done".into(), "Hi Pedro".into()))
        );
        let update = serde_json::json!({"event":"update","kind":"progress","text":"Opening Chrome"});
        assert_eq!(
            status_text(&update),
            Some(("status".into(), "Opening Chrome".into()))
        );
    }

    #[test]
    fn decodes_chunked_body() {
        let raw = b"4\r\ndata\r\n0\r\n\r\n";
        assert_eq!(decode_chunked(raw).unwrap(), b"data");
    }

    #[test]
    fn parses_http_response() {
        let raw = b"HTTP/1.0 200 OK\r\nContent-Type: application/json\r\n\r\n{\"busy\":false}";
        let res = parse_http(raw).unwrap();
        assert_eq!(res.status, 200);
        assert_eq!(res.body, b"{\"busy\":false}");
    }
}
