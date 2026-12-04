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
fn scan_tarkov_screenshots(folder: String, since_millis: u64) -> Result<Vec<serde_json::Value>, String> {
    let directory = std::path::Path::new(&folder);
    if !directory.is_dir() {
        return Err("스크린샷 폴더를 찾을 수 없습니다. 경로를 확인해 주세요.".to_string());
    }

    let mut screenshots = Vec::new();
    for entry in std::fs::read_dir(directory).map_err(|error| error.to_string())? {
        let entry = entry.map_err(|error| error.to_string())?;
        let path = entry.path();
        if !path.is_file()
            || !path.extension().and_then(|extension| extension.to_str()).is_some_and(|extension| extension.eq_ignore_ascii_case("png"))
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
        .invoke_handler(tauri::generate_handler![default_screenshot_directory, scan_tarkov_screenshots])
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_opener::init())
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:tarkov_companion.db", migrations)
                .build(),
        )
        .run(tauri::generate_context!())
        .expect("failed to run Tarkov Companion");
}
