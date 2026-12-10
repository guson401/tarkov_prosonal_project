import Database from "@tauri-apps/plugin-sql";
import { isTauri } from "@tauri-apps/api/core";

const LEGACY_KEY = "fieldnote.storyChapterEdits";
const DATABASE_URL = "sqlite:tarkov_companion.db";
let databasePromise: Promise<Database> | null = null;

function getDatabase() {
  databasePromise ??= Database.load(DATABASE_URL);
  return databasePromise;
}

function parseEdits(value: string | null): Record<string, unknown> {
  if (!value) return {};
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

function removeLegacyCopy() {
  try { localStorage.removeItem(LEGACY_KEY); } catch { /* The SQLite copy remains authoritative. */ }
}

export async function loadStoryChapterEdits(): Promise<Record<string, unknown>> {
  if (!isTauri()) return parseEdits(localStorage.getItem(LEGACY_KEY));

  const db = await getDatabase();
  await db.execute("CREATE TABLE IF NOT EXISTS app_settings (setting_key TEXT PRIMARY KEY NOT NULL, setting_value TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
  const rows = await db.select<{ setting_value: string }[]>("SELECT setting_value FROM app_settings WHERE setting_key = ?", [LEGACY_KEY]);
  if (rows.length) {
    removeLegacyCopy();
    return parseEdits(rows[0].setting_value);
  }

  const legacy = localStorage.getItem(LEGACY_KEY);
  const edits = parseEdits(legacy);
  if (legacy !== null) {
    await db.execute("INSERT INTO app_settings (setting_key, setting_value) VALUES (?, ?) ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = datetime('now')", [LEGACY_KEY, JSON.stringify(edits)]);
    removeLegacyCopy();
  }
  return edits;
}

export async function saveStoryChapterEdits(edits: Record<string, unknown>): Promise<void> {
  const serialized = JSON.stringify(edits);
  if (!isTauri()) {
    localStorage.setItem(LEGACY_KEY, serialized);
    return;
  }

  const db = await getDatabase();
  await db.execute("CREATE TABLE IF NOT EXISTS app_settings (setting_key TEXT PRIMARY KEY NOT NULL, setting_value TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
  await db.execute("INSERT INTO app_settings (setting_key, setting_value) VALUES (?, ?) ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = datetime('now')", [LEGACY_KEY, serialized]);
  removeLegacyCopy();
}
