mod reminder_scheduler;

use std::fs;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Emitter, Manager, RunEvent, State, WindowEvent};
use tauri_plugin_autostart::ManagerExt as AutostartManagerExt;
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
use tauri_plugin_updater::UpdaterExt;

struct BackupPath(Mutex<Option<String>>);

struct AppRuntime {
    shutdown: Arc<AtomicBool>,
}

fn request_quit(app: &tauri::AppHandle) {
    app.state::<AppRuntime>()
        .shutdown
        .store(true, Ordering::SeqCst);
    if let Some(w) = app.get_webview_window("widget") {
        let _ = w.hide();
    }
    let _ = app.global_shortcut().unregister_all();
    app.exit(0);
}

fn app_data_dir(app: &tauri::AppHandle) -> PathBuf {
    app.path()
        .app_data_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
}

fn path_file(app: &tauri::AppHandle) -> PathBuf {
    app_data_dir(app).join("backup_path.txt")
}

fn load_path(app: &tauri::AppHandle) -> Option<String> {
    fs::read_to_string(path_file(app))
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
}

fn save_path(app: &tauri::AppHandle, p: &str) {
    let dir = app_data_dir(app);
    let _ = fs::create_dir_all(&dir);
    let _ = fs::write(path_file(app), p);
}

fn chrono_like_date() -> String {
    use std::time::{SystemTime, UNIX_EPOCH};
    let d = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    format!("{}", d)
}

#[tauri::command]
fn get_backup_path(state: State<BackupPath>, app: tauri::AppHandle) -> Option<String> {
    state
        .0
        .lock()
        .ok()
        .and_then(|g| g.clone())
        .or_else(|| load_path(&app))
}

#[tauri::command]
fn set_backup_path(path: String, state: State<BackupPath>, app: tauri::AppHandle) {
    if let Ok(mut g) = state.0.lock() {
        *g = Some(path.clone());
    }
    save_path(&app, &path);
}

fn backup_dir(state: &State<BackupPath>, app: &tauri::AppHandle) -> Option<String> {
    state
        .0
        .lock()
        .ok()
        .and_then(|g| g.clone())
        .or_else(|| load_path(app))
}

#[tauri::command]
fn write_backup(content: String, state: State<BackupPath>, app: tauri::AppHandle) -> bool {
    let Some(dir) = backup_dir(&state, &app) else {
        return false;
    };
    let file = PathBuf::from(&dir).join(format!("l-os-backup-{}.json", chrono_like_date()));
    fs::write(file, content).is_ok()
}

#[tauri::command]
fn write_live_file(content: String, state: State<BackupPath>, app: tauri::AppHandle) -> bool {
    let Some(dir) = backup_dir(&state, &app) else {
        return false;
    };
    let file = PathBuf::from(&dir).join("l-os-live.json");
    fs::write(file, content).is_ok()
}

#[tauri::command]
fn read_live_file(state: State<BackupPath>, app: tauri::AppHandle) -> Option<String> {
    let dir = backup_dir(&state, &app)?;
    fs::read_to_string(PathBuf::from(&dir).join("l-os-live.json")).ok()
}

#[tauri::command]
fn write_monthly_backup(
    content: String,
    month: String,
    state: State<BackupPath>,
    app: tauri::AppHandle,
) -> bool {
    let Some(dir) = backup_dir(&state, &app) else {
        return false;
    };
    let sub = PathBuf::from(&dir).join("backups");
    if fs::create_dir_all(&sub).is_err() {
        return false;
    }
    let label = if month.is_empty() {
        "unknown".to_string()
    } else {
        month
    };
    let file = sub.join(format!("l-os-backup-{}.json", label));
    fs::write(file, content).is_ok()
}

#[tauri::command]
fn pick_backup_folder(
    app: tauri::AppHandle,
    state: State<'_, BackupPath>,
) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let folder = app.dialog().file().blocking_pick_folder();
    Ok(folder.map(|p| {
        let s = p.to_string();
        if let Ok(mut g) = state.0.lock() {
            *g = Some(s.clone());
        }
        save_path(&app, &s);
        s
    }))
}

#[tauri::command]
fn show_native_notification(
    app: tauri::AppHandle,
    title: String,
    body: String,
) -> Result<(), String> {
    use tauri_plugin_notification::NotificationExt;
    app.notification()
        .builder()
        .title(title)
        .body(body)
        .show()
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn toggle_widget_window(app: tauri::AppHandle) -> bool {
    if let Some(w) = app.get_webview_window("widget") {
        let visible = w.is_visible().unwrap_or(false);
        if visible {
            let _ = w.hide();
            return false;
        }
        let _ = w.show();
        let _ = w.set_focus();
        return true;
    }
    false
}

#[tauri::command]
fn sync_reminder_snapshot(app: tauri::AppHandle, json: String) -> Result<(), String> {
    reminder_scheduler::sync_snapshot(&app, json)
}

#[tauri::command]
fn enable_autostart(app: tauri::AppHandle) -> Result<(), String> {
    app.autolaunch().enable().map_err(|e| e.to_string())
}

#[tauri::command]
fn disable_autostart(app: tauri::AppHandle) -> Result<(), String> {
    app.autolaunch().disable().map_err(|e| e.to_string())
}

#[tauri::command]
fn is_autostart_enabled(app: tauri::AppHandle) -> Result<bool, String> {
    app.autolaunch().is_enabled().map_err(|e| e.to_string())
}

#[tauri::command]
async fn check_for_updates(app: tauri::AppHandle) -> Result<String, String> {
    let updater = match app.updater() {
        Ok(u) => u,
        Err(e) => {
            return Ok(format!(
                "Updater not configured. See RELEASE.md — {}",
                e
            ));
        }
    };
    match updater.check().await {
        Ok(Some(update)) => {
            update
                .download_and_install(|_chunk, _total| {}, || {})
                .await
                .map_err(|e| e.to_string())?;
            let msg = format!(
                "Updated to {} (was {}). Restarting…",
                update.version, update.current_version
            );
            app.restart();
            Ok(msg)
        }
        Ok(None) => Ok("You are on the latest version.".into()),
        Err(e) => Ok(format!(
            "Update check failed: {}. If this is your first install, publish a signed release on GitHub (RELEASE.md).",
            e
        )),
    }
}

#[tauri::command]
fn quit_app(app: tauri::AppHandle) {
    request_quit(&app);
}

fn attach_window_close_handlers(app: &tauri::AppHandle) {
    if let Some(main) = app.get_webview_window("main") {
        let handle = app.clone();
        main.on_window_event(move |event| {
            if let WindowEvent::CloseRequested { .. } = event {
                request_quit(&handle);
            }
        });
    }

    if let Some(widget) = app.get_webview_window("widget") {
        let w = widget.clone();
        widget.on_window_event(move |event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = w.hide();
            }
        });
    }
}

pub fn run() {
    let shutdown = Arc::new(AtomicBool::new(false));

    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(BackupPath(Mutex::new(None)))
        .manage(AppRuntime {
            shutdown: shutdown.clone(),
        })
        .invoke_handler(tauri::generate_handler![
            get_backup_path,
            set_backup_path,
            write_backup,
            write_live_file,
            read_live_file,
            write_monthly_backup,
            pick_backup_folder,
            show_native_notification,
            toggle_widget_window,
            sync_reminder_snapshot,
            enable_autostart,
            disable_autostart,
            is_autostart_enabled,
            check_for_updates,
            quit_app,
        ])
        .setup(move |app| {
            let saved = load_path(app.handle());
            if let Some(p) = saved {
                if let Ok(mut g) = app.state::<BackupPath>().0.lock() {
                    *g = Some(p);
                }
            }

            let show_i = MenuItem::with_id(app, "show", "Show L", true, None::<&str>)?;
            let capture_i =
                MenuItem::with_id(app, "capture", "Quick capture", true, None::<&str>)?;
            let widget_i = MenuItem::with_id(app, "widget", "Live widget", true, None::<&str>)?;
            let sep = PredefinedMenuItem::separator(app)?;
            let quit_i = MenuItem::with_id(app, "quit", "Quit L", true, None::<&str>)?;
            let menu = Menu::with_items(
                app,
                &[&show_i, &capture_i, &widget_i, &sep, &quit_i],
            )?;

            let mut tray_builder = TrayIconBuilder::new()
                .tooltip("L — Life OS")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.show();
                            let _ = w.set_focus();
                        }
                    }
                    "capture" => {
                        let _ = app.emit("quick-capture", ());
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.show();
                            let _ = w.set_focus();
                        }
                    }
                    "widget" => {
                        let _ = toggle_widget_window(app.clone());
                    }
                    "quit" => request_quit(app),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button,
                        button_state,
                        ..
                    } = event
                    {
                        if button == MouseButton::Left && button_state == MouseButtonState::Up {
                            let app = tray.app_handle();
                            if let Some(w) = app.get_webview_window("main") {
                                let _ = w.show();
                                let _ = w.set_focus();
                            }
                        }
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }

            let _tray = tray_builder.build(app)?;

            let shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::KeyL);
            app.global_shortcut().on_shortcut(shortcut, |app, _shortcut, event| {
                if event.state == ShortcutState::Pressed {
                    let _ = app.emit("quick-capture", ());
                    if let Some(w) = app.get_webview_window("main") {
                        let _ = w.show();
                        let _ = w.set_focus();
                    }
                }
            })?;

            attach_window_close_handlers(app.handle());

            let handle = app.handle().clone();
            let shutdown_thread = shutdown.clone();
            std::thread::spawn(move || reminder_scheduler::run(handle, shutdown_thread));

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app_handle, event| {
            if matches!(event, RunEvent::ExitRequested { .. } | RunEvent::Exit { .. }) {
                app_handle
                    .state::<AppRuntime>()
                    .shutdown
                    .store(true, Ordering::SeqCst);
                let _ = app_handle.global_shortcut().unregister_all();
            }
        });
}
