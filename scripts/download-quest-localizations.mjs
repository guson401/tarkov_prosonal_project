import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const api = "https://json.tarkov.dev";
const readApi = async (url) => {
  const response = await fetch(url, { headers: { "user-agent": "TarkovCompanion/0.10" } });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}: ${url}`);
  return response.json();
};
const normalizeTitle = (value) => value.normalize("NFKD").toLocaleLowerCase().replace(/[^a-z0-9]/g, "");
const modes = {};

for (const mode of ["regular", "pve"]) {
  const [tasksResponse, englishResponse, koreanResponse] = await Promise.all([
    readApi(`${api}/${mode}/tasks`),
    readApi(`${api}/${mode}/tasks_en`),
    readApi(`${api}/${mode}/tasks_ko`),
  ]);
  const tasks = tasksResponse.data?.tasks ?? {};
  const english = englishResponse.data ?? {};
  const korean = koreanResponse.data ?? {};
  modes[mode] = Object.values(tasks).map((task) => {
    const titleEn = english[task.name] ?? "";
    return {
      id: task.id,
      normalizedTitle: normalizeTitle(titleEn),
      titleEn,
      titleKo: korean[task.name] ?? "",
      objectives: (task.objectives ?? []).map((objective) => ({
        en: english[objective.description] ?? "",
        ko: korean[objective.description] ?? "",
      })),
    };
  }).filter((task) => task.titleEn);
  console.log(`${mode}: saved ${modes[mode].length} localized task records`);
}

const destination = path.join(root, "resources/quests/tarkovdev-localizations.json");
await mkdir(path.dirname(destination), { recursive: true });
await writeFile(destination, `${JSON.stringify({ source: api, fetchedAt: new Date().toISOString(), modes }, null, 2)}\n`, "utf8");
console.log(`Saved Tarkov.dev quest localizations to ${destination}`);
