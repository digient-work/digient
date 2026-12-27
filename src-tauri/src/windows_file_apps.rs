// Resolve the handler again on invocation. A WebView-supplied identifier is
// never treated as an executable path or a command line.
use std::path::Path;
use windows::{
    core::{HSTRING, PWSTR},
    Win32::{
        Foundation::{ERROR_CANCELLED, HWND},
        System::Com::{
            CoInitializeEx, CoTaskMemFree, CoUninitialize, IDataObject, COINIT_APARTMENTTHREADED,
        },
        UI::Shell::{
            AssocQueryStringW, BHID_DataObject, IAssocHandler, IShellItem, SHAssocEnumHandlers,
            SHCreateItemFromParsingName, SHOpenWithDialog, ASSOCF_NONE, ASSOCSTR_FRIENDLYAPPNAME,
            ASSOC_FILTER_RECOMMENDED, OAIF_EXEC, OPENASINFO,
        },
    },
};

struct Apartment;
impl Drop for Apartment {
    fn drop(&mut self) {
        unsafe { CoUninitialize() }
    }
}

fn initialize(path: &Path) -> Result<Apartment, String> {
    if !path.is_absolute() || !path.is_file() {
        return Err("An existing absolute file path is required".into());
    }
    unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED) }
        .ok()
        .map_err(|e| e.to_string())?;
    Ok(Apartment)
}

// The Shell allocates GetName and GetUIName results with the COM allocator.
fn take_name(value: windows::core::Result<PWSTR>) -> Option<String> {
    let ptr = value.ok()?;
    if ptr.is_null() {
        return None;
    }
    unsafe {
        let name = ptr.to_string().ok();
        CoTaskMemFree(Some(ptr.0.cast()));
        name.filter(|s| !s.trim().is_empty())
    }
}

fn handlers(path: &Path) -> Result<Vec<(String, IAssocHandler)>, String> {
    let mut apps = Vec::new();
    let Some(ext) = path.extension().and_then(|s| s.to_str()) else {
        return Ok(apps);
    };
    let suffix = HSTRING::from(format!(".{ext}"));
    unsafe {
        let enumerator =
            SHAssocEnumHandlers(&suffix, ASSOC_FILTER_RECOMMENDED).map_err(|e| e.to_string())?;
        loop {
            let mut next = [None];
            enumerator
                .Next(&mut next, None)
                .map_err(|e| e.to_string())?;
            let Some(handler) = next[0].take() else { break };
            if let Some(id) = take_name(handler.GetName()) {
                apps.push((id, handler));
            }
        }
    }
    Ok(apps)
}

pub fn list(path: &Path) -> Result<serde_json::Value, String> {
    let _com = initialize(path)?;
    let mut default = String::new();
    if let Some(ext) = path.extension().and_then(|s| s.to_str()) {
        let mut buffer = [0u16; 512];
        let mut size = buffer.len() as u32;
        let status = unsafe {
            AssocQueryStringW(
                ASSOCF_NONE,
                ASSOCSTR_FRIENDLYAPPNAME,
                &HSTRING::from(format!(".{ext}")),
                None,
                Some(PWSTR(buffer.as_mut_ptr())),
                &mut size,
            )
        };
        if status.is_ok() && size > 0 && size as usize <= buffer.len() {
            default = String::from_utf16_lossy(&buffer[..size as usize - 1]);
        }
    }
    let mut apps = Vec::new();
    for (id, handler) in handlers(path)? {
        if let Some(name) = take_name(unsafe { handler.GetUIName() }) {
            let preferred = name.eq_ignore_ascii_case(&default);
            // Some registrations expose the entire executable path as the UI name.
            let name = Path::new(&name)
                .file_name()
                .and_then(|s| s.to_str())
                .unwrap_or(&name)
                .to_owned();
            apps.push((!preferred, name, id));
        }
    }
    apps.sort();
    apps.dedup_by(|a, b| a.1.eq_ignore_ascii_case(&b.1));
    Ok(serde_json::Value::Array(apps.into_iter().map(|(other, name, id)| {
        serde_json::json!({"name": name, "path": id, "isDefault": !other})
    }).collect()))
}

pub fn open(path: &Path, app: &str, parent: isize) -> Result<(), String> {
    let _com = initialize(path)?;
    let file = HSTRING::from(super::explorer_compatible_path(path).as_os_str());
    if app.is_empty() {
        let options = OPENASINFO {
            pcszFile: windows::core::PCWSTR(file.as_ptr()),
            pcszClass: windows::core::PCWSTR::null(),
            oaifInFlags: OAIF_EXEC,
        };
        return match unsafe { SHOpenWithDialog(Some(HWND(parent as _)), &options) } {
            Err(e) if e.code() == ERROR_CANCELLED.to_hresult() => Ok(()),
            result => result.map_err(|e| e.to_string()),
        };
    }
    let (_, handler) = handlers(path)?
        .into_iter()
        .find(|(id, _)| id == app)
        .ok_or("This application is no longer registered for this file type")?;
    unsafe {
        let item: IShellItem =
            SHCreateItemFromParsingName(&file, None).map_err(|e| e.to_string())?;
        let data: IDataObject = item
            .BindToHandler(None, &BHID_DataObject)
            .map_err(|e| e.to_string())?;
        handler.Invoke(&data).map_err(|e| e.to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_registered_handlers_can_be_invoked() {
        let path = std::env::temp_dir().join(format!("pi-file-apps-{}.txt", std::process::id()));
        std::fs::write(&path, b"test").unwrap();
        let apps = list(&path).unwrap();
        assert!(apps
            .as_array()
            .unwrap()
            .iter()
            .all(|app| app["name"].is_string() && app["path"].is_string()));
        assert!(open(&path, "not-a-registered-handler", 0).is_err());
        std::fs::remove_file(path).unwrap();
        assert!(list(Path::new("relative.txt")).is_err());
    }
}
