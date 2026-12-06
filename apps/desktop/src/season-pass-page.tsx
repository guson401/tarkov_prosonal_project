import { useMemo, useState } from "react";
import { FileText, Plus, RotateCcw, Trash2 } from "lucide-react";
import "./season-pass.css";

type DocumentType = { id: string; name: string; nameEn: string; spawnHint: string; required: number };
type UnlockElement = { id: string; name: string; page: number; requirements: Record<string, number>; claimed: boolean };
type SeasonPassData = { season: string; seasonNumber: number; endDate: string; totalDocuments: number; rewardCount: number; pageCount: number; source: string; documents: DocumentType[] };
const seasonFiles = import.meta.glob("../../../resources/season-pass-*.json", { eager: true, import: "default" }) as Record<string, SeasonPassData>;
const seasons = Object.entries(seasonFiles).map(([file, data]) => ({ id: file.split("/").pop()?.replace(/^season-pass-/, "").replace(/\.json$/, "") ?? data.season.toLowerCase().replace(/[^a-z0-9]+/g, "-"), data })).sort((a, b) => b.data.seasonNumber - a.data.seasonNumber);
const selectedSeasonStorageKey = "fieldnote.seasonPass.selected";
const seasonProgressStorageKey = (seasonId: string) => seasonId === "kord-breach" ? "fieldnote.seasonPass.kordBreach" : `fieldnote.seasonPass.${seasonId}`;
type Progress = { documents: Record<string, number>; unlocks: UnlockElement[] };
function readProgress(storageKey: string, pageCount: number): Progress {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "{}") as Partial<Progress>;
    return {
      documents: saved.documents && typeof saved.documents === "object" ? saved.documents : {},
      unlocks: Array.isArray(saved.unlocks) ? saved.unlocks.map((row) => ({ ...row, page: Math.min(pageCount, Math.max(1, Math.floor(row.page || 1))), requirements: row.requirements ?? {}, claimed: !!row.claimed })) : [],
    };
  } catch { return { documents: {}, unlocks: [] }; }
}

export function SeasonPassPage() {
  const [selectedSeasonId, setSelectedSeasonId] = useState(() => {
    const saved = localStorage.getItem(selectedSeasonStorageKey);
    return seasons.some((season) => season.id === saved) ? saved! : seasons[0]?.id ?? "";
  });
  const selectedSeason = seasons.find((season) => season.id === selectedSeasonId) ?? seasons[0]!;
  const pass = selectedSeason.data;
  const documents = pass.documents;
  const storageKey = seasonProgressStorageKey(selectedSeason.id);
  const [progress, setProgress] = useState<Progress>(() => readProgress(storageKey, pass.pageCount));
  const requiredByType = useMemo(() => Object.fromEntries(documents.map((document) => [document.id, progress.unlocks.filter((unlock) => !unlock.claimed).reduce((sum, unlock) => sum + Math.max(0, unlock.requirements[document.id] ?? 0), 0)])), [progress.unlocks]);
  const requiredTotal = documents.reduce((sum, document) => sum + requiredByType[document.id], 0);
  const heldTotal = documents.reduce((sum, document) => sum + Math.max(0, progress.documents[document.id] ?? 0), 0);
  const missingTotal = documents.reduce((sum, document) => sum + Math.max(0, requiredByType[document.id] - (progress.documents[document.id] ?? 0)), 0);
  const update = (next: Progress) => { setProgress(next); localStorage.setItem(storageKey, JSON.stringify(next)); };
  const selectSeason = (seasonId: string) => {
    const nextSeason = seasons.find((season) => season.id === seasonId);
    if (!nextSeason) return;
    setSelectedSeasonId(seasonId);
    localStorage.setItem(selectedSeasonStorageKey, seasonId);
    setProgress(readProgress(seasonProgressStorageKey(seasonId), nextSeason.data.pageCount));
  };
  const reset = () => update({ documents: {}, unlocks: [] });
  const setDocumentCount = (id: string, value: number) => update({ ...progress, documents: { ...progress.documents, [id]: Math.max(0, Math.floor(value || 0)) } });
  const setUnlockCount = (unlockId: string, documentId: string, value: number) => update({ ...progress, unlocks: progress.unlocks.map((unlock) => unlock.id === unlockId ? { ...unlock, requirements: { ...unlock.requirements, [documentId]: Math.max(0, Math.floor(value || 0)) } } : unlock) });
  const updateUnlock = (unlockId: string, patch: Partial<UnlockElement>) => update({ ...progress, unlocks: progress.unlocks.map((unlock) => unlock.id === unlockId ? { ...unlock, ...patch } : unlock) });
  const addUnlock = () => update({ ...progress, unlocks: [...progress.unlocks, { id: `unlock-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name: `해금 요소 ${progress.unlocks.length + 1}`, page: 1, requirements: {}, claimed: false }] });
  const removeUnlock = (unlockId: string) => update({ ...progress, unlocks: progress.unlocks.filter((unlock) => unlock.id !== unlockId) });
  const canClaim = (unlock: UnlockElement) => documents.every((document) => (progress.documents[document.id] ?? 0) >= (unlock.requirements[document.id] ?? 0));
  const toggleClaimed = (unlock: UnlockElement, claimed: boolean) => {
    if (claimed && !canClaim(unlock)) return;
    const nextDocuments = { ...progress.documents };
    for (const document of documents) {
      const count = unlock.requirements[document.id] ?? 0;
      nextDocuments[document.id] = Math.max(0, (nextDocuments[document.id] ?? 0) + (claimed ? -count : count));
    }
    update({ documents: nextDocuments, unlocks: progress.unlocks.map((row) => row.id === unlock.id ? { ...row, claimed } : row) });
  };

  return <section className="page-content season-pass-page">
    <header className="page-heading"><div><span className="eyebrow">SEASON {String(pass.seasonNumber).padStart(2, "0")} / BATTLE PASS</span><h1>{"\uC2DC\uC98C \uD328\uC2A4 "}<em>{pass.season}</em></h1><p>해금 요소마다 필요한 문서와 수량을 설정하고, 보유 문서에 따른 부족량을 확인합니다.</p></div><label className="season-pass-selector"><span>{"\uC2DC\uC98C \uC120\uD0DD"}</span><select value={selectedSeason.id} onChange={(event) => selectSeason(event.target.value)}>{seasons.map((season) => <option key={season.id} value={season.id}>{`Season ${season.data.seasonNumber} \u00B7 ${season.data.season}`}</option>)}</select></label><a href={pass.source} target="_blank" rel="noreferrer">도큐먼트 엑셀 기준 · 보상 자료 ↗</a></header>
    <div className="season-pass-summary"><article><span>시즌 종료</span><strong>{new Date(`${pass.endDate}T00:00:00`).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" })}</strong><small>{new Date(`${pass.endDate}T23:59:59`).getTime() < Date.now() ? "\uBCF4\uAD00\uB41C \uC2DC\uC98C \u00B7 \uC9C4\uD589 \uAE30\uB85D \uACC4\uC18D \uAC00\uB2A5" : "\uC9C4\uD589 \uC911"}</small></article><article><span>공식 패스 참고치</span><strong>{pass.rewardCount}개 보상</strong><small>{pass.pageCount}페이지 · 총 {pass.totalDocuments}개 문서</small></article><article><span>설정한 해금 요소</span><strong>{progress.unlocks.length}개</strong><small>{progress.unlocks.filter((unlock) => unlock.claimed).length}개 해금 완료</small></article><article><span>현재 부족 문서</span><strong>{missingTotal.toLocaleString()}개</strong><small>설정한 미해금 요소 기준</small></article></div>

    <section className="season-pass-progress panel"><div className="season-pass-progress-heading"><div><span className="eyebrow">UNLOCK REQUIREMENTS</span><h2>해금 요소별 문서 설정</h2></div><button type="button" onClick={addUnlock}><Plus size={15} /> 해금 요소 추가</button></div><p className="season-pass-help">각 보상·해금 요소의 페이지와 문서 종류별 필요 수량을 입력하세요. 해금 완료로 표시한 요소는 남은 필요량에서 제외됩니다.</p>
      {progress.unlocks.length ? <div className="season-unlock-list">{progress.unlocks.map((unlock) => <article className={`season-unlock-card ${unlock.claimed ? "claimed" : ""}`} key={unlock.id}><header><input aria-label="해금 요소 이름" value={unlock.name} onChange={(event) => updateUnlock(unlock.id, { name: event.target.value })} /><label><span>페이지</span><select value={unlock.page} onChange={(event) => updateUnlock(unlock.id, { page: Number(event.target.value) })}>{Array.from({ length: pass.pageCount }, (_, index) => index + 1).map((page) => <option key={page} value={page}>{page}</option>)}</select></label><label className="season-unlock-claimed"><input type="checkbox" checked={unlock.claimed} disabled={!unlock.claimed && !canClaim(unlock)} onChange={(event) => toggleClaimed(unlock, event.target.checked)} /> 해금 완료</label><button type="button" className="season-unlock-delete" aria-label={`${unlock.name} 삭제`} onClick={() => removeUnlock(unlock.id)}><Trash2 size={15} /></button></header><div className="season-unlock-documents">{documents.map((document) => <label key={document.id}><span><FileText size={14} /><b>{document.name}</b><small>{document.spawnHint}</small></span><input type="number" min="0" value={unlock.requirements[document.id] ?? 0} onChange={(event) => setUnlockCount(unlock.id, document.id, Number(event.target.value))} disabled={unlock.claimed} /></label>)}</div></article>)}</div> : <div className="season-pass-empty">등록된 해금 요소가 없습니다. ‘해금 요소 추가’를 눌러 보상 이름과 문서 수량을 설정하세요.</div>}
    </section>

    <section className="season-doc-inventory panel"><div className="season-pass-progress-heading"><div><span className="eyebrow">DOCUMENT INVENTORY</span><h2>보유 문서와 필요량</h2></div><span className="season-doc-total">설정 필요량 {requiredTotal.toLocaleString()}개 · 보유 {heldTotal.toLocaleString()}개</span></div><div className="season-pass-documents">{documents.map((document) => { const count = progress.documents[document.id] ?? 0; const required = requiredByType[document.id]; const missing = Math.max(0, required - count); const percent = required ? Math.min(100, Math.round(Math.min(required, count) / required * 100)) : 0; return <article key={document.id}><div className="season-doc-name"><span><FileText size={18} /></span><div><strong>{document.name}</strong><small>{document.nameEn} · {document.spawnHint}</small></div></div><div className="season-doc-progress"><div><i style={{ width: `${percent}%` }} /></div><small>필요 {required} · 보유 {count} · 부족 {missing}</small></div><label><span className="sr-only">{document.name} 보유 수량</span><input type="number" min="0" value={count} onChange={(event) => setDocumentCount(document.id, Number(event.target.value))} /></label></article>; })}</div></section>

    <div className="season-pass-bottom"><p>문서 종류와 맵 약어는 제공된 시즌 도큐먼트 엑셀에서 가져왔습니다. 해금 요소별 문서 요구량은 직접 입력해 저장합니다. 분류 문서는 모든 종류를 대체하는 보편 문서이며, 이 목록의 8종 합계에는 포함하지 않았습니다.</p><button type="button" onClick={reset}><RotateCcw size={14} />전체 설정 초기화</button><a href={pass.source} target="_blank" rel="noreferrer">전체 패스 문서 통계 ↗</a></div>
  </section>;
}
