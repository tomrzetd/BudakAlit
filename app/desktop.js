/* BudakAlit Configurator - lapisan desktop (Tauri).
 * Hanya aktif saat berjalan di aplikasi desktop (window.__TAURI__ ada). Di web/PWA: diam total.
 * "Build & Flash": deteksi perkakas + port, build + flash firmware dengan progres yang selalu maju,
 * plus terminal serial (baca/kirim, reset papan, hex, cap waktu, filter, simpan log).
 */
(function () {
  "use strict";
  var T = window.__TAURI__;
  if (!T || !T.core || !T.core.invoke) return;
  var invoke = T.core.invoke, listen = T.event && T.event.listen;
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); };
  var clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var state = { workdir: null, busy: false };
  var job = { t0: 0, timer: null, stage: "", kind: "" };

  function u8toB64(u8) { var s = "", CH = 0x8000; for (var i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH)); return btoa(s); }
  function fmt(ms) { var s = Math.floor(ms / 1000); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }
  function nextPaint() { return new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(r); }); }); }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  // ------------------------------------------------------------------ gaya
  var css = document.createElement("style");
  css.textContent =
    "@font-face{font-family:'BA Mono';src:url(vendor/fonts/JetBrainsMono-400.woff2) format('woff2');font-weight:400;font-display:swap}" +
    "@font-face{font-family:'BA Mono';src:url(vendor/fonts/JetBrainsMono-700.woff2) format('woff2');font-weight:700;font-display:swap}" +
    "#bnf-modal .modal-box{max-width:1180px;width:100%}" +
    "#bnf-grid{display:grid;grid-template-columns:minmax(300px,360px) 1fr;gap:18px;align-items:start}" +
    "@media(max-width:900px){#bnf-grid{grid-template-columns:1fr}}" +
    "#bnf-modal h2{font-size:13px;text-transform:uppercase;letter-spacing:.06em;color:var(--mute);margin:10px 0 4px}" +
    "#bnf-modal .tool{display:flex;gap:8px;align-items:baseline;padding:4px 0;border-bottom:1px solid var(--line);font-size:13px}" +
    "#bnf-modal .tool .ok{color:var(--ok);font-weight:700}#bnf-modal .tool .no{color:var(--bad);font-weight:700}" +
    "#bnf-modal .tool small{color:var(--mute)}#bnf-modal .grow{flex:1;min-width:0}" +
    "#bnf-modal .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:6px 0}" +
    "#bnf-port{flex:1;min-width:0;max-width:100%}" +
    "#bnf-status{font-weight:700;margin:10px 0 4px;display:flex;align-items:center;gap:8px;min-height:22px;font-size:14px}" +
    "#bnf-status .spin{width:14px;height:14px;border:2px solid var(--line);border-top-color:var(--pcb);border-radius:50%;animation:bnfspin .8s linear infinite;display:inline-block;flex:none}" +
    "@keyframes bnfspin{to{transform:rotate(360deg)}}" +
    // bar progres: isi selalu maju + garis berjalan selama proses
    "#bnf-pw{display:flex;align-items:center;gap:8px}" +
    "#bnf-bar{flex:1;height:12px;background:var(--line);border-radius:6px;overflow:hidden;position:relative}" +
    "#bnf-bar i{display:block;height:100%;width:0;border-radius:6px;background:linear-gradient(90deg,#1f9d63,#35d08a);transition:width .35s ease-out;position:relative;overflow:hidden}" +
    "#bnf-bar.run i::after{content:'';position:absolute;inset:0;background:repeating-linear-gradient(-45deg,#ffffff38 0 8px,transparent 8px 16px);background-size:22.6px 22.6px;animation:bnfstripe .7s linear infinite}" +
    "#bnf-bar.run i::before{content:'';position:absolute;top:0;bottom:0;width:40px;right:0;background:linear-gradient(90deg,transparent,#ffffffaa);filter:blur(2px);animation:bnfpulse 1.2s ease-in-out infinite}" +
    "#bnf-bar.fail i{background:var(--bad)}" +
    "@keyframes bnfstripe{to{background-position:22.6px 0}}@keyframes bnfpulse{50%{opacity:.25}}" +
    "#bnf-pct{font:700 12px 'BA Mono',ui-monospace,monospace;min-width:38px;text-align:right;color:var(--mute)}" +
    // tab
    ".bnf-tabs{display:flex;gap:4px;border-bottom:1px solid var(--line);margin-bottom:8px}" +
    ".bnf-tabs button{border:0;background:none;border-bottom:2px solid transparent;border-radius:0;padding:6px 12px;min-height:34px;font-weight:700;color:var(--mute)}" +
    ".bnf-tabs button.on{color:var(--ink);border-bottom-color:var(--ok)}" +
    "#tdot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#556;margin-left:6px;vertical-align:middle}" +
    "#tdot.on{background:#39ff88;box-shadow:0 0 8px #39ff88}" +
    "#bnf-log{white-space:pre-wrap;font:12px/1.45 'BA Mono',ui-monospace,Consolas,monospace;background:#070d0a;color:#b9e6cf;border-radius:10px;padding:10px 12px;height:430px;overflow:auto;margin:0}" +
    // terminal
    ".tx-win{background:#040806;border:1px solid #1b3a2a;border-radius:12px;overflow:hidden;box-shadow:0 0 0 1px #000 inset,0 8px 30px #0006;font-family:'BA Mono',ui-monospace,Consolas,monospace}" +
    ".tx-head{display:flex;align-items:center;gap:8px;padding:7px 10px;background:linear-gradient(#0d1a13,#08110c);border-bottom:1px solid #16301f;color:#6fdc9e;font-size:12px}" +
    ".tx-head .dots i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px}" +
    ".tx-head .title{flex:1;text-align:center;opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
    ".tx-bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:7px 10px;background:#07100b;border-bottom:1px solid #12261a}" +
    ".tx-bar button,.tx-bar select,.tx-bar input{font:12px 'BA Mono',ui-monospace,monospace;background:#0a1710;color:#9ff5c6;border:1px solid #1d4430;border-radius:7px;min-height:28px;padding:0 9px}" +
    ".tx-bar button:hover:not(:disabled){border-color:#39ff88;color:#d8ffe9;box-shadow:0 0 8px #39ff8840}" +
    ".tx-bar button.tog.on{background:#123d27;color:#eafff3;border-color:#39ff88}" +
    ".tx-bar button.go{background:#0f5b3f;color:#eafff3;border-color:#39ff88;font-weight:700}" +
    ".tx-bar button.go.off{background:#4a1414;border-color:#ff5c5c;color:#ffe3e3}" +
    ".tx-bar .sep{width:1px;height:20px;background:#1d4430;margin:0 2px}" +
    ".tx-bar input.find{width:120px}" +
    ".tx-screen{position:relative;height:330px;overflow:auto;padding:10px 12px;font-size:12.5px;line-height:1.5;color:#b8f7d2;text-shadow:0 0 6px #39ff8833;" +
    "background:radial-gradient(ellipse at 50% 40%,#08160f 0%,#030604 85%)}" +
    ".tx-screen::after{content:'';position:sticky;display:block;bottom:0;left:0;height:0}" +
    ".tx-scan{pointer-events:none;position:absolute;inset:0;background:repeating-linear-gradient(0deg,#0000 0 2px,#00000022 2px 3px)}" +
    ".tx-l{white-space:pre-wrap;word-break:break-all;min-height:1.5em}" +
    ".tx-l .ts{color:#3f8a62;margin-right:8px;user-select:none}" +
    ".tx-l.tx{color:#7fe3ff}.tx-l .pr{color:#39ff88;margin-right:6px}" +
    ".tx-l.sys{color:#7d8f86;font-style:italic}" +
    ".tx-l.err{color:#ff6b6b;text-shadow:0 0 6px #ff3b3b55}" +
    ".tx-l.warn{color:#ffd166}.tx-l.boot{color:#c2a35a}" +
    ".tx-l.hex{color:#9fd9ff}.tx-l.hide{display:none}" +
    ".tx-l mark{background:#39ff8855;color:#fff;border-radius:2px}" +
    ".tx-cur{display:inline-block;width:.6em;height:1.05em;background:#39ff88;vertical-align:text-bottom;animation:txblink 1s steps(1) infinite;box-shadow:0 0 8px #39ff88}" +
    "@keyframes txblink{50%{opacity:0}}" +
    ".tx-alert{display:none;gap:8px;align-items:center;padding:7px 12px;background:#3b1010;color:#ffd6d6;font-size:12px;border-bottom:1px solid #6b1e1e}" +
    ".tx-alert.on{display:flex}.tx-alert b{color:#fff}.tx-alert button{margin-left:auto;background:none;border:1px solid #ff8a8a;color:#ffd6d6;border-radius:6px;min-height:24px;font:11px 'BA Mono',monospace}" +
    ".tx-chips{display:flex;gap:6px;flex-wrap:wrap;padding:6px 10px;background:#06100a;border-top:1px solid #12261a}" +
    ".tx-chips button{font:11.5px 'BA Mono',monospace;background:#0b1c13;color:#8fe8b7;border:1px dashed #1f5a3b;border-radius:999px;min-height:24px;padding:0 10px}" +
    ".tx-chips button:hover{border-style:solid;border-color:#39ff88;color:#eafff3}" +
    ".tx-in{display:flex;align-items:center;gap:8px;padding:8px 10px;background:#030805;border-top:1px solid #16301f}" +
    ".tx-in .pr{color:#39ff88;font-weight:700;text-shadow:0 0 8px #39ff88aa}" +
    ".tx-in input{flex:1;background:transparent;border:0;outline:0;color:#eafff3;font:13px 'BA Mono',ui-monospace,monospace;caret-color:#39ff88;min-height:28px}" +
    ".tx-in input::placeholder{color:#3d6b52}" +
    ".tx-in button{font:12px 'BA Mono',monospace;background:#0f5b3f;color:#eafff3;border:1px solid #39ff88;border-radius:7px;min-height:28px}" +
    ".tx-foot{display:flex;gap:14px;flex-wrap:wrap;padding:5px 12px;background:#07100b;border-top:1px solid #12261a;color:#4f9a72;font-size:11px}" +
    ".tx-foot b{color:#9ff5c6;font-weight:400}";
  document.head.appendChild(css);

  // ------------------------------------------------------------------ kerangka modal
  var btn = document.getElementById("bnf");
  if (!btn) { var nav = document.querySelector(".maintabs"); btn = document.createElement("button"); btn.id = "bnf"; btn.className = "heart"; btn.textContent = "🛠 Build & Flash"; if (nav) nav.appendChild(btn); }
  btn.hidden = false;

  var BAUDS = [9600, 19200, 38400, 57600, 115200, 230400, 256000, 460800, 921600];
  var QUICK = ["/help", "/about", "/info", "/bench", "/stats on", "/history", "12*(3+4)", "/io help"];

  var modal = document.createElement("div");
  modal.id = "bnf-modal"; modal.className = "modal"; modal.hidden = true;
  modal.innerHTML =
    '<div class="modal-box">' +
    '<button class="modal-x" id="bnf-x" aria-label="Tutup">✕</button>' +
    '<h3>🛠 Build &amp; Flash firmware <span id="bnf-ver" style="font-size:12px;color:var(--mute);font-weight:400"></span></h3>' +
    '<p style="color:var(--mute);font-size:13px;margin:4px 0 6px">Board: <b id="bnf-board">—</b>. Build pakai perkakas di komputer ini, flash ke papan, lalu pantau lewat terminal serial.</p>' +
    '<div id="bnf-grid"><div>' +
    '<h2 style="display:flex;align-items:center">Perkakas <button id="bnf-redetect" style="margin-left:auto;min-height:30px;font-size:12px">↻ Deteksi ulang</button></h2>' +
    '<div id="bnf-tools"><small style="color:var(--mute)">Mendeteksi…</small></div>' +
    '<h2>Port serial</h2>' +
    '<div class="row"><select id="bnf-port"><option value="">(deteksi…)</option></select><button id="bnf-reports" style="min-height:34px" title="Muat ulang daftar port">↻</button></div>' +
    '<div class="row"><button class="pri" id="bnf-build">① Build</button><button id="bnf-flash">② Flash</button><button id="bnf-bothf">Build + Flash</button></div>' +
    '<label class="row" style="font-size:13px;color:var(--mute)"><input type="checkbox" id="bnf-autoterm"> buka terminal setelah flash</label>' +
    '<div id="bnf-status"></div>' +
    '<div id="bnf-pw"><div id="bnf-bar"><i></i></div><span id="bnf-pct">0%</span></div>' +
    '<div class="row" style="margin-top:12px"><button id="bnf-clear">🧹 Bersihkan cache</button><small style="color:var(--mute)">hapus sumber ekstrak + artefak build</small></div>' +
    '</div><div>' +
    '<div class="bnf-tabs"><button data-tab="log" class="on">📜 Log build</button><button data-tab="term">⌨ Terminal serial<i id="tdot"></i></button></div>' +
    '<div id="pane-log"><pre id="bnf-log">Siap.</pre></div>' +
    '<div id="pane-term" hidden><div class="tx-win">' +
    '<div class="tx-head"><span class="dots"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i></span><span class="title" id="tx-title">budakalit@serial: ~$ (belum tersambung)</span></div>' +
    '<div class="tx-bar">' +
    '<button class="go" id="tx-conn">▶ Sambung</button>' +
    '<select id="tx-baud" title="Baud rate">' + BAUDS.map(function (b) { return '<option value="' + b + '">' + b + "</option>"; }).join("") + "</select>" +
    '<select id="tx-eol" title="Akhiran baris saat kirim"><option value="\n">LF</option><option value="\r\n">CRLF</option><option value="\r">CR</option><option value="">tanpa</option></select>' +
    '<span class="sep"></span>' +
    '<button class="tog" id="tx-ts" title="Cap waktu tiap baris">⏱ waktu</button>' +
    '<button class="tog on" id="tx-auto" title="Gulir otomatis">⇣ gulir</button>' +
    '<button class="tog" id="tx-hex" title="Tampilan heksadesimal">HEX</button>' +
    '<button class="tog" id="tx-dtr" title="Sinyal DTR">DTR</button>' +
    '<button class="tog" id="tx-rts" title="Sinyal RTS">RTS</button>' +
    '<span class="sep"></span>' +
    '<button id="tx-reset" title="Reset papan (pulsa RTS)">⟲ reset</button>' +
    '<button id="tx-clr" title="Bersihkan layar (Ctrl+L)">⌫</button>' +
    '<button id="tx-copy" title="Salin semua">⧉</button>' +
    '<button id="tx-save" title="Simpan log ke berkas">💾</button>' +
    '<input class="find" id="tx-find" placeholder="🔍 saring…" title="Tampilkan hanya baris yang memuat teks ini">' +
    "</div>" +
    '<div class="tx-alert" id="tx-alert"><span>⚠ <b>Papan reboot berulang (bootloop).</b> Cek setelan board (Flash Mode / PSRAM), daya USB, atau kode yang crash di awal.</span><button id="tx-alert-x">tutup</button></div>' +
    '<div class="tx-screen" id="tx-screen"><div class="tx-scan"></div><div id="tx-lines"></div><span class="tx-cur" id="tx-cur" hidden></span></div>' +
    '<div class="tx-chips" id="tx-chips">' + QUICK.map(function (q) { return '<button data-q="' + esc(q) + '">' + esc(q) + "</button>"; }).join("") + "</div>" +
    '<div class="tx-in"><span class="pr">❯</span><input id="tx-input" placeholder="ketik perintah… (Enter kirim · ↑↓ riwayat · Tab lengkapi · Ctrl+L bersihkan)" autocomplete="off" spellcheck="false"><button id="tx-send">kirim ⏎</button></div>' +
    '<div class="tx-foot"><span>port <b id="tx-fport">—</b></span><span>RX <b id="tx-rx">0 B</b></span><span>TX <b id="tx-tx">0 B</b></span><span>baris <b id="tx-nl">0</b></span><span id="tx-fstate">terputus</span></div>' +
    "</div></div>" +
    "</div></div></div>";
  document.body.appendChild(modal);
  var $ = function (id) { return document.getElementById(id); };

  // ------------------------------------------------------------------ log + status
  function logLine(s) { var el = $("bnf-log"); el.textContent += "\n" + s; if (el.textContent.length > 400000) el.textContent = el.textContent.slice(-300000); el.scrollTop = el.scrollHeight; }
  function logSet(s) { $("bnf-log").textContent = s; }
  function setBusy(on) { state.busy = on; ["bnf-build", "bnf-flash", "bnf-bothf"].forEach(function (id) { $(id).disabled = on; }); }
  function paintStatus() { if (!job.timer) return; $("bnf-status").innerHTML = '<span class="spin"></span><span>' + esc(job.stage) + "  " + fmt(Date.now() - job.t0) + "</span>"; }
  function setStage(s) { job.stage = s; paintStatus(); }
  function curCfg() { return window.__getCfg ? window.__getCfg() : null; }
  // fqbn sesuai modul (mis. stik DS4 menambah Bluetooth); null = bawaan board di sisi Rust
  function curFqbn(cfg) { try { return window.TinyCfg && window.TinyCfg.fqbn ? window.TinyCfg.fqbn(cfg) || null : null; } catch (e) { return null; } }
  function boardKind() { var c = curCfg(); var b = c && c.board || ""; return /^esp/.test(b) ? "esp" : b; }

  // ------------------------------------------------------------------ mesin progres (tidak pernah mundur)
  // Build: fase arduino-cli (--verbose) + tiap berkas dikompilasi menambah sedikit + rambat pelan menurut waktu.
  // Flash: esptool menulis beberapa bagian (bootloader, partisi, boot_app0, aplikasi), masing-masing 0->100%.
  //        Bagian kecil dipetakan ke 8-14%, bagian aplikasi (besar) ke 14-95%.
  var P = { v: 0, cap: 0, tick: null, big: false, seenSize: false };
  function pPaint() { $("bnf-bar").querySelector("i").style.width = P.v.toFixed(2) + "%"; $("bnf-pct").textContent = Math.floor(P.v) + "%"; }
  function pTo(v) { v = Math.min(100, v); if (v > P.v) { P.v = v; pPaint(); } }
  function pCap(c) { if (c > P.cap) P.cap = c; }
  function pBump(frac) { pTo(P.v + (P.cap - P.v) * frac); }
  function pStart(kind) {
    P.v = 0; P.cap = kind === "build" ? 8 : 6; P.big = false; P.seenSize = false; pPaint();
    $("bnf-bar").className = "run";
    clearInterval(P.tick);
    // rambat: mendekati batas fase sekarang secara asimtotik (tau ~ 40 s build, ~6 s flash)
    var k = 1 - Math.exp(-0.25 / (kind === "build" ? 40 : 6));
    P.tick = setInterval(function () { pBump(k); }, 250);
  }
  function pEnd(ok) { clearInterval(P.tick); P.tick = null; if (ok) { P.v = 100; } $("bnf-bar").className = ok ? "" : "fail"; pPaint(); }

  function onBuildLine(line) {
    if (/^Compiling sketch/i.test(line)) { setStage("Meng-compile sketch…"); pTo(10); pCap(60); }
    else if (/^Compiling libraries/i.test(line)) { setStage("Meng-compile pustaka…"); pTo(60); pCap(68); }
    else if (/^Compiling core/i.test(line)) { setStage("Meng-compile inti Arduino…"); pTo(68); pCap(84); }
    else if (/^Linking everything/i.test(line)) { setStage("Menaut (linking)…"); pTo(85); pCap(93); }
    else if (/^Sketch uses|^Global variables|^Program /i.test(line)) { setStage("Menyusun berkas firmware…"); pTo(95); pCap(99); }
    else if (/^Detecting libraries|^Generating function prototypes/i.test(line)) { setStage("Menganalisis sumber…"); pTo(5); pCap(10); }
    else if (/^  (cc|ok) /.test(line)) pBump(0.06);
  }
  function onFlashLine(line) {
    var m;
    if (/Connecting|Serial port|Waiting for/i.test(line)) { setStage("Menghubungkan ke papan…"); pTo(2); pCap(6); }
    else if (/Chip (is|type)|Detecting chip/i.test(line)) { setStage("Papan terdeteksi…"); pTo(4); pCap(7); }
    else if (/Uploading stub|Running stub|Stub (flasher )?running|Changing baud/i.test(line)) { setStage("Menyiapkan flasher…"); pTo(6); pCap(8); }
    if ((m = /Compressed (\d+) bytes/i.exec(line))) { P.big = +m[1] > 262144; P.seenSize = true; setStage(P.big ? "Menulis firmware…" : "Menulis bootloader & partisi…"); }
    if ((m = /(\d{1,3}(?:\.\d+)?)\s*%/.exec(line)) && /writ|download|flash|upload|loading|program/i.test(line)) {
      var pct = Math.min(100, parseFloat(m[1]));
      var b = /(\d+)\s*\/\s*(\d+)\s*bytes/i.exec(line);
      var big = P.seenSize ? P.big : (b ? +b[2] > 262144 : true);
      if (big) { pTo(14 + 81 * pct / 100); pCap(Math.min(95, P.v + 2)); setStage("Menulis firmware " + Math.floor(pct) + "%"); }
      else { pTo(8 + 6 * pct / 100); pCap(14); }
    }
    if (/Hash of data verified|Verif/i.test(line)) { setStage("Memverifikasi…"); pTo(96); pCap(98); }
    if (/Hard resetting|Leaving|Resetting|reboot/i.test(line)) { setStage("Me-reset papan…"); pTo(99); }
  }

  function startJob(kind, stage) { job.kind = kind; job.t0 = Date.now(); job.stage = stage; pStart(kind); clearInterval(job.timer); job.timer = setInterval(paintStatus, 1000); paintStatus(); }
  function endJob(ok, msg) {
    clearInterval(job.timer); job.timer = null; job.kind = "";
    $("bnf-status").innerHTML = '<span style="color:' + (ok ? "var(--ok)" : "var(--bad)") + '">' + (ok ? "✅ " : "❌ ") + esc(msg) + "  (" + fmt(Date.now() - job.t0) + ")</span>";
    pEnd(ok);
  }

  // ------------------------------------------------------------------ perkakas + port
  async function refreshTools() {
    $("bnf-tools").innerHTML = '<small style="color:var(--mute)">Mendeteksi…</small>';
    try {
      var list = JSON.parse(await invoke("detect_tools"));
      $("bnf-tools").innerHTML = list.map(function (t) {
        return '<div class="tool"><span class="' + (t.found ? "ok" : "no") + '">' + (t.found ? "✓" : "✗") + '</span>' +
          '<span class="grow"><b>' + esc(t.name) + '</b> <small>' + esc(t.purpose) + '</small>' +
          (t.found && t.version ? '<br><small>' + esc(String(t.version).split("\n")[0].slice(0, 90)) + '</small>' : "") + '</span></div>';
      }).join("");
    } catch (e) { $("bnf-tools").innerHTML = '<small class="no">Gagal deteksi: ' + esc(e.message || e) + '</small>'; }
  }
  async function refreshPorts() {
    var prev = $("bnf-port").value, ports = {}, order = [];
    // gabungan arduino-cli + daftar OS: satu entri per alamat (label kosong "" tetap berarti SUDAH ada)
    function add(a, label) {
      if (!a) return;
      if (!Object.prototype.hasOwnProperty.call(ports, a)) { ports[a] = ""; order.push(a); }
      if (label && !ports[a]) ports[a] = label;
    }
    try {
      var j = JSON.parse(await invoke("list_ports")); var arr = j.detected_ports || j;
      (arr || []).forEach(function (p) {
        var a = (p.port && p.port.address) || p.address;
        var bn = p.matching_boards && p.matching_boards[0] && p.matching_boards[0].name;
        var lab = bn || (p.port && (p.port.label || p.port.protocol_label)) || "";
        if (p.port && p.port.protocol && p.port.protocol !== "serial") return;
        add(a, lab && lab !== a ? lab : "");
      });
    } catch (e) {}
    try { JSON.parse(await invoke("serial_list")).forEach(function (p) { add(p.name, p.label); }); } catch (e) {}
    // port USB (berlabel: papan/chip USB-serial) di atas, lalu urut nomor (COM3 < COM10)
    var num = function (a) { var m = /(\d+)$/.exec(a); return m ? +m[1] : 0; };
    order.sort(function (x, y) { return (ports[y] ? 1 : 0) - (ports[x] ? 1 : 0) || num(x) - num(y) || (x < y ? -1 : x > y ? 1 : 0); });
    $("bnf-port").innerHTML = order.length ? order.map(function (a) { return '<option value="' + esc(a) + '">' + esc(a + (ports[a] ? " — " + ports[a] : "")) + "</option>"; }).join("")
      : '<option value="">(tak ada port — colok papan lalu ↻)</option>';
    if (prev && ports.hasOwnProperty(prev)) $("bnf-port").value = prev;
    $("tx-fport").textContent = $("bnf-port").value || "—";
  }

  // ------------------------------------------------------------------ build / flash
  async function doBuild() {
    var cfg = curCfg(); if (!cfg) return false;
    var why = window.__exportBlock ? window.__exportBlock() : "";
    if (why) { logSet("✗ " + why); return false; }
    showTab("log");
    setBusy(true); logSet("Menyiapkan sumber…"); startJob("build", "Menyiapkan sumber…");
    await nextPaint();
    try {
      var z = await window.Exporter.makeZipBytes(clone(cfg));
      logLine("Sumber: " + z.files + " berkas. Membongkar ke folder kerja…"); pTo(3);
      state.workdir = await invoke("prepare_build", { zipB64: u8toB64(z.bytes) });
      logLine("Folder kerja: " + state.workdir);
      setStage("Meng-compile… (kali pertama bisa beberapa menit)"); pCap(10);
      var ok = await invoke("build", { board: cfg.board, workdir: state.workdir, fqbn: curFqbn(cfg) });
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
    var wantTerm = $("bnf-autoterm").checked || term.want;
    if (term.open) { await termClose(true); termSys("— port dilepas untuk flash —"); }
    term.want = false;
    showTab("log");
    setBusy(true); startJob("flash", "Flashing ke " + port + "…"); logLine("Flash ke " + port + "…");
    await nextPaint();
    var ok = false;
    try {
      ok = await invoke("flash", { board: cfg.board, port: port, workdir: state.workdir, fqbn: curFqbn(cfg) });
      endJob(ok, ok ? "Flash selesai — papan siap" : "Flash gagal");
    } catch (e) { endJob(false, e.message || e); }
    finally { setBusy(false); }
    if (ok && wantTerm) { showTab("term"); termSys("— flash selesai, menyambung ulang… —"); await sleep(700); termConnect(true); }
  }

  if (listen) listen("job-log", function (e) {
    var line = String(e.payload || "");
    logLine(line);
    if (job.kind === "build") onBuildLine(line); else if (job.kind === "flash") onFlashLine(line);
  });

  // ------------------------------------------------------------------ terminal serial
  var term = { open: false, want: false, port: "", rx: 0, tx: 0, n: 0, dec: null, part: null, partText: "", hist: lsGet("ba.term.hist", []), hi: -1, boots: [], all: [] };
  var MAXL = 5000;
  var tLines = $("tx-lines"), tScreen = $("tx-screen");
  var opt = lsGet("ba.term.opt", { baud: 115200, eol: "\n", ts: false, auto: true, hex: false });
  $("tx-baud").value = String(opt.baud); $("tx-eol").value = opt.eol;
  $("tx-ts").classList.toggle("on", opt.ts); $("tx-auto").classList.toggle("on", opt.auto); $("tx-hex").classList.toggle("on", opt.hex);
  $("bnf-autoterm").checked = lsGet("ba.term.after", true);
  function saveOpt() { lsSet("ba.term.opt", opt); }
  function fmtB(n) { return n < 1024 ? n + " B" : n < 1048576 ? (n / 1024).toFixed(1) + " KB" : (n / 1048576).toFixed(2) + " MB"; }
  function stamp() { var d = new Date(); return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2) + ":" + ("0" + d.getSeconds()).slice(-2) + "." + ("00" + d.getMilliseconds()).slice(-3); }
  function foot() { $("tx-rx").textContent = fmtB(term.rx); $("tx-tx").textContent = fmtB(term.tx); $("tx-nl").textContent = term.n; }
  function setConnUI() {
    var on = term.open;
    $("tdot").className = on ? "on" : "";
    $("tx-conn").textContent = on ? "■ Putus" : "▶ Sambung"; $("tx-conn").classList.toggle("off", on);
    $("tx-cur").hidden = !on;
    $("tx-title").textContent = on ? "budakalit@" + term.port + ":" + opt.baud + " ~$" : "budakalit@serial: ~$ (belum tersambung)";
    $("tx-fstate").textContent = on ? "● tersambung" : (term.want ? "○ menunggu port…" : "○ terputus");
    $("tx-fport").textContent = term.port || $("bnf-port").value || "—";
  }

  // ANSI SGR -> span berwarna (warna dasar + terang), kode lain dibuang
  var ANSI = ["#4d5a52", "#ff6b6b", "#5df59a", "#ffd166", "#6cb6ff", "#ff7be5", "#5ee7f0", "#d9f7e6"];
  var ANSIB = ["#7d8f86", "#ff9b9b", "#9cffc4", "#ffe29a", "#a5d2ff", "#ffb0f0", "#a5f6fb", "#ffffff"];
  function ansiHtml(s) {
    if (s.indexOf("\x1b") < 0) return esc(s);
    var out = "", open = 0, re = /\x1b\[([0-9;]*)([A-Za-z])/g, last = 0, m;
    while ((m = re.exec(s))) {
      out += esc(s.slice(last, m.index)); last = re.lastIndex;
      if (m[2] !== "m") continue;
      (m[1] || "0").split(";").forEach(function (c) {
        c = +c;
        if (c === 0) { while (open) { out += "</span>"; open--; } }
        else if (c === 1) { out += '<span style="font-weight:700">'; open++; }
        else if (c >= 30 && c <= 37) { out += '<span style="color:' + ANSI[c - 30] + '">'; open++; }
        else if (c >= 90 && c <= 97) { out += '<span style="color:' + ANSIB[c - 90] + '">'; open++; }
      });
    }
    out += esc(s.slice(last).replace(/\x1b[^A-Za-z]*[A-Za-z]?/g, ""));
    while (open) { out += "</span>"; open--; }
    return out;
  }
  function classify(t) {
    if (/guru meditation|panic|abort\(\)|backtrace|exception|\berror\b|gagal|failed|assert/i.test(t)) return "err";
    if (/^rst:0x|^ESP-ROM|^Build:|^SPIWP|^mode:|^load:0x|^entry 0x|^ets |^boot:/i.test(t)) return "boot";
    if (/\bwarn|peringatan/i.test(t)) return "warn";
    return "";
  }
  function plain(t) { return t.replace(/\x1b\[[0-9;]*[A-Za-z]/g, ""); }
  function matchFind(el) { var f = $("tx-find").value.trim().toLowerCase(); el.classList.toggle("hide", !!f && el.dataset.t.toLowerCase().indexOf(f) < 0); }
  function makeLine(text, cls, ts) {
    var el = document.createElement("div");
    el.className = "tx-l" + (cls ? " " + cls : "");
    el.dataset.t = plain(text); el.dataset.ts = ts;
    render(el, text);
    matchFind(el);
    return el;
  }
  function render(el, text) {
    var f = $("tx-find").value.trim(), html = ansiHtml(text);
    if (f && el.dataset.t.toLowerCase().indexOf(f.toLowerCase()) >= 0 && text.indexOf("\x1b") < 0) {
      var re = new RegExp("(" + esc(f).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig");
      html = html.replace(re, "<mark>$1</mark>");
    }
    el.innerHTML = (opt.ts ? '<span class="ts">' + el.dataset.ts + "</span>" : "") + (el.classList.contains("tx") ? '<span class="pr">\u276F</span>' : "") + html;
    el._raw = text;
  }
  function pushLine(el) {
    tLines.appendChild(el); term.n++;
    while (tLines.childNodes.length > MAXL) tLines.removeChild(tLines.firstChild);
  }
  function scrollEnd() { if (opt.auto) tScreen.scrollTop = tScreen.scrollHeight; }
  function termSys(s) { pushLine(makeLine(s, "sys", stamp())); scrollEnd(); foot(); }
  function checkBootloop(t) {
    if (!/^rst:0x/.test(t)) return;
    var now = Date.now(); term.boots.push(now); term.boots = term.boots.filter(function (x) { return now - x < 15000; });
    if (term.boots.length >= 3) $("tx-alert").classList.add("on");
  }
  function onRx(bytes) {
    term.rx += bytes.length;
    if (opt.hex) {
      for (var i = 0; i < bytes.length; i += 16) {
        var row = bytes.slice(i, i + 16), hx = "", as = "";
        for (var j = 0; j < 16; j++) {
          hx += j < row.length ? ("0" + row[j].toString(16)).slice(-2) + " " : "   ";
          if (j === 7) hx += " ";
          if (j < row.length) as += row[j] >= 32 && row[j] < 127 ? String.fromCharCode(row[j]) : "·";
        }
        pushLine(makeLine(hx + " │" + as + "│", "hex", stamp()));
      }
      scrollEnd(); foot(); return;
    }
    if (!term.dec) term.dec = new TextDecoder("utf-8");
    var s = term.dec.decode(new Uint8Array(bytes), { stream: true });
    var parts = s.split("\n");
    for (var k = 0; k < parts.length; k++) {
      var seg = parts[k].replace(/\r/g, "");
      if (!term.part) { term.part = makeLine("", "", stamp()); pushLine(term.part); }
      term.partText += seg;
      if (k < parts.length - 1) {
        var t = plain(term.partText);
        term.part.dataset.t = t; term.part.className = "tx-l" + (classify(t) ? " " + classify(t) : "");
        render(term.part, term.partText); matchFind(term.part); checkBootloop(t);
        term.part = null; term.partText = "";
      } else if (seg) { term.part.dataset.t = plain(term.partText); render(term.part, term.partText); matchFind(term.part); }
    }
    scrollEnd(); foot();
  }
  function closeOpenLine() { term.part = null; term.partText = ""; term.dec = null; }

  function sigs() { return { dtr: $("tx-dtr").classList.contains("on"), rts: $("tx-rts").classList.contains("on") }; }
  async function openOnce(port) {
    var g = sigs();
    await invoke("serial_open", { port: port, baud: +opt.baud, dtr: g.dtr, rts: g.rts });
    term.open = true; term.port = port; closeOpenLine();
    termSys("tersambung " + port + " @ " + opt.baud + " baud");
    setConnUI();
  }
  function portListed(p) { return [].some.call($("bnf-port").options, function (o) { return o.value === p; }); }
  // retry=true: setelah flash/reset USB port bisa hilang sebentar -> coba beberapa kali
  async function termConnect(retry) {
    var port = $("bnf-port").value;
    if (!port) { termSys("pilih port dulu (kolom Port serial di kiri)"); return; }
    if (state.busy && job.kind === "flash") { termSys("tunggu flash selesai…"); return; }
    term.want = true; setConnUI();
    var tries = retry ? 12 : 1;
    for (var i = 0; i < tries && term.want && !term.open; i++) {
      try { await openOnce(port); $("tx-input").focus(); return; }
      catch (e) {
        if (i === tries - 1) { termSys("✗ " + (e.message || e)); term.want = false; }
        else { await sleep(600); await refreshPorts(); if (portListed(port)) $("bnf-port").value = port; }
      }
    }
    setConnUI();
  }
  async function termClose(keepWant) {
    if (!keepWant) term.want = false;
    try { await invoke("serial_close"); } catch (e) {}
    if (term.open) { term.open = false; closeOpenLine(); termSys("terputus dari " + term.port); }
    setConnUI();
  }
  async function termSend(text, raw) {
    if (!term.open) { termSys("belum tersambung — klik ▶ Sambung"); return; }
    var data = raw ? text : text + opt.eol;
    var bytes = Array.from(new TextEncoder().encode(data));
    try {
      await invoke("serial_write", { data: bytes });
      term.tx += bytes.length;
      if (!raw) { closeOpenLine(); pushLine(makeLine(text, "tx", stamp())); scrollEnd(); }
      foot();
    } catch (e) { termSys("✗ kirim gagal: " + (e.message || e)); }
  }

  if (listen) {
    listen("serial-rx", function (e) { if (term.open || term.want) onRx(e.payload || []); }); // data bisa datang sebelum serial_open selesai
    listen("serial-closed", async function (e) {
      term.open = false; closeOpenLine(); termSys("⚡ " + (e.payload || "terputus")); setConnUI();
      // papan dicabut / reset USB: coba sambung lagi selama masih diinginkan
      var p = term.port;
      while (term.want && !term.open) {
        await sleep(1000);
        if (!term.want || term.open) break;
        if (state.busy && job.kind === "flash") continue;
        await refreshPorts();
        if (!portListed(p)) continue;
        $("bnf-port").value = p;
        try { await openOnce(p); } catch (err) {}
      }
    });
  }

  // kontrol terminal
  $("tx-conn").onclick = function () { if (term.open || term.want) termClose(); else termConnect(false); };
  $("tx-baud").onchange = function () { opt.baud = +this.value; saveOpt(); if (term.open) { termClose(true).then(function () { termConnect(false); }); } };
  $("tx-eol").onchange = function () { opt.eol = this.value; saveOpt(); };
  function tog(id, key, after) { $(id).onclick = function () { opt[key] = !opt[key]; this.classList.toggle("on", opt[key]); saveOpt(); if (after) after(); }; }
  function rerender() { [].forEach.call(tLines.childNodes, function (el) { if (el._raw != null) render(el, el._raw); }); }
  tog("tx-ts", "ts", rerender); tog("tx-auto", "auto", scrollEnd); tog("tx-hex", "hex", function () { closeOpenLine(); termSys(opt.hex ? "mode HEX" : "mode teks"); });
  function sig() { if (term.open) invoke("serial_signals", { dtr: $("tx-dtr").classList.contains("on"), rts: $("tx-rts").classList.contains("on") }).catch(function (e) { termSys("✗ " + e); }); }
  $("tx-dtr").onclick = function () { this.classList.toggle("on"); sig(); };
  $("tx-rts").onclick = function () { this.classList.toggle("on"); sig(); };
  $("tx-reset").onclick = function () {
    if (!term.open) { termSys("sambungkan dulu untuk reset"); return; }
    $("tx-alert").classList.remove("on"); term.boots = [];
    invoke("serial_reset", { dtr: $("tx-dtr").classList.contains("on") }).then(function () { termSys("⟲ reset papan"); }).catch(function (e) { termSys("✗ reset: " + e); });
  };
  function clearScreen() { tLines.innerHTML = ""; term.n = 0; closeOpenLine(); foot(); $("tx-alert").classList.remove("on"); term.boots = []; }
  $("tx-clr").onclick = clearScreen;
  function allText() { return [].map.call(tLines.childNodes, function (el) { return (opt.ts ? el.dataset.ts + "  " : "") + (el.classList.contains("tx") ? "> " : "") + el.dataset.t; }).join("\n"); }
  $("tx-copy").onclick = function () {
    var t = allText();
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { termSys("⧉ " + term.n + " baris disalin"); }).catch(function () {
      var ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); termSys("⧉ disalin");
    });
  };
  $("tx-save").onclick = async function () {
    var d = new Date(), nm = "budakalit_serial_" + d.getFullYear() + ("0" + (d.getMonth() + 1)).slice(-2) + ("0" + d.getDate()).slice(-2) + "-" + ("0" + d.getHours()).slice(-2) + ("0" + d.getMinutes()).slice(-2) + ".txt";
    try {
      var path = T.dialog && T.dialog.save ? await T.dialog.save({ defaultPath: nm, filters: [{ name: "Teks", extensions: ["txt", "log"] }] }) : null;
      if (path) { await invoke("write_text", { path: path, text: allText() }); termSys("💾 tersimpan: " + path); }
    } catch (e) { termSys("✗ simpan gagal: " + (e.message || e)); }
  };
  $("tx-find").oninput = function () { [].forEach.call(tLines.childNodes, function (el) { matchFind(el); if (el._raw != null) render(el, el._raw); }); };
  $("tx-alert-x").onclick = function () { $("tx-alert").classList.remove("on"); term.boots = []; };
  $("tx-chips").onclick = function (e) { var q = e.target && e.target.dataset && e.target.dataset.q; if (!q) return; if (/</.test(q)) { $("tx-input").value = q.replace(/<.*$/, ""); $("tx-input").focus(); } else termSend(q); };
  function sendInput() {
    var v = $("tx-input").value; if (!v && !term.open) return;
    termSend(v);
    if (v) { term.hist = term.hist.filter(function (h) { return h !== v; }); term.hist.push(v); if (term.hist.length > 60) term.hist.shift(); lsSet("ba.term.hist", term.hist); }
    term.hi = -1; $("tx-input").value = "";
  }
  $("tx-send").onclick = sendInput;
  $("tx-input").addEventListener("keydown", function (e) {
    var inp = this;
    if (e.key === "Enter") { e.preventDefault(); sendInput(); }
    else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      if (!term.hist.length) return; e.preventDefault();
      if (term.hi < 0) term.hi = term.hist.length;
      term.hi = Math.max(0, Math.min(term.hist.length, term.hi + (e.key === "ArrowUp" ? -1 : 1)));
      inp.value = term.hist[term.hi] || "";
    } else if (e.key === "Tab") {
      e.preventDefault();
      var v = inp.value; if (!v) return;
      var pool = term.hist.slice().reverse().concat(QUICK), hit = pool.filter(function (c) { return c.indexOf(v) === 0 && c !== v; })[0];
      if (hit) inp.value = hit.replace(/<.*$/, "");
    } else if (e.key === "l" && e.ctrlKey) { e.preventDefault(); clearScreen(); }
    else if (e.key === "c" && e.ctrlKey && !inp.selectionStart && !inp.value) { e.preventDefault(); termSend("\x03", true); termSys("^C"); }
    else if (e.key === "Escape") { inp.value = ""; term.hi = -1; }
  });
  tScreen.addEventListener("click", function () { if (!getSelection().toString()) $("tx-input").focus(); });
  $("bnf-autoterm").onchange = function () { lsSet("ba.term.after", this.checked); };
  $("bnf-port").onchange = function () { $("tx-fport").textContent = this.value || "—"; if (term.open && this.value !== term.port) termClose().then(function () { termConnect(false); }); };

  // ------------------------------------------------------------------ tab
  function showTab(t) {
    [].forEach.call(modal.querySelectorAll(".bnf-tabs button"), function (b) { b.classList.toggle("on", b.dataset.tab === t); });
    $("pane-log").hidden = t !== "log"; $("pane-term").hidden = t !== "term";
    if (t === "term") { scrollEnd(); setTimeout(function () { $("tx-input").focus(); }, 0); }
  }
  modal.querySelector(".bnf-tabs").onclick = function (e) { var b = e.target.closest("button"); if (b) showTab(b.dataset.tab); };

  // sinyal bawaan per papan: ESP (auto-reset) DTR/RTS mati; Pico/STM32 (USB CDC) butuh DTR menyala agar data keluar
  function defaultSignals() { var esp = boardKind() === "esp"; $("tx-dtr").classList.toggle("on", !esp); $("tx-rts").classList.remove("on"); }

  // ------------------------------------------------------------------ buka / tutup
  var packReady = false;
  function preloadPack() {
    if (packReady || !window.Exporter) return;
    $("bnf-status").innerHTML = '<span class="spin"></span><span>Menyiapkan paket sumber (sekali saja)…</span>';
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      window.Exporter.loadPack().then(function () { packReady = true; if (!job.timer) $("bnf-status").textContent = ""; })
        .catch(function (e) { if (!job.timer) $("bnf-status").innerHTML = '<span style="color:var(--bad)">Gagal memuat paket: ' + esc(e.message || e) + "</span>"; });
    }); });
  }
  function open() {
    var cfg = curCfg(); $("bnf-board").textContent = cfg ? (window.TinyCfg.BOARDS[cfg.board] ? window.TinyCfg.BOARDS[cfg.board].name : cfg.board) : "—";
    if (!state.busy) {
      state.workdir = null; $("bnf-status").textContent = ""; logSet("Siap. ① Build dulu, lalu ② Flash. Terminal serial ada di tab ⌨."); P.v = 0; $("bnf-bar").className = ""; pPaint();
      var why = window.__exportBlock ? window.__exportBlock() : "";
      ["bnf-build", "bnf-bothf"].forEach(function (id) { $(id).disabled = !!why; });
      if (why) logSet("Belum bisa build: " + why + "\n(Terminal serial tetap bisa dipakai di tab ⌨.)");
    }
    if (!term.open) defaultSignals();
    if (T.app && T.app.getVersion) { T.app.getVersion().then(function (v) { var e = $("bnf-ver"); if (e) e.textContent = "v" + v; }).catch(function () {}); }
    modal.hidden = false; refreshTools(); refreshPorts(); preloadPack(); setConnUI();
  }
  function close() { modal.hidden = true; }
  btn.onclick = open; $("bnf-x").onclick = close;
  modal.addEventListener("click", function (e) { if (e.target.id === "bnf-modal") close(); });
  $("bnf-redetect").onclick = refreshTools; $("bnf-reports").onclick = refreshPorts;
  $("bnf-build").onclick = doBuild; $("bnf-flash").onclick = doFlash;
  $("bnf-bothf").onclick = async function () { var ok = await doBuild(); if (ok) await doFlash(); };

  $("bnf-clear").onclick = async function () {
    $("bnf-clear").disabled = true; logLine("Membersihkan cache…");
    try { var r = await invoke("clear_cache"); logLine("🧹 " + r); state.workdir = null; }
    catch (e) { logLine("Gagal: " + (e.message || e)); }
    $("bnf-clear").disabled = false;
  };

  // Desktop: "Lanjut ekspor" (setelah QRIS) -> dialog Simpan ke folder pilihan, bukan unduh browser.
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
        else { await invoke("write_zip", { path: path, zipB64: u8toB64(z.bytes) }); msg.textContent = "✅ Tersimpan: " + path; }
      } catch (e) { msg.textContent = "Gagal simpan: " + (e.message || e); }
      wbtn.disabled = !!(window.__exportBlock && window.__exportBlock());
    };
  }
})();
