/* BudakAlit Configurator - lapisan desktop (Tauri).
 * Hanya aktif saat berjalan di aplikasi desktop (window.__TAURI__ ada). Di web/PWA: diam total.
 * Menambah "Build & Flash": deteksi perkakas + port, build + flash firmware, progres bertahap + timer.
 */
(function () {
  "use strict";
  var T = window.__TAURI__;
  if (!T || !T.core || !T.core.invoke) return;
  var invoke = T.core.invoke, listen = T.event && T.event.listen;
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); };
  var clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  var state = { workdir: null };
  var job = { t0: 0, timer: null, stage: "" };

  function u8toB64(u8) { var s = "", CH = 0x8000; for (var i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH)); return btoa(s); }
  function fmt(ms) { var s = Math.floor(ms / 1000); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }
  function nextPaint() { return new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(r); }); }); } // jamin 1 frame tergambar sebelum kerja berat (sinkron) memblokir UI

  var css = document.createElement("style");
  css.textContent =
    "#bnf-modal .tool{display:flex;gap:8px;align-items:baseline;padding:5px 0;border-bottom:1px solid var(--line);font-size:13.5px}" +
    "#bnf-modal .tool .ok{color:var(--ok);font-weight:700}#bnf-modal .tool .no{color:var(--bad);font-weight:700}" +
    "#bnf-modal .tool small{color:var(--mute)}#bnf-modal .grow{flex:1}" +
    "#bnf-status{font-weight:700;margin:8px 0 2px;display:flex;align-items:center;gap:8px;min-height:22px}" +
    "#bnf-status .spin{width:14px;height:14px;border:2px solid var(--line);border-top-color:var(--pcb);border-radius:50%;animation:bnfspin .8s linear infinite;display:inline-block}" +
    "@keyframes bnfspin{to{transform:rotate(360deg)}}" +
    "#bnf-log{white-space:pre-wrap;font:12px/1.4 ui-monospace,Consolas,monospace;background:light-dark(#0a100d,#050806);color:#b9e6cf;border-radius:8px;padding:10px;max-height:220px;overflow:auto;margin-top:6px}" +
    "#bnf-bar{height:10px;background:var(--line);border-radius:5px;overflow:hidden;margin:6px 0}#bnf-bar i{display:block;height:100%;width:0;background:var(--ok);transition:width .2s}" +
    "#bnf-bar.anim i{width:35%;animation:bnfslide 1.1s infinite ease-in-out}@keyframes bnfslide{0%{margin-left:-35%}100%{margin-left:100%}}" +
    "#bnf-modal select,#bnf-modal .row{margin:6px 0}#bnf-modal .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}";
  document.head.appendChild(css);

  var btn = document.getElementById("bnf");
  if (!btn) { var nav = document.querySelector(".maintabs"); btn = document.createElement("button"); btn.id = "bnf"; btn.className = "heart"; btn.textContent = "🛠 Build & Flash"; if (nav) nav.appendChild(btn); }
  btn.hidden = false;

  var modal = document.createElement("div");
  modal.id = "bnf-modal"; modal.className = "modal"; modal.hidden = true;
  modal.innerHTML =
    '<div class="modal-box" style="max-width:640px">' +
    '<button class="modal-x" id="bnf-x" aria-label="Tutup">✕</button>' +
    '<h3>🛠 Build &amp; Flash firmware <span id="bnf-ver" style="font-size:12px;color:var(--mute);font-weight:400"></span></h3>' +
    '<p style="color:var(--mute);font-size:13px;margin:4px 0 10px">Board: <b id="bnf-board">—</b>. Build pakai perkakas di komputer ini, lalu flash ke papan. Jendela tetap responsif selama proses.</p>' +
    '<h2 style="display:flex;align-items:center">Perkakas terdeteksi <button id="bnf-redetect" style="margin-left:auto;min-height:32px">↻ Deteksi ulang</button></h2>' +
    '<div id="bnf-tools"><small style="color:var(--mute)">Mendeteksi…</small></div>' +
    '<h2 style="margin-top:12px">Port serial</h2>' +
    '<div class="row"><select id="bnf-port"><option value="">(deteksi…)</option></select><button id="bnf-reports" style="min-height:34px">↻</button></div>' +
    '<div class="row"><button class="pri" id="bnf-build">① Build</button><button id="bnf-flash">② Flash</button><button id="bnf-bothf">Build + Flash</button></div>' +
    '<div id="bnf-status"></div>' +
    '<div id="bnf-bar"><i></i></div>' +
    '<pre id="bnf-log">Siap.</pre>' +
    '<div class="row" style="margin-top:8px"><button id="bnf-clear">\uD83E\uDDF9 Bersihkan cache</button><small style="color:var(--mute)">hapus sumber ekstrak + artefak build sementara</small></div>' +
    '</div>';
  document.body.appendChild(modal);
  var $ = function (id) { return document.getElementById(id); };

  function logLine(s) { var el = $("bnf-log"); el.textContent += "\n" + s; el.scrollTop = el.scrollHeight; }
  function logSet(s) { $("bnf-log").textContent = s; }
  function bar(mode, pct) { var b = $("bnf-bar"); if (mode === "anim") { b.className = "anim"; } else { b.className = ""; b.querySelector("i").style.width = (pct || 0) + "%"; } }
  function setBusy(on) { state.busy = on; ["bnf-build", "bnf-flash", "bnf-bothf"].forEach(function (id) { $(id).disabled = on; }); }
  function paintStatus() { if (!job.timer) return; $("bnf-status").innerHTML = '<span class="spin"></span><span>' + esc(job.stage) + "  " + fmt(Date.now() - job.t0) + "</span>"; }
  function startJob(stage) { job.t0 = Date.now(); job.stage = stage; bar("anim"); clearInterval(job.timer); job.timer = setInterval(paintStatus, 1000); paintStatus(); }
  function setStage(s) { job.stage = s; paintStatus(); }
  function endJob(ok, msg) { clearInterval(job.timer); job.timer = null; $("bnf-status").innerHTML = '<span style="color:' + (ok ? "var(--ok)" : "var(--bad)") + '">' + (ok ? "✅ " : "❌ ") + esc(msg) + "  (" + fmt(Date.now() - job.t0) + ")</span>"; bar("set", ok ? 100 : 0); }
  function curCfg() { return window.__getCfg ? window.__getCfg() : null; }

  async function refreshTools() {
    $("bnf-tools").innerHTML = '<small style="color:var(--mute)">Mendeteksi…</small>';
    try {
      var list = JSON.parse(await invoke("detect_tools"));
      $("bnf-tools").innerHTML = list.map(function (t) {
        return '<div class="tool"><span class="' + (t.found ? "ok" : "no") + '">' + (t.found ? "✓" : "✗") + '</span>' +
          '<span class="grow"><b>' + esc(t.name) + '</b> <small>' + esc(t.purpose) + '</small>' +
          (t.found && t.version ? '<br><small>' + esc(t.version) + '</small>' : "") + '</span></div>';
      }).join("");
    } catch (e) { $("bnf-tools").innerHTML = '<small class="no">Gagal deteksi: ' + esc(e.message || e) + '</small>'; }
  }
  async function refreshPorts() {
    try {
      var raw = await invoke("list_ports"), ports = [];
      try { var j = JSON.parse(raw); var arr = j.detected_ports || j; (arr || []).forEach(function (p) { var a = (p.port && p.port.address) || p.address; if (a) ports.push(a); }); } catch (e) {}
      $("bnf-port").innerHTML = ports.length ? ports.map(function (a) { return '<option value="' + esc(a) + '">' + esc(a) + '</option>'; }).join("")
        : '<option value="">(tak ada port / arduino-cli belum ada)</option>';
    } catch (e) { $("bnf-port").innerHTML = '<option value="">(gagal: ' + esc(e.message || e) + ')</option>'; }
  }

  async function doBuild() {
    var cfg = curCfg(); if (!cfg) return;
    var why = window.__exportBlock ? window.__exportBlock() : "";
    if (why) { logSet("✗ " + why); return; }
    setBusy(true); logSet("Menyiapkan sumber…"); startJob("Menyiapkan sumber…");
    await nextPaint();
    try {
      var z = await window.Exporter.makeZipBytes(clone(cfg));
      logLine("Sumber: " + z.files + " berkas. Membongkar ke folder kerja…");
      state.workdir = await invoke("prepare_build", { zipB64: u8toB64(z.bytes) });
      logLine("Folder kerja: " + state.workdir);
      setStage("Meng-compile… (kali pertama bisa beberapa menit)");
      logLine("Build dimulai (" + cfg.board + ")… sabar, jendela tidak hang.");
      var ok = await invoke("build", { board: cfg.board, workdir: state.workdir });
      endJob(ok, ok ? "Build selesai" : "Build gagal — lihat pesan di log");
      return ok;
    } catch (e) { endJob(false, e.message || e); return false; }
    finally { setBusy(false); }
  }
  async function doFlash() {
    var cfg = curCfg(); if (!cfg) return;
    var port = $("bnf-port").value;
    if (!port) { logLine("Pilih port serial dulu."); return; }
    if (!state.workdir) { logLine("Build dulu sebelum flash."); return; }
    setBusy(true); startJob("Flashing ke " + port + "…"); logLine("Flash ke " + port + "…");
    await nextPaint();
    try {
      var ok = await invoke("flash", { board: cfg.board, port: port, workdir: state.workdir });
      endJob(ok, ok ? "Flash selesai — papan siap" : "Flash gagal");
    } catch (e) { endJob(false, e.message || e); }
    finally { setBusy(false); }
  }

  if (listen) listen("job-log", function (e) {
    var line = e.payload || "";
    var el = $("bnf-log"); el.textContent += "\n" + line; el.scrollTop = el.scrollHeight;
    if (/compil/i.test(line)) setStage("Meng-compile… (kali pertama bisa beberapa menit)");
    else if (/link/i.test(line)) setStage("Menaut (linking)…");
    else if (/Sketch uses|Global variables|Writing|Uploading|esptool/i.test(line)) setStage("Hampir selesai…");
    var m = /(\d{1,3})\s*%/.exec(line); if (m) bar("set", Math.min(100, +m[1]));
  });

  var packReady = false;
  function preloadPack() {
    if (packReady || !window.Exporter) return;
    $("bnf-status").innerHTML = '<span class="spin"></span><span>Menyiapkan paket sumber (sekali saja)…</span>';
    // beri 2 frame supaya modal + spinner tergambar DULU sebelum unzip paket yang berat (cegah UI "diam")
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      window.Exporter.loadPack().then(function () { packReady = true; if (!job.timer) $("bnf-status").textContent = ""; })
        .catch(function (e) { if (!job.timer) $("bnf-status").innerHTML = '<span style="color:var(--bad)">Gagal memuat paket: ' + esc(e.message || e) + "</span>"; });
    }); });
  }
  function open() {
    var cfg = curCfg(); $("bnf-board").textContent = cfg ? (window.TinyCfg.BOARDS[cfg.board] ? window.TinyCfg.BOARDS[cfg.board].name : cfg.board) : "—";
    state.workdir = null; $("bnf-status").textContent = ""; logSet("Siap. ① Build dulu, lalu ② Flash."); bar("set", 0);
    if (T.app && T.app.getVersion) { T.app.getVersion().then(function (v) { var e = $("bnf-ver"); if (e) e.textContent = "v" + v; }).catch(function () {}); }
    var why = window.__exportBlock ? window.__exportBlock() : "";
    ["bnf-build", "bnf-bothf"].forEach(function (id) { $(id).disabled = !!why; });
    if (why) logSet("Belum bisa build: " + why);
    modal.hidden = false; refreshTools(); refreshPorts(); preloadPack();
  }
  function close() { modal.hidden = true; }
  btn.onclick = open; $("bnf-x").onclick = close;
  modal.addEventListener("click", function (e) { if (e.target.id === "bnf-modal") close(); });
  $("bnf-redetect").onclick = refreshTools; $("bnf-reports").onclick = refreshPorts;
  $("bnf-build").onclick = doBuild; $("bnf-flash").onclick = doFlash;
  $("bnf-bothf").onclick = async function () { var ok = await doBuild(); if (ok) await doFlash(); };

  $("bnf-clear").onclick = async function () {
    $("bnf-clear").disabled = true; logLine("Membersihkan cache…");
    try { var r = await invoke("clear_cache"); logLine("\uD83E\uDDF9 " + r); state.workdir = null; }
    catch (e) { logLine("Gagal: " + (e.message || e)); }
    $("bnf-clear").disabled = false;
  };

  // Desktop: "Lanjut ekspor" (setelah QRIS) -> dialog Simpan ke folder pilihan, bukan unduh browser.
  // Bila plugin dialog tidak tersedia, ekspor bawaan (unduh) tetap dipakai.
  var dlg = T.dialog;
  if (dlg && dlg.save) {
    window.__exportImpl = async function () {
      var cfg = curCfg(); if (!cfg) return;
      var msg = document.getElementById("msg"), wbtn = document.getElementById("write");
      var why = window.__exportBlock ? window.__exportBlock() : ""; if (why) { msg.textContent = why; return; }
      wbtn.disabled = true; msg.textContent = "Menyiapkan sumber…";
      await nextPaint();
      try {
        var z = await window.Exporter.makeZipBytes(clone(cfg));
        var path = await dlg.save({ defaultPath: z.name + ".zip", filters: [{ name: "Zip", extensions: ["zip"] }] });
        if (!path) msg.textContent = "Ekspor dibatalkan.";
        else { await invoke("write_zip", { path: path, zipB64: u8toB64(z.bytes) }); msg.textContent = "\u2705 Tersimpan: " + path; }
      } catch (e) { msg.textContent = "Gagal simpan: " + (e.message || e); }
      wbtn.disabled = !!(window.__exportBlock && window.__exportBlock());
    };
  }
})();
