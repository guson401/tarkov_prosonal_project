import React from "react";
import ReactDOM from "react-dom/client";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import "./app.css";
import "./layout.css";

if (isTauri()) {
  window.addEventListener("keydown", (event) => {
    if (event.key !== "F12") return;
    const label = getCurrentWindow().label;
    if (label === "item-scanner") return;
    event.preventDefault();
    const action = invoke("plugin:webview|internal_toggle_devtools", { label });
    void action.then((result) => console.info(`DevTools request completed for ${label}`, result))
      .catch((error) => console.error("Failed to toggle WebView DevTools", error));
  }, true);
}

const root = ReactDOM.createRoot(document.getElementById("root")!);
const isScannerWindow = isTauri() && getCurrentWindow().label === "item-scanner";
console.info("[FIELDNOTE boot]", { tauri: isTauri(), label: isTauri() ? getCurrentWindow().label : "browser", href: window.location.href });
if (isScannerWindow) {
  window.addEventListener("error", (event) => {
    console.error("[FIELDNOTE scanner uncaught error]", event.error ?? event.message);
    const message = event.error instanceof Error ? event.error.message : event.message;
    document.getElementById("root")!.innerHTML = `<pre style="margin:0;padding:16px;white-space:pre-wrap;color:#ffd5cd;background:#241613;font:12px monospace">Scanner renderer error\n${message}</pre>`;
  });
  window.addEventListener("unhandledrejection", (event) => {
    console.error("[FIELDNOTE scanner unhandled rejection]", event.reason);
    const message = event.reason instanceof Error ? event.reason.message : String(event.reason);
    document.getElementById("root")!.innerHTML = `<pre style="margin:0;padding:16px;white-space:pre-wrap;color:#ffd5cd;background:#241613;font:12px monospace">Scanner startup error\n${message}</pre>`;
  });
  void import("./scanner-window").then(({ ScannerWindow }) => {
    root.render(<ScannerWindow />);
  }).catch((error) => {
    console.error("[FIELDNOTE scanner import failed]", error);
    document.getElementById("root")!.textContent = `Scanner startup error\n${error instanceof Error ? error.message : String(error)}`;
  });
} else {
  void import("./App").then(({ default: App }) => {
    root.render(<React.StrictMode><App /></React.StrictMode>);
  }).catch((error) => {
    console.error("[FIELDNOTE main app import failed]", error);
    document.getElementById("root")!.innerHTML = `<pre style="margin:0;padding:16px;white-space:pre-wrap;color:#ffd5cd;background:#241613;font:12px monospace">App startup error\n${error instanceof Error ? error.message : String(error)}</pre>`;
  });
}
