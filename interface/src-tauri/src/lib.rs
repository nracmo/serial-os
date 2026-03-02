use std::sync::{Arc, Mutex};
use dashmap::DashMap;
use portable_pty::{native_pty_system, CommandBuilder, PtySize, PtyPair};
use tauri::{AppHandle, Emitter, Manager, State};
use std::io::{Read, Write};
use sysinfo::{System, Networks};
use serde::{Serialize, Deserialize};
use std::process::Command;
use std::fs;
use std::path::PathBuf;
use tauri::http::{Response, header::*};

struct TerminalSession {
    pty_pair: Arc<Mutex<PtyPair>>,
    writer: Arc<Mutex<Box<dyn Write + Send>>>,
    pid: u32,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
struct DatabaseEntry {
    id: String,
    category: String,
    label: String,
    details: String,
    timestamp: String,
}

struct AppState {
    sessions: DashMap<String, TerminalSession>,
    sys: Mutex<System>,
    db_path: PathBuf,
}

#[derive(Serialize)]
struct SysStats {
    cpu_usage: f32,
    ram_usage: f32,
    net_info: Vec<NetInterface>,
}

#[derive(Serialize)]
struct NetInterface {
    name: String,
    ip: String,
    mac: String,
}

#[derive(Serialize, Deserialize, Clone)]
struct NetworkNode {
    id: String,
    label: String,
    kind: String,
}

#[derive(Serialize)]
struct FileInfo {
    name: String,
    is_dir: bool,
    path: String,
}

// --- Database Helpers ---
fn load_db(path: &PathBuf) -> Vec<DatabaseEntry> {
    if let Ok(content) = fs::read_to_string(path) {
        serde_json::from_str(&content).unwrap_or_else(|_| Vec::new())
    } else { Vec::new() }
}

fn save_db(path: &PathBuf, entries: &Vec<DatabaseEntry>) {
    if let Some(parent) = path.parent() { let _ = fs::create_dir_all(parent); }
    let _ = fs::write(path, serde_json::to_string_pretty(entries).unwrap_or_default());
}

#[tauri::command]
fn get_database(state: State<'_, AppState>) -> Vec<DatabaseEntry> { load_db(&state.db_path) }

#[tauri::command]
fn add_db_entry(state: State<'_, AppState>, category: String, label: String, details: String) {
    let mut entries = load_db(&state.db_path);
    let id = format!("{}-{}", category, entries.len());
    let timestamp = chrono::Local::now().format("%Y-%m-%d %H:%M:%S").to_string();
    entries.push(DatabaseEntry { id, category, label, details, timestamp });
    save_db(&state.db_path, &entries);
}

#[tauri::command]
fn clear_database(state: State<'_, AppState>) { save_db(&state.db_path, &Vec::new()); }

#[tauri::command]
fn get_sys_stats(state: State<'_, AppState>) -> SysStats {
    let mut sys = state.sys.lock().unwrap();
    sys.refresh_all();
    let cpu_usage = sys.global_cpu_usage();
    let ram_usage = (sys.used_memory() as f32 / sys.total_memory() as f32) * 100.0;
    let mut net_info = Vec::new();
    for (name, data) in Networks::new_with_refreshed_list().iter() {
        let ip = data.ip_networks().iter().map(|n| n.addr.to_string()).collect::<Vec<_>>().join(", ");
        if !ip.is_empty() { net_info.push(NetInterface { name: name.to_string(), ip, mac: data.mac_address().to_string() }); }
    }
    SysStats { cpu_usage, ram_usage, net_info }
}

#[tauri::command]
async fn scan_network(state: State<'_, AppState>, ip_range: String) -> Result<Vec<NetworkNode>, String> {
    let output = Command::new("nmap").args(["-sn", &ip_range]).output().map_err(|e| e.to_string())?;
    let stdout = String::from_utf8_lossy(&output.stdout);
    let mut nodes = Vec::new();
    let mut entries = load_db(&state.db_path);
    let timestamp = chrono::Local::now().format("%Y-%m-%d %H:%M:%S").to_string();
    for line in stdout.lines() {
        if line.contains("Nmap scan report for") {
            let parts: Vec<&str> = line.split_whitespace().collect();
            let ip = parts.last().unwrap_or(&"Unknown").trim_matches('(').trim_matches(')');
            
            nodes.push(NetworkNode { id: ip.to_string(), label: ip.to_string(), kind: "host".to_string() });
            if !entries.iter().any(|e| e.label == ip) {
                entries.push(DatabaseEntry { 
                    id: format!("host-{}", ip.replace(".", "-")), 
                    category: "host".to_string(), 
                    label: ip.to_string(), 
                    details: format!("Discovered via scan on {}", ip_range), 
                    timestamp: timestamp.clone() 
                });
            }
        }
    }
    save_db(&state.db_path, &entries);
    Ok(nodes)
}

#[tauri::command]
fn read_dir(path: Option<String>) -> Result<Vec<FileInfo>, String> {
    let target_path = path.map(PathBuf::from).unwrap_or_else(|| std::env::current_dir().unwrap());
    let mut files = Vec::new();
    if let Ok(entries) = fs::read_dir(target_path) {
        for entry in entries.flatten() {
            let path = entry.path();
            files.push(FileInfo { name: entry.file_name().to_string_lossy().to_string(), is_dir: path.is_dir(), path: path.to_string_lossy().to_string() });
        }
    }
    files.sort_by(|a, b| b.is_dir.cmp(&a.is_dir).then(a.name.cmp(&b.name)));
    Ok(files)
}

#[tauri::command]
fn get_pty_cwd(state: State<'_, AppState>, id: String) -> Result<String, String> {
    if let Some(session) = state.sessions.get(&id) {
        let cwd_path = PathBuf::from(format!("/proc/{}/cwd", session.pid));
        if let Ok(actual_path) = fs::read_link(cwd_path) { return Ok(actual_path.to_string_lossy().to_string()); }
    }
    Err("CWD error".to_string())
}

#[tauri::command]
async fn spawn_pty(app: AppHandle, state: State<'_, AppState>, id: String) -> Result<(), String> {
    let pty_system = native_pty_system();
    let pty_pair = pty_system.openpty(PtySize { rows: 24, cols: 80, pixel_width: 0, pixel_height: 0 }).map_err(|e: anyhow::Error| e.to_string())?;
    let child = pty_pair.slave.spawn_command(CommandBuilder::new("bash")).map_err(|e: anyhow::Error| e.to_string())?;
    let pid = child.process_id().unwrap_or(0);
    let reader = pty_pair.master.try_clone_reader().map_err(|e: anyhow::Error| e.to_string())?;
    let writer = pty_pair.master.take_writer().map_err(|e: anyhow::Error| e.to_string())?;
    state.sessions.insert(id.clone(), TerminalSession { pty_pair: Arc::new(Mutex::new(pty_pair)), writer: Arc::new(Mutex::new(writer)), pid });
    let event_name = format!("pty-data-{}", id);
    std::thread::spawn(move || {
        let mut reader = reader;
        let mut buffer = [0u8; 1024];
        while let Ok(n) = reader.read(&mut buffer) {
            if n == 0 { break; }
            let _ = app.emit(&event_name, String::from_utf8_lossy(&buffer[..n]).to_string());
        }
    });
    Ok(())
}

#[tauri::command]
async fn write_to_pty(state: State<'_, AppState>, id: String, data: String) -> Result<(), String> {
    if let Some(session) = state.sessions.get(&id) {
        let mut writer = session.writer.lock().map_err(|e| e.to_string())?;
        writer.write_all(data.as_bytes()).map_err(|e| e.to_string())?;
        writer.flush().map_err(|e| e.to_string())?;
        Ok(())
    } else { Err("No session".to_string()) }
}

#[tauri::command]
async fn resize_pty(state: State<'_, AppState>, id: String, rows: u16, cols: u16) -> Result<(), String> {
    if let Some(session) = state.sessions.get(&id) {
        let pty_pair = session.pty_pair.lock().map_err(|e| e.to_string())?;
        pty_pair.master.resize(PtySize { rows, cols, pixel_width: 0, pixel_height: 0 }).map_err(|e| e.to_string())?;
        Ok(())
    } else { Err("No session".to_string()) }
}

#[tauri::command]
fn launch_firefox(url: String) -> Result<(), String> {
    Command::new("firefox")
        .arg(url)
        .spawn()
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut sys = System::new_all();
    sys.refresh_all();
    let home = std::env::var("HOME").unwrap_or_else(|_| "/root".to_string());
    let db_path = PathBuf::from(home).join(".serial_os").join("vault.json");

    tauri::Builder::default()
        .register_uri_scheme_protocol("proxy", |_app, request| {
            let url_str = request.uri().to_string().replace("proxy://", "https://");
            
            let client = reqwest::blocking::Client::new();
            match client.get(&url_str)
                .header("User-Agent", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36")
                .send() {
                Ok(res) => {
                    let mut builder = Response::builder()
                        .status(res.status().as_u16())
                        .header(ACCESS_CONTROL_ALLOW_ORIGIN, "*");
                    
                    for (name, value) in res.headers() {
                        let name_str = name.as_str().to_lowercase();
                        if name_str != "x-frame-options" && name_str != "content-security-policy" {
                            builder = builder.header(name, value);
                        }
                    }

                    if let Ok(body) = res.bytes() {
                        builder.body(body.to_vec()).unwrap()
                    } else {
                        Response::builder().status(500).body(Vec::new()).unwrap()
                    }
                }
                Err(_) => {
                    Response::builder().status(404).body(Vec::new()).unwrap()
                }
            }
        })
        .manage(AppState { sessions: DashMap::new(), sys: Mutex::new(sys), db_path })
        .invoke_handler(tauri::generate_handler![spawn_pty, write_to_pty, resize_pty, get_sys_stats, scan_network, read_dir, get_pty_cwd, get_database, add_db_entry, clear_database, launch_firefox])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
