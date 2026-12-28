/* BudakAlit Configurator - service worker (PWA, mode luring).
 * - HTML/JS: network-first, cache sebagai cadangan luring.
 * - Paket sumber & gambar: cache-first.
 * - Aplikasi desktop (Tauri): service worker tidak dipakai; registrasi & cache yang tersisa dibersihkan.
 * Ganti VER setiap rilis.
 */
const VER = "budakalit-r15";
const IS_APP = self.location.protocol === "tauri:" || /(^|\.)tauri\.localhost$/.test(self.location.hostname);

if (IS_APP) {
  self.addEventListener("install", () => self.skipWaiting());
  self.addEventListener("activate", (e) => {
    e.waitUntil((async () => {
      for (const k of await caches.keys()) await caches.delete(k);
      await self.registration.unregister();
      for (const c of await self.clients.matchAll({ type: "window" })) c.navigate(c.url);
    })());
  });
} else {
  const CORE = [
    "./", "index.html", "nano.html", "edge.html", "usb.html", "perintah.html", "manifest.webmanifest",
    "app/nano.js", "app/usb.js", "app/export-ui.js", "app/tinycfg.js", "app/exporter.js", "app/gen_assets.js", "app/art.js", "app/view2d.js", "app/desktop.js",
    "vendor/rangkai_art.js", "vendor/fflate.min.js",
    "core/budakalit.pack", "core/budakalit-nano.pack", "core/budakalit-stm-tg.pack",
    "ports/usb-rp2040/README.md",
    "ports/usb-rp2040/android/app/build.gradle",
    "ports/usb-rp2040/android/app/src/main/AndroidManifest.xml",
    "ports/usb-rp2040/android/app/src/main/java/id/budakalit/usb/MainActivity.java",
    "ports/usb-rp2040/android/app/src/main/java/id/budakalit/usb/Protocol.java",
    "ports/usb-rp2040/android/build.gradle",
    "ports/usb-rp2040/android/settings.gradle",
    "ports/usb-rp2040/firmware/USB_IO/USB_IO.ino",
    "ports/usb-rp2040/firmware/USB_IO/config.h",
    "ports/usb-rp2040/firmware/USB_IO/protocol.h",
    "ports/usb-rp2040/host.py",
    "ports/usb-rp2040/requirements.txt",
    "app/icon-192.png", "app/icon-512.png", "docs/gambar/qris-dukungan.png"
  ];
  const CACHE_FIRST = /\.(pack|png|ico)$/i;
  self.addEventListener("install", (e) => {
    e.waitUntil(caches.open(VER).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
  });
  self.addEventListener("activate", (e) => {
    e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VER).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
  });
  const put = (req, resp) => { if (resp && resp.ok && resp.type === "basic") { const cp = resp.clone(); caches.open(VER).then((c) => c.put(req, cp)); } return resp; };
  self.addEventListener("fetch", (e) => {
    const req = e.request;
    if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
    if (CACHE_FIRST.test(new URL(req.url).pathname)) {
      e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((r) => put(req, r))));
    } else {
      e.respondWith(fetch(req).then((r) => put(req, r)).catch(() =>
        caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match("index.html"))));
    }
  });
}

