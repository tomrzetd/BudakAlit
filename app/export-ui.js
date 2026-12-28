/* Save/export UI for Nano, Edge and USB Host. Native Tauri saves never depend on a Blob download. */
(function (root) {
  "use strict";
  const $ = id => document.getElementById(id);
  const cancel = () => ({kind: "cancelled"});
  const message = e => String(e && e.message || e);
  let pending = null;

  function modal() {
    let d = $("ba-export-qris");
    if (d) return d;
    d = document.createElement("dialog");
    d.id = "ba-export-qris";
    d.setAttribute("aria-labelledby", "ba-qris-title");
    d.innerHTML = `
      <div class="ba-qris-box">
        <button id="ba-qris-x" class="ba-qris-x" type="button" aria-label="Tutup">✕</button>
        <h3 id="ba-qris-title">❤ Dukung pengembangan BudakAlit</h3>
        <p>Ekspor sumber BudakAlit gratis. Kalau bermanfaat, dukung pengembang lewat QRIS atau PayPal — atau langsung lanjut ekspor.</p>
        <p>Dukungan sukarela membantu pengadaan board uji, sensor, komponen, dokumentasi, firmware, dan hosting. Ini kanal pribadi pengembang, bukan rekening sekolah atau dinas.</p>
        <h4>1. QRIS</h4>
        <div class="ba-qris-card">
          <img id="ba-qris-img" src="docs/gambar/qris-dukungan.png" alt="QRIS dukungan BudakAlit">
          <p id="ba-qris-noimg" hidden>QRIS tidak dapat dimuat. Penerima &amp; NMID di bawah tetap berlaku.</p>
          <p class="ba-qris-id">Penerima: <b>Kamonesan, Apps &amp; Embedde</b> (Kuningan)<br>NMID <b>ID1026641975259</b></p>
          <small>Pastikan nama penerima dan NMID sama. Jika berbeda, jangan lanjutkan transaksi.</small>
        </div>
        <h4>2. PayPal</h4>
        <p><a href="https://www.paypal.com/donate/?business=jatihisivalley%40gmail.com&amp;currency_code=USD" target="_blank" rel="noopener noreferrer">Dukung pengembangan melalui PayPal</a><br>Akun tujuan: <code>jatihisivalley@gmail.com</code></p>
        <p class="ba-qris-note">Pembayaran melalui pihak ketiga memerlukan internet. BudakAlit tidak menyimpan data pembayaran. Donasi bukan syarat ekspor; berbagi dan memberi masukan juga berarti.</p>
        <div class="ba-qris-actions">
          <button id="ba-qris-cancel" type="button" autofocus>Batal</button>
          <button id="ba-qris-go" class="primary" type="button">⬇ Lanjut ekspor .zip</button>
        </div>
      </div>`;
    const css = document.createElement("style");
    css.textContent = "#ba-export-qris{box-sizing:border-box;border:0;border-radius:16px;padding:0;width:min(460px,calc(100% - 32px));max-width:100%;max-height:92vh;max-height:92dvh;margin:auto;overflow:auto;background:white;color:#243a30;box-shadow:0 10px 40px #0007;font:15px system-ui,sans-serif}" +
      "#ba-export-qris::backdrop{background:#0009}#ba-export-qris:not([open]){display:none}" +
      "#ba-export-qris .ba-qris-box{padding:22px;position:relative}#ba-export-qris h3{margin:0 35px 10px 0;font-size:20px}" +
      "#ba-export-qris h4{margin:14px 0 6px;font-size:15px}#ba-export-qris p{line-height:1.5;margin:12px 0}#ba-export-qris .ba-qris-x{position:absolute;right:10px;top:10px;min-height:36px;padding:0 10px;border-radius:10px}" +
      "#ba-export-qris .ba-qris-card{border:2px dashed #c39136;border-radius:12px;padding:14px;text-align:center;margin:12px 0}" +
      "#ba-export-qris .ba-qris-card img{max-width:240px;width:100%;height:auto;border-radius:8px}" +
      "#ba-export-qris .ba-qris-id{margin:8px 0 2px;font-size:14px}#ba-export-qris small,#ba-export-qris .ba-qris-note{color:#587067;font-size:13px;display:block}" +
      "#ba-export-qris .ba-qris-actions{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:10px}";
    document.head.appendChild(css);
    document.body.appendChild(d);
    const close = () => { pending = null; if (d.open) d.close(); };
    $("ba-qris-img").onerror = () => { $("ba-qris-img").hidden = true; $("ba-qris-noimg").hidden = false; };
    $("ba-qris-x").onclick = $("ba-qris-cancel").onclick = close;
    d.addEventListener("cancel", e => { e.preventDefault(); close(); });
    d.addEventListener("click", e => { if (e.target === d) close(); });
    // Invoke synchronously on the actual Continue gesture (web save picker's activation).
    $("ba-qris-go").onclick = () => {
      const next = d.open ? pending : null;
      close();
      if (next) return next();
    };
    return d;
  }

  function confirmZip(onContinue) {
    const d = modal();
    if (d.open) return;
    if (typeof d.showModal !== "function") throw Error("Modal QRIS tidak didukung oleh browser ini.");
    pending = onContinue;
    try { d.showModal(); } catch (err) { pending = null; throw err; }
  }

  function toBase64(bytes) {
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return root.btoa(binary);
  }
  function browserDownload(name, bytes, mime) {
    const url = root.URL.createObjectURL(new root.Blob([bytes], {type: mime}));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    try { a.click(); } finally {
      a.remove();
      root.setTimeout(() => root.URL.revokeObjectURL(url), 30000);
    }
  }
  // Choose a destination before any async package preparation, so Chrome/Edge's
  // native picker still has its transient user gesture. No builder runs on cancel.
  async function saveFile(name, kind, makeBytes) {
    if (kind !== "zip" && kind !== "html") throw Error("Tipe ekspor tidak didukung");
    const mime = kind === "zip" ? "application/zip" : "text/html";
    const label = kind === "zip" ? "Zip" : "HTML";
    const t = root.__TAURI__;
    if (t) {
      if (!t.dialog || typeof t.dialog.save !== "function" || !t.core || typeof t.core.invoke !== "function") {
        throw Error("Dialog simpan desktop tidak tersedia. Perbarui aplikasi BudakAlit.");
      }
      const path = await t.dialog.save({defaultPath: name, filters: [{name: label, extensions: [kind]}]});
      if (!path) return cancel();
      const bytes = await makeBytes();
      if (kind === "zip") await t.core.invoke("write_zip", {path, zipB64: toBase64(bytes)});
      else await t.core.invoke("write_text", {path, text: new TextDecoder().decode(bytes)});
      return {kind: "saved", path};
    }

    if (typeof root.showSaveFilePicker === "function") {
      let handle;
      try {
        handle = await root.showSaveFilePicker({
          suggestedName: name,
          types: [{description: label, accept: {[mime]: ["." + kind]}}]
        });
      } catch (e) {
        if (e && e.name === "AbortError") return cancel();
        throw e; // Do not silently download if the picker was denied or failed.
      }
      const bytes = await makeBytes();
      const writable = await handle.createWritable();
      try {
        await writable.write(bytes);
        await writable.close();
      } catch (e) {
        try { await writable.abort(); } catch (_) {}
        throw Error(message(e));
      }
      return {kind: "saved", path: handle.name || name};
    }

    // Browsers without File System Access use their standard download manager.
    const bytes = await makeBytes();
    browserDownload(name, bytes, mime);
    return {kind: "download", path: name};
  }

  root.BudakAlitExportUI = {confirmZip, saveFile};
})(typeof globalThis !== "undefined" ? globalThis : this);
