"use client";

import { useEffect } from "react";

export function clearServiceWorkerCaches(): void {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return;
  }

  navigator.serviceWorker.controller?.postMessage({ type: "CLEAR_CACHES" });
}

export function SwRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Service worker registration is best-effort and must not break app rendering
    });
  }, []);

  return null;
}
