import { useEffect, useMemo, useState } from "react";
import { Backpack, Plus, Search, Trash2 } from "lucide-react";
import "./loadout.css";

type LoadoutCategory = "weapon" | "armor" | "plate" | "helmet" | "rig" | "backpack" | "mods" | "medical" | "ammo" | "other";
type LoadoutItem = { id: string; name: string; normalizedName: string; types: string[]; basePrice: number | null; basePriceSource?: "shop" | "flea" | "barter" | "gp" | null; traderPrice?: number | null; priceUnavailable?: boolean; icon: string; properties: Record<string, unknown>; weaponSlots?: { id: string; name: string; allowedItems: string[] }[] };
type LoadoutEntry = { itemId: string; category: LoadoutCategory; quantity: number; weaponId?: string; slotNames?: string[] };
export type LoadoutMarketPrice = { id: string; lastLowPrice?: number; avg24hPrice?: number; traderHighPrice?: number };
const STORAGE_KEY = "fieldnote.loadout";
const categories: { id: LoadoutCategory; label: string }[] = [
  { id: "weapon", label: "무기" }, { id: "armor", label: "방탄복" }, { id: "plate", label: "방탄판" }, { id: "helmet", label: "방탄모·파츠" },
  { id: "rig", label: "방탄리그·전술 조끼" }, { id: "backpack", label: "배낭" }, { id: "mods", label: "무기 부품" },
  { id: "medical", label: "치료 아이템" }, { id: "ammo", label: "탄약·탄창" }, { id: "other", label: "기타 장비" },
];
function readEntries(): LoadoutEntry[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((entry): entry is LoadoutEntry => entry && typeof entry.itemId === "string" && categories.some((category) => category.id === entry.category)).map((entry) => ({ ...entry, quantity: Math.max(1, Math.floor(Number(entry.quantity) || 1)) })) : [];
  } catch { return []; }
}
function itemMatchesCategory(item: LoadoutItem, category: LoadoutCategory) {
  const types = item.types;
  if (category === "weapon") return types.includes("gun");
  if (category === "armor") return types.includes("armor") && !types.includes("helmet");
  if (category === "plate") return types.includes("armorPlate");
  if (category === "helmet") return types.includes("helmet") || (item.properties.propertiesType === "ItemPropertiesArmorAttachment" && (item.properties.zones as string[] | undefined)?.some((zone) => /Collider Type (Head|Eyes|Jaw|Ears|Neck|Parietal|BackHead)/.test(zone)) === true);
  if (category === "rig") return types.includes("rig");
  if (category === "backpack") return types.includes("backpack");
  if (category === "mods") return types.includes("mods");
  if (category === "medical") return types.includes("meds") || types.includes("injectors");
  if (category === "ammo") return types.includes("ammo") || types.includes("ammoBox");
  return !["gun", "armor", "armorPlate", "helmet", "rig", "backpack", "mods", "meds", "injectors", "ammo", "ammoBox"].some((type) => types.includes(type));
}
const entryKey = (entry: LoadoutEntry) => `${entry.weaponId ?? ""}:${entry.itemId}`;
function slotLabel(name: string) { return name.replace(/^MOD_?/i, "").replaceAll("_", " ").toLocaleLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()); }
function itemUnitPrice(item: LoadoutItem, market: LoadoutMarketPrice | undefined) {
  const fleaPrice = Number(market?.lastLowPrice) || 0;
  const traderPrice = Number(item.traderPrice) || 0;
  const availablePrices = [fleaPrice, traderPrice].filter((price) => price > 0);
  if (availablePrices.length) return { value: Math.min(...availablePrices), source: fleaPrice > 0 && (traderPrice <= 0 || fleaPrice <= traderPrice) ? "플리마켓 최저가" : "상점 구매가" };
  if (item.basePrice) return { value: item.basePrice, source: item.basePriceSource === "flea" ? "플리마켓 최저가" : item.basePriceSource === "shop" ? "상점 구매가" : item.basePriceSource === "gp" ? "GP 코인 기준가" : "교환 재료 가치" };
  return { value: 0, source: item.priceUnavailable ? "가격 책정불가 (+α)" : "시세 없음" };
}

export function LoadoutPage({ marketItems, updatedAt, loading }: { marketItems: LoadoutMarketPrice[]; updatedAt: Date | null; loading: boolean }) {
  const [items, setItems] = useState<LoadoutItem[]>([]);
  const [entries, setEntries] = useState<LoadoutEntry[]>(readEntries);
  const [category, setCategory] = useState<LoadoutCategory>("weapon");
  const [query, setQuery] = useState("");
  const [selectedWeaponId, setSelectedWeaponId] = useState("");
  const marketById = useMemo(() => new Map(marketItems.map((item) => [item.id, item])), [marketItems]);
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const weaponEntries = entries.filter((entry) => entry.category === "weapon");
  const selectedWeapon = itemById.get(selectedWeaponId);
  const compatibleSlotsByItem = useMemo(() => {
    const result = new Map<string, string[]>();
    for (const slot of selectedWeapon?.weaponSlots ?? []) for (const itemId of slot.allowedItems) result.set(itemId, [...(result.get(itemId) ?? []), slotLabel(slot.name)]);
    return result;
  }, [selectedWeapon]);
  useEffect(() => { fetch("/items.json").then((response) => response.json() as Promise<LoadoutItem[]>).then(setItems).catch(() => setItems([])); }, []);
  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(entries)); }, [entries]);
  useEffect(() => { if (!weaponEntries.some((entry) => entry.itemId === selectedWeaponId)) setSelectedWeaponId(weaponEntries[0]?.itemId ?? ""); }, [entries, selectedWeaponId]);
  const matches = useMemo(() => items.filter((item) => (category === "mods" ? compatibleSlotsByItem.has(item.id) : itemMatchesCategory(item, category)) && `${item.name} ${item.normalizedName}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).sort((a, b) => a.name.localeCompare(b.name)).slice(0, category === "mods" ? 200 : 18), [items, category, query, compatibleSlotsByItem]);
  const totalValue = entries.reduce((sum, entry) => { const item = itemById.get(entry.itemId); return sum + (item ? itemUnitPrice(item, marketById.get(item.id)).value * entry.quantity : 0); }, 0);
  const unpricedCount = entries.filter((entry) => itemById.get(entry.itemId)?.priceUnavailable).length;
  const addItem = (item: LoadoutItem) => {
    if (category === "weapon") { setSelectedWeaponId(item.id); setCategory("mods"); }
    setEntries((current) => {
    const weaponId = category === "mods" ? selectedWeaponId : undefined;
    const existing = current.find((entry) => entry.itemId === item.id && entry.weaponId === weaponId);
    if (existing) return current.map((entry) => entryKey(entry) === entryKey(existing) ? { ...entry, quantity: entry.quantity + 1 } : entry);
    return [...current, { itemId: item.id, category, quantity: 1, ...(weaponId ? { weaponId, slotNames: compatibleSlotsByItem.get(item.id) ?? [] } : {}) }];
    });
  };
  const setQuantity = (key: string, quantity: number) => setEntries((current) => current.map((entry) => entryKey(entry) === key ? { ...entry, quantity: Math.max(1, Math.floor(quantity || 1)) } : entry));
  const categoryLabel = (id: LoadoutCategory) => categories.find((candidate) => candidate.id === id)?.label ?? "장비";

  return <section className="page-content loadout-page">
    <header className="page-heading"><div><span className="eyebrow">OPERATOR LOADOUT / VALUE</span><h1>장비 가치</h1><p>착용·휴대할 장비와 무기, 치료 아이템, 탄약을 등록하고 현재 시세 기준 가치를 확인합니다.</p></div></header>
    <section className="loadout-summary"><article><span>세팅 총 가치</span><strong>{totalValue.toLocaleString() + (unpricedCount > 0 ? " +\u03B1" : "")} ₽</strong><small>항목별 수량 포함</small></article><article><span>등록 항목</span><strong>{entries.length}종</strong><small>총 {entries.reduce((sum, entry) => sum + entry.quantity, 0)}개</small></article><article><span>가격 정보</span><strong>{loading ? "갱신 중" : updatedAt ? "연결됨" : "대기 중"}</strong><small>{updatedAt ? `마지막 갱신 ${updatedAt.toLocaleTimeString()}` : "플리마켓 시세를 불러오는 중입니다."}</small></article></section>

    <div className="loadout-layout"><section className="loadout-picker panel"><header><div><span className="eyebrow">ADD TO LOADOUT</span><h2>아이템 추가</h2></div><Plus size={18} /></header><div className="loadout-category-list">{categories.map((option) => <button type="button" key={option.id} className={category === option.id ? "active" : ""} onClick={() => setCategory(option.id)}>{option.label}</button>)}</div>{category === "mods" && <label className="loadout-weapon-select">호환 기준 무기<select value={selectedWeaponId} onChange={(event) => setSelectedWeaponId(event.target.value)}><option value="">무기 선택</option>{weaponEntries.map((entry) => { const weapon = itemById.get(entry.itemId); return weapon ? <option key={entry.itemId} value={entry.itemId}>{weapon.name}</option> : null; })}</select>{selectedWeapon && <small>{selectedWeapon.weaponSlots?.length ?? 0}개 슬롯 호환 부품</small>}</label>}<label className="loadout-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="아이템 이름 검색" /></label><div className="loadout-search-results">{matches.map((item) => <article key={item.id}><img src={item.icon} alt="" loading="lazy" /><span><strong>{item.name}</strong><small>{category === "mods" ? (compatibleSlotsByItem.get(item.id) ?? []).join(" / ") : categoryLabel(category)} · {itemUnitPrice(item, marketById.get(item.id)).source}</small></span><button type="button" aria-label={`${item.name} 추가`} onClick={() => addItem(item)}><Plus size={16} /></button></article>)}{!items.length && <p>아이템 데이터를 불러오는 중입니다.</p>}{category === "mods" && !selectedWeapon && <p>먼저 무기 카테고리에서 무기를 추가하세요.</p>}{category === "mods" && selectedWeapon && !selectedWeapon.weaponSlots?.length && <p>이 무기의 호환 부품 데이터가 없습니다.</p>}{items.length > 0 && !matches.length && (category !== "mods" || (!!selectedWeapon && !!selectedWeapon.weaponSlots?.length)) && <p>호환되는 부품 또는 검색 결과가 없습니다.</p>}</div></section>

      <section className="loadout-list panel"><header><div><span className="eyebrow">CURRENT KIT</span><h2>현재 장비 세팅</h2></div><button type="button" className="loadout-clear" disabled={!entries.length} onClick={() => setEntries([])}><Trash2 size={14} /> 전체 비우기</button></header>{entries.length ? <div className="loadout-entries">{entries.map((entry) => { const item = itemById.get(entry.itemId); if (!item) return null; const price = itemUnitPrice(item, marketById.get(item.id)); return <article key={entryKey(entry)}><img src={item.icon} alt="" loading="lazy" /><div className="loadout-item-name"><strong>{item.name}</strong><small>{entry.weaponId ? (itemById.get(entry.weaponId)?.name ?? "무기") + " 부품 · " + (entry.slotNames ?? []).join(", "): categoryLabel(entry.category)} · 개당 {price.value.toLocaleString()} ₽ ({price.source})</small></div><label><span>수량</span><input type="number" min="1" step="1" value={entry.quantity} onChange={(event) => setQuantity(entryKey(entry), Number(event.target.value))} /></label><b className="loadout-item-total">{(price.value * entry.quantity).toLocaleString()} ₽</b><button type="button" aria-label={`${item.name} 삭제`} onClick={() => setEntries((current) => current.filter((row) => entryKey(row) !== entryKey(entry)))}><Trash2 size={15} /></button></article>; })}</div> : <div className="loadout-empty"><Backpack size={28} /><strong>세팅한 장비가 없습니다.</strong><span>왼쪽에서 아이템을 검색해 추가하세요.</span></div>}
        <footer><span>가격 우선순위: 최근 최저가 → 24시간 평균 → 상인 판매가 → 기준가</span><span>세팅은 이 기기에 자동 저장됩니다.</span></footer>
      </section></div>
  </section>;
}
