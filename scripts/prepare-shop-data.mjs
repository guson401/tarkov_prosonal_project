import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const loadJson = (file) => readFile(path.join(root, file), "utf8").then(JSON.parse);
const itemSources = {
  PVP: await loadJson("resources/icons/items.json"),
  PVE: (await loadJson("resources/items.pve.json")).data.items,
};
const localizedPayload = await loadJson("resources/icons/items.ko.json").catch(() => ({}));
const localizedItems = localizedPayload.data?.items ?? localizedPayload.data ?? localizedPayload;
const localizedItemList = Array.isArray(localizedItems) ? localizedItems : Object.values(localizedItems ?? {});
const itemNamesKo = new Map(localizedItemList.filter((item) => item?.id && item?.name).map((item) => [item.id, item.name]));
itemNamesKo.set("customdogtags12345678910", "인식표");
for (const [key, value] of Object.entries(localizedPayload.translations ?? {})) {
  const itemId = key.match(/^([a-f\d]{24}) Name$/i)?.[1];
  if (itemId && typeof value === "string") itemNamesKo.set(itemId, value);
}
for (const [key, value] of Object.entries(localizedPayload)) {
  const itemId = key.match(/^([a-f\d]{24}) Name$/i)?.[1];
  if (itemId && typeof value === "string") itemNamesKo.set(itemId, value);
}
const questPayload = await loadJson("resources/quests/quests.en.json");
const questKey = (url) => {
  try { return decodeURIComponent(new URL(url).pathname.split("/").pop() ?? "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
  catch { return ""; }
};
const questsByPage = new Map(questPayload.quests.map((quest) => [questKey(quest.url), { id: quest.id, name: quest.titleKo || quest.title, url: quest.url }]));
const traderLabels = { prapor: "프라퍼", therapist: "테라피스트", skier: "스키어", peacekeeper: "피스키퍼", mechanic: "메카닉", ragman: "라그맨", jaeger: "예거", fence: "펜스", ref: "레프", lightkeeper: "라이트키퍼", "btr-driver": "BTR 운전병", "radio-station": "라디오 방송국", "mr-kerman": "미스터 커먼", voevoda: "보예보다", survivor: "서바이버", taran: "타란" };

const modes = {};
for (const mode of ["PVP", "PVE"]) {
  const sourceFile = mode === "PVP" ? "resources/quests/tasks.pvp.json" : "resources/quests/tasks.pve.json";
  const [traderPayload, barterPayload, tasksPayload] = await Promise.all([
    loadJson(`resources/traders.${mode.toLowerCase() === "pvp" ? "regular" : "pve"}.json`),
    loadJson(`resources/barters.${mode.toLowerCase() === "pvp" ? "regular" : "pve"}.json`),
    loadJson(sourceFile),
  ]);
  const tasks = tasksPayload.data?.tasks ?? {};
  const traders = Object.values(traderPayload.data ?? {}).map((trader) => ({
    id: trader.id,
    name: traderLabels[trader.normalizedName] ?? trader.normalizedName.split("-").map((part) => part[0]?.toUpperCase() + part.slice(1)).join(" "),
    normalizedName: trader.normalizedName,
    currency: trader.currency,
    imageLink: trader.imageLink,
  }));
  const unlockQuest = (taskId) => {
    if (!taskId) return null;
    const task = tasks[taskId];
    return questsByPage.get(questKey(task?.wikiLink ?? "")) ?? (task ? { id: task.id, name: task.normalizedName?.split("-").map((part) => part[0]?.toUpperCase() + part.slice(1)).join(" ") ?? "퀘스트 정보", url: task.wikiLink } : { id: taskId, name: "해금 퀘스트", url: "" });
  };
  const offers = [];
  for (const item of Object.values(itemSources[mode])) {
    const itemOffers = Array.isArray(item.buyFromTrader) ? item.buyFromTrader : item.buyFromTrader ? [item.buyFromTrader] : [];
    for (const offer of itemOffers) offers.push({
      id: `cash:${offer.trader}:${item.id}`,
      kind: "cash",
      traderId: offer.trader,
      itemId: item.id,
      count: 1,
      price: offer.price,
      priceRUB: offer.priceRUB,
      currency: offer.currency,
      currencyItem: offer.currencyItem,
      minTraderLevel: offer.minTraderLevel ?? 1,
      buyLimit: offer.buyLimit ?? null,
      taskUnlock: unlockQuest(offer.taskUnlock),
      requiredItems: [],
    });
  }
  for (const barter of barterPayload.data ?? []) {
    if (!barter.offeredItem?.item) continue;
    offers.push({
      id: `barter:${barter.id}`,
      kind: "barter",
      traderId: barter.trader,
      itemId: barter.offeredItem.item,
      count: barter.offeredItem.count ?? 1,
      price: null,
      priceRUB: null,
      currency: null,
      currencyItem: null,
      minTraderLevel: barter.minTraderLevel ?? 1,
      buyLimit: barter.buyLimit ?? null,
      taskUnlock: unlockQuest(barter.taskUnlock),
      requiredItems: (barter.requiredItems ?? []).map(({ item, count }) => ({ itemId: item, count })),
    });
  }

  const itemIndex = Object.fromEntries(Object.values(itemSources[mode]).map((item) => [item.id, {
    id: item.id,
    name: item.name,
    nameKo: itemNamesKo.get(item.id) ?? "",
    normalizedName: item.normalizedName,
    icon: `/images/items/${item.id}.webp`,
    wikiLink: item.wikiLink ?? "",
  }]));
  modes[mode] = { traders, offers, items: itemIndex };
}

await writeFile(path.join(root, "apps/desktop/public/shop.json"), `${JSON.stringify({ modes })}\n`, "utf8");
