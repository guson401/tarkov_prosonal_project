import { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import "./cultist-circle.css";

type Item = { id: string; name: string; normalizedName: string; basePrice: number | null; icon: string; wikiLink: string };
type RecipeItem = { name: string; itemId: string | null };
type Sacrifice = { id: string; inputItems: RecipeItem[]; outputItems: RecipeItem[]; duration: string; wikiLink: string };
const wikiUrl = "https://escapefromtarkov.fandom.com/wiki/Hideout#Cultist_Circle";
const formatRoubles = (value: number) => `${Math.round(value).toLocaleString()} ₽`;

function ritual(value: number) {
  if (value >= 400000) return { duration: "6시간 또는 14시간", result: "25% 확률로 진행 중 퀘스트·미완성 은신처 아이템(6시간), 그 외 14시간", tier: "퀘스트·은신처 보상 구간" };
  if (value >= 350001) return { duration: "14시간", result: "희귀·고가 아이템 획득 확률 증가", tier: "희귀 보상 구간" };
  if (value >= 200001) return { duration: "12시간", result: "제물 가치에 따른 보상", tier: "" };
  if (value >= 100001) return { duration: "8시간", result: "제물 가치에 따른 보상", tier: "" };
  if (value >= 50001) return { duration: "5시간", result: "제물 가치에 따른 보상", tier: "" };
  if (value >= 25001) return { duration: "4시간", result: "제물 가치에 따른 보상", tier: "" };
  if (value >= 10001) return { duration: "3시간", result: "제물 가치에 따른 보상", tier: "" };
  return { duration: "2시간", result: "제물 가치에 따른 보상", tier: "" };
}

function CultistRecipeRow({ entry, byId }: { entry: Sacrifice; byId: Map<string, Item> }) {
  const renderItems = (list: RecipeItem[]) => list.map((part, index) => {
    const item = part.itemId ? byId.get(part.itemId) : undefined;
    return <span className="cultist-recipe-item" key={part.name + index}>{item?.icon ? <img src={item.icon} alt="" loading="lazy" /> : <span className="cultist-recipe-no-icon">?</span>}<b>{part.name}</b></span>;
  });
  return <article className="cultist-recipe-row"><div className="cultist-recipe-group">{renderItems(entry.inputItems)}</div><span className="cultist-recipe-arrow">→</span><div className="cultist-recipe-group">{renderItems(entry.outputItems)}</div><span className="cultist-recipe-duration">{entry.duration}</span></article>;
}

function CultistRewardTable() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);
  const rows = [
    ["₽0–10,000", "2시간", "기본 보상"],
    ["₽10,001–25,000", "3시간", "기본 보상"],
    ["₽25,001–50,000", "4시간", "기본 보상"],
    ["₽50,001–100,000", "5시간", "기본 보상"],
    ["₽100,001–200,000", "8시간", "기본 보상"],
    ["₽200,001–350,000", "12시간", "기본 보상"],
    ["₽350,001–399,999", "14시간", "희귀·고가 보상 확률 증가"],
    ["₽400,000 이상", "6시간 또는 14시간", "25%: 진행 중 퀘스트·미완성 은신처 아이템 (6시간), 그 외 14시간"],
  ];
  return <><button type="button" className="cultist-reward-open" onClick={() => setOpen(true)}>보상 기준표</button>{open && <div className="cultist-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}><section className="cultist-reward-modal" role="dialog" aria-modal="true" aria-labelledby="cultist-reward-title"><header><div><span className="eyebrow">SACRIFICE VALUE / REWARDS</span><h2 id="cultist-reward-title">제물 합산 기준가별 보상</h2></div><button type="button" className="cultist-modal-close" aria-label="닫기" onClick={() => setOpen(false)}><X size={18} /></button></header><div className="cultist-reward-table-wrap"><table><thead><tr><th>제물 합산 기준가</th><th>의식 시간</th><th>보상 변경</th></tr></thead><tbody>{rows.map(([value, duration, reward]) => <tr key={value}><td>{value}</td><td>{duration}</td><td>{reward}</td></tr>)}</tbody></table></div><p>기준가는 최대 5개 제물의 데이터베이스 가격 합계입니다. Sacred Amulet 사용 시 기준가가 15% 증가하며, Hideout Management 스킬 보너스는 추가 계산식이 확인되지 않아 표에 반영하지 않았습니다.</p><a href={wikiUrl} target="_blank" rel="noreferrer">영문 위키 원문 ↗</a></section></div>}</>;
}

export function CultistCirclePage() {
  const [items, setItems] = useState<Item[]>([]);
  const [unique, setUnique] = useState<Sacrifice[]>([]);
  const [slots, setSlots] = useState<(string | null)[]>(Array(5).fill(null));
  const [query, setQuery] = useState("");
  const [amulet, setAmulet] = useState(false);
  const [picker, setPicker] = useState<number | null>(null);
  useEffect(() => {
    fetch("/items.json").then((r) => r.json()).then((data: Item[]) => setItems(data)).catch(() => setItems([]));
    fetch("/cultist-circle.json").then((r) => r.json()).then((data: Sacrifice[]) => setUnique(data)).catch(() => setUnique([]));
  }, []);
  const byId = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const chosen = slots.flatMap((id) => id ? [byId.get(id)].filter((item): item is Item => Boolean(item)) : []);
  const baseValue = chosen.reduce((sum, item) => sum + (item.basePrice ?? 0), 0);
  const totalValue = baseValue * (amulet ? 1.15 : 1);
  const estimate = ritual(totalValue);
  const matches = useMemo(() => items.filter((item) => item.basePrice != null && `${item.name} ${item.normalizedName}`.toLowerCase().includes(query.trim().toLowerCase())).sort((a, b) => a.name.localeCompare(b.name)).slice(0, 80), [items, query]);

  return <section className="page-content cultist-page">
    <header className="page-heading"><div><span className="eyebrow">HIDEOUT / RITUAL</span><h1>컬티스트 서클</h1><p>제물 최대 5개의 기준가를 합산해 의식 시간과 보상 구간을 확인합니다.</p></div><a href={wikiUrl} target="_blank" rel="noreferrer">영문 위키 ↗</a></header>
    <div className="cultist-layout">
      <section className="cultist-calculator panel"><div className="cultist-panel-heading"><div><span className="eyebrow">SACRIFICE CALCULATOR</span><h2>제물 구성</h2></div><span>{chosen.length} / 5</span></div>
        <div className="cultist-slots">{slots.map((id, index) => { const item = id ? byId.get(id) : null; return <div className={`cultist-slot ${item ? "filled" : ""}`} key={index}>{item ? <><img src={item.icon} alt="" /><div className="cultist-slot-name"><b>{item.name}</b><small>{formatRoubles(item.basePrice ?? 0)}</small></div><button type="button" aria-label="제물 제거" onClick={() => setSlots((old) => old.map((entry, i) => i === index ? null : entry))}><X size={16} /></button></> : <button type="button" className="cultist-add" onClick={() => { setPicker(index); setQuery(""); }}><span>+</span><b>제물 추가</b></button>}</div>; })}</div>
        {picker !== null && <div className="cultist-picker"><label><Search size={16} /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="아이템 이름 검색" /><button type="button" onClick={() => setPicker(null)} aria-label="닫기"><X size={16} /></button></label><div className="cultist-picker-results">{matches.map((item) => <button type="button" key={item.id} onClick={() => { setSlots((old) => old.map((entry, i) => i === picker ? item.id : entry)); setPicker(null); }}><img src={item.icon} alt="" /><span>{item.name}</span><b>{formatRoubles(item.basePrice ?? 0)}</b></button>)}</div></div>}
        <label className="cultist-amulet"><input type="checkbox" checked={amulet} onChange={(event) => setAmulet(event.target.checked)} /><span><b>Sacred Amulet 사용</b><small>제물 기준가 +15%, 의식마다 사용 횟수 1회 소모</small></span><strong>+15%</strong></label>
      </section>
      <aside className="cultist-result panel"><span className="eyebrow">ESTIMATED RITUAL</span><CultistRewardTable /><h2>{estimate.duration}</h2><div className="cultist-value"><span>제물 합산 기준가</span><b>{formatRoubles(baseValue)}</b></div>{amulet && <div className="cultist-value"><span>부적 적용 기준가</span><b>{formatRoubles(totalValue)}</b></div>}<div className="cultist-tier"><span>{estimate.tier || "현재 의식 구간"}</span><b>{estimate.result}</b></div><p>아이템의 Flea Market 가격이 아닌 데이터베이스 기준 가격으로 계산합니다. Hideout Management 스킬은 부적 보너스를 추가로 높일 수 있지만, 위키에 계산식이 명시되지 않아 예상가에는 포함하지 않았습니다.</p></aside>
    </div>
    <section className="cultist-unique panel"><div className="cultist-panel-heading"><div><span className="eyebrow">WIKI REFERENCE</span><h2>고유 제물 결과</h2></div><a href={wikiUrl} target="_blank" rel="noreferrer">전체 조건 보기 ↗</a></div>{unique.length ? <div className="cultist-unique-list">{unique.map((entry) => <CultistRecipeRow key={entry.id} entry={entry} byId={byId} />)}</div> : <p className="cultist-empty">위키 제물 목록 데이터를 불러오지 못했습니다. <a href={wikiUrl} target="_blank" rel="noreferrer">영문 위키에서 확인</a>하세요.</p>}</section>
  </section>;
}
