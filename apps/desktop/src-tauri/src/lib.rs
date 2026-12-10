#[tauri::command]
fn default_screenshot_directory() -> String {
    std::env::var("USERPROFILE")
        .map(|profile| {
            std::path::Path::new(&profile)
                .join("Documents")
                .join("Escape from Tarkov")
                .join("Screenshots")
                .to_string_lossy()
                .into_owned()
        })
        .unwrap_or_default()
}

#[tauri::command]
fn save_export_json(
    app: tauri::AppHandle,
    contents: String,
    suggested_name: String,
) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let Some(file) = app
        .dialog()
        .file()
        .add_filter("JSON", &["json"])
        .set_file_name(suggested_name)
        .blocking_save_file()
    else {
        return Ok(None);
    };
    let path = file.into_path().map_err(|error| error.to_string())?;
    std::fs::write(&path, contents).map_err(|error| error.to_string())?;
    Ok(Some(path.to_string_lossy().into_owned()))
}

#[tauri::command]
fn scan_tarkov_screenshots(
    folder: String,
    since_millis: u64,
) -> Result<Vec<serde_json::Value>, String> {
    let directory = std::path::Path::new(&folder);
    if !directory.is_dir() {
        return Err("스크린샷 폴더를 찾을 수 없습니다. 경로를 확인해 주세요.".to_string());
    }

    let mut screenshots = Vec::new();
    for entry in std::fs::read_dir(directory).map_err(|error| error.to_string())? {
        let entry = entry.map_err(|error| error.to_string())?;
        let path = entry.path();
        if !path.is_file()
            || !path
                .extension()
                .and_then(|extension| extension.to_str())
                .is_some_and(|extension| extension.eq_ignore_ascii_case("png"))
        {
            continue;
        }
        let modified = match entry.metadata().and_then(|metadata| metadata.modified()) {
            Ok(modified) => modified,
            Err(_) => continue,
        };
        let modified_millis = modified
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_millis() as u64;
        if modified_millis >= since_millis {
            if let Some(name) = path.file_name().and_then(|name| name.to_str()) {
                screenshots.push(serde_json::json!({ "name": name, "modifiedMillis": modified_millis }));
            }
        }
    }
    screenshots.sort_by_key(|screenshot| screenshot["modifiedMillis"].as_u64().unwrap_or_default());
    Ok(screenshots)
}

#[tauri::command]
fn read_screenshot_bytes(folder: String, name: String) -> Result<Vec<u8>, String> {
    if std::path::Path::new(&name).file_name().and_then(|value| value.to_str()) != Some(name.as_str()) {
        return Err("잘못된 스크린샷 파일명입니다.".to_string());
    }
    std::fs::read(std::path::Path::new(&folder).join(name)).map_err(|error| error.to_string())
}

#[tauri::command]
fn capture_cursor_region() -> Result<serde_json::Value, String> {
    #[cfg(windows)]
    { return capture_cursor_region_windows(); }
    #[cfg(not(windows))]
    { Err("아이템 자동 스캔은 Windows에서만 사용할 수 있습니다.".to_string()) }
}

fn encode_base64(input: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut output = String::with_capacity(input.len().div_ceil(3) * 4);
    for chunk in input.chunks(3) {
        let value = ((chunk[0] as u32) << 16) | ((chunk.get(1).copied().unwrap_or(0) as u32) << 8) | chunk.get(2).copied().unwrap_or(0) as u32;
        output.push(TABLE[((value >> 18) & 63) as usize] as char);
        output.push(TABLE[((value >> 12) & 63) as usize] as char);
        output.push(if chunk.len() > 1 { TABLE[((value >> 6) & 63) as usize] as char } else { '=' });
        output.push(if chunk.len() > 2 { TABLE[(value & 63) as usize] as char } else { '=' });
    }
    output
}

#[cfg(windows)]
fn capture_cursor_region_windows() -> Result<serde_json::Value, String> {
    use windows_sys::Win32::{
        Foundation::POINT,
        Graphics::Gdi::{BitBlt, CreateCompatibleBitmap, CreateCompatibleDC, DeleteDC, DeleteObject, GetDC, GetDIBits, ReleaseDC, SelectObject, BITMAPINFO, BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS, SRCCOPY},
        UI::WindowsAndMessaging::{GetCursorPos, GetSystemMetrics, SM_CXSCREEN, SM_CYSCREEN},
    };
    let mut cursor = POINT { x: 0, y: 0 };
    unsafe { if GetCursorPos(&mut cursor) == 0 { return Err("마우스 위치를 가져오지 못했습니다.".into()); } }
    let screen_w = unsafe { GetSystemMetrics(SM_CXSCREEN) };
    let screen_h = unsafe { GetSystemMetrics(SM_CYSCREEN) };
    if screen_w <= 0 || screen_h <= 0 { return Err("화면 크기를 확인할 수 없습니다.".into()); }
    let width = 1000.min(screen_w) as u32;
    let height = 600.min(screen_h) as u32;
    let left = (cursor.x - width as i32 / 2).clamp(0, screen_w - width as i32);
    let top = (cursor.y - height as i32 / 2).clamp(0, screen_h - height as i32);
    unsafe {
        let screen = GetDC(std::ptr::null_mut());
        if screen.is_null() { return Err("화면 캡처를 시작하지 못했습니다.".into()); }
        let memory = CreateCompatibleDC(screen);
        let bitmap = CreateCompatibleBitmap(screen, width as i32, height as i32);
        if memory.is_null() || bitmap.is_null() {
            if !memory.is_null() { DeleteDC(memory); }
            if !bitmap.is_null() { DeleteObject(bitmap); }
            ReleaseDC(std::ptr::null_mut(), screen);
            return Err("화면 캡처 버퍼를 만들지 못했습니다.".into());
        }
        let previous = SelectObject(memory, bitmap);
        let copied = BitBlt(memory, 0, 0, width as i32, height as i32, screen, left, top, SRCCOPY);
        let mut bytes = vec![0u8; width as usize * height as usize * 4];
        let mut info = BITMAPINFO { bmiHeader: BITMAPINFOHEADER { biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32, biWidth: width as i32, biHeight: -(height as i32), biPlanes: 1, biBitCount: 32, biCompression: BI_RGB, biSizeImage: bytes.len() as u32, biXPelsPerMeter: 0, biYPelsPerMeter: 0, biClrUsed: 0, biClrImportant: 0 }, bmiColors: [Default::default()] };
        SelectObject(memory, previous);
        let lines = if copied != 0 { GetDIBits(memory, bitmap, 0, height, bytes.as_mut_ptr().cast(), &mut info, DIB_RGB_COLORS) } else { 0 };
        DeleteObject(bitmap);
        DeleteDC(memory);
        ReleaseDC(std::ptr::null_mut(), screen);
        if lines == 0 { return Err("화면 이미지를 읽지 못했습니다.".into()); }
        Ok(serde_json::json!({ "width": width, "height": height, "pixelsBase64": encode_base64(&bytes) }))
    }
}

static ITEM_SCANNER_WINDOW_LOCK: std::sync::Mutex<()> = std::sync::Mutex::new(());

#[tauri::command]
async fn open_item_scanner_window(app: tauri::AppHandle) -> Result<(), String> {
    let _guard = ITEM_SCANNER_WINDOW_LOCK.lock().map_err(|error| error.to_string())?;
    use tauri::{webview::WebviewWindowBuilder, Manager, WebviewUrl};
    if let Some(window) = app.get_webview_window("item-scanner") {
        println!("[item-scanner] existing window found; showing it");
        window.show().map_err(|error| error.to_string())?;
        window.set_focus().map_err(|error| error.to_string())?;
        #[cfg(debug_assertions)]
        {
            let devtools_window = window.clone();
            window.run_on_main_thread(move || devtools_window.open_devtools()).map_err(|error| error.to_string())?;
        }
        return Ok(());
    }
    println!("[item-scanner] creating a new webview window");
    let window = WebviewWindowBuilder::new(&app, "item-scanner", WebviewUrl::App("index.html?item-scanner".into()))
        .title("FIELDNOTE · 아이템 스캐너").inner_size(340.0, 190.0).min_inner_size(300.0, 150.0).always_on_top(!cfg!(debug_assertions)).resizable(true)
        .devtools(cfg!(debug_assertions))
        .on_page_load(|_window, payload| {
            if matches!(payload.event(), tauri::webview::PageLoadEvent::Finished) {
                #[cfg(debug_assertions)]
                _window.open_devtools();
            }
        })
        .build().map_err(|error| error.to_string())?;
    let _ = window;
    Ok(())
}

#[tauri::command]
async fn close_item_scanner_window(app: tauri::AppHandle) -> Result<(), String> {
    use tauri::Manager;
    let _guard = ITEM_SCANNER_WINDOW_LOCK.lock().map_err(|error| error.to_string())?;
    println!("[item-scanner] close command received");
    if let Some(window) = app.get_webview_window("item-scanner") {
        println!("[item-scanner] destroying existing window");
        window.destroy().map_err(|error| error.to_string())?;
    } else {
        println!("[item-scanner] no existing window to destroy");
    }
    Ok(())
}

#[tauri::command]
fn open_item_scanner_devtools(app: tauri::AppHandle) -> Result<bool, String> {
    use tauri::Manager;
    let _window = app.get_webview_window("item-scanner").ok_or_else(|| "아이템 스캐너 창이 열려 있지 않습니다.".to_string())?;
    #[cfg(debug_assertions)]
    {
        _window.set_always_on_top(false).map_err(|error| error.to_string())?;
        _window.show().map_err(|error| error.to_string())?;
        _window.set_focus().map_err(|error| error.to_string())?;
        _window.open_devtools();
        Ok(_window.is_devtools_open())
    }
    #[cfg(not(debug_assertions))]
    {
        Err("DevTools는 디버그 빌드에서만 열 수 있습니다.".to_string())
    }
}

#[cfg(windows)]
mod screenshot_keyboard_hook {
    use std::sync::{
        mpsc::{sync_channel, SyncSender},
        Mutex, OnceLock,
    };
    use tauri::{AppHandle, Emitter};
    use windows_sys::Win32::{
        Foundation::{LPARAM, LRESULT, WPARAM},
        System::LibraryLoader::GetModuleHandleW,
        UI::{
            Input::KeyboardAndMouse::{
                GetAsyncKeyState, VK_CONTROL, VK_LCONTROL, VK_LMENU, VK_LSHIFT, VK_LWIN, VK_MENU,
                VK_RCONTROL, VK_RMENU, VK_RSHIFT, VK_RWIN, VK_SHIFT,
            },
            WindowsAndMessaging::{
                CallNextHookEx, DispatchMessageW, GetMessageW, SetWindowsHookExW, TranslateMessage,
                UnhookWindowsHookEx, KBDLLHOOKSTRUCT, MSG, WH_KEYBOARD_LL, WM_KEYDOWN, WM_KEYUP,
                WM_SYSKEYDOWN, WM_SYSKEYUP,
            },
        },
    };

    #[derive(Clone, Copy)]
    struct Shortcut {
        key: u32,
        ctrl: bool,
        alt: bool,
        shift: bool,
        win: bool,
    }

    static SHORTCUT: OnceLock<Mutex<Option<Shortcut>>> = OnceLock::new();
    static EVENT_SENDER: OnceLock<SyncSender<()>> = OnceLock::new();
    static KEY_IS_DOWN: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

    fn virtual_key(name: &str) -> Option<u32> {
        let upper = name.to_ascii_uppercase();
        if let Some(letter) = upper.strip_prefix("KEY").filter(|value| value.len() == 1) {
            return letter
                .as_bytes()
                .first()
                .filter(|byte| byte.is_ascii_uppercase())
                .map(|byte| *byte as u32);
        }
        if let Some(digit) = upper.strip_prefix("DIGIT").filter(|value| value.len() == 1) {
            return digit.parse::<u32>().ok().map(|value| 0x30 + value);
        }
        if upper.len() == 1 {
            let byte = upper.as_bytes()[0];
            if byte.is_ascii_uppercase() {
                return Some(byte as u32);
            }
            if byte.is_ascii_digit() {
                return Some(byte as u32);
            }
        }
        if let Some(function) = upper
            .strip_prefix('F')
            .and_then(|value| value.parse::<u32>().ok())
            .filter(|value| (1..=24).contains(value))
        {
            return Some(0x70 + function - 1);
        }
        match upper.as_str() {
            "PRINTSCREEN" => Some(0x2C),
            "SPACE" => Some(0x20),
            "INSERT" => Some(0x2D),
            "DELETE" => Some(0x2E),
            "HOME" => Some(0x24),
            "END" => Some(0x23),
            "PAGEUP" => Some(0x21),
            "PAGEDOWN" => Some(0x22),
            "ARROWUP" => Some(0x26),
            "ARROWDOWN" => Some(0x28),
            "ARROWLEFT" => Some(0x25),
            "ARROWRIGHT" => Some(0x27),
            "BACKQUOTE" | "`" => Some(0xC0),
            "BACKSLASH" | "\\" => Some(0xDC),
            "BRACKETLEFT" | "[" => Some(0xDB),
            "BRACKETRIGHT" | "]" => Some(0xDD),
            "COMMA" | "," => Some(0xBC),
            "EQUAL" | "=" => Some(0xBB),
            "MINUS" | "-" => Some(0xBD),
            "PERIOD" | "." => Some(0xBE),
            "QUOTE" | "'" => Some(0xDE),
            "SEMICOLON" | ";" => Some(0xBA),
            "SLASH" | "/" => Some(0xBF),
            "BACKSPACE" => Some(0x08),
            "CAPSLOCK" => Some(0x14),
            "ENTER" | "NUMPADENTER" => Some(0x0D),
            "TAB" => Some(0x09),
            "SCROLLLOCK" => Some(0x91),
            "NUMLOCK" => Some(0x90),
            "NUMPADADD" => Some(0x6B),
            "NUMPADDECIMAL" => Some(0x6E),
            "NUMPADDIVIDE" => Some(0x6F),
            "NUMPADEQUAL" => Some(0xBB),
            "NUMPADMULTIPLY" => Some(0x6A),
            "NUMPADSUBTRACT" => Some(0x6D),
            _ if upper.starts_with("NUMPAD") && upper.len() == 7 => upper
                .strip_prefix("NUMPAD")?
                .parse::<u32>()
                .ok()
                .filter(|value| *value <= 9)
                .map(|value| 0x60 + value),
            _ => None,
        }
    }

    fn parse_shortcut(value: &str) -> Result<Option<Shortcut>, String> {
        if value.trim().is_empty() {
            return Ok(None);
        }
        let mut shortcut = Shortcut {
            key: 0,
            ctrl: false,
            alt: false,
            shift: false,
            win: false,
        };
        let mut found_key = false;
        for token in value.split('+').map(str::trim) {
            match token.to_ascii_lowercase().as_str() {
                "ctrl" | "control" => shortcut.ctrl = true,
                "alt" => shortcut.alt = true,
                "shift" => shortcut.shift = true,
                "super" | "win" | "meta" => shortcut.win = true,
                _ if !found_key => {
                    shortcut.key = virtual_key(token)
                        .ok_or_else(|| format!("지원하지 않는 키입니다: {token}"))?;
                    found_key = true;
                }
                _ => return Err("단축키에는 기본 키를 하나만 지정할 수 있습니다.".into()),
            }
        }
        if !found_key {
            return Err("단축키에 기본 키를 지정해 주세요.".into());
        }
        Ok(Some(shortcut))
    }

    fn is_pressed(key: i32) -> bool {
        unsafe { GetAsyncKeyState(key) < 0 }
    }
    fn current_modifiers() -> (bool, bool, bool, bool) {
        (
            is_pressed(VK_CONTROL as i32)
                || is_pressed(VK_LCONTROL as i32)
                || is_pressed(VK_RCONTROL as i32),
            is_pressed(VK_MENU as i32)
                || is_pressed(VK_LMENU as i32)
                || is_pressed(VK_RMENU as i32),
            is_pressed(VK_SHIFT as i32)
                || is_pressed(VK_LSHIFT as i32)
                || is_pressed(VK_RSHIFT as i32),
            is_pressed(VK_LWIN as i32) || is_pressed(VK_RWIN as i32),
        )
    }

    unsafe extern "system" fn keyboard_hook(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
        if code >= 0 {
            let message = wparam as u32;
            let key = (*(lparam as *const KBDLLHOOKSTRUCT)).vkCode;
            let is_down = message == WM_KEYDOWN || message == WM_SYSKEYDOWN;
            let is_up = message == WM_KEYUP || message == WM_SYSKEYUP;
            if is_up {
                if SHORTCUT
                    .get()
                    .and_then(|value| value.lock().ok())
                    .and_then(|value| *value)
                    .is_some_and(|shortcut| shortcut.key == key)
                {
                    KEY_IS_DOWN.store(false, std::sync::atomic::Ordering::Release);
                }
            } else if is_down {
                let shortcut = SHORTCUT
                    .get()
                    .and_then(|value| value.lock().ok())
                    .and_then(|value| *value);
                if let Some(shortcut) = shortcut {
                    if shortcut.key == key {
                        let (ctrl, alt, shift, win) = current_modifiers();
                        if ctrl == shortcut.ctrl
                            && alt == shortcut.alt
                            && shift == shortcut.shift
                            && win == shortcut.win
                            && !KEY_IS_DOWN.swap(true, std::sync::atomic::Ordering::AcqRel)
                        {
                            if let Some(sender) = EVENT_SENDER.get() {
                                let _ = sender.try_send(());
                            }
                        }
                    }
                }
            }
        }
        CallNextHookEx(std::ptr::null_mut(), code, wparam, lparam)
    }

    pub fn configure(value: String) -> Result<(), String> {
        let shortcut = parse_shortcut(&value)?;
        *SHORTCUT
            .get_or_init(|| Mutex::new(None))
            .lock()
            .map_err(|error| error.to_string())? = shortcut;
        KEY_IS_DOWN.store(false, std::sync::atomic::Ordering::Release);
        Ok(())
    }

    pub fn start(app: AppHandle) {
        let (sender, receiver) = sync_channel::<()>(8);
        let _ = EVENT_SENDER.set(sender);
        std::thread::spawn(move || {
            while receiver.recv().is_ok() {
                let _ = app.emit("screenshot-shortcut-pressed", ());
            }
        });
        std::thread::spawn(|| unsafe {
            let module = GetModuleHandleW(std::ptr::null());
            let hook = SetWindowsHookExW(WH_KEYBOARD_LL, Some(keyboard_hook), module, 0);
            if hook.is_null() {
                return;
            }
            let mut message = MSG::default();
            while GetMessageW(&mut message, std::ptr::null_mut(), 0, 0) > 0 {
                TranslateMessage(&message);
                DispatchMessageW(&message);
            }
            UnhookWindowsHookEx(hook);
        });
    }
}

#[tauri::command]
fn configure_screenshot_shortcut(shortcut: String) -> Result<(), String> {
    #[cfg(windows)]
    return screenshot_keyboard_hook::configure(shortcut);
    #[cfg(not(windows))]
    {
        let _ = shortcut;
        Ok(())
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let migrations = vec![
        tauri_plugin_sql::Migration {
            version: 1,
            description: "initial_schema",
            sql: include_str!("migrations/001_initial_schema.sql"),
            kind: tauri_plugin_sql::MigrationKind::Up,
        },
        tauri_plugin_sql::Migration {
            version: 2,
            description: "profile_skills_and_weapon_mastery",
            sql: include_str!("migrations/002_profile_skills.sql"),
            kind: tauri_plugin_sql::MigrationKind::Up,
        },
        tauri_plugin_sql::Migration {
            version: 3,
            description: "profile_experience",
            sql: include_str!("migrations/003_profile_experience.sql"),
            kind: tauri_plugin_sql::MigrationKind::Up,
        },
    ];

    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            default_screenshot_directory,
            save_export_json,
            scan_tarkov_screenshots,
            read_screenshot_bytes,
            capture_cursor_region,
            open_item_scanner_window,
            close_item_scanner_window,
            open_item_scanner_devtools,
            configure_screenshot_shortcut
        ])
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:tarkov_companion.db", migrations)
                .build(),
        )
        .setup(|app| {
            #[cfg(windows)]
            screenshot_keyboard_hook::start(app.handle().clone());
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("failed to run Tarkov Companion");
}
