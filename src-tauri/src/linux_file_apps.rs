use gtk::{gio, prelude::*};
use std::path::Path;

fn content_type(path: &Path) -> Result<String, String> {
    if !path.is_absolute() || !path.is_file() {
        return Err("An existing absolute file path is required".into());
    }
    Ok(gio::content_type_guess(Some(path), &[]).0.to_string())
}

pub fn list(path: &Path) -> Result<serde_json::Value, String> {
    let mime = content_type(path)?;
    let default = gio::AppInfo::default_for_type(&mime, false).and_then(|app| app.id());
    let mut apps = Vec::new();
    for app in gio::AppInfo::all_for_type(&mime) {
        if let Some(id) = app.id() {
            apps.push(serde_json::json!({
                "name": app.display_name().as_str(),
                "path": id.as_str(),
                "isDefault": default.as_ref() == Some(&id)
            }));
        }
    }
    apps.sort_by_key(|app| app["isDefault"] != true);
    Ok(serde_json::Value::Array(apps))
}

pub fn open(window: tauri::WebviewWindow, path: String, id: String) -> Result<(), String> {
    let mime = content_type(Path::new(&path))?;
    let file = gio::File::for_path(path);
    if !id.is_empty() {
        let app = gio::AppInfo::all_for_type(&mime)
            .into_iter()
            .find(|app| app.id().as_deref() == Some(id.as_str()))
            .ok_or("This application is no longer registered for this file type")?;
        return app
            .launch(&[file], None::<&gio::AppLaunchContext>)
            .map_err(|e| e.to_string());
    }
    let (tx, rx) = std::sync::mpsc::channel();
    let owner = window.clone();
    window
        .run_on_main_thread(move || {
            let parent = owner.gtk_window().ok();
            let dialog =
                gtk::AppChooserDialog::new(parent.as_ref(), gtk::DialogFlags::MODAL, &file);
            let result = if dialog.run() == gtk::ResponseType::Ok {
                dialog.app_info().map_or(Ok(()), |app| {
                    app.launch(&[file], None::<&gio::AppLaunchContext>)
                        .map_err(|e| e.to_string())
                })
            } else {
                Ok(())
            };
            dialog.close();
            let _ = tx.send(result);
        })
        .map_err(|e| e.to_string())?;
    rx.recv().map_err(|e| e.to_string())?
}
