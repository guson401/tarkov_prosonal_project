import { useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { CheckCircle2, FileUp, X } from "lucide-react";
import "./edit-data-import.css";

const QUEST_KEY = "fieldnote.questEdits";
const MARKER_KEYS = ["fieldnote.mapMarkerLabels", "fieldnote.mapMarkerCategories", "fieldnote.mapMarkerPositions", "fieldnote.deletedMapMarkers", "fieldnote.userQuestPins"];
const VERSION = 1;
type Bag = Record<string, any>;
type Bundle = { schemaVersion: number; quests: Bag; markers: Record<string, Bag>; defaultVisibleCategories?: Bag };
type Conflict = { area: string; key: string; current: unknown; incoming: unknown; resolve: (choice: "incoming" | "current" | "skip") => void };

function read(key: string): Bag {
  try { const value = JSON.parse(localStorage.getItem(key) ?? "{}"); return value && typeof value === "object" && !Array.isArray(value) ? value : {}; } catch { return {}; }
}
function parseBundle(raw: unknown): Bundle {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("JSON 최상위 값은 객체여야 합니다.");
  const source = raw as Bag;
  const version = Number(source.schemaVersion ?? 0);
  if (!Number.isInteger(version) || version < 0) throw new Error("schemaVersion 값이 올바르지 않습니다.");
  if (version > VERSION) throw new Error(`파일 버전 ${version}은 앱에서 지원하지 않습니다. 앱을 최신 버전으로 업데이트한 뒤 다시 불러와 주세요.`);
  let quests: Bag = {};
  let markers: Record<string, Bag> = {};
  if (source.quests && typeof source.quests === "object") quests = source.quests;
  if (source.markers && typeof source.markers === "object") markers = source.markers;
  if (source.edits && typeof source.edits === "object") {
    if (String(source.source ?? "").includes("questEdits")) quests = source.edits;
    else markers = source.edits;
  }
  if (!Object.keys(quests).length && !Object.keys(markers).length) throw new Error("퀘스트 또는 마커 편집 데이터가 없습니다.");
  for (const [key, edit] of Object.entries(quests)) {
    if (!/^\d+$/.test(key) || !edit || typeof edit !== "object" || Array.isArray(edit)) throw new Error(`퀘스트 ID가 잘못되었습니다: ${key}`);
    if (edit.id !== undefined && Number(edit.id) !== Number(key)) throw new Error(`퀘스트 ID ${key}와 데이터의 ID가 다릅니다.`);
  }
  for (const key of Object.keys(markers)) if (!MARKER_KEYS.includes(key) && key !== "fieldnote.mapDefaultMarkerCategories") throw new Error(`지원하지 않는 마커 데이터 항목입니다: ${key}`);
  const pinMap = markers["fieldnote.userQuestPins"] ?? {};
  const ids = new Set<string>();
  const linkedMarkerIds = new Set<string>(Object.values(quests).flatMap((quest) => Array.isArray(quest.linkedMarkers) ? quest.linkedMarkers.map((link: { markerId?: string }) => link.markerId).filter((id: unknown): id is string => typeof id === "string") : []));
  for (const [map, pins] of Object.entries(pinMap)) {
    if (!Array.isArray(pins)) throw new Error(`${map} 마커 목록은 배열이어야 합니다.`);
    for (const pin of pins) {
      if (!pin || typeof pin.id !== "string" || !pin.id.trim()) throw new Error(`${map}의 마커에 고유 ID가 없습니다.`);
      if (ids.has(pin.id)) throw new Error(`마커 ID가 중복되었습니다: ${pin.id}`);
      ids.add(pin.id);
      if ((!pin.questId && !linkedMarkerIds.has(pin.id)) || (pin.questId != null && !quests[String(pin.questId)] && !read(QUEST_KEY)[String(pin.questId)])) pin.category = "unconfirmed";
    }
  }
  return { schemaVersion: VERSION, quests, markers, defaultVisibleCategories: source.defaultVisibleCategories };
}

export function EditDataImportSettings() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [filename, setFilename] = useState("");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(0);
  const [working, setWorking] = useState(false);
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [result, setResult] = useState<{ total: number; success: number; failed: number; skipped: number } | null>(null);
  const [migrationNotice, setMigrationNotice] = useState("");
  const questCount = bundle ? Object.keys(bundle.quests).length : 0;
  const markerCount = bundle ? Object.values(bundle.markers).reduce((sum, groups) => sum + Object.values(groups).reduce((inner, value) => inner + (Array.isArray(value) ? value.length : value && typeof value === "object" ? Object.values(value as Bag).reduce((count, items) => count + (Array.isArray(items) ? items.length : items && typeof items === "object" ? Object.keys(items as Bag).length : 1), 0) : 1), 0), 0) : 0;
  const linkCount = bundle ? Object.values(bundle.quests).filter((quest) => Array.isArray(quest.linkedMarkers)).length : 0;
  const total = questCount + markerCount + linkCount + (bundle?.defaultVisibleCategories ? 1 : 0);

  const chooseFile = async (file?: File) => {
    if (!file) return;
    setError(""); setResult(null); setMigrationNotice("");
    try {
      const parsed = JSON.parse(await file.text());
      const oldVersion = Number(parsed?.schemaVersion ?? 0);
      if (oldVersion !== VERSION && !window.confirm(`파일 버전 ${oldVersion || "없음"}을 현재 버전 ${VERSION}으로 먼저 패치한 뒤 적용합니다. 계속할까요?`)) return;
      const next = parseBundle(parsed);
      setBundle(next); setFilename(file.name);
      if (oldVersion !== VERSION) setMigrationNotice(`파일 버전 ${oldVersion || "없음"}을 현재 버전 ${VERSION} 형식으로 먼저 패치합니다.`);
    } catch (reason) { setBundle(null); setError(reason instanceof Error ? reason.message : String(reason)); }
  };

  const runImport = async () => {
    if (!bundle || working) return;
    const makeBackup = window.confirm(`적용할 작업: 퀘스트 ${questCount}개, 마커 데이터 ${markerCount}개, 연결 ${linkCount}개 (총 ${total}개)\n\n현재 편집 데이터를 백업할까요?`);
    setWorking(true); setProgress(0); setError("");
    try {
      if (makeBackup) {
        const backup = { schemaVersion: VERSION, source: "fieldnote.editData.backup", exportedAt: new Date().toISOString(), quests: read(QUEST_KEY), markers: Object.fromEntries(MARKER_KEYS.map((key) => [key, read(key)])), defaultVisibleCategories: read("fieldnote.mapDefaultMarkerCategories") };
        const path = await invoke<string | null>("save_export_json", { contents: JSON.stringify(backup, null, 2), suggestedName: "fieldnote.editData.backup.json" });
        if (!path) { setWorking(false); return; }
      }

      const work: { area: "quest" | "marker"; store: string; key: string; incoming: unknown; group?: string }[] = [];
      const questLinks = new Map<string, unknown>();
      for (const [key, value] of Object.entries(bundle.quests)) {
        const questEdit = { ...value };
        if (questEdit.linkedMarkers !== undefined) { questLinks.set(key, questEdit.linkedMarkers); delete questEdit.linkedMarkers; }
        work.push({ area: "quest", store: QUEST_KEY, key, incoming: questEdit });
      }
      for (const [store, groups] of Object.entries(bundle.markers)) for (const [group, value] of Object.entries(groups)) {
        if (store === "fieldnote.deletedMapMarkers" || !value || typeof value !== "object") { work.push({ area: "marker", store, key: group, incoming: value }); continue; }
        if (Array.isArray(value)) {
          for (const marker of value) work.push({ area: "marker", store, group, key: marker.id, incoming: marker });
        } else for (const [markerId, markerValue] of Object.entries(value)) work.push({ area: "marker", store, group, key: markerId, incoming: markerValue });
      }
      const linkCount = questLinks.size;
      const applyTotal = work.length + linkCount + (bundle.defaultVisibleCategories ? 1 : 0);
      let success = 0, failed = 0, skipped = 0, done = 0;
      const acceptedQuestIds = new Set<string>();
      const applyOne = async (entry: typeof work[number]) => {
        try {
          const current = read(entry.store);
          const groupValue = entry.group ? current[entry.group] : undefined;
          const existing = entry.group ? (Array.isArray(groupValue) ? groupValue.find((item) => item?.id === entry.key) : groupValue?.[entry.key]) : current[entry.key];
          const storeValue = (value: unknown) => {
            if (entry.group) {
              const grouped = current[entry.group];
              if (Array.isArray(grouped) || Array.isArray(entry.incoming)) {
                const list = Array.isArray(grouped) ? [...grouped] : [];
                const index = list.findIndex((item) => item?.id === entry.key);
                if (index >= 0) list[index] = value; else list.push(value);
                current[entry.group] = list;
              } else current[entry.group] = { ...(grouped ?? {}), [entry.key]: value };
            } else current[entry.key] = value;
            localStorage.setItem(entry.store, JSON.stringify(current));
            success++;
          };
          if (existing !== undefined && JSON.stringify(existing) !== JSON.stringify(entry.incoming)) {
            await new Promise<void>((resolve) => setConflict({ area: entry.area === "quest" ? "퀘스트" : "마커", key: entry.key, current: existing, incoming: entry.incoming, resolve: (choice) => {
              if (choice === "incoming") { storeValue(entry.incoming); if (entry.area === "quest") acceptedQuestIds.add(entry.key); }
              else if (choice === "current") skipped++;
              else skipped++;
              setConflict(null); resolve();
            } }));
          } else if (existing === undefined) { storeValue(entry.incoming); if (entry.area === "quest") acceptedQuestIds.add(entry.key); }
          else { skipped++; if (entry.area === "quest") acceptedQuestIds.add(entry.key); }
        } catch { failed++; }
        done++; setProgress(Math.round(done / Math.max(1, applyTotal) * 100));
      };
      for (const entry of work) await applyOne(entry);
      for (const [questId, links] of questLinks) {
        if (!acceptedQuestIds.has(questId)) { skipped++; done++; setProgress(Math.round(done / Math.max(1, applyTotal) * 100)); continue; }
        try {
          const edits = read(QUEST_KEY);
          edits[questId] = { ...(edits[questId] ?? {}), linkedMarkers: links };
          localStorage.setItem(QUEST_KEY, JSON.stringify(edits)); success++;
        } catch { failed++; }
        done++; setProgress(Math.round(done / Math.max(1, applyTotal) * 100));
      }
      if (bundle.defaultVisibleCategories) localStorage.setItem("fieldnote.mapDefaultMarkerCategories", JSON.stringify(bundle.defaultVisibleCategories));
      if (bundle.defaultVisibleCategories) success++;
      if (bundle.defaultVisibleCategories) { done++; setProgress(Math.round(done / Math.max(1, applyTotal) * 100)); }
      setResult({ total: work.length + linkCount + (bundle.defaultVisibleCategories ? 1 : 0), success, failed, skipped });
    } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { setWorking(false); }
  };

  return <section className="panel settings-panel edit-data-import"><div className="panel-heading"><div><span className="eyebrow">QUESTS & MAP MARKERS</span><h3>퀘스트·마커 JSON 적용</h3></div><FileUp size={18} className="panel-icon" /></div>
    <p className="field-hint">버전 확인과 패치 후 퀘스트, 마커, 퀘스트 연결 순으로 적용합니다. 미리보기에서 작업량을 확인하고 기존 항목과 충돌하면 각각 비교해 선택합니다.</p>
    <input ref={inputRef} type="file" accept=".json,application/json" hidden onChange={(event) => { void chooseFile(event.target.files?.[0]); event.currentTarget.value = ""; }} />
    <div className="edit-import-actions"><button type="button" className="scanner-restart-button" onClick={() => inputRef.current?.click()}>JSON 파일 선택</button>{bundle && <button type="button" className="scanner-restart-button" disabled={working} onClick={() => void runImport()}>적용 시작</button>}</div>
    {filename && <p className="field-hint">선택 파일: {filename} · 퀘스트 {questCount}개 · 마커 데이터 {markerCount}개 · 연결 {linkCount}개 · 총 {total}개 작업</p>}{migrationNotice && <p className="edit-import-patch" role="status">{migrationNotice}</p>}{error && <p className="edit-import-error" role="alert">{error}</p>}
    {working && <div className="edit-import-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><div style={{ width: `${progress}%` }} /><span>적용 진행률 {progress}%</span></div>}
    {result && <div className="edit-import-result" role="dialog" aria-modal="true"><section><h3><CheckCircle2 size={18} /> 적용 결과</h3><p>전체 작업 {result.total}개 · 성공 {result.success}개 · 실패 {result.failed}개 · 건너뜀 {result.skipped}개</p><button type="button" onClick={() => { setResult(null); window.location.reload(); }}>확인</button></section></div>}
    {conflict && <div className="edit-import-result" role="dialog" aria-modal="true"><section className="edit-import-conflict"><button className="edit-import-close" type="button" aria-label="닫기" onClick={() => conflict.resolve("skip")}><X size={16} /></button><h3>{conflict.area} 충돌 비교 · {conflict.key}</h3><div className="edit-import-compare"><div><b>현재 데이터</b><pre>{JSON.stringify(conflict.current, null, 2)}</pre></div><div><b>가져올 데이터</b><pre>{JSON.stringify(conflict.incoming, null, 2)}</pre></div></div><footer><button type="button" onClick={() => conflict.resolve("current")}>현재 데이터 유지</button><button type="button" onClick={() => conflict.resolve("incoming")}>가져올 데이터 적용</button><button type="button" onClick={() => conflict.resolve("skip")}>건너뛰기</button></footer></section></div>}
  </section>;
}
