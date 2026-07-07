use chrono::{Datelike, Local, Timelike};
use serde::Deserialize;
use std::collections::HashSet;
use std::fs;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;
use tauri::AppHandle;
use tauri::Manager;
use tauri_plugin_notification::NotificationExt;

#[derive(Debug, Deserialize)]
struct Snapshot {
    #[serde(default)]
    notifications: bool,
    #[serde(default)]
    reminders: Vec<ReminderItem>,
}

#[derive(Debug, Deserialize)]
struct ReminderItem {
    id: String,
    text: String,
    #[serde(default)]
    time: String,
    #[serde(default)]
    kind: String,
    date: Option<String>,
    weekday: Option<u32>,
    dom: Option<u32>,
}

fn snapshot_path(app: &AppHandle) -> PathBuf {
    app.path()
        .app_data_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
        .join("reminder_snapshot.json")
}

fn fired_path(app: &AppHandle) -> PathBuf {
    app.path()
        .app_data_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
        .join("reminder_fired.json")
}

fn load_fired(app: &AppHandle) -> HashSet<String> {
    let raw = fs::read_to_string(fired_path(app)).unwrap_or_default();
    serde_json::from_str(&raw).unwrap_or_default()
}

fn save_fired(app: &AppHandle, set: &HashSet<String>) {
    if let Ok(dir) = app.path().app_data_dir() {
        let _ = fs::create_dir_all(&dir);
    }
    let _ = fs::write(
        fired_path(app),
        serde_json::to_string(set).unwrap_or_else(|_| "[]".into()),
    );
}

fn item_due(item: &ReminderItem, date: &str, weekday: u32, dom: u32) -> bool {
    match item.kind.as_str() {
        "daily" => true,
        "weekly" => item.weekday.map(|w| w == weekday).unwrap_or(false),
        "monthly" => item.dom.map(|d| d == dom).unwrap_or(false),
        "once" => item.date.as_deref() == Some(date),
        "ritual" | "extra" => true,
        _ => item.date.as_deref().map(|d| d == date).unwrap_or(true),
    }
}

pub fn sync_snapshot(app: &AppHandle, json: String) -> Result<(), String> {
    if let Ok(dir) = app.path().app_data_dir() {
        let _ = fs::create_dir_all(&dir);
    }
    fs::write(snapshot_path(app), json).map_err(|e| e.to_string())
}

pub fn tick(app: &AppHandle) -> Result<(), String> {
    let path = snapshot_path(app);
    if !path.exists() {
        return Ok(());
    }
    let raw = fs::read_to_string(&path).map_err(|e| e.to_string())?;
    let snap: Snapshot = serde_json::from_str(&raw).map_err(|e| e.to_string())?;
    if !snap.notifications {
        return Ok(());
    }

    let now = Local::now();
    let date = now.format("%Y-%m-%d").to_string();
    let weekday = now.weekday().num_days_from_sunday();
    let dom = now.day();
    let current_slot = format!("{:02}:{:02}", now.hour(), now.minute());

    let mut fired = load_fired(app);
    fired.retain(|k| k.starts_with(&date));

    for item in &snap.reminders {
        if !item_due(item, &date, weekday, dom) {
            continue;
        }
        let time = item.time.trim();
        if time.is_empty() || time != current_slot {
            continue;
        }
        let key = format!("{}|{}|{}", date, item.id, time);
        if fired.contains(&key) {
            continue;
        }
        app.notification()
            .builder()
            .title("L")
            .body(&item.text)
            .show()
            .map_err(|e| e.to_string())?;
        fired.insert(key);
    }

    save_fired(app, &fired);
    Ok(())
}

pub fn run(app: AppHandle, shutdown: Arc<AtomicBool>) {
    while !shutdown.load(Ordering::Relaxed) {
        let _ = tick(&app);
        for _ in 0..30 {
            if shutdown.load(Ordering::Relaxed) {
                return;
            }
            std::thread::sleep(Duration::from_secs(1));
        }
    }
}
