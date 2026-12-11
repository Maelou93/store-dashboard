"use client";

import { useEffect } from "react";

// Enregistre le service worker du dashboard (scope /).
// Il couvre tout le dashboard, y compris la page /stock.
export function RegisterServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    // Ancienne app Stock installée à part (scope /stock) : on retire son service worker et son cache.
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) =>
        regs.filter((r) => new URL(r.scope).pathname.startsWith("/stock")).forEach((r) => r.unregister()),
      )
      .catch(() => {});
    if ("caches" in window) {
      caches
        .keys()
        .then((keys) => keys.filter((k) => k.startsWith("stock-")).forEach((k) => caches.delete(k)))
        .catch(() => {});
    }

    if (process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
    } else {
      // En dev, les fichiers JS gardent le même nom : un service worker servirait du code périmé.
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => regs.forEach((r) => r.unregister()))
        .catch(() => {});
    }
  }, []);

  return null;
}
