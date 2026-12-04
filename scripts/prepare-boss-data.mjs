import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const wiki = JSON.parse(await readFile(path.join(root, "resources/boss-wiki-source.json"), "utf8"));
const items = JSON.parse(await readFile(path.join(root, "resources/icons/items.json"), "utf8"));
const normalize = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
const itemByName = new Map();
for (const item of Object.values(items)) for (const name of [item.name, item.shortName, item.normalizedName]) {
  if (name) itemByName.set(normalize(name), item);
}

const mobPages = {
  bossBully: "Reshala",
  bossKojaniy: "Shturman",
  bossSanitar: "Sanitar",
  bossGluhar: "Glukhar",
  bossKilla: "Killa",
  bossBoar: "Kaban",
  bossKolontay: "Kollontay",
  bossTagilla: "Tagilla",
  bossPartisan: "Partisan",
  bossZryachiy: "Zryachiy",
  bossKnight: "Knight",
  bossBirdEye: "Birdeye",
  bossBigPipe: "Big_Pipe",
  bossTagillaAgro: "Shadow_of_Tagilla",
  sectantPriest: "Cultists",
  bossWedge: "The_Wedge",
};

function readWikiLinks(text) {
  return [...text.matchAll(/\[\[([^\]]+)\]\]/g)].flatMap((match) => {
    const parts = match[1].split("|");
    let title = parts.find((part) => /^link=/i.test(part))?.replace(/^link=/i, "") ?? parts[0];
    if (/^(file|image|category|wikipedia):/i.test(title)) return [];
    title = title.split("#")[0].replaceAll("_", " ").trim();
    return title ? [title] : [];
  });
}

function parseCells(row) {
  const cells = [];
  for (const line of row.split("\n")) {
    const match = line.match(/^([!|]{1,2})(.*)$/);
    if (!match) continue;
    const marker = match[1];
    if (marker.length === 2) {
      cells.push(...match[2].split(marker === "!!" ? "!!" : "||"));
    } else cells.push(match[2]);
  }
  return cells;
}

function parseEquipment(wikitext) {
  const start = wikitext.indexOf("==Equipment==");
  if (start < 0) return { weapons: [], ammo: [], carriedItems: [] };
  const tail = wikitext.slice(start + "==Equipment==".length);
  const end = tail.search(/\n==[^=][^\n]*==/);
  const section = end < 0 ? tail : tail.slice(0, end);
  const weapons = new Set();
  const ammo = new Set();
  const carriedItems = new Set();

  for (const table of section.match(/\{\|[\s\S]*?\|\}/g) ?? []) {
    const firstRow = table.indexOf("\n|-");
    if (firstRow < 0) continue;
    const headers = table.slice(0, firstRow).split("\n").filter((line) => /^!/.test(line)).map((line) => line.replace(/^!+/, "").split("!!")[0].trim().toLowerCase());
    const weaponColumn = headers.findIndex((header) => /weapon|firearm/.test(header));
    const ammoColumn = headers.findIndex((header) => /ammunition|ammo/.test(header));
    for (const row of table.slice(firstRow).split(/\n\|-\s*/).slice(1)) {
      const cells = parseCells(row);
      const rowLinks = new Set(cells.flatMap(readWikiLinks));
      for (const name of rowLinks) carriedItems.add(name);
      if (weaponColumn >= 0) for (const name of readWikiLinks(cells[weaponColumn] ?? "")) weapons.add(name);
      if (ammoColumn >= 0) for (const name of readWikiLinks(cells[ammoColumn] ?? "")) ammo.add(name);
    }
  }
  for (const name of [...weapons, ...ammo]) carriedItems.delete(name);

  const toItem = (name) => {
    const item = itemByName.get(normalize(name));
    return { name, itemId: item?.id ?? null, icon: item ? `/images/items/${item.id}.webp` : null };
  };
  return {
    weapons: [...weapons].map(toItem),
    ammo: [...ammo].map(toItem),
    carriedItems: [...carriedItems].map(toItem),
  };
}

function parseHealthBlocks(wikitext) {
  const marker = /Head:\s*(\d+)[\s\S]{0,500}?Thorax:\s*(\d+)[\s\S]{0,150}?Stomach:\s*(\d+)[\s\S]{0,150}?Arms:\s*(\d+)[^\n]*[\s\S]{0,100}?Legs:\s*(\d+)[^\n]*[\s\S]{0,100}?Total:\s*([\d,]+)/gi;
  const normalized = wikitext.replaceAll("'''", "");
  return [...normalized.matchAll(marker)].map((match) => ({
    head: Number(match[1]),
    thorax: Number(match[2]),
    stomach: Number(match[3]),
    arms: Number(match[4]),
    legs: Number(match[5]),
    total: Number(match[6].replaceAll(",", "")),
  }));
}

const result = {};
for (const [mobId, page] of Object.entries(mobPages)) {
  const entry = wiki[page]?.parse;
  const wikitext = entry?.wikitext?.["*"];
  if (!wikitext) continue;
  const health = parseHealthBlocks(wikitext);
  result[mobId] = {
    name: page.replaceAll("_", " "),
    wikiLink: `https://escapefromtarkov.fandom.com/wiki/${page}`,
    health: health[0] ?? null,
    followerHealth: health.slice(1),
    ...parseEquipment(wikitext),
  };
}

await writeFile(path.join(root, "apps/desktop/public/boss-details.json"), `${JSON.stringify(result)}\n`, "utf8");
