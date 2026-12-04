import { useEffect, useMemo, useState } from "react";
import { ArrowDownToLine, Plus, Save, Trash2, Crosshair } from "lucide-react";
import "./weapon-presets.css";

type WeaponSlot = { id: string; name: string; required?: boolean; allowedItems: string[] };
type PresetItem = { id: string; name: string; normalizedName: string; types: string[]; basePrice: number | null; icon: string; weight?: number | null; properties?: { ergonomics?: number; recoilVertical?: number; recoilHorizontal?: number; recoilModifier?: number; accuracyModifier?: number }; weaponSlots?: WeaponSlot[] };
type WeaponPreset = { id: string; name: string; weaponId: string; parts: Record<string, string> };
type MarketPrice = { id: string; lastLowPrice?: number; avg24hPrice?: number; traderHighPrice?: number };
type LoadoutImportEntry = { itemId: string; category: "weapon" | "mods"; quantity: number; weaponId?: string; slotNames?: string[] };
const PRESET_KEY = "fieldnote.weaponPresets";
const LOADOUT_KEY = "fieldnote.loadout";
function readPresets(): WeaponPreset[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(PRESET_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((preset): preset is WeaponPreset => preset && typeof preset.id === "string" && typeof preset.name === "string" && typeof preset.weaponId === "string" && preset.parts && typeof preset.parts === "object") : [];
  } catch { return []; }
}
function getSlotLabel(name: string) { return name.replace(/^MOD_?/i, "").replaceAll("_", " ").toLocaleLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()); }
function getPrice(item: PresetItem | undefined, market: MarketPrice | undefined) {
  if (market?.lastLowPrice) return market.lastLowPrice;
  if (market?.avg24hPrice) return market.avg24hPrice;
  if (market?.traderHighPrice) return market.traderHighPrice;
  return item?.basePrice ?? 0;
}

export function WeaponPresetsPage({ marketItems, onImportToLoadout }: { marketItems: MarketPrice[]; onImportToLoadout: () => void }) {
  const [items, setItems] = useState<PresetItem[]>([]);
  const [presets, setPresets] = useState<WeaponPreset[]>(readPresets);
  const [selectedId, setSelectedId] = useState("");
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const marketById = useMemo(() => new Map(marketItems.map((item) => [item.id, item])), [marketItems]);
  const weapons = useMemo(() => items.filter((item) => item.types.includes("gun")).sort((a, b) => a.name.localeCompare(b.name)), [items]);
  const selected = presets.find((preset) => preset.id === selectedId) ?? presets[0];
  const weapon = selected ? itemById.get(selected.weaponId) : undefined;
  const slots = weapon?.weaponSlots ?? [];
  const equippedParts = useMemo(() => {
    const result: PresetItem[] = [];
    const visit = (availableSlots: WeaponSlot[], parentPath = "") => availableSlots.forEach((slot) => {
      const key = parentPath ? `${parentPath}/${slot.id}` : slot.id;
      const item = itemById.get(selected?.parts[key] ?? "");
      if (item) { result.push(item); visit(item.weaponSlots ?? [], key); }
    });
    visit(slots);
    return result;
  }, [itemById, selected, slots]);
  const totalValue = weapon ? getPrice(weapon, marketById.get(weapon.id)) + equippedParts.reduce((sum, mod) => sum + getPrice(mod, marketById.get(mod.id)), 0) : 0;
  const statDelta = equippedParts.reduce((sum, part) => ({
    ergonomics: sum.ergonomics + (part.properties?.ergonomics ?? 0),
    recoilModifier: sum.recoilModifier + (part.properties?.recoilModifier ?? 0),
    accuracyModifier: sum.accuracyModifier + (part.properties?.accuracyModifier ?? 0),
    weight: sum.weight + (part.weight ?? 0),
  }), { ergonomics: 0, recoilModifier: 0, accuracyModifier: 0, weight: 0 });
  const totalWeight = weapon ? (weapon.weight ?? 0) + statDelta.weight : 0;
  useEffect(() => { fetch("/items.json").then((response) => response.json() as Promise<PresetItem[]>).then(setItems).catch(() => setItems([])); }, []);
  useEffect(() => { localStorage.setItem(PRESET_KEY, JSON.stringify(presets)); }, [presets]);
  useEffect(() => { if (presets.length && !presets.some((preset) => preset.id === selectedId)) setSelectedId(presets[0].id); }, [presets, selectedId]);

  const updateSelected = (patch: Partial<WeaponPreset>) => {
    if (!selected) return;
    setPresets((current) => current.map((preset) => preset.id === selected.id ? { ...preset, ...patch } : preset));
  };
  const addPreset = () => {
    const firstWeapon = weapons[0];
    const preset: WeaponPreset = { id: `weapon-preset-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name: `무기 프리셋 ${presets.length + 1}`, weaponId: firstWeapon?.id ?? "", parts: {} };
    setPresets((current) => [...current, preset]);
    setSelectedId(preset.id);
  };
  const removePreset = () => {
    if (!selected) return;
    setPresets((current) => current.filter((preset) => preset.id !== selected.id));
    setSelectedId("");
  };
  const importPreset = () => {
    if (!selected || !weapon) return;
    const additions: LoadoutImportEntry[] = [
      { itemId: weapon.id, category: "weapon" as const, quantity: 1 },
      ...equippedParts.map((part) => ({ itemId: part.id, category: "mods" as const, quantity: 1, weaponId: weapon.id, slotNames: [part.name] })),
    ];
    let existing: { itemId: string; category: string; quantity: number; weaponId?: string; slotNames?: string[] }[] = [];
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(LOADOUT_KEY) ?? "[]");
      if (Array.isArray(parsed)) existing = parsed.filter((entry) => entry && typeof entry.itemId === "string");
    } catch { existing = []; }
    const keys = new Set(existing.map((entry) => `${entry.weaponId ?? ""}:${entry.itemId}`));
    for (const entry of additions) {
      const key = `${entry.weaponId ?? ""}:${entry.itemId}`;
      if (!keys.has(key)) { existing.push(entry); keys.add(key); }
    }
    localStorage.setItem(LOADOUT_KEY, JSON.stringify(existing));
    onImportToLoadout();
  };

  const renderSlots = (availableSlots: WeaponSlot[], parentPath = ""): JSX.Element[] => availableSlots.map((slot) => {
    const key = parentPath ? `${parentPath}/${slot.id}` : slot.id;
    const compatible = [...new Set(slot.allowedItems)].map((id) => itemById.get(id)).filter((item): item is PresetItem => !!item).sort((a, b) => a.name.localeCompare(b.name));
    const part = itemById.get(selected?.parts[key] ?? "");
    return <article key={key} className={parentPath ? "weapon-slot-nested" : ""}><div className="weapon-slot-heading"><strong>{getSlotLabel(slot.name)}</strong><span>{slot.required ? "필수 슬롯" : "선택 슬롯"} · 호환 {compatible.length}종</span></div><div className="weapon-slot-select"><img src={part?.icon ?? ""} alt="" /><select value={selected?.parts[key] ?? ""} onChange={(event) => updateSelected({ parts: { ...(selected?.parts ?? {}), [key]: event.target.value } })}><option value="">부품 선택 안 함</option>{compatible.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>{part && <b>{getPrice(part, marketById.get(part.id)).toLocaleString()} ₽</b>}</div>{part?.weaponSlots?.length ? <div className="weapon-slot-children">{renderSlots(part.weaponSlots, key)}</div> : null}</article>;
  });

  return <section className="page-content weapon-presets-page">
    <header className="page-heading"><div><span className="eyebrow">WEAPON BUILDS / WORKBENCH</span><h1>무기 프리셋</h1><p>무기를 고르고 호환 슬롯별 부품을 장착해 모딩을 연습합니다. 저장한 프리셋은 장비 가치 페이지로 가져올 수 있습니다.</p></div><button type="button" className="weapon-preset-add" onClick={addPreset}><Plus size={15} /> 프리셋 추가</button></header>
    {!items.length ? <div className="polymarket-empty">무기와 부품 데이터를 불러오는 중입니다.</div> : <div className="weapon-preset-layout">
      <nav className="weapon-preset-list panel" aria-label="저장한 무기 프리셋">{presets.map((preset) => { const presetWeapon = itemById.get(preset.weaponId); return <button type="button" key={preset.id} className={selected?.id === preset.id ? "active" : ""} onClick={() => setSelectedId(preset.id)}><Crosshair size={17} /><span><strong>{preset.name}</strong><small>{presetWeapon?.name ?? "무기를 선택하세요"}</small></span></button>; })}{!presets.length && <p>저장한 프리셋이 없습니다.</p>}</nav>
      {selected ? <main className="weapon-preset-editor panel"><header><div><span className="eyebrow">BUILD CONFIGURATION</span><h2>프리셋 설정</h2></div><div><button type="button" className="weapon-preset-delete" onClick={removePreset}><Trash2 size={14} /> 삭제</button><button type="button" className="weapon-preset-import" disabled={!weapon} onClick={importPreset}><ArrowDownToLine size={14} /> 장비 가치로 불러오기</button></div></header>
        <label className="weapon-preset-name">프리셋 이름<input value={selected.name} onChange={(event) => updateSelected({ name: event.target.value })} maxLength={48} /></label>
        <label className="weapon-preset-weapon">무기 선택<select value={selected.weaponId} onChange={(event) => updateSelected({ weaponId: event.target.value, parts: {} })}><option value="">무기를 선택하세요</option>{weapons.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        {weapon && <><section className="weapon-build-summary"><img src={weapon.icon} alt="" /><div><span className="eyebrow">{weapon.types.filter((type) => ["gun"].includes(type)).join(" · ").toUpperCase()}</span><strong>{weapon.name}</strong><small>{slots.length ? `${slots.length}개 모딩 슬롯` : "등록된 호환 슬롯 없음"}</small></div><b>{totalValue.toLocaleString()} ₽</b></section>
          {slots.length ? <div className="weapon-slot-list">{renderSlots(slots)}</div> : <p className="weapon-preset-no-slots">이 무기는 현재 아이템 데이터에 호환 가능한 모딩 슬롯이 없습니다.</p>}
          <section className="weapon-stat-comparison"><h3>기본 무기 대비 성능 변화</h3><div><span>반동</span><strong>{weapon.properties?.recoilVertical ?? "—"} → {weapon.properties?.recoilVertical == null ? "—" : Math.round(weapon.properties.recoilVertical * (1 + statDelta.recoilModifier / 100))}</strong><small>{statDelta.recoilModifier > 0 ? "+" : ""}{statDelta.recoilModifier.toFixed(1)}%</small></div><div><span>인체공학</span><strong>{weapon.properties?.ergonomics ?? "—"} → {weapon.properties?.ergonomics == null ? "—" : (weapon.properties.ergonomics + statDelta.ergonomics).toFixed(1)}</strong><small>{statDelta.ergonomics > 0 ? "+" : ""}{statDelta.ergonomics.toFixed(1)}</small></div><div><span>무게</span><strong>{(weapon.weight ?? 0).toFixed(2)} → {totalWeight.toFixed(2)} kg</strong><small>+{statDelta.weight.toFixed(2)} kg</small></div><div><span>정확도</span><strong>기본값 → {statDelta.accuracyModifier > 0 ? "+" : ""}{statDelta.accuracyModifier.toFixed(1)}%</strong><small>{statDelta.accuracyModifier > 0 ? "+" : ""}{statDelta.accuracyModifier.toFixed(1)}%</small></div><p>아이템 데이터에 있는 부품 보정치를 합산한 참고값입니다. 실제 게임 계산과 패치에 따라 차이가 날 수 있습니다.</p></section>
        </>}
        <footer><Save size={14} /> 변경 사항은 자동 저장됩니다. 시세는 최근 최저가를 우선 사용하며, 프리셋 가져오기는 현재 장비 세팅에 없는 무기·부품만 추가합니다.</footer>
      </main> : <div className="weapon-preset-empty panel"><Crosshair size={28} /><strong>무기 프리셋을 추가하세요.</strong><span>무기를 선택하면 호환 슬롯과 부품 목록이 표시됩니다.</span></div>}
    </div>}
  </section>;
}
