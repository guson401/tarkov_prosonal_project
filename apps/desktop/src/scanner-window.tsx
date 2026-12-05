import { useEffect, useState } from "react";
import { emit, listen } from "@tauri-apps/api/event";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { X } from "lucide-react";
import "./scanner-window.css";

type ScanResult = {
  name: string;
  fleaPrice: number;
  traderPrice: number;
  confidence: number;
  scannedAt: number;
  preview?: boolean;
} | null;

export function ScannerWindow() {
  const [result, setResult] = useState<ScanResult>(null);
  const [status, setStatus] = useState("스캐너 연결 중…");

  useEffect(() => {
    let disposed = false;
    const unlisten: Array<() => void> = [];
    const register = async () => {
      try {
        unlisten.push(await listen<ScanResult>("item-scanner-result", ({ payload }) => setResult(payload)));
        unlisten.push(await listen<string>("item-scanner-status", ({ payload }) => setStatus(payload)));
        unlisten.push(await listen("item-scanner-init", () => setStatus("아이템 인식을 준비했습니다.")));
        unlisten.push(await getCurrentWindow().onCloseRequested(() => { void emit("item-scanner-disable"); }));
        if (disposed) return;
        // The main window may be opening this WebView at the same time. Keep
        // announcing readiness so the first OCR result cannot be lost.
        const readyTimer = window.setInterval(() => { void emit("item-scanner-ready"); }, 750);
        unlisten.push(() => window.clearInterval(readyTimer));
        await emit("item-scanner-ready");
      } catch (error) {
        setStatus(`창 초기화 실패: ${error instanceof Error ? error.message : String(error)}`);
      }
    };
    void register();
    return () => { disposed = true; unlisten.forEach((stop) => stop()); };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "F12" || !isTauri()) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setStatus("DevTools 여는 중…");
      void invoke<boolean>("open_item_scanner_devtools").then((opened) => {
        setStatus(opened ? "DevTools가 열렸습니다." : "DevTools를 열지 못했습니다. 디버그 실행인지 확인하세요.");
      }).catch((error) => {
        setStatus(`F12 실패: ${error instanceof Error ? error.message : String(error)}`);
      });
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);

  const premium = result ? result.fleaPrice - result.traderPrice : 0;
  return <main className="scanner-window">
    <header onMouseDown={(event) => {
      if (event.buttons === 1 && (event.target as HTMLElement).tagName !== "BUTTON") void getCurrentWindow().startDragging();
    }}>
      <span>FIELDNOTE <b>ITEM SCANNER</b></span>
      <button type="button" aria-label="창 닫기" onClick={() => void getCurrentWindow().close()}><X size={15} /></button>
    </header>
    {result ? <section>
      <small>{result.preview ? "예시 가격 · 아이템 감지 대기 중" : `마우스 오버 인식 · ${Math.round(result.confidence * 100)}% 일치`}</small>
      <h1>{result.name}</h1>
      <div className="scanner-prices">
        <div><span>플리마켓 최저가</span><b>{result.fleaPrice ? `${result.fleaPrice.toLocaleString()} ₽` : "—"}</b></div>
        <div><span>상점 최고가</span><b>{result.traderPrice ? `${result.traderPrice.toLocaleString()} ₽` : "—"}</b></div>
      </div>
      <p className={premium >= 0 ? "scanner-positive" : "scanner-negative"}>
        {result.fleaPrice && result.traderPrice ? `${premium >= 0 ? "플리마켓" : "상점"}이 ${Math.abs(premium).toLocaleString()} ₽ 더 높음` : "가격 데이터를 확인할 수 없습니다."}
      </p>
    </section> : <div className="scanner-empty">
      <span className="scanner-reticle">⌖</span>
      <b>{status}</b>
      <small>게임에서 아이템 이름이 보이도록 마우스를 올려 주세요.</small>
    </div>}
    <footer role="status">{status}</footer>
  </main>;
}
