import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Grid2x2, List, Search } from "lucide-react";
import hideoutPayload from "../../../resources/hideout.json";
import questRequiredItems from "../../../resources/quests/quest-required-items.json";
import questCatalog from "../../../resources/quests/quests.en.json";

export type GameEdition = "standard" | "leftBehind" | "prepareForEscape" | "edgeOfDarkness" | "unheard";
export const gameEditions: { id: GameEdition; name: string; stashLevel: number; cells: number }[] = [
  { id: "standard", name: "Standard", stashLevel: 1, cells: 300 },
  { id: "leftBehind", name: "Left Behind", stashLevel: 2, cells: 400 },
  { id: "prepareForEscape", name: "Prepare for Escape", stashLevel: 3, cells: 500 },
  { id: "edgeOfDarkness", name: "Edge of Darkness", stashLevel: 4, cells: 680 },
  { id: "unheard", name: "The Unheard Edition", stashLevel: 4, cells: 720 },
];
export const editionStashLevel = (edition: GameEdition) => gameEditions.find((entry) => entry.id === edition)?.stashLevel ?? 1;
export const editionStashCells = (edition: GameEdition) => gameEditions.find((entry) => entry.id === edition)?.cells ?? 300;

type ProgressionProfile = { prestigeMode: "PVP" | "PVE"; edition: GameEdition; hideout: Record<string, number>; level: number; traderRep: Record<string, number>; traderSales: Record<string, number>; skills: Record<string, number>; hideoutMaterials: Record<string, number>; hideoutMaterialsInRaid: Record<string, number> };
type NeededItem = { id: string; name: string; normalizedName: string; icon: string };
type NeededDisplayRow = { key: string; title: string; tag: string; optional: boolean; item?: string; items?: string[]; count?: number; foundInRaid?: boolean; firCount?: number; sources?: string[]; wikiLink?: string; node?: ReactNode };
type ItemRequirementGroup = { type: string; count: number; optional: boolean; foundInRaid: boolean; items: string[] };
type QuestItemRequirement = { page: string; title: string; questId?: number; groups: ItemRequirementGroup[] };
type HideoutItemRequirement = { item: string; count: number; attributes?: { foundInRaid?: boolean } };
type HideoutLevel = {
  level: number;
  itemRequirements: HideoutItemRequirement[];
  stationLevelRequirements: { station: string; level: number }[];
  traderRequirements: { trader: string; value: number }[];
  skillRequirements: { skill: string; level: number }[];
  bonuses: { type: string; value?: number; name: string }[];
};
type HideoutStation = { id: string; normalizedName: string; levels: HideoutLevel[]; imageLink?: string };
type QuestItemsPayload = { modes: Record<"pve" | "pvp", QuestItemRequirement[]> };
const questItemsData = questRequiredItems as QuestItemsPayload;
const questWikiUrls = new Map((questCatalog as unknown as { quests: { url?: string }[] }).quests.flatMap(({ url }) => {
  if (!url) return [];
  try { return [[decodeURIComponent(new URL(url).pathname.split("/").pop() ?? "").toLowerCase(), url] as const]; }
  catch { return []; }
}));
const questWikiUrl = (page: string) => questWikiUrls.get(page.toLowerCase());
const hideoutStations = Object.values((hideoutPayload as unknown as { data: Record<string, HideoutStation> }).data)
  .sort((a, b) => a.normalizedName.localeCompare(b.normalizedName));

const stationNamesKo: Record<string, string> = {
  "air-filtering-unit": "공기 정화 장치", "bitcoin-farm": "비트코인 채굴장", "booze-generator": "주류 생산기",
  "cultist-circle": "컬티스트 서클", "defective-wall": "손상된 벽", "gear-rack": "장비 거치대",
  generator: "발전기", gym: "운동실", "hall-of-fame": "명예의 전당", heating: "난방", illumination: "조명",
  "intelligence-center": "정보 센터", lavatory: "화장실", library: "도서관", medstation: "의료실",
  "nutrition-unit": "영양 공급실", "rest-space": "휴게 공간", "scav-case": "스캐브 케이스", security: "보안",
  "shooting-range": "사격장", "solar-power": "태양광 발전", stash: "창고", vents: "환기구",
  "water-collector": "정수기", "weapon-rack": "무기 거치대", workbench: "작업대",
};
const stationName = (station: HideoutStation) => stationNamesKo[station.normalizedName] ?? station.normalizedName.replaceAll("-", " ");
const stationKey = (station: HideoutStation) => station.normalizedName.replaceAll("-", "_");
const typeLabels: Record<string, string> = { giveItem: "제출", findItem: "발견", plantItem: "설치" };
const traderNamesKo: Record<string, string> = {
  "54cb50c76803fa8b248b4571": "프라포르", "54cb57776803fa99248b456e": "테라피스트",
  "58330581ace78e27b8b10cee": "스키어", "5935c25fb3acc3127c3d8cd9": "피스키퍼",
  "5a7c2eca46aef81a7ca2145d": "메카닉", "5ac3b934156ae10c4430e83c": "레그맨",
  "5c0647fdd443bc2504c2d371": "예거",
};

function useNeededItems() {
  const [items, setItems] = useState<NeededItem[]>([]);
  useEffect(() => { fetch("/items.json").then((response) => response.json()).then(setItems).catch(() => setItems([])); }, []);
  return useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
}

function formatItemCount(count: number, item?: NeededItem) {
  return item?.normalizedName.includes("rouble") ? `${count.toLocaleString()} ₽` : `×${count.toLocaleString()}`;
}

function RequirementItemList({ ids, count, itemsById, foundInRaid = false, wikiLink }: { ids: string[]; count: number; itemsById: Map<string, NeededItem>; foundInRaid?: boolean; wikiLink?: string }) {
  if (ids.length === 1) {
    const item = itemsById.get(ids[0]);
    return <span className="progression-single-item">{item?.name ?? ids[0]} <b>{formatItemCount(count, item)}</b>{foundInRaid && <em>FIR</em>}</span>;
  }
  if (ids.length >= 5) return <div className="progression-alternatives compact"><span>{count}개 필요 · {ids.length}종 중 선택{foundInRaid ? " · FIR" : ""}</span><div>{ids.slice(0, 5).map((id) => <span key={id}>{itemsById.get(id)?.name ?? id}</span>)}</div>{wikiLink && <a href={wikiLink} target="_blank" rel="noreferrer">나머지 {ids.length - 5}종 위키에서 확인 ↗</a>}</div>;
  return <details className="progression-alternatives" open={ids.length <= 4}>
    <summary>{count}개 필요 · {ids.length}종 중 선택{foundInRaid ? " · FIR" : ""}</summary>
    <div>{ids.map((id) => {
      const item = itemsById.get(id);
      return <span key={id}>{item?.name ?? id}</span>;
    })}</div>
  </details>;
}

function upcomingHideoutRequirements(profile: ProgressionProfile) {
  return hideoutStations.flatMap((station) => {
    const current = profile.hideout[stationKey(station)] ?? (station.normalizedName === "stash" ? editionStashLevel(profile.edition) : 0);
    return station.levels.filter((level) => level.level > current && level.itemRequirements.length > 0)
      .map((next) => ({ station, current, next }));
  });
}

function hideoutBuildOrder(profile: ProgressionProfile, station: HideoutStation, stationIdMap: Map<string, HideoutStation>, traderLevelFor: (traderId: string) => number | null): number {
  const baseLevel = station.normalizedName === "stash" ? editionStashLevel(profile.edition) : 0;
  const currentLevel = Math.max(profile.hideout[stationKey(station)] ?? 0, baseLevel);
  const next = station.levels.find((level) => level.level === currentLevel + 1);
  if (!next) return 3;
  const prerequisitesMet = next.stationLevelRequirements.every((requirement) => {
    const requiredStation = stationIdMap.get(requirement.station);
    const key = requiredStation ? stationKey(requiredStation) : requirement.station.replaceAll("-", "_");
    const requiredBase = requiredStation?.normalizedName === "stash" ? editionStashLevel(profile.edition) : 0;
    return Math.max(profile.hideout[key] ?? 0, requiredBase) >= requirement.level;
  }) && next.traderRequirements.every((requirement) => (traderLevelFor(requirement.trader) ?? 0) >= requirement.value) && next.skillRequirements.every((requirement) => {
    const key = requirement.skill.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase().replaceAll(" ", "_");
    return (profile.skills[key] ?? 0) >= requirement.level;
  });
  if (!prerequisitesMet) return 2;
  const requiredItems = new Map<string, { count: number; firCount: number }>();
  for (const requirement of next.itemRequirements) {
    const entry = requiredItems.get(requirement.item) ?? { count: 0, firCount: 0 };
    entry.count += requirement.count;
    if (requirement.attributes?.foundInRaid) entry.firCount += requirement.count;
    requiredItems.set(requirement.item, entry);
  }
  const hasItems = [...requiredItems].every(([item, requirement]) => (profile.hideoutMaterials[item] ?? 0) >= requirement.count && (profile.hideoutMaterialsInRaid[item] ?? 0) >= requirement.firCount);
  return hasItems ? 0 : 1;
}

export function NeededItemsPage({ profile, completedQuests, onMaterialCountChange, onMaterialInRaidCountChange }: { profile: ProgressionProfile; completedQuests: Set<number>; onMaterialCountChange: (item: string, count: number) => void; onMaterialInRaidCountChange: (item: string, count: number) => void }) {
  const [scope, setScope] = useState<"all" | "quest" | "hideout">("all");
  const [hideoutView, setHideoutView] = useState<"stage" | "total">("stage");
  const [listView, setListView] = useState<"detail" | "total">("detail");
  const [layout, setLayout] = useState<"list" | "cards">("list");
  const [query, setQuery] = useState("");
  const [pageSize, setPageSize] = useState(20);
  const [page, setPage] = useState(1);
  const itemsById = useNeededItems();
  const mode = profile.prestigeMode === "PVE" ? "pve" : "pvp";
  const questRequirements = questItemsData.modes[mode]
    .filter((quest) => quest.questId == null || !completedQuests.has(quest.questId))
    .map((quest) => ({ ...quest, groups: quest.groups.filter((group) => group.type !== "findItem") }))
    .filter((quest) => quest.groups.length > 0);
  const hideoutRequirements = upcomingHideoutRequirements(profile);
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const matchesItems = (ids: string[]) => !normalizedQuery || ids.some((id) => {
    const item = itemsById.get(id);
    return `${item?.name ?? ""} ${item?.normalizedName ?? ""}`.toLocaleLowerCase().includes(normalizedQuery);
  });
  const visibleQuests = questRequirements.filter((quest) =>
    (scope !== "hideout") && ((!normalizedQuery || quest.title.toLocaleLowerCase().includes(normalizedQuery)) || quest.groups.some((group) => matchesItems(group.items))),
  );
  const visibleHideout = hideoutRequirements.filter(({ station, next }) =>
    scope !== "quest" && ((!normalizedQuery || stationName(station).toLocaleLowerCase().includes(normalizedQuery)) || next.itemRequirements.some((entry) => matchesItems([entry.item]))),
  );
  const aggregateMaterials = new Map<string, { count: number; firCount: number; sources: string[]; foundInRaid: boolean }>();
  for (const { station, next } of hideoutRequirements) for (const requirement of next.itemRequirements) {
    const entry = aggregateMaterials.get(requirement.item) ?? { count: 0, firCount: 0, sources: [], foundInRaid: false };
    entry.count += requirement.count;
    if (requirement.attributes?.foundInRaid) entry.firCount += requirement.count;
    entry.sources.push(`${stationName(station)} ${next.level}단계`);
    entry.foundInRaid ||= !!requirement.attributes?.foundInRaid;
    aggregateMaterials.set(requirement.item, entry);
  }
  const totalHideoutRows = [...aggregateMaterials.entries()].filter(([id]) => matchesItems([id])).map(([id, data]) => ({ id, ...data }));
  const totalRequirements = new Map<string, { count: number; firCount: number; sources: string[]; foundInRaid: boolean; wikiLink?: string }>();
  if (scope !== "hideout") for (const quest of questRequirements) {
    if (normalizedQuery && !quest.title.toLocaleLowerCase().includes(normalizedQuery) && !quest.groups.some((group) => matchesItems(group.items))) continue;
    for (const group of quest.groups) {
      const itemKey = [...group.items].sort().join("|");
      const entry = totalRequirements.get(itemKey) ?? { count: 0, firCount: 0, sources: [], foundInRaid: false, wikiLink: questWikiUrl(quest.page) };
      entry.count += group.count;
      if (group.foundInRaid) entry.firCount += group.count;
      entry.sources.push(quest.title);
      entry.foundInRaid ||= group.foundInRaid;
      totalRequirements.set(itemKey, entry);
    }
  }
  if (scope === "all") for (const { station, next } of hideoutRequirements) for (const requirement of next.itemRequirements) {
    if (!matchesItems([requirement.item]) && normalizedQuery && !stationName(station).toLocaleLowerCase().includes(normalizedQuery)) continue;
    const entry = totalRequirements.get(requirement.item) ?? { count: 0, firCount: 0, sources: [], foundInRaid: false };
    entry.count += requirement.count;
    if (requirement.attributes?.foundInRaid) entry.firCount += requirement.count;
    entry.sources.push(`${stationName(station)} ${next.level}단계`);
    entry.foundInRaid ||= !!requirement.attributes?.foundInRaid;
    totalRequirements.set(requirement.item, entry);
  }
  const combinedTotalRows = [...totalRequirements.entries()].filter(([ids]) => ids.split("|").some((id) => matchesItems([id]))).map(([ids, data]) => ({ ids: ids.split("|"), ...data }));
  const rows: NeededDisplayRow[] = [
    ...(listView === "total" && scope !== "hideout" ? combinedTotalRows.map((entry) => ({ key: `total:${entry.ids.join("|")}`, title: entry.ids.length === 1 ? itemsById.get(entry.ids[0])?.name ?? entry.ids[0] : `${entry.ids.length}종 중 선택`, tag: "앞으로 필요한 총량", optional: false, items: entry.ids, ...(entry.ids.length === 1 ? { item: entry.ids[0] } : {}), count: entry.count, foundInRaid: entry.foundInRaid, firCount: entry.firCount, sources: entry.sources, wikiLink: entry.wikiLink, node: null })) : []),
    ...(scope !== "hideout" && listView === "detail" ? visibleQuests.flatMap((quest) => quest.groups.map((group, index) => ({ key: `q:${quest.page}:${index}`, title: quest.title, tag: typeLabels[group.type] ?? group.type, optional: group.optional, wikiLink: questWikiUrl(quest.page), ...(group.items.length === 1 ? { item: group.items[0] } : {}), items: group.items, count: group.count, foundInRaid: group.foundInRaid, firCount: group.foundInRaid ? group.count : 0, node: group.items.length === 1 ? null : <RequirementItemList ids={group.items} count={group.count} foundInRaid={group.foundInRaid} itemsById={itemsById} wikiLink={questWikiUrl(quest.page)} /> }))) : []),
    ...(scope === "hideout" ? (hideoutView === "stage" ? visibleHideout.flatMap(({ station, next }) => next.itemRequirements.map((requirement, index) => ({ key: `h:${station.id}:${next.level}:${index}`, title: `${stationName(station)} · ${next.level}단계`, tag: "은신처", optional: false, item: requirement.item, items: [requirement.item], count: requirement.count, foundInRaid: !!requirement.attributes?.foundInRaid, firCount: requirement.attributes?.foundInRaid ? requirement.count : 0, node: null }))) : totalHideoutRows.map((entry) => ({ key: `ht:${entry.id}`, title: itemsById.get(entry.id)?.name ?? entry.id, tag: "전체 필요량", optional: false, item: entry.id, items: [entry.id], count: entry.count, foundInRaid: entry.foundInRaid, firCount: entry.firCount, sources: entry.sources, node: null }))) : []),
  ];
  const uniqueItemCount = new Set([
    ...visibleQuests.flatMap((quest) => quest.groups.flatMap((group) => group.items)),
    ...(scope === "hideout" && hideoutView === "total" ? totalHideoutRows.map((entry) => entry.id) : scope === "hideout" ? visibleHideout.flatMap(({ next }) => next.itemRequirements.map((requirement) => requirement.item)) : listView === "total" ? combinedTotalRows.flatMap((entry) => entry.ids) : []),
  ]).size;
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const pageRows = rows.slice((page - 1) * pageSize, page * pageSize);
  useEffect(() => setPage(1), [scope, hideoutView, listView, query, profile.prestigeMode, profile.hideout]);
  useEffect(() => { if (page > pageCount) setPage(pageCount); }, [page, pageCount]);
  return <section className="page-content progression-page"><header className="page-heading"><div><span className="eyebrow">QUESTS / HIDEOUT</span><h1>필요 아이템</h1><p>완료하지 않은 퀘스트와 남은 은신처 업그레이드에 필요한 품목과 수량입니다.</p></div><label className="progression-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="아이템 또는 퀘스트 검색" /></label></header>
    <div className="progression-summary"><div><span>필요 조건</span><b>{rows.length}</b></div><div><span>아이템 종류</span><b>{uniqueItemCount}</b></div><div><span>게임 모드</span><b>{profile.prestigeMode}</b></div><div><span>에디션</span><b>{gameEditions.find((edition) => edition.id === profile.edition)?.name}</b></div></div>
    <div className="progression-toolbar"><div className="progression-tabs"><button className={scope === "all" ? "active" : ""} onClick={() => setScope("all")}>전체</button><button className={scope === "quest" ? "active" : ""} onClick={() => setScope("quest")}>퀘스트</button><button className={scope === "hideout" ? "active" : ""} onClick={() => setScope("hideout")}>은신처</button></div>{scope === "hideout" ? <div className="progression-tabs"><button className={hideoutView === "stage" ? "active" : ""} onClick={() => setHideoutView("stage")}>단계별</button><button className={hideoutView === "total" ? "active" : ""} onClick={() => setHideoutView("total")}>앞으로 필요한 총량</button></div> : <div className="progression-tabs"><button className={listView === "detail" ? "active" : ""} onClick={() => setListView("detail")}>퀘스트별</button><button className={listView === "total" ? "active" : ""} onClick={() => setListView("total")}>앞으로 필요한 총량</button></div>}<div className="progression-tabs progression-layout-toggle"><button type="button" className={layout === "list" ? "active" : ""} aria-label="목록형 보기" aria-pressed={layout === "list"} onClick={() => setLayout("list")}><List size={15} /></button><button type="button" className={layout === "cards" ? "active" : ""} aria-label="카드형 보기" aria-pressed={layout === "cards"} onClick={() => setLayout("cards")}><Grid2x2 size={15} /></button></div></div>
    {scope === "hideout" && hideoutView === "total" && <div className="hideout-total-summary">앞으로 필요한 은신처 재료 {totalHideoutRows.length}종 · 보유 수량을 입력하면 수집 진행률에 반영됩니다.</div>}{scope !== "hideout" && listView === "total" && <div className="hideout-total-summary">앞으로 필요한 아이템 {combinedTotalRows.length}종 · 완료한 퀘스트는 제외했습니다.{scope === "all" ? " 은신처 업그레이드 재료도 포함합니다." : ""}</div>}
    <div className={`progression-list ${layout === "cards" ? "cards" : ""}`}>{pageRows.map((row) => { const item = row.item; const needed = row.count ?? 0; const firNeeded = row.firCount ?? 0; const owned = item ? profile.hideoutMaterials[item] ?? 0 : 0; const firOwned = item ? profile.hideoutMaterialsInRaid[item] ?? 0 : 0; const displayItems = row.items ?? (item ? [item] : []); const visibleDisplayItems = displayItems.length >= 5 ? displayItems.slice(0, 5) : displayItems; const hiddenItemCount = displayItems.length - visibleDisplayItems.length; return <article className={`progression-row ${displayItems.length ? "progression-item-row" : ""}`} key={row.key}>{displayItems.length ? <><div className="progression-row-heading"><div className="progression-item-icons">{visibleDisplayItems.map((id) => <img className="progression-item-icon" key={id} src={itemsById.get(id)?.icon} alt={itemsById.get(id)?.name ?? ""} title={itemsById.get(id)?.name ?? id} loading="lazy" />)}</div><div><strong>{row.title}</strong><div className="progression-item-names">{visibleDisplayItems.map((id) => <span key={id}>{itemsById.get(id)?.name ?? id}</span>)}{hiddenItemCount > 0 && <small>외 {hiddenItemCount}종</small>}</div><span>{row.tag}{row.foundInRaid ? " · 인레이드" : ""}</span>{row.sources && <small>{row.sources.join(" · ")}</small>}</div></div>{item ? <div className="hideout-progress"><div><span>필요 {formatItemCount(needed, itemsById.get(item))}</span><label>보유 총량 <input type="number" min={firOwned} step={1} value={owned} onChange={(event) => onMaterialCountChange(item, Math.max(firOwned, Math.floor(Number(event.target.value) || 0)))} /></label><b>{Math.min(needed, owned)} / {needed}</b></div><div className="fir-progress-line"><label>인레이드 보유 <input type="number" min={0} step={1} value={firOwned} onChange={(event) => onMaterialInRaidCountChange(item, Math.max(0, Math.floor(Number(event.target.value) || 0)))} /></label><b>{firNeeded > 0 ? `인레이드 필요 ${firNeeded} · ${Math.min(firNeeded, firOwned)} / ${firNeeded}` : `인레이드 보유 ${firOwned}`}</b></div><div className="inventory-progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={needed} aria-valuenow={Math.min(needed, owned)}><span className="inventory-progress-fir" style={{ width: `${Math.min(needed, firOwned) / needed * 100}%` }} /><span className="inventory-progress-regular" style={{ width: `${Math.min(Math.max(0, owned - firOwned), Math.max(0, needed - firOwned)) / needed * 100}%` }} /></div><div className="inventory-progress-legend"><span><i className="inventory-progress-fir-key" />인레이드 {Math.min(needed, firOwned)}</span><span><i className="inventory-progress-regular-key" />일반 {Math.min(Math.max(0, needed - firOwned), Math.max(0, owned - firOwned))}</span></div></div> : <div className="hideout-alternative-progress"><div className="alternative-total-progress"><strong>대체 아이템 합계 보유</strong><b>{Math.min(needed, displayItems.reduce((sum, id) => sum + (profile.hideoutMaterials[id] ?? 0), 0))} / {needed}</b><div className="inventory-progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={needed} aria-valuenow={Math.min(needed, displayItems.reduce((sum, id) => sum + (profile.hideoutMaterials[id] ?? 0), 0))}><span className="inventory-progress-fir" style={{ width: `${Math.min(needed, displayItems.reduce((sum, id) => sum + (profile.hideoutMaterialsInRaid[id] ?? 0), 0)) / needed * 100}%` }} /><span className="inventory-progress-regular" style={{ width: `${Math.min(Math.max(0, displayItems.reduce((sum, id) => sum + (profile.hideoutMaterials[id] ?? 0), 0) - displayItems.reduce((sum, id) => sum + (profile.hideoutMaterialsInRaid[id] ?? 0), 0)), Math.max(0, needed - displayItems.reduce((sum, id) => sum + (profile.hideoutMaterialsInRaid[id] ?? 0), 0))) / needed * 100}%` }} /></div><div className="inventory-progress-legend"><span><i className="inventory-progress-fir-key" />인레이드 {Math.min(needed, displayItems.reduce((sum, id) => sum + (profile.hideoutMaterialsInRaid[id] ?? 0), 0))}</span><span><i className="inventory-progress-regular-key" />일반 {Math.min(Math.max(0, needed - displayItems.reduce((sum, id) => sum + (profile.hideoutMaterialsInRaid[id] ?? 0), 0)), Math.max(0, displayItems.reduce((sum, id) => sum + (profile.hideoutMaterials[id] ?? 0), 0) - displayItems.reduce((sum, id) => sum + (profile.hideoutMaterialsInRaid[id] ?? 0), 0)))}</span></div></div>{firNeeded > 0 && <div className="alternative-fir-total">인레이드 합계 {Math.min(firNeeded, displayItems.reduce((sum, id) => sum + (profile.hideoutMaterialsInRaid[id] ?? 0), 0))} / {firNeeded}</div>}{visibleDisplayItems.map((id) => { const optionOwned = profile.hideoutMaterials[id] ?? 0; const optionFir = profile.hideoutMaterialsInRaid[id] ?? 0; const complete = optionOwned >= needed && optionFir >= firNeeded; return <div className={`hideout-alternative-option ${complete ? "complete" : ""}`} key={id}><img src={itemsById.get(id)?.icon} alt="" loading="lazy" /><strong>{itemsById.get(id)?.name ?? id}</strong><span>필요 {formatItemCount(needed, itemsById.get(id))}</span><label>보유 총량<input type="number" min={optionFir} step={1} value={optionOwned} onChange={(event) => onMaterialCountChange(id, Math.max(optionFir, Math.floor(Number(event.target.value) || 0)))} /></label><label>인레이드<input type="number" min={0} step={1} value={optionFir} onChange={(event) => onMaterialInRaidCountChange(id, Math.max(0, Math.floor(Number(event.target.value) || 0)))} />{firNeeded > 0 && <small>필요 {firNeeded}</small>}</label><em>{complete ? "충족" : `${Math.min(needed, optionOwned)} / ${needed}`}</em></div>; })}{hiddenItemCount > 0 && row.wikiLink && <a className="progression-wiki-more" href={row.wikiLink} target="_blank" rel="noreferrer">나머지 {hiddenItemCount}종 위키에서 확인 ↗</a>}</div>}</> : <><div className="progression-row-heading"><strong>{row.title}</strong><span className={row.optional ? "optional" : ""}>{row.optional ? "선택" : row.tag}</span></div>{row.node}</>}</article>; })}{!rows.length && <p className="progression-empty">검색 조건에 맞는 필요 아이템이 없습니다.</p>}</div>
    <div className="progression-pagination"><label>페이지당 표시<select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }}><option value={20}>20</option><option value={50}>50</option><option value={100}>100</option></select>개</label><div><button type="button" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>이전</button><span>{page} / {pageCount} 페이지 · {rows.length}개</span><button type="button" disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>다음</button></div></div>
    <footer className="page-footer"><span>퀘스트: Tarkov.dev · 은신처: Tarkov.dev</span><span>현재 은신처 단계 이후의 업그레이드 재료 포함</span></footer>
  </section>;
}

export function HideoutPage({ profile, onLevelChange, onMaterialCountChange, onMaterialInRaidCountChange, onBuild, traderLevelFor }: { profile: ProgressionProfile; onLevelChange: (station: string, level: number) => void; onMaterialCountChange: (item: string, count: number) => void; onMaterialInRaidCountChange: (item: string, count: number) => void; onBuild: (station: string, level: number, costs: Record<string, number>, firCosts: Record<string, number>) => void; traderLevelFor: (traderId: string) => number | null }) {
  const itemsById = useNeededItems();
  const [selectedName, setSelectedName] = useState("stash");
  const selected = hideoutStations.find((station) => station.normalizedName === selectedName) ?? hideoutStations[0];
  const stationIdMap = useMemo(() => new Map(hideoutStations.map((station) => [station.id, station])), []);
  const orderedStations = [...hideoutStations].sort((a, b) => hideoutBuildOrder(profile, a, stationIdMap, traderLevelFor) - hideoutBuildOrder(profile, b, stationIdMap, traderLevelFor) || stationName(a).localeCompare(stationName(b)));
  const levelKey = stationKey(selected);
  const baseLevel = selected.normalizedName === "stash" ? editionStashLevel(profile.edition) : 0;
  const currentLevel = Math.max(profile.hideout[levelKey] ?? 0, baseLevel);
  const maxLevel = selected.levels.length;
  const current = selected.levels.find((level) => level.level === currentLevel);
  const next = selected.levels.find((level) => level.level === currentLevel + 1);
  const stashCells = selected.normalizedName === "stash" ? Math.max(editionStashCells(profile.edition), Number(current?.bonuses.find((bonus) => bonus.type === "StashSize")?.value ?? 0)) : 0;
  const costs = Object.fromEntries((next?.itemRequirements ?? []).reduce((map, requirement) => map.set(requirement.item, (map.get(requirement.item) ?? 0) + requirement.count), new Map<string, number>()));
  const firCosts = Object.fromEntries((next?.itemRequirements ?? []).filter((requirement) => requirement.attributes?.foundInRaid).reduce((map, requirement) => map.set(requirement.item, (map.get(requirement.item) ?? 0) + requirement.count), new Map<string, number>()));
  const itemMissing = Object.entries(costs).filter(([item, count]) => (profile.hideoutMaterials[item] ?? 0) < count || (profile.hideoutMaterialsInRaid[item] ?? 0) < (firCosts[item] ?? 0));
  const stationMissing = (next?.stationLevelRequirements ?? []).filter((requirement) => {
    const station = stationIdMap.get(requirement.station);
    const key = station ? stationKey(station) : requirement.station.replaceAll("-", "_");
    const base = station?.normalizedName === "stash" ? editionStashLevel(profile.edition) : 0;
    return Math.max(profile.hideout[key] ?? 0, base) < requirement.level;
  });
  const traderMissing = (next?.traderRequirements ?? []).filter((requirement) => (traderLevelFor(requirement.trader) ?? 0) < requirement.value);
  const skillMissing = (next?.skillRequirements ?? []).filter((requirement) => {
    const key = requirement.skill.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase().replaceAll(" ", "_");
    return (profile.skills[key] ?? 0) < requirement.level;
  });
  const canBuild = !!next && !itemMissing.length && !stationMissing.length && !traderMissing.length && !skillMissing.length;
  const requestBuild = () => {
    if (!next) return;
    const missing = [
      ...itemMissing.map(([item, count]) => {
        const owned = profile.hideoutMaterials[item] ?? 0;
        const requiredFir = firCosts[item] ?? 0;
        const firOwned = profile.hideoutMaterialsInRaid[item] ?? 0;
        return `${itemsById.get(item)?.name ?? item}: 보유 ${owned}/${count}${requiredFir ? `, 인레이드 ${firOwned}/${requiredFir}` : ""}`;
      }),
      ...stationMissing.map((requirement) => `${stationIdMap.has(requirement.station) ? stationName(stationIdMap.get(requirement.station)!) : requirement.station} ${requirement.level}단계 필요`),
      ...traderMissing.map((requirement) => `${traderNamesKo[requirement.trader] ?? requirement.trader} LL${requirement.value} 필요`),
      ...skillMissing.map((requirement) => `${requirement.skill} ${requirement.level}레벨 필요`),
    ];
    if (missing.length && !window.confirm(`건설 조건이 충족되지 않았습니다.\n${missing.map((condition) => `• ${condition}`).join("\n")}\n\n그래도 ${stationName(selected)} ${next.level}단계를 건설한 것으로 표시할까요?`)) return;
    onBuild(levelKey, next.level, costs, firCosts);
  };
  return <section className="page-content progression-page hideout-page"><header className="page-heading"><div><span className="eyebrow">HIDEOUT STATUS</span><h1>은신처</h1><p>현재 모듈 단계를 기록하고 다음 업그레이드 조건을 확인합니다.</p></div><div className="hideout-edition-badge"><span>{gameEditions.find((edition) => edition.id === profile.edition)?.name}</span><b>창고 {editionStashLevel(profile.edition)}단계 시작</b></div></header>
    <div className="progression-summary"><div><span>설치 모듈</span><b>{hideoutStations.filter((station) => (profile.hideout[stationKey(station)] ?? (station.normalizedName === "stash" ? baseLevel : 0)) > 0).length} / {hideoutStations.length}</b></div><div><span>현재 선택</span><b>{stationName(selected)} {currentLevel}단계</b></div><div><span>창고 크기</span><b>{stashCells ? `10 × ${stashCells / 10}` : "—"}</b></div></div>
    <div className="hideout-layout"><div className="hideout-grid">{orderedStations.map((station) => {
      const key = stationKey(station);
      const base = station.normalizedName === "stash" ? editionStashLevel(profile.edition) : 0;
      const level = Math.max(profile.hideout[key] ?? 0, base);
      return <article key={station.id} className={`hideout-card ${selectedName === station.normalizedName ? "selected" : ""}`} onClick={() => setSelectedName(station.normalizedName)}>
        <button type="button" className="hideout-card-title" onClick={() => setSelectedName(station.normalizedName)}><strong>{stationName(station)}</strong><span>{level} / {station.levels.length}</span></button>
        <label>현재 단계<select value={level} onClick={(event) => event.stopPropagation()} onChange={(event) => onLevelChange(key, Math.max(base, Number(event.target.value)))}>{Array.from({ length: station.levels.length + 1 }, (_, index) => index).filter((value) => value >= base && value <= level).map((value) => <option key={value} value={value}>{value === 0 ? "미건설" : `${value}단계`}</option>)}</select></label>
      </article>;
    })}</div>
      <aside className="hideout-detail"><span className="eyebrow">{selected.normalizedName.replaceAll("-", " ").toUpperCase()}</span><h2>{stationName(selected)}</h2><p>현재 {currentLevel} / {maxLevel}단계{stashCells ? ` · 창고 10 × ${stashCells / 10}` : ""}</p>
        {next ? <><h3>다음 업그레이드 · {next.level}단계</h3>{next.itemRequirements.length > 0 && <div className="hideout-materials">{next.itemRequirements.map((requirement, index) => { const owned = profile.hideoutMaterials[requirement.item] ?? 0; const firOwned = profile.hideoutMaterialsInRaid[requirement.item] ?? 0; return <div key={`${requirement.item}-${index}`}><RequirementItemList ids={[requirement.item]} count={requirement.count} foundInRaid={!!requirement.attributes?.foundInRaid} itemsById={itemsById} /><label className="hideout-stock">보유 총량<input type="number" min={firOwned} step={1} value={owned} onChange={(event) => onMaterialCountChange(requirement.item, Math.max(firOwned, Math.floor(Number(event.target.value) || 0)))} /></label>{requirement.attributes?.foundInRaid && <label className="hideout-stock">인레이드 보유<input type="number" min={0} step={1} value={firOwned} onChange={(event) => onMaterialInRaidCountChange(requirement.item, Math.max(0, Math.floor(Number(event.target.value) || 0))) } /><span>필요 {requirement.count}개</span></label>}</div>; })}</div>}
          {next.stationLevelRequirements.length > 0 && <div className="hideout-prerequisites"><strong>모듈 조건</strong>{next.stationLevelRequirements.map((requirement) => { const station = stationIdMap.get(requirement.station); return <span key={requirement.station}>{station ? stationName(station) : requirement.station} {requirement.level}단계</span>; })}</div>}
          {next.traderRequirements.map((requirement, index) => <p key={index} className={`hideout-requirement ${(traderLevelFor(requirement.trader) ?? 0) < requirement.value ? "missing" : ""}`}>{traderNamesKo[requirement.trader] ?? requirement.trader} LL{requirement.value} · 현재 LL{traderLevelFor(requirement.trader) ?? 0}</p>)}
          {next.skillRequirements.map((requirement, index) => { const key = requirement.skill.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase().replaceAll(" ", "_"); return <p key={index} className={`hideout-requirement ${(profile.skills[key] ?? 0) < requirement.level ? "missing" : ""}`}>{requirement.skill} {requirement.level}레벨 · 현재 {profile.skills[key] ?? 0}</p>; })}
          {next.stationLevelRequirements.length > 0 && stationMissing.length > 0 && <p className="hideout-blocked">모듈 선행 조건을 충족해야 건설할 수 있습니다.</p>}
          {itemMissing.length > 0 && <p className="hideout-blocked">건설 재료 보유량이 부족합니다.</p>}
          <button type="button" className={`hideout-build${canBuild ? "" : " blocked"}`} onClick={requestBuild}>건설하기 · {next.level}단계</button>
        </> : <div className="hideout-max-level">최고 단계입니다.</div>}
        {selected.normalizedName === "stash" && <p className="hideout-bonus">현재 창고 크기 · {stashCells}칸</p>}
      </aside>
    </div>
    <footer className="page-footer"><span>은신처 단계와 업그레이드 조건: Tarkov.dev</span><span>단계 변경은 프로필에 자동 저장됩니다.</span></footer>
  </section>;
}
