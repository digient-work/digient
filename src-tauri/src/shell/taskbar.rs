use tauri::{utils::platform::WINDOWS_APP_ICON_RESOURCE_ID, Manager, WebviewWindow};
use windows::{
    core::PCWSTR,
    Win32::{
        Foundation::{HWND, LPARAM, LRESULT, PROPERTYKEY, WPARAM},
        Storage::EnhancedStorage::{
            PKEY_AppUserModel_ID, PKEY_AppUserModel_RelaunchCommand,
            PKEY_AppUserModel_RelaunchDisplayNameResource, PKEY_AppUserModel_RelaunchIconResource,
        },
        System::{
            Com::StructuredStorage::{PropVariantChangeType, PROPVARIANT, PVCHF_DEFAULT},
            LibraryLoader::GetModuleHandleW,
            Variant::VT_LPWSTR,
        },
        UI::{
            Shell::{
                DefSubclassProc,
                PropertiesSystem::{IPropertyStore, SHGetPropertyStoreForWindow},
                RemoveWindowSubclass, SetWindowSubclass,
            },
            WindowsAndMessaging::{
                LoadIconW, SendMessageW, HICON, ICON_BIG, WM_DESTROY, WM_SETICON,
            },
        },
    },
};

pub fn set_window_icon(window: &WebviewWindow) {
    // Recovery and remote windows may be created from worker threads.
    let target = window.clone();
    if let Err(error) = window.run_on_main_thread(move || {
        if let Err(error) = configure(&target) {
            crate::logging::desktop_log(target.app_handle(), &format!("taskbar icon: {error}"));
        }
    }) {
        crate::logging::desktop_log(window.app_handle(), &format!("taskbar icon: {error}"));
    }
}

fn configure(window: &WebviewWindow) -> Result<(), Box<dyn std::error::Error>> {
    let hwnd = window.hwnd()?;
    let module = unsafe { GetModuleHandleW(None)? };
    set_big_icon(hwnd, app_icon(module.into())?);
    let exe = std::env::current_exe()?;
    let config = window.app_handle().config();
    let name = config.product_name.as_deref().unwrap_or("Digient Desktop");
    set_group(
        hwnd,
        &config.identifier,
        name,
        exe.to_str().ok_or("invalid executable path")?,
    )?;
    Ok(())
}

// Explorer can show a generic document for the installer's shortcut group
// even if WM_GETICON returns the correct artwork. Give all live windows one
// stable group with its own launch metadata, independent of the install ID.
const KEYS: [PROPERTYKEY; 4] = [
    PKEY_AppUserModel_RelaunchCommand,
    PKEY_AppUserModel_RelaunchIconResource,
    PKEY_AppUserModel_RelaunchDisplayNameResource,
    PKEY_AppUserModel_ID, // publish the ID last, once all launch data is present
];

fn set_group(hwnd: HWND, id: &str, name: &str, exe: &str) -> windows::core::Result<()> {
    let values = [
        format!("\"{exe}\""),
        format!("{exe},-{WINDOWS_APP_ICON_RESOURCE_ID}"),
        name.to_owned(),
        format!("{id}.Window"),
    ];
    // SAFETY: runs on the window thread. SetValue copies each string.
    unsafe {
        let store: IPropertyStore = SHGetPropertyStoreForWindow(hwnd)?;
        SetWindowSubclass(hwnd, Some(cleanup_group), 1, 0).ok()?;
        for (key, text) in KEYS.iter().zip(values) {
            let mut value = PROPVARIANT::default();
            PropVariantChangeType(
                &mut value,
                &PROPVARIANT::from(text.as_str()),
                PVCHF_DEFAULT,
                VT_LPWSTR,
            )?;
            store.SetValue(key, &value)?;
        }
    }
    Ok(())
}

unsafe extern "system" fn cleanup_group(
    hwnd: HWND,
    msg: u32,
    w: WPARAM,
    l: LPARAM,
    id: usize,
    _: usize,
) -> LRESULT {
    if msg == WM_DESTROY {
        let _ = RemoveWindowSubclass(hwnd, Some(cleanup_group), id);
        if let Ok(store) = SHGetPropertyStoreForWindow::<IPropertyStore>(hwnd) {
            for key in KEYS.iter().rev() {
                let _ = store.SetValue(key, &PROPVARIANT::default());
            }
        }
    }
    DefSubclassProc(hwnd, msg, w, l)
}

fn app_icon(module: windows::Win32::Foundation::HINSTANCE) -> windows::core::Result<HICON> {
    // SAFETY: LoadIconW takes a numeric resource ID (MAKEINTRESOURCE)
    // and returns a shared HICON valid for the lifetime of the module.
    // Neither that handle nor the previous icon owned by the toolkit is ours to free.
    unsafe {
        let id = PCWSTR(WINDOWS_APP_ICON_RESOURCE_ID as usize as *const u16);
        LoadIconW(Some(module), id)
    }
}

// Tauri's window icon goes through Tao's ICON_SMALL. Set the separate
// ICON_BIG slot used by the taskbar and Alt+Tab on every new HWND.
fn set_big_icon(hwnd: HWND, icon: HICON) {
    // SAFETY: The shared icon outlives the window.
    unsafe {
        SendMessageW(
            hwnd,
            WM_SETICON,
            Some(WPARAM(ICON_BIG as usize)),
            Some(LPARAM(icon.0 as isize)),
        );
    }
}

#[test]
fn taskbar_icon_is_available_on_new_windows() {
    use windows::core::{w, HSTRING};
    use windows::Win32::System::LibraryLoader::{LoadLibraryExW, LOAD_LIBRARY_AS_DATAFILE};
    use windows::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, DestroyIcon, DestroyWindow, LoadImageW, IMAGE_ICON, LR_DEFAULTSIZE,
        LR_LOADFROMFILE, WM_GETICON, WS_POPUP,
    };

    // SAFETY: A hidden system control owned and destroyed by this test thread.
    unsafe {
        // cargo test --lib has no PE icon resources. Optionally exercise an
        // installed release as a data file, without launching the application.
        let module = std::env::var_os("DIGIENT_TEST_WINDOWS_EXE").map(|path| {
            LoadLibraryExW(
                &HSTRING::from(path.as_os_str()),
                None,
                LOAD_LIBRARY_AS_DATAFILE,
            )
            .unwrap()
        });
        let expected = if let Some(module) = module {
            app_icon(module.into()).unwrap()
        } else {
            HICON(
                LoadImageW(
                    None,
                    w!("icons\\icon.ico"),
                    IMAGE_ICON,
                    0,
                    0,
                    LR_LOADFROMFILE | LR_DEFAULTSIZE,
                )
                .unwrap()
                .0,
            )
        };
        let hwnd = CreateWindowExW(
            Default::default(),
            w!("STATIC"),
            w!(""),
            WS_POPUP,
            0,
            0,
            1,
            1,
            None,
            None,
            None,
            None,
        )
        .unwrap();
        set_big_icon(hwnd, expected);
        let path = r"C:\Program Files\Digient Desktop\digient-desktop.exe";
        set_group(hwnd, "work.digient.digient-works", "Digient Desktop", path).unwrap();
        let store: IPropertyStore = SHGetPropertyStoreForWindow(hwnd).unwrap();
        for (key, text) in KEYS.iter().zip([
            format!("\"{path}\""),
            format!("{path},-32512"),
            "Digient Desktop".to_string(),
            "work.digient.digient-works.Window".to_string(),
        ]) {
            let value = store.GetValue(key).unwrap();
            assert_eq!(value.Anonymous.Anonymous.vt, VT_LPWSTR);
            assert_eq!(value.to_string(), text);
        }
        let icon = SendMessageW(hwnd, WM_GETICON, Some(WPARAM(ICON_BIG as usize)), None);
        DestroyWindow(hwnd).unwrap();
        if let Some(module) = module {
            windows::Win32::Foundation::FreeLibrary(module).unwrap();
        } else {
            DestroyIcon(expected).unwrap();
        }
        assert_eq!(icon.0, expected.0 as isize);
    }
}
