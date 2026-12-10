import { cp, mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "resources/maps");
const output = path.join(root, "apps/desktop/public/maps");
const questsSource = path.join(root, "resources/quests/quests.en.json");
const questConditionsSource = path.join(root, "resources/quests/quest-conditions.source.json");
const questMarkersSource = path.join(root, "resources/maps/quest-markers.json");
const questsOutput = path.join(root, "apps/desktop/public/quests");
const traderImagesSource = path.join(root, "resources/images/traders");
const traderImagesOutput = path.join(root, "apps/desktop/public/images/traders");
const itemsSource = path.join(root, "resources/icons/items.json");
const injectorIconsSource = path.join(root, "resources/icons/items");
const itemIconsOutput = path.join(root, "apps/desktop/public/images/items");
const injectorIconsOutput = path.join(root, "apps/desktop/public/images/injectors");
const ballisticIconsOutput = path.join(root, "apps/desktop/public/images/ammo");

const [mapPayload, catalog] = await Promise.all([
  readFile(path.join(source, "regular.json"), "utf8").then(JSON.parse),
  readFile(path.join(source, "catalog.json"), "utf8").then(JSON.parse),
]);
const crafts = await readFile(path.join(root, "resources/crafts.json"), "utf8").then(JSON.parse).catch(() => []);
const craftRows = crafts.data?.crafts ?? crafts.data ?? crafts;
const craftableItemIds = new Set((Array.isArray(craftRows) ? craftRows : Object.values(craftRows ?? {})).map((craft) => craft.productItem?.item).filter(Boolean));
const maps = mapPayload.data?.maps ?? mapPayload;
const compactMaps = Object.fromEntries(
  Object.entries(maps).map(([id, map]) => [id, {
    id,
    normalizedName: map.normalizedName,
    name: map.name,
    raidDuration: map.raidDuration,
    players: map.players,
    extracts: (map.extracts ?? []).map(({ id: pointId, name, faction, position }) => ({ id: pointId, name, faction, position })),
    spawns: (map.spawns ?? []).map(({ sides, categories, zoneName, position }) => ({ sides, categories, zoneName, position })),
    bosses: (map.bosses ?? []).map(({ mob, spawnChance, spawnLocations, escorts, supports }) => ({
      mob,
      spawnChance,
      spawnLocations: (spawnLocations ?? []).map(({ name, positions }) => ({ name, positions })),
      escorts: (escorts ?? []).map(({ mob, amount }) => ({ mob, amount })),
      supports: (supports ?? []).map(({ mob, amount }) => ({ mob, amount })),
    })),
    lootContainers: (map.lootContainers ?? []).map(({ id: pointId, lootContainer, position }) => ({ id: pointId, lootContainer, position })),
    lootLoose: (map.lootLoose ?? []).map(({ position }) => ({ position })),
    hazards: (map.hazards ?? []).map(({ id: pointId, name, hazardType, position }) => ({ id: pointId, name, hazardType, position })),
    switches: (map.switches ?? []).map(({ id: pointId, name, position }) => ({ id: pointId, name, position })),
    transits: (map.transits ?? []).map(({ id: pointId, description, position }) => ({ id: pointId, description, position })),
    stationaryWeapons: (map.stationaryWeapons ?? []).map(({ stationaryWeapon, position }) => ({ stationaryWeapon, position })),
    btrStops: (map.btrStops ?? []).map(({ name, x, y, z }) => ({ name, x, y, z })),
  }]),
);

const catalogWithViewBoxes = await Promise.all(catalog.map(async (entry) => ({
  ...entry,
  maps: await Promise.all((entry.maps ?? []).map(async (map) => {
    if (!map.svgPath) return map;
    const fileName = path.basename(new URL(map.svgPath).pathname);
    const svg = await readFile(path.join(source, "svg", fileName), "utf8");
    const viewBox = svg.match(/viewBox="[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)"/);
    if (!viewBox) return map;
    return { ...map, viewBox: [Number(viewBox[1]), Number(viewBox[2])] };
  })),
})));

const floorMapAssets = [];
for (const entry of catalogWithViewBoxes) for (const map of entry.maps ?? []) {
  if (!map.svgPath || !map.svgLayer) continue;
  const fileName = path.basename(new URL(map.svgPath).pathname);
  const layers = [...new Set([map.svgLayer, ...(map.layers ?? []).map((layer) => layer.svgLayer)])];
  const svg = await readFile(path.join(source, "svg", fileName), "utf8");
  const openingTag = svg.match(/<svg\b[^>]*>/)?.[0];
  if (!openingTag) continue;
  for (const selectedLayer of layers) {
    const visibility = layers.map((layer) => `#${layer}{display:none!important}`).join("") + `#${selectedLayer}{display:inline!important}`;
    floorMapAssets.push({ path: path.join(output, "svg", fileName.replace(/\.svg$/i, `-${selectedLayer}.svg`)), content: svg.replace(openingTag, `${openingTag}<style id="fieldnote-floor-layer">${visibility}</style>`) });
  }
}

await mkdir(path.join(output, "svg"), { recursive: true });
await mkdir(questsOutput, { recursive: true });
await mkdir(traderImagesOutput, { recursive: true });
await mkdir(injectorIconsOutput, { recursive: true });
await mkdir(ballisticIconsOutput, { recursive: true });
await mkdir(itemIconsOutput, { recursive: true });
const hasTraderImages = await stat(traderImagesSource).then((info) => info.isDirectory()).catch(() => false);
const items = JSON.parse(await readFile(itemsSource, "utf8"));
const bartersPayload = await readFile(path.join(root, "resources/barters.regular.json"), "utf8").then(JSON.parse).catch(() => ({}));
const barterRows = bartersPayload.data?.barters ?? bartersPayload.data ?? [];
const itemRows = Object.values(items);
const itemById = new Map(itemRows.map((item) => [item.id, item]));
const roubleItemId = "5449016a4bdc2d6f028b456f";
const dollarItemId = "5696686a4bdc2da3298b456a";
const euroItemId = "569668774bdc2da2298b4568";
const gpCoinItemId = "5d235b4d86f7742e017bc88a";
const dollarRate = Math.min(...(itemById.get(dollarItemId)?.buyFromTrader ?? []).filter((offer) => offer.trader === "5935c25fb3acc3127c3d8cd9").map((offer) => Number(offer.priceRUB) || 0).filter((price) => price > 0));
const euroRate = Math.min(...(itemById.get(euroItemId)?.buyFromTrader ?? []).filter((offer) => offer.trader === "58330581ace78e27b8b10cee").map((offer) => Number(offer.priceRUB) || 0).filter((price) => price > 0));
const purchaseCostInRoubles = (offer) => {
  const amount = Number(offer.price) || 0;
  if (offer.currency === "RUB" || offer.currencyItem === roubleItemId) return Number(offer.priceRUB) || amount;
  if (offer.currency === "USD" || offer.currencyItem === dollarItemId) return amount * (Number.isFinite(dollarRate) ? dollarRate : 0);
  if (offer.currency === "EUR" || offer.currencyItem === euroItemId) return amount * (Number.isFinite(euroRate) ? euroRate : 0);
  if (offer.currencyItem === gpCoinItemId) return amount * (itemById.get(gpCoinItemId)?.basePrice ?? 0);
  return Number(offer.priceRUB) || 0;
};
const itemPrices = new Map();
const traderPrices = new Map();
const itemPriceSources = new Map();
for (const item of itemRows) {
  const offers = Array.isArray(item.buyFromTrader) ? item.buyFromTrader : [];
  const purchasePrice = Math.min(...offers.map(purchaseCostInRoubles).filter((price) => price > 0));
  if (Number.isFinite(purchasePrice)) traderPrices.set(item.id, purchasePrice);
  const fleaPrice = Number(item.lastLowPrice) || 0;
  const directPrice = Math.min(...[purchasePrice, fleaPrice].filter((price) => price > 0));
  if (Number.isFinite(directPrice)) {
    itemPrices.set(item.id, directPrice);
    itemPriceSources.set(item.id, purchasePrice > 0 && purchasePrice <= fleaPrice ? "shop" : "flea");
  } else if (item.id === gpCoinItemId && Number(item.basePrice) > 0) {
    itemPrices.set(item.id, Number(item.basePrice));
    itemPriceSources.set(item.id, "gp");
  }
}
for (const barter of Array.isArray(barterRows) ? barterRows : Object.values(barterRows ?? {})) {
  if (!barter.offeredItem?.item || !Array.isArray(barter.requiredItems) || !barter.requiredItems.length) continue;
  const choices = itemPrices.get(`barter:${barter.offeredItem.item}`) ?? [];
  choices.push(barter);
  itemPrices.set(`barter:${barter.offeredItem.item}`, choices);
}
for (let pass = 0; pass < 100; pass += 1) {
  let changed = false;
  for (const [itemId, offers] of itemPrices) {
    if (!itemId.startsWith("barter:")) continue;
    const outputId = itemId.slice(7);
    if (itemPrices.has(outputId)) continue;
    const costs = offers.map((offer) => {
      const total = offer.requiredItems.reduce((sum, required) => {
        const unitPrice = itemPrices.get(required.item) ?? (required.item === gpCoinItemId ? itemById.get(gpCoinItemId)?.basePrice : undefined);
        return Number.isFinite(unitPrice) ? sum + unitPrice * (Number(required.count) || 1) : Number.NaN;
      }, 0);
      return total > 0 && Number.isFinite(total) ? total / (Number(offer.offeredItem.count) || 1) : Number.NaN;
    }).filter((price) => Number.isFinite(price) && price > 0);
    const price = Math.min(...costs);
    if (Number.isFinite(price)) { itemPrices.set(outputId, price); itemPriceSources.set(outputId, "barter"); changed = true; }
  }
  if (!changed) break;
}

const itemsKo = await readFile(path.join(root, "resources/icons/items.ko.json"), "utf8").then(JSON.parse).catch(() => ({}));
const localizedItems = itemsKo.data?.items ?? itemsKo.data ?? itemsKo;
const localizedItemList = Array.isArray(localizedItems) ? localizedItems : Object.values(localizedItems ?? {});
const itemNamesKo = new Map(localizedItemList.filter((item) => item?.id && item?.name).map((item) => [item.id, item.name]));
itemNamesKo.set("customdogtags12345678910", "인식표");
for (const [key, value] of Object.entries(itemsKo.translations ?? {})) {
  const itemId = key.match(/^([a-f\d]{24}) Name$/i)?.[1];
  if (itemId && typeof value === "string") itemNamesKo.set(itemId, value);
}
for (const [key, value] of Object.entries(itemsKo)) {
  const itemId = key.match(/^([a-f\d]{24}) Name$/i)?.[1];
  if (itemId && typeof value === "string") itemNamesKo.set(itemId, value);
}
const fleaObtainableAmmoIds = new Set();
for (const item of Object.values(items)) {
  if ((item.types ?? []).includes("noFlea")) continue;
  if (item.properties?.propertiesType === "ItemPropertiesAmmo" && item.properties?.ammoType === "bullet") fleaObtainableAmmoIds.add(item.id);
  if ((item.types ?? []).includes("ammoBox")) for (const content of item.containsItems ?? []) if (content.item) fleaObtainableAmmoIds.add(content.item);
}
const itemPropertyKeys = ["propertiesType", "class", "durability", "material", "zones", "caliber", "damage", "armorDamage", "penetrationPower", "ergonomics", "recoilVertical", "recoilHorizontal", "recoilModifier", "accuracyModifier", "fireRate", "armorClass", "maxDurability", "useTime", "cures", "stackMaxSize", "ammoType", "distanceModifier", "ambientVolume", "dryVolume", "distortion", "compressorGain", "compressorThreshold", "compressorAttack", "compressorRelease"];
const humanizeItemName = (value) => value.replace(/-/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()).replace(/\bM4a1\b/g, "M4A1").replace(/\bAk\b/g, "AK").replace(/\bSj(\d*)\b/g, "SJ$1");
const itemPayload = Object.values(items).map((item) => {
  const properties = item.properties ? Object.fromEntries(itemPropertyKeys.filter((key) => item.properties[key] !== undefined && item.properties[key] !== null).map((key) => [key, item.properties[key]])) : {};
  const slots = item.properties?.armorSlots;
  const isArmorGear = (item.types ?? []).some((type) => ["armor", "helmet", "rig"].includes(type));
  const hasPlateZones = (item.properties?.zones ?? []).some((zone) => /Armor Zone Plate_/i.test(zone));
  if (Array.isArray(slots) && isArmorGear && item.properties?.propertiesType !== "ItemPropertiesArmorAttachment") {
    const bodyClasses = slots.filter((slot) => Number.isFinite(slot.class) && !/plate/i.test(slot.nameId ?? "") && !(slot.zones ?? []).some((zone) => /Armor Zone Plate_/i.test(zone))).map((slot) => Number(slot.class));
    if (bodyClasses.length) properties.class = Math.max(...bodyClasses);
    else if (hasPlateZones) {
      properties.class = 0;
      properties.durability = 0;
      properties.material = "None";
    }
  } else if (isArmorGear && hasPlateZones) {
    properties.class = 0;
    properties.durability = 0;
    properties.material = "None";
  }
  return {
    id: item.id,
    name: item.name && !item.name.endsWith(" Name") ? item.name : humanizeItemName(item.normalizedName ?? item.id),
    nameKo: itemNamesKo.get(item.id) ?? "",
    normalizedName: item.normalizedName ?? "",
    types: (item.types ?? []).filter((type) => !["noFlea", "markedOnly"].includes(type)),
    width: item.width ?? 1,
    height: item.height ?? 1,
    weight: item.weight ?? null,
    basePrice: itemPrices.get(item.id) ?? null,
    basePriceSource: itemPriceSources.get(item.id) ?? null,
    traderPrice: traderPrices.get(item.id) ?? null,
    priceUnavailable: itemPrices.get(item.id) == null && craftableItemIds.has(item.id),
    wikiLink: item.wikiLink ?? "",
    icon: `/images/items/${item.id}.webp`,
    rigGrids: (item.properties?.grids ?? []).map((grid) => ({ width: grid.width, height: grid.height })),
    weaponSlots: (item.properties?.slots ?? []).filter((slot) => Array.isArray(slot.filters?.allowedItems) && slot.filters.allowedItems.length > 0).map((slot) => ({ id: slot.id, name: slot.nameId ?? slot.name ?? slot.id, required: !!slot.required, allowedItems: slot.filters.allowedItems })),
    properties,
  };
});
await writeFile(path.join(root, "apps/desktop/public/items.json"), `${JSON.stringify(itemPayload)}\n`, "utf8");
const injectors = Object.values(items).filter((item) => ["ItemPropertiesStim", "ItemPropertiesPainkiller"].includes(item.properties?.propertiesType) && item.normalizedName?.endsWith("injector"));
const injectorLabels = {
  "3-b-tg-stimulant-injector": "3-(b-TG)", "2a2-b-tg-stimulant-injector": "2A2-(b-TG)",
  "l1-norepinephrine-injector": "L1 (Norepinephrine)", "p22-product-22-stimulant-injector": "P22 (Product 22)",
  "pnb-product-16-stimulant-injector": "PNB (Product 16)", "ahf1-m-stimulant-injector": "AHF1-M",
  "sj1-tglabs-combat-stimulant-injector": "SJ1 TGLabs", "sj6-tglabs-combat-stimulant-injector": "SJ6 TGLabs",
  "sj9-tglabs-combat-stimulant-injector": "SJ9 TGLabs", "sj12-tglabs-combat-stimulant-injector": "SJ12 TGLabs",
  "mule-stimulant-injector": "M.U.L.E.", "obdolbos-cocktail-injector": "Obdolbos", "obdolbos-2-cocktail-injector": "Obdolbos 2",
  "etg-change-regenerative-stimulant-injector": "ETG-change", "perfotoran-blue-blood-stimulant-injector": "Perfotoran (Blue Blood)",
  "xtg-12-antidote-injector": "XTG-12", "propital-regenerative-stimulant-injector": "Propital",
  "zagustin-hemostatic-drug-injector": "Zagustin", "morphine-injector": "Morphine",
};
const injectorPayload = injectors.map((item) => {
  const effects = [...(item.properties?.stimEffects ?? [])];
  const painkillerDuration = item.properties?.painkillerDuration
    ?? (item.properties?.cures?.includes("Pain") ? Math.max(0, ...effects.map((effect) => effect.duration)) : 0);
  if (item.properties?.cures?.includes("Pain") && painkillerDuration > 0) {
    effects.push({ chance: 1, delay: 0, duration: painkillerDuration, value: 0, percent: false, type: "Painkiller" });
  }
  return {
    id: item.id,
    name: injectorLabels[item.normalizedName] ?? item.normalizedName.replace(/-injector$/, "").split("-").map((word) => word.toUpperCase() === "sj" ? "SJ" : word[0]?.toUpperCase() + word.slice(1)).join(" "),
    normalizedName: item.normalizedName,
    icon: `/images/injectors/${item.id}.webp`,
    wikiLink: item.wikiLink,
    useTime: item.properties?.useTime ?? 2,
    cures: (item.properties?.cures ?? []).filter((cure) => cure !== "Pain"),
    painkillerDuration,
    effects,
  };
});
await writeFile(path.join(questsOutput, "..", "injectors.json"), `${JSON.stringify(injectorPayload)}\n`, "utf8");
const ammo = Object.values(items).filter((item) => item.properties?.propertiesType === "ItemPropertiesAmmo" && item.properties?.ammoType === "bullet");
const ammoPayload = ammo.map((item) => ({ id: item.id, name: item.normalizedName, icon: `/images/ammo/${item.id}.webp`, wikiLink: item.wikiLink, caliber: item.properties.caliber, damage: item.properties.damage, armorDamage: item.properties.armorDamage, penetrationPower: item.properties.penetrationPower, penetrationChance: item.properties.penetrationChance, initialSpeed: item.properties.initialSpeed, ballisticCoefficient: item.properties.ballisticCoeficient, fragmentationChance: item.properties.fragmentationChance, accuracyModifier: item.properties.accuracyModifier, recoilModifier: item.properties.recoilModifier, heatFactor: item.properties.heatFactor, tracer: item.properties.tracer, acquisition: { shop: (item.buyFromTrader ?? []).length > 0, craft: craftableItemIds.has(item.id), flea: fleaObtainableAmmoIds.has(item.id) } }));
await writeFile(path.join(questsOutput, "..", "ammo.json"), `${JSON.stringify(ammoPayload)}\n`, "utf8");
const itemAssetsManifest = path.join(root, "apps/desktop/public/item-assets-manifest.json");
const itemSourceUpdated = (await stat(itemsSource)).mtimeMs;
const itemImagesUpdated = (await stat(injectorIconsSource)).mtimeMs;
const currentItemImageCount = (await readdir(itemIconsOutput)).filter((name) => name.endsWith(".webp")).length;
let shouldCopyItemIcons = true;
try {
  const manifest = JSON.parse(await readFile(itemAssetsManifest, "utf8"));
  shouldCopyItemIcons = manifest.itemSourceUpdated !== itemSourceUpdated || manifest.itemImagesUpdated !== itemImagesUpdated || manifest.imageCount !== currentItemImageCount;
} catch { /* First build or missing manifest: copy the offline images. */ }
await Promise.all([
  writeFile(path.join(output, "regular.json"), `${JSON.stringify({ data: { maps: compactMaps } })}\n`, "utf8"),
  writeFile(path.join(output, "catalog.json"), `${JSON.stringify(catalogWithViewBoxes)}\n`, "utf8"),
  cp(path.join(source, "svg"), path.join(output, "svg"), { recursive: true, force: true }),
  cp(questMarkersSource, path.join(output, "quest-markers.json")),
  cp(questsSource, path.join(questsOutput, "quests.en.json")),
  cp(questConditionsSource, path.join(questsOutput, "quest-conditions.source.json")),
  cp(path.join(root, "resources/quests/tarkovdev-localizations.json"), path.join(questsOutput, "tarkovdev-localizations.json")).catch(() => {}),
  ...(hasTraderImages ? [cp(traderImagesSource, traderImagesOutput, { recursive: true, force: true })] : []),
  ...(shouldCopyItemIcons ? itemPayload.map((item) => cp(path.join(injectorIconsSource, `${item.id}.webp`), path.join(itemIconsOutput, `${item.id}.webp`)).catch(() => {})) : []),
  ...injectors.map((item) => cp(path.join(injectorIconsSource, `${item.id}.webp`), path.join(injectorIconsOutput, `${item.id}.webp`)).catch(() => {})),
  ...ammo.map((item) => cp(path.join(injectorIconsSource, `${item.id}.webp`), path.join(ballisticIconsOutput, `${item.id}.webp`)).catch(() => {})),
]);
await Promise.all(floorMapAssets.map(({ path: assetPath, content }) => writeFile(assetPath, content, "utf8")));
const copiedItemImageCount = (await readdir(itemIconsOutput)).filter((name) => name.endsWith(".webp")).length;
await writeFile(itemAssetsManifest, `${JSON.stringify({ itemSourceUpdated, itemImagesUpdated, imageCount: copiedItemImageCount })}\n`, "utf8");
