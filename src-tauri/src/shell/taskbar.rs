use tauri::{utils::platform::WINDOWS_APP_ICON_RESOURCE_ID, Manager, WebviewWindow};
use windows::{
    core::PCWSTR,
    Win32::{
        Foundation::{HWND, LPARAM, WPARAM},
        System::LibraryLoader::GetModuleHandleW,
        UI::WindowsAndMessaging::{LoadIconW, SendMessageW, HICON, ICON_BIG, WM_SETICON},
    },
};

pub fn set_window_icon(window: &WebviewWindow) {
    let result = window.hwnd().map_err(|e| e.to_string()).and_then(|hwnd| {
        let module = unsafe { GetModuleHandleW(None) }.map_err(|e| e.to_string())?;
        let icon = app_icon(module.into()).map_err(|e| e.to_string())?;
        set_big_icon(hwnd, icon);
        Ok(())
    });
    if let Err(error) = result {
        crate::logging::desktop_log(window.app_handle(), &format!("taskbar icon: {error}"));
    }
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
