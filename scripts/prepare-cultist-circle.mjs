import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = JSON.parse(await readFile(path.join(root, "resources/cultist-circle-wiki.json"), "utf8"));
const catalog = JSON.parse(await readFile(path.join(root, "apps/desktop/public/items.json"), "utf8"));
const normalize = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
const itemByName = new Map(catalog.map((item) => [normalize(item.name), item]));
const wikitext = source.parse.wikitext["*"];
const start = wikitext.indexOf("=====Unique Sacrifices=====");
const tail = start < 0 ? "" : wikitext.slice(start);
const table = tail.match(/\{\|[\s\S]*?\|\}/)?.[0] ?? "";
const cleanLinks = (value) => [...value.matchAll(/\[\[([^\]]+)\]\]/g)].flatMap((match) => {
  const parts = match[1].split("|").map((part) => part.trim());
  if (/^(File|Image|Category):/i.test(parts[0] ?? "")) return [];
  const title = parts.find((part) => !/^link=/i.test(part)) ?? parts[0] ?? "";
  return [title.replaceAll("_", " ")];
});
const sectionWiki = "https://escapefromtarkov.fandom.com/wiki/Hideout#Cultist_Circle";
const unique = [];
for (const row of table.split(/\n\|-\s*/).slice(1)) {
  const sep = row.indexOf("!<big>→</big>");
  if (sep < 0) continue;
  const durationStart = row.indexOf("!", sep + 1);
  const outcomeSep = row.indexOf("!<big>→</big>", durationStart + 1);
  if (durationStart < 0 || outcomeSep < 0) continue;
  const duration = row.slice(durationStart + 1, outcomeSep).replace(/!|<[^>]*>/g, " ").trim();
  const sacrifices = [...new Set(cleanLinks(row.slice(0, sep)))];
  const outcomes = [...new Set(cleanLinks(row.slice(outcomeSep + "!<big>→</big>".length)))];
  if (!sacrifices.length || !outcomes.length) continue;
  unique.push({ id: `${sacrifices.join("+")}-${outcomes.join("+")}`, inputItems: sacrifices.map((name) => ({ name, itemId: itemByName.get(normalize(name))?.id ?? null })), outputItems: outcomes.map((name) => ({ name, itemId: itemByName.get(normalize(name))?.id ?? null })), duration, wikiLink: sectionWiki });
}
await writeFile(path.join(root, "apps/desktop/public/cultist-circle.json"), `${JSON.stringify(unique, null, 2)}\n`, "utf8");
const unmatched = unique.flatMap((entry) => [...entry.inputItems, ...entry.outputItems]).filter((item) => !item.itemId);
console.log(`Prepared ${unique.length} Cultist Circle unique sacrifices (${unmatched.length} item names need wiki fallback).`);
