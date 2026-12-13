/* BudakAlit Configurator -- Papan Rangkai (2D, gaya PILAR Rangkai Lab).
 * Board + modul digambar vektor (art.js), bisa diseret/diputar; kabel = klik kaki modul lalu
 * klik kaki board.  Setiap perubahan dikirim ke server (pemeriksaan aturan: bentrok pin,
 * kemampuan pin, alamat I2C, I2S/PWM, memori) -> kabel & kaki bermasalah merah. */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const REF = { lcd: "DSP", inmp441: "MIC", pcm5102: "DAC", tcs34725: "COL", bme280: "ENV", vl53l0x: "TOF", paj7620: "GES", qmc5883: "MAG",
    mlx90614: "IR", motor2: "DRV", servo2: "SRV", hcsr04: "US", buzzer: "BZ", ld2450: "RAD", camera: "CAM", esp8266: "WIFI", usbmic: "MIC", tca9548a: "MUX", ds4: "PAD" };
  const WIRE = ["#e53935", "#f9a825", "#2e7d32", "#1565c0", "#ef6c00", "#6a1b9a", "#00838f", "#ad1457", "#5d4037", "#37474f"];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rot = (x, y, deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return { x: x * c - y * s, y: x * s + y * c }; };

  window.PapanRangkai = function (host, side, api) {
    const G = PartArt.G;
    host.innerHTML = `<svg class="pr-svg" xmlns="${NS}"><defs>${PartArt.defs()}
      <pattern id="pr-dot" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="10" cy="10" r="1.3" fill="#cfcbbf"/></pattern>
      <filter id="pr-sh" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-opacity=".28"/></filter></defs>
      <rect class="pr-bg" width="100%" height="100%" fill="url(#pr-dot)"/><g class="pr-world"><g class="pr-parts"></g><g class="pr-wires"></g><g class="pr-hit"></g>
      <path class="pr-rubber" fill="none" stroke="#ff9800" stroke-width="3" stroke-dasharray="8 6"/></g></svg>
      <div class="pr-zoom"><button data-z="in" title="Perbesar">+</button><button data-z="out" title="Perkecil">−</button><button data-z="fit" title="Muat semua">⤢</button></div>
      <button class="pr-badge"></button><div class="pr-tip"></div>`;
    const svg = host.querySelector("svg"), world = svg.querySelector(".pr-world"), partsL = svg.querySelector(".pr-parts"),
      wiresL = svg.querySelector(".pr-wires"), hitL = svg.querySelector(".pr-hit"), rubber = svg.querySelector(".pr-rubber"), tip = host.querySelector(".pr-tip"), badge = host.querySelector(".pr-badge");
    let view = { x: 0, y: 0, k: 1 }, st = null, sel = null, selPart = "U1", parts = {}, drag = null, pan = null, sideTab = "pesan", fitted = "";
    const applyView = () => world.setAttribute("transform", `translate(${view.x} ${view.y}) scale(${view.k})`);
    const toWorld = (e) => { const r = svg.getBoundingClientRect(); return { x: (e.clientX - r.left - view.x) / view.k, y: (e.clientY - r.top - view.y) / view.k }; };

    function boardGeom(db, cfg) {
      const b = db.boards[cfg.board], L = b.layout, linux = b.fmt === "linux", n = Math.max(...L.map((c) => c.length));
      const four = L.length === 4;
      const W = linux ? (cfg.board === "jetson_tk1" ? 24 : 18) : four ? 19 : 10, D = n + (linux ? (cfg.board === "jetson_tk1" ? 14 : 10) : 6);
      const colX = linux ? [-W / 2 + 2.5, -W / 2 + 3.5] : four ? [-W / 2 + 1.2, -W / 2 + 2.2, W / 2 - 2.2, W / 2 - 1.2] : [-3.5, 3.5];
      const side = four ? [-1, 1, -1, 1] : [-1, 1];
      const z0 = -(n - 1) / 2 + (linux ? 0 : 0.5), pins = [];
      L.forEach((col, ci) => col.forEach((p, i) => {
        const power = typeof p === "string" && p[0] === "!";
        pins.push({ p, power, x: colX[ci], z: z0 + i, side: side[ci], label: power ? p.slice(1) : api.label(p).replace(/^(GPIO|GP|pin |gpio )/, "") });
      }));
      return { W, D, pins, name: b.name };
    }
    function modGeom(db, m) {
      const md = db.modules[m], roles = (md.roles || []).map((r) => r[0]);
      const keyed = (md.kind === "i2c" ? ["sda", "scl"] : roles).map((r) => ({ r, key: md.kind === "i2c" ? "i2c." + r : m + "." + r }));
      const nice = (r) => ({ sck: m === "lcd" ? "SCL" : "SCK", mosi: m === "lcd" ? "SDA" : "MOSI", bl: "BLK" }[r] || r.toUpperCase().replace("KIRI_", "L").replace("KANAN_", "R").replace("SERVO", "S"));
      if (md.kind === "bt") return { W: 10, D: 6, pins: [], name: md.name };   // nirkabel: tanpa kaki/kabel
      if (m === "lcd") {                                          // header 1 kolom di kiri, urutan modul asli
        const by = Object.fromEntries(keyed.map((q) => [q.r, q]));
        const all = [by.rst, by.cs, by.dc, by.mosi, by.sck, { r: "GND" }, { r: "VCC" }, by.bl].filter(Boolean);
        const W = 9, D = all.length + 1.6;
        all.forEach((q, i) => { q.x = -W / 2 + 0.8; q.z = -D / 2 + 1.3 + i; q.label = nice(q.r); q.side = 1; });
        return { W, D, pins: all, name: md.name };
      }
      if (m === "tca9548a") {                                     // bawah: VCC GND SDA SCL; atas: SD0/SC0..SD7/SC7
        const all = [{ r: "VCC" }, { r: "GND" }].concat(keyed);
        const W = 17.5, D = 4.6;
        all.forEach((q, i) => { q.x = -W / 2 + 1 + i; q.z = D / 2 - 0.7; q.label = nice(q.r); });
        for (let c = 0; c < 8; ++c) for (const k of ["SD", "SC"]) all.push({ r: k + c, x: -W / 2 + 1 + c * 2 + (k === "SC" ? 1 : 0), z: -D / 2 + 1.1, label: k + c, ch: c, line: k, side: 2 });
        return { W, D, pins: all, name: md.name };
      }
      const all = [{ r: "VCC" }, { r: "GND" }].concat(keyed);
      const W = Math.max(4, all.length + 1.2), D = 3.8;
      all.forEach((q, i) => { q.x = -W / 2 + 1.1 + i; q.z = D / 2 - 0.7; q.label = nice(q.r); });
      return { W, D, pins: all, name: md.name };
    }

    function render(db, cfg, check) {
      st = { db, cfg, check };
      const lay = cfg.layout2d || (cfg.layout2d = {}), bad = cfg._bad || {}, bg = boardGeom(db, cfg);
      parts = {};
      if (!parts[selPart] && selPart !== "U1" && !cfg.modules.includes(selPart)) selPart = "U1";
      const place = (id, geom, def) => { const L = lay[id] || (lay[id] = def); parts[id] = Object.assign({ id, L }, geom); return L; };
      let html = "";
      const BL = place("U1", bg, { x: 0, y: 0, r: 0 });
      void BL;
      const bpins = bg.pins.map((q) => Object.assign({}, q, { bad: !q.power && bad[String(q.p)] }));
      html += partSVG("U1", "U1", BL, bg.W, bg.D, PartArt.board(cfg.board, bg.W, bg.D, bpins), bg.pins.filter((q) => !q.power).map((q) => ({ t: "bpin", id: String(q.p), x: q.x, z: q.z })));
      cfg.modules.forEach((m, i) => {
        const g = modGeom(db, m), sideX = i % 2 ? 1 : -1, row = Math.floor(i / 2);
        const L = place(m, g, { x: sideX * (bg.W / 2 + 8 + g.W / 2) * G, y: (-bg.D / 2 + 4 + row * 9) * G, r: 0 });
        const pinsDraw = g.pins.map((q) => ({ x: q.x, z: q.z, label: q.label, power: !q.key && q.ch === undefined, side: q.side === 2 ? 0 : q.side || 0, bad: q.key && cfg.pins[q.key] != null && bad[String(cfg.pins[q.key])] }));
        let art = PartArt.module(m, g.W, g.D, pinsDraw);
        if (m === "motor2") art += [0, 1].map((k) => `<g transform="translate(${g.W * G + 16 + 100} ${-20 + k * 58}) scale(-.4 .4)">${PartArt.motor()}</g>`).join("");   // kabel ke driver, baling-baling di luar
        if (m === "servo2") art += [0, 1].map((k) => { const x = 10 + k * (g.W * G - 48); return `<g filter="url(#pr-sh)"><rect x="${x}" y="-56" width="28" height="46" rx="3" fill="#2a5bd7" stroke="#173a8f"/><circle cx="${x + 14}" cy="-44" r="6" fill="#f2f2f2"/><rect x="${x + 11}" y="-64" width="6" height="34" rx="3" fill="#fff" stroke="#ccc"/></g>`; }).join("");
        html += partSVG(m, (REF[m] || "M") + "1", L, g.W, g.D, art, g.pins.filter((q) => q.key).map((q) => ({ t: "mpin", id: q.key, x: q.x, z: q.z })));
      });
      partsL.innerHTML = html;
      drawWires();
      const ne = check.issues.filter((i) => i.level === "error").length, nw = check.issues.filter((i) => i.level === "warn").length;
      badge.textContent = ne ? `⛔ ${ne} error · ⚠ ${nw} peringatan` : nw ? `⚠ ${nw} peringatan` : "✓ aturan terpenuhi";
      badge.className = "pr-badge " + (ne ? "err" : nw ? "warn" : "ok");
      if (fitted !== cfg.board + cfg.modules.length && host.offsetParent) { fitted = cfg.board + cfg.modules.length; fit(); }
      renderSide();
    }

    function partSVG(id, ref, L, Wu, Du, art, pins) {
      const W = Wu * G, D = Du * G, isSel = selPart === id;
      let s = `<g class="pr-part${isSel ? " sel" : ""}" data-part="${esc(id)}" transform="translate(${L.x} ${L.y}) rotate(${L.r || 0})">`;
      s += `<g transform="translate(${-W / 2} ${-D / 2})" filter="url(#pr-sh)">${art}</g>`;
      if (isSel) s += `<rect x="${-W / 2 - 8}" y="${-D / 2 - 8}" width="${W + 16}" height="${D + 16}" rx="10" fill="none" stroke="#2f6fd6" stroke-width="2.5" stroke-dasharray="6 5"/>`;
      s += `<text x="${-W / 2}" y="${-D / 2 - (id === "servo2" ? 72 : 12)}" class="pr-ref">${esc(ref)}</text>`;
      parts[id].hits = pins;                                     // lingkaran klik digambar di lapisan atas (di atas kabel)
      return s + "</g>";
    }
    function pinWorld(partId, x, z) {
      const P = parts[partId]; if (!P) return null;
      const v = rot(x * G, z * G, P.L.r || 0);
      return { x: P.L.x + v.x, y: P.L.y + v.y };
    }
    const boardPin = (id) => parts.U1.pins.find((q) => !q.power && String(q.p) === String(id));
    function drawWires() {
      const { cfg } = st, bad = cfg._bad || {};
      let s = "", wi = 0;
      for (const m of cfg.modules) {
        const P = parts[m]; if (!P) continue;
        for (const q of P.pins) {
          if (!q.key) continue;
          const pin = cfg.pins[q.key], bq = pin == null ? null : boardPin(pin);
          const ch = cfg.modules.includes("tca9548a") && m !== "tca9548a" && q.key.startsWith("i2c.") ? (cfg.mux || {})[m] : -1;
          let a = pinWorld(m, q.x, q.z), b, isBad = bad[String(pin)];
          if (ch >= 0 && parts.tca9548a) {                       // sensor di kanal TCA9548A: kabel ke SDn/SCn
            const mq = parts.tca9548a.pins.find((x) => x.ch === ch && x.line === (q.key === "i2c.sda" ? "SD" : "SC"));
            b = pinWorld("tca9548a", mq.x, mq.z); isBad = (st.check.issues || []).some((i) => i.level === "error" && i.msg.includes("kanal " + ch + "."));
          } else { if (!bq) continue; b = pinWorld("U1", bq.x, bq.z); }
          const col = isBad ? "#e53935" : WIRE[wi++ % WIRE.length];
          const sag = Math.min(90, 24 + Math.hypot(b.x - a.x, b.y - a.y) * 0.18);
          const d = `M${a.x},${a.y} C${a.x},${a.y + sag} ${b.x},${b.y + sag} ${b.x},${b.y}`;
          s += `<g class="pr-wire${isBad ? " bad" : ""}" data-key="${esc(q.key)}" data-pin="${esc(pin)}"><path d="${d}" stroke="#00000050" stroke-width="7" fill="none" stroke-linecap="round"/>` +
            `<path d="${d}" stroke="${col}" stroke-width="4.5" fill="none" stroke-linecap="round"${isBad ? ' stroke-dasharray="10 6"' : ""}/>` +
            `<path d="${d}" stroke="#ffffff70" stroke-width="1.2" fill="none" transform="translate(-1 -1)"/>` +
            `<circle cx="${a.x}" cy="${a.y}" r="4.5" fill="${col}" stroke="#0006"/><circle cx="${b.x}" cy="${b.y}" r="4.5" fill="${col}" stroke="#0006"/>` +
            `<path d="${d}" stroke="transparent" stroke-width="12" fill="none"/></g>`;
        }
      }
      wiresL.innerHTML = s;
      let h = "";
      for (const P of Object.values(parts)) for (const p of P.hits || []) {
        const w = pinWorld(P.id, p.x, p.z);
        h += `<circle class="pr-pin${p.t === "mpin" && sel === p.id ? " on" : ""}" data-t="${p.t}" data-id="${esc(p.id)}" cx="${w.x}" cy="${w.y}" r="8"/>`;
      }
      hitL.innerHTML = h;
    }

    function renderSide() {
      const { db, cfg, check } = st, P = parts[selPart] || parts.U1;
      const ref = P.id === "U1" ? "U1" : (REF[P.id] || "M") + "1";
      let h = `<div class="pr-card"><div class="pr-title">${esc(P.name)} <span class="pr-chip">${esc(ref)}</span></div>`;
      if (P.id === "U1") h += `<p class="pr-desc">${esc(db.boards[cfg.board].mcu)}. Kaki mengikuti board asli. Arahkan kursor ke kaki untuk melihat nama pin dan pemakainya.</p>`;
      else {
        h += `<p class="pr-desc">${esc(db.modules[P.id].desc || "Kaki mengikuti modul asli.")}</p><table class="pr-pins">`;
        for (const q of P.pins) if (q.key) {
          const pin = cfg.pins[q.key], b = pin != null && (cfg._bad || {})[String(pin)];
          h += `<tr class="${b ? "bad" : ""}"><td>${esc(q.label)}</td><td>${pin == null ? "<i>belum</i>" : esc(api.label(pin))}</td><td>${pin == null ? "" : b ? "⚠" : "✓"}</td></tr>`;
        }
        h += "</table>";
        if (cfg.modules.includes("tca9548a") && P.id !== "tca9548a" && db.modules[P.id].kind === "i2c") {
          const c = (cfg.mux || {})[P.id];
          h += `<label class="pr-mux">Kanal TCA9548A <select data-act="mux">` + [-1, 0, 1, 2, 3, 4, 5, 6, 7].map((v) => `<option value="${v}" ${v === c ? "selected" : ""}>${v < 0 ? "bus langsung" : "SD" + v + "/SC" + v}</option>`).join("") + "</select></label>";
        }
      }
      h += `<div class="pr-actions"><button data-act="rot">⟳ Putar (R)</button>${P.id !== "U1" ? '<button data-act="del" class="pink">🗑 Lepas</button>' : ""}<button data-act="auto" class="yellow">⚡ Atur otomatis</button></div></div>`;
      h += `<div class="pr-card"><div class="pr-tabs"><button data-tab="pesan" class="${sideTab === "pesan" ? "on" : ""}">Pesan</button><button data-tab="net" class="${sideTab === "net" ? "on" : ""}">Netlist</button></div>`;
      if (sideTab === "pesan") {
        const list = check.issues.concat(check.recs.map((r) => ({ level: "tip", msg: r, fix: "" })));
        h += list.length ? list.map((i) => `<div class="pr-msg ${i.level}">${i.level === "error" ? "⛔" : i.level === "warn" ? "⚠️" : i.level === "tip" ? "💡" : "ℹ️"} ${esc(i.msg)}${i.fix ? `<small>${esc(i.fix)}</small>` : ""}</div>`).join("")
          : '<div class="pr-msg info">✓ Tidak ada bentrok.</div>';
      } else {
        const nets = {};
        for (const [k, p] of Object.entries(cfg.pins)) if (p != null) (nets[String(p)] ||= []).push(k);
        h += '<table class="pr-net"><tr><th>Kaki board</th><th>Tersambung ke</th></tr>' +
          Object.entries(nets).map(([p, ks]) => `<tr class="${(cfg._bad || {})[p] ? "bad" : ""}"><td>${esc(api.label(isNaN(p) ? p : +p))}</td><td>${ks.map(esc).join("<br>")}</td></tr>`).join("") + "</table>";
      }
      side.innerHTML = h + "</div>";
    }

    function fit() {
      const b = partsL.getBBox(), r = svg.getBoundingClientRect();
      if (!b.width || !r.width) return;
      view.k = Math.min(2, 0.9 * Math.min(r.width / (b.width + 40), r.height / (b.height + 40)));
      view.x = r.width / 2 - (b.x + b.width / 2) * view.k; view.y = r.height / 2 - (b.y + b.height / 2) * view.k;
      applyView();
    }
    function zoomAt(f, cx, cy) {
      const nk = Math.max(0.15, Math.min(4, view.k * f));
      view.x = cx - (cx - view.x) * nk / view.k; view.y = cy - (cy - view.y) * nk / view.k; view.k = nk; applyView();
    }
    host.querySelector(".pr-zoom").onclick = (e) => {
      const z = e.target.dataset.z, r = svg.getBoundingClientRect();
      if (z === "fit") fit(); else if (z) zoomAt(z === "in" ? 1.2 : 1 / 1.2, r.width / 2, r.height / 2);
    };
    svg.addEventListener("wheel", (e) => { e.preventDefault(); const r = svg.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    function showTip(e, txt) {
      const r = host.getBoundingClientRect();
      tip.textContent = txt; tip.style.display = "block";
      tip.style.left = Math.max(4, Math.min(r.width - 270, e.clientX - r.left + 14)) + "px"; tip.style.top = (e.clientY - r.top + 16) + "px";
    }
    svg.addEventListener("pointerdown", (e) => {
      const pin = e.target.closest(".pr-pin"), part = e.target.closest(".pr-part"), wire = e.target.closest(".pr-wire");
      if (pin) {
        if (pin.dataset.t === "mpin") { sel = sel === pin.dataset.id ? null : pin.dataset.id; rubber.setAttribute("d", ""); api.status(sel ? "Kabel dari " + sel + " → klik kaki board tujuan (Esc = batal)" : ""); render(st.db, st.cfg, st.check); }
        else if (sel) { const k = sel, p = boardPin(pin.dataset.id).p; sel = null; rubber.setAttribute("d", ""); api.status(""); api.assign(k, p); }
        else showTip(e, api.info(boardPin(pin.dataset.id).p));
        return;
      }
      if (wire && !sel) { showTip(e, api.info(isNaN(wire.dataset.pin) ? wire.dataset.pin : +wire.dataset.pin, wire.dataset.key)); return; }
      if (part) {
        const id = part.dataset.part, w = toWorld(e);
        if (selPart !== id) { selPart = id; render(st.db, st.cfg, st.check); }
        drag = { id, dx: w.x - parts[id].L.x, dy: w.y - parts[id].L.y, moved: false };
        svg.setPointerCapture(e.pointerId);
        return;
      }
      pan = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
      svg.setPointerCapture(e.pointerId);
    });
    svg.addEventListener("pointermove", (e) => {
      if (drag) {
        const w = toWorld(e), L = parts[drag.id].L;
        L.x = Math.round((w.x - drag.dx) / 10) * 10; L.y = Math.round((w.y - drag.dy) / 10) * 10; drag.moved = true;   // tempel 10 px
        const g = partsL.querySelector(`[data-part="${CSS.escape(drag.id)}"]`);
        if (g) g.setAttribute("transform", `translate(${L.x} ${L.y}) rotate(${L.r || 0})`);
        drawWires(); return;
      }
      if (pan) { view.x = pan.vx + e.clientX - pan.x; view.y = pan.vy + e.clientY - pan.y; applyView(); return; }
      if (sel) {
        const P = st.cfg.modules.map((m) => parts[m]).find((P) => P && P.pins.some((q) => q.key === sel));
        const q = P && P.pins.find((x) => x.key === sel), a = q && pinWorld(P.id, q.x, q.z), w = toWorld(e);
        if (a) rubber.setAttribute("d", `M${a.x},${a.y} L${w.x},${w.y}`);
      }
      const pin = e.target.closest(".pr-pin");
      if (pin && pin.dataset.t === "bpin") showTip(e, api.info(boardPin(pin.dataset.id).p));
      else if (pin) showTip(e, "Kaki " + pin.dataset.id + " — klik, lalu klik kaki board");
      else tip.style.display = "none";
    });
    svg.addEventListener("pointerup", () => { drag = null; pan = null; });
    function rotateSel() { const L = st.cfg.layout2d[selPart]; if (!L) return; L.r = ((L.r || 0) + 90) % 360; render(st.db, st.cfg, st.check); }
    side.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.tab) { sideTab = b.dataset.tab; renderSide(); }
      else if (b.dataset.act === "rot") rotateSel();
      else if (b.dataset.act === "del") { const m = selPart; selPart = "U1"; api.remove(m); }
      else if (b.dataset.act === "auto") api.auto();
    });
    side.addEventListener("change", (e) => { if (e.target.dataset.act === "mux") api.setMux(selPart, +e.target.value); });
    badge.onclick = () => { sideTab = "pesan"; renderSide(); };
    window.addEventListener("keydown", (e) => {
      if (!host.offsetParent || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
      if (e.key === "Escape" && sel) { sel = null; rubber.setAttribute("d", ""); api.status(""); render(st.db, st.cfg, st.check); }
      if (e.key === "r" || e.key === "R") rotateSel();
    });
    applyView();
    return { render, fit, _pin: (t, id) => { const c = hitL.querySelector(`.pr-pin[data-t="${t}"][data-id="${CSS.escape(String(id))}"]`); if (!c) return null; const b = c.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; } };
  };
})();
