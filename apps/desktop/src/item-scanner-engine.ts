import { invoke } from "@tauri-apps/api/core";
import { emit } from "@tauri-apps/api/event";
import { createWorker } from "tesseract.js";

export type ScannerItem = {
  id: string;
  name: string;
  normalizedName: string;
  lastLowPrice?: number | null;
  traderHighPrice?: number | null;
};

type ScanOptions<T extends ScannerItem> = {
  items: T[];
  localizedNames: Record<string, string>;
  onStatus: (status: string) => void;
};

const normalize = (value: string) => value.toLocaleLowerCase().normalize("NFC").replace(/[^a-z0-9가-힣]+/gu, " ").trim().replace(/\s+/g, " ");

function similarity(left: string, right: string) {
  const a = [...left.replace(/\s+/g, "")];
  const b = [...right.replace(/\s+/g, "")];
  if (!a.length || !b.length) return 0;
  if (left.includes(right) || right.includes(left)) return Math.min(a.length, b.length) / Math.max(a.length, b.length) * 0.25 + 0.75;
  const grams = (value: string[]) => new Set(value.slice(0, -1).map((_, index) => value.slice(index, index + 2).join("")));
  const leftGrams = grams(a);
  const rightGrams = grams(b);
  if (!leftGrams.size || !rightGrams.size) return a.join("") === b.join("") ? 1 : 0;
  const overlap = [...leftGrams].filter((gram) => rightGrams.has(gram)).length;
  return 2 * overlap / (leftGrams.size + rightGrams.size);
}

function previewItem<T extends ScannerItem>(items: T[]) {
  return items.find((item) => item.id === "5ed51652f6c34d2cc26336a1")
    ?? items.find((item) => /mule-stimulant-injector/i.test(item.normalizedName));
}

async function publishResult(item: ScannerItem | null, confidence = 0, preview = false) {
  await emit("item-scanner-result", item ? {
    name: item.name,
    fleaPrice: item.lastLowPrice ?? 0,
    traderPrice: item.traderHighPrice ?? 0,
    confidence,
    scannedAt: Date.now(),
    ...(preview ? { preview: true } : {}),
  } : null);
}

export async function startItemScannerEngine<T extends ScannerItem>({ items, localizedNames, onStatus }: ScanOptions<T>) {
  onStatus("OCR 엔진 준비 중…");
  const worker = await createWorker(["eng", "kor"]);
  let disposed = false;
  let busy = false;
  let misses = 0;
  const fallback = previewItem(items);

  const scan = async () => {
    if (disposed || busy || items.length === 0) return;
    busy = true;
    try {
      const frame = await invoke<{ width: number; height: number; pixelsBase64: string }>("capture_cursor_region");
      const binary = atob(frame.pixelsBase64);
      const rgba = new Uint8ClampedArray(binary.length);
      for (let i = 0; i < binary.length; i += 4) {
        rgba[i] = binary.charCodeAt(i + 2);
        rgba[i + 1] = binary.charCodeAt(i + 1);
        rgba[i + 2] = binary.charCodeAt(i);
        rgba[i + 3] = 255;
      }
      const canvas = document.createElement("canvas");
      canvas.width = frame.width;
      canvas.height = frame.height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("화면 캡처를 처리할 수 없습니다.");
      context.putImageData(new ImageData(rgba, frame.width, frame.height), 0, 0);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error("캡처 이미지를 만들 수 없습니다.")), "image/png"));
      const { data } = await worker.recognize(blob);
      const normalizedText = normalize(data.text);
      const lines = data.text.split(/\r?\n/).map(normalize).filter(Boolean);
      const candidates = items.map((item) => {
        const aliases = [item.name, localizedNames[`${item.id} Name`], localizedNames[`${item.id} ShortName`]].filter((name): name is string => !!name).map(normalize);
        const best = aliases.map((alias) => {
          const words = alias.split(/\s+/).filter((word) => word.length > 2 || /[가-힣]/u.test(word));
          const recognizedWords = new Set(normalizedText.split(/\s+/));
          const hits = words.filter((word) => recognizedWords.has(word)).length;
          const exact = alias.length >= 3 && normalizedText.includes(alias);
          const fuzzy = Math.max(0, ...lines.map((line) => similarity(alias, line)));
          return { score: exact ? 1 : Math.max(words.length ? hits / words.length : 0, fuzzy), hits, exact, aliasLength: [...alias.replace(/\s/g, "")].length };
        }).sort((a, b) => b.score - a.score)[0] ?? { score: 0, hits: 0, exact: false, aliasLength: 0 };
        return { item, ...best };
      }).sort((a, b) => b.score - a.score || b.hits - a.hits);
      const best = candidates[0];
      if (best && best.score >= 0.72 && (best.hits >= 2 || best.exact || (best.score >= 0.8 && best.aliasLength >= 5))) {
        misses = 0;
        await publishResult(best.item, best.score);
        onStatus(`아이템 인식: ${best.item.name}`);
      } else if (++misses >= 2) {
        await publishResult(fallback ?? null, 0, !!fallback);
        const snippet = data.text.trim().replace(/\s+/g, " ").slice(0, 72);
        onStatus(snippet ? `OCR 결과: ${snippet}` : "글자를 찾지 못했습니다. 아이템 툴팁을 커서 주변에 띄워 주세요.");
      }
    } catch (error) {
      console.warn("Item scanner capture/OCR failed", error);
      onStatus(`화면 인식 오류: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      busy = false;
    }
  };

  onStatus("아이템 인식 대기 중");
  await publishResult(fallback ?? null, 0, !!fallback);
  const timer = window.setInterval(() => { void scan(); }, 2500);
  void scan();
  return async () => {
    disposed = true;
    window.clearInterval(timer);
    await worker.terminate();
  };
}
