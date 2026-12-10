import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (file) => readFile(path.join(root, file), "utf8").then(JSON.parse);
const [mapPayload, catalog, questPayload, localizationPayload, pvpPayload, pvePayload] = await Promise.all([
  readJson("resources/maps/regular.json"),
  readJson("resources/maps/catalog.json"),
  readJson("resources/quests/quests.en.json"),
  readJson("resources/quests/tarkovdev-localizations.json"),
  readJson("resources/quests/tasks.pvp.json"),
  readJson("resources/quests/tasks.pve.json"),
]);

const normalize = (value) => String(value ?? "").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "");
const mapIdToName = new Map(Object.values(mapPayload.data?.maps ?? mapPayload.maps ?? mapPayload).map((map) => [map.id, map.normalizedName]));
const supportedMaps = new Set(catalog.map((entry) => entry.normalizedName));
const questsByTitle = new Map(questPayload.quests.map((quest) => [normalize(quest.title), quest]));
const localizationsByMode = Object.fromEntries(Object.entries(localizationPayload.modes).map(([mode, rows]) => [mode, new Map(rows.map((row) => [row.id, row]))]));
const rowsByKey = new Map();
const ordinalsByObjective = new Map();
const unlinked = new Set();

for (const [mode, payload] of [["regular", pvpPayload], ["pve", pvePayload]]) {
  const tasks = payload.data?.tasks ?? {};
  const localizations = localizationsByMode[mode];
  for (const task of Object.values(tasks)) {
    const localizedTask = localizations.get(task.id);
    const wikiTitle = decodeURIComponent((task.wikiLink ?? "").split("/").pop() ?? "").replace(/_/g, " ");
    const questTitle = localizedTask?.titleEn ?? wikiTitle ?? task.name;
    const quest = questsByTitle.get(normalize(questTitle)) ?? questsByTitle.get(normalize(wikiTitle));
    for (const [objectiveIndex, objective] of (task.objectives ?? []).entries()) {
      const objectiveEn = localizedTask?.objectives?.[objectiveIndex]?.en ?? objective.description ?? "";
      for (const zone of objective.zones ?? []) {
        const mapName = mapIdToName.get(zone.map);
        if (!mapName || !supportedMaps.has(mapName) || !zone.position || !Number.isFinite(zone.position.x) || !Number.isFinite(zone.position.z)) continue;
        const canonicalQuestTitle = quest?.title ?? questTitle ?? task.name;
        const questKey = quest ? String(quest.id) : `unlinked-${normalize(canonicalQuestTitle)}`;
        if (!quest) unlinked.add(`${mapName}: ${canonicalQuestTitle}`);
        const positionKey = [zone.position.x, zone.position.y ?? "", zone.position.z].map((value) => typeof value === "number" ? value.toFixed(4) : value).join(",");
        const key = `${mapName}:${questKey}:${objectiveIndex}:${positionKey}`;
        if (rowsByKey.has(key)) continue;
        const ordinalKey = `${mapName}:${questKey}:${objectiveIndex}`;
        const ordinal = ordinalsByObjective.get(ordinalKey) ?? 0;
        ordinalsByObjective.set(ordinalKey, ordinal + 1);
        rowsByKey.set(key, {
          id: `quest-objective-${questKey}-${objectiveIndex}-${ordinal}`,
          map: mapName,
          questId: quest?.id ?? null,
          questTitle: canonicalQuestTitle,
          objectiveIndex,
          objectiveEn,
          position: zone.position,
          sourceTaskId: task.id,
        });
      }
    }
  }
}

const markers = [...rowsByKey.values()].sort((a, b) => a.map.localeCompare(b.map) || a.questTitle.localeCompare(b.questTitle) || a.objectiveIndex - b.objectiveIndex || a.id.localeCompare(b.id));
const mapNames = [...new Set(markers.map((marker) => marker.map))].sort();
const sourceUrls = catalog.filter((entry) => mapNames.includes(entry.normalizedName) && entry.primaryPath).map((entry) => `https://tarkov-market.com/kr${entry.primaryPath}`);
const output = {
  source: "Quest map pages cross-referenced with Tarkov.dev PvP/PvE objective zones",
  sourceUrls,
  mapNames,
  unlinkedQuestTitles: [...unlinked].sort(),
  markers,
};

if (process.argv.includes("--dry-run")) {
  const counts = Object.fromEntries(mapNames.map((mapName) => {
    const mapMarkers = markers.filter((marker) => marker.map === mapName);
    return [mapName, { quests: new Set(mapMarkers.map((marker) => marker.questId == null ? `title:${normalize(marker.questTitle)}` : `id:${marker.questId}`)).size, markers: mapMarkers.length }];
  }));
  console.log(JSON.stringify({ counts, markerCount: markers.length, unlinkedQuestTitles: [...unlinked].sort() }, null, 2));
} else {
  await writeFile(path.join(root, "resources/maps/quest-markers.json"), `${JSON.stringify(output, null, 2)}\n`);
  console.log(`Wrote ${markers.length} quest markers for ${mapNames.length} maps.`);
  if (unlinked.size) console.warn(`Included ${unlinked.size} objective groups whose quest detail is not in the app quest list.`);
}
