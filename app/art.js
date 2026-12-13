/* BudakAlit Configurator -- gambar board/modul untuk Papan Rangkai 2D bergaya PILAR Rangkai Lab
 * (ilustrasi vektor "fotorealistis": gradien emas/timah/epoksi, SMD, bayangan, sablon putih).
 * Gradien & filter diambil dari vendor/rangkai_art.js (RangkaiArt.DEFS, MIT, berangkatin-pilar).
 * Satuan: 1 grid = G px = 1 satuan 3D (jarak pin header 2,54 mm). */
(function () {
  "use strict";
  const G = 20, SANS = "Arial,Helvetica,sans-serif", MONO = "ui-monospace,Consolas,monospace";
  const r = (x, y, w, h, f, rx = 0, s = "none", sw = 1, e = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" stroke="${s}" stroke-width="${sw}" ${e}/>`;
  const c = (x, y, rad, f, s = "none", sw = 1, e = "") => `<circle cx="${x}" cy="${y}" r="${rad}" fill="${f}" stroke="${s}" stroke-width="${sw}" ${e}/>`;
  const t = (x, y, s, size, f = "#f4f4f0", a = "middle", w = 700, fam = SANS, rot) =>
    `<text x="${x}" y="${y}" font-size="${size}" font-weight="${w}" fill="${f}" text-anchor="${a}" font-family="${fam}"${rot !== undefined ? ` transform="rotate(${rot} ${x} ${y})"` : ""}>${String(s).replace(/[<&>]/g, "")}</text>`;
  const p = (d, f = "none", s = "none", sw = 1, e = "") => `<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${sw}" ${e}/>`;
  const smdR = (x, y, code = "103", rot = 0, w = 12, h = 6) => `<g transform="translate(${x} ${y}) rotate(${rot})">${r(-w / 2, -h / 2, w, h, "#16181a", 1)}${r(-w / 2, -h / 2, w * .22, h, "url(#rk-tin)", .5)}${r(w / 2 - w * .22, -h / 2, w * .22, h, "url(#rk-tin)", .5)}${t(0, h * .3, code, h * .62, "#ddd", "middle", 400, MONO)}</g>`;
  const smdC = (x, y, rot = 0, w = 10, h = 5) => `<g transform="translate(${x} ${y}) rotate(${rot})">${r(-w / 2, -h / 2, w, h, "url(#rk-ceram)", 1)}${r(-w / 2, -h / 2, w * .25, h, "url(#rk-tin)", .5)}${r(w / 2 - w * .25, -h / 2, w * .25, h, "url(#rk-tin)", .5)}</g>`;
  function qfn(x, y, sz, rot, label, sub, pins = 8) {
    let s = `<g transform="translate(${x} ${y}) rotate(${rot})">`; const q = sz / (pins + 1);
    for (let i = 0; i < pins; i++) {
      const o = -sz / 2 + q * (i + 1);
      s += r(o - .7, -sz / 2 - 1.6, 1.4, 2.2, "url(#rk-tin)") + r(o - .7, sz / 2 - .6, 1.4, 2.2, "url(#rk-tin)") + r(-sz / 2 - 1.6, o - .7, 2.2, 1.4, "url(#rk-tin)") + r(sz / 2 - .6, o - .7, 2.2, 1.4, "url(#rk-tin)");
    }
    s += r(-sz / 2, -sz / 2, sz, sz, "url(#rk-epoxy)", 1.5) + r(-sz / 2, -sz / 2, sz, sz, "url(#rk-gloss)", 1.5) + c(-sz / 2 + 3.5, -sz / 2 + 3.5, 1.2, "#55595d");
    if (label) s += t(0, 0, label, sz * .14, "#9aa0a4", "middle", 700, MONO);
    if (sub) s += t(0, sz * .17, sub, sz * .11, "#7c8286", "middle", 400, MONO);
    return s + "</g>";
  }
  const pcb = (x, y, w, h, col, rx = 5) => r(x, y, w, h, col, rx, "#00000055", 1) + r(x, y, w, h, "url(#rk-gloss)", rx);
  const hole = (x, y, kind = "gold", rad = 6) => c(x, y, rad, kind === "gold" ? "url(#rk-gold)" : "url(#rk-tin)", "#00000040", .7) + c(x, y, rad * .45, "#121212");
  function usbc(x, y, w, h) {
    let s = r(x, y, w, h, "url(#rk-metal)", 6, "#6f777c", .8);
    s += p(`M${x + 4},${y + h * .3} H${x + w - 4}`, "none", "#fff", 1, 'opacity=".7"');
    for (const xx of [x + w * .2, x + w * .64]) s += r(xx, y + h * .6, w * .16, h * .18, "#7d858a", 1);
    return s;
  }
  const shield = (x, y, w, h, l1, l2) => r(x, y, w, h, "url(#rk-metal)", 3, "#6f777c", 1) + r(x + 3, y + 3, w - 6, h - 6, "none", 2, "#ffffff55", .8) +
    t(x + w / 2, y + h * .45, l1, Math.min(11, w / 9), "#4d5459", "middle", 700, MONO) + (l2 ? t(x + w / 2, y + h * .45 + 12, l2, Math.min(8, w / 12), "#5b6368", "middle", 700, MONO) : "");
  const button = (x, y, lab) => r(x - 9, y - 6, 18, 13, "#c9ced1", 2, "#7d858a", .6) + c(x, y, 4, "url(#rk-cap)") + t(x, y + 15, lab, 5.5, "#ddd");
  const antenna = (x, y, w) => p(`M${x},${y} h${w} v8 h-${w - 6} v8 h${w - 6} v8 h-${w - 6} v8 h${w}`, "none", "url(#rk-gold)", 2.2);

  // pin header: lubang + sablon.  holes: {x,z (satuan), label, power, bad, side(-1 kiri/1 kanan/0 bawah)}
  function holes(list, ox, oz, labelCol = "#f4f4f0") {
    let s = "";
    for (const h of list) {
      const x = (h.x + ox) * G, y = (h.z + oz) * G;
      if (h.bad) s += c(x, y, 10, "#ff1744", "none", 1, 'opacity=".55"');
      s += r(x - 8, y - 8, 16, 16, "#0b0b0c", 2) + hole(x, y, h.power ? "tin" : "gold", 5.2);
      if (h.label) {
        const a = h.side < 0 ? "end" : h.side > 0 ? "start" : "middle";
        const lx = h.side < 0 ? x - 11 : h.side > 0 ? x + 11 : x, ly = h.side ? y + 3.5 : y + 16;
        s += t(lx, ly, h.label, 7.5, h.bad ? "#ff8a80" : labelCol, a, 700);
      }
    }
    return s;
  }

  const BOARD = {
    esp32s3: (W, D) => pcb(0, 0, W, D, "#15171a") + shield(W * .18, 14, W * .64, D * .3, "ESP32-S3", "WROOM-1 N16R8") + antenna(W * .25, 2, W * .5) +
      usbc(W * .18, D - 34, 46, 30) + usbc(W * .58, D - 34, 46, 30) + button(W * .3, D * .72, "BOOT") + button(W * .7, D * .72, "RST") +
      r(W * .62, D * .62, 13, 13, "#f4f4f0", 1.5) + r(W * .62 + 3.5, D * .62 + 3.5, 6, 6, "#d06090", 1, "none", 1, 'opacity=".7"') + t(W * .62 + 6, D * .62 + 24, "RGB 48", 6) +
      qfn(W * .5, D * .56, 26, 45, "CH343", "", 6) + smdC(W * .4, D * .45) + smdR(W * .6, D * .45, "103") + t(W * .5, D * .86, "ESP32-S3-DevKitC-1", 9, "#f4f4f0"),
    esp32p4: (W, D) => pcb(0, 0, W, D, "#1c3f8a") + qfn(W * .5, D * .4, 46, 0, "ESP32-P4", "NRW32", 12) + shield(W * .2, 12, W * .6, D * .14, "ESP32-C6", "Wi-Fi 6") +
      usbc(W * .3, D - 34, 46, 30) + button(W * .25, D * .7, "BOOT") + button(W * .75, D * .7, "RST") + smdC(W * .3, D * .6) + smdC(W * .7, D * .6) + t(W * .5, D * .82, "FireBeetle 2 ESP32-P4", 8.5),
    stm32h562: (W, D) => {                                    // WeAct Studio STM32H562VGT6: PCB hitam, LQFP100, USB-C, microSD, 3 tombol
      let s = pcb(0, 0, W, D, "#121314", 10);
      for (const [x, y] of [[14, 14], [W - 14, 14], [14, D - 14], [W - 14, D - 14]]) s += c(x, y, 9, "url(#rk-gold)", "#00000055") + c(x, y, 5, "#f3f1ea");
      s += usbc(W * .5 - 24, 2, 48, 30) + t(W * .5, 46, "PWR", 6) + r(W * .5 + 30, 40, 8, 5, "#3fa9f5", 1);
      s += qfn(W * .5, D * .42, 96, 0, "STM32H562", "VGT6", 25) + t(W * .5, D * .42 + 26, "ST", 9, "#7c8286", "middle", 800);
      s += r(W * .34, D * .72, W * .32, D * .13, "url(#rk-metal)", 3, "#6f777c", 1) + r(W * .37, D * .74, W * .26, D * .07, "#1b1d1f", 2) + t(W * .5, D * .88, "microSD", 7);
      s += button(W * .4, D * .63, "BOOT0") + button(W * .5, D * .63, "NRST") + button(W * .6, D * .63, "KEY");
      s += smdC(W * .32, D * .28) + smdC(W * .68, D * .28) + smdR(W * .4, D * .56, "103") + smdR(W * .6, D * .56, "472");
      return s + t(W * .5, D - 6, "WeAct Studio  STM32H5", 8);
    },
    pico2w: (W, D) => pcb(0, 0, W, D, "#1f7a3c") + shield(W * .2, 16, W * .6, D * .2, "CYW43439", "Wi-Fi BLE") + qfn(W * .5, D * .5, 34, 0, "RP2350", "A2", 9) +
      r(W * .5 - 22, D - 26, 44, 26, "url(#rk-metal)", 3, "#6f777c", 1) + button(W * .75, D * .72, "BOOTSEL") + qfn(W * .3, D * .68, 14, 0, "W25Q", "", 4) +
      t(W * .5, D * .38, "Pico 2 W", 11, "#f4f4f0") + smdC(W * .7, D * .4) + smdR(W * .3, D * .4, "100"),
    opi_lite2: (W, D) => {                                    // Orange Pi Lite2: PCB hitam, H6, modul Wi-Fi, HDMI, USB, antena
      let s = pcb(0, 0, W, D, "#151719", 10);
      for (const [x, y] of [[14, 14], [W - 14, 14], [14, D - 14], [W - 14, D - 14]]) s += c(x, y, 9, "url(#rk-gold)", "#00000055") + c(x, y, 5, "#f3f1ea");
      s += qfn(W * .62, D * .46, 104, 0, "Allwinner H6", "V200-AWIN", 18) + qfn(W * .62, D * .2, 56, 0, "LPDDR3", "", 8);
      s += shield(W * .58, D * .7, W * .3, D * .18, "AP6255", "Wi-Fi BT") + p(`M${W * .88},${D * .74} q40,20 10,80 t-30,120`, "none", "#111", 6, 'stroke-linecap="round"');
      s += r(W - 30, D * .3, 30, 60, "url(#rk-metal)", 3, "#6f777c", 1) + t(W - 15, D * .3 + 72, "HDMI", 6);
      s += r(W - 26, D * .5, 26, 46, "url(#rk-metal)", 3, "#6f777c", 1) + r(W - 22, D * .5 + 8, 14, 30, "#1e6fd9", 1) + t(W - 13, D * .5 + 58, "USB3", 6);
      s += r(W * .3, 4, 44, 26, "url(#rk-metal)", 2, "#6f777c", 1) + t(W * .3 + 22, 40, "microSD", 6) + r(W * .5, 4, 24, 14, "url(#rk-metal)", 3) + t(W * .5 + 12, 28, "DC", 6);
      return s + t(W * .62, D - 8, "Orange Pi Lite2", 10);
    },
    jetson_tk1: (W, D) => {                                   // Jetson TK1: PCB hijau, kipas NVIDIA, konektor I/O
      let s = pcb(0, 0, W, D, "#2f6b3a", 8);
      for (const [x, y] of [[14, 14], [W - 14, 14], [14, D - 14], [W - 14, D - 14]]) s += c(x, y, 9, "url(#rk-gold)", "#00000055") + c(x, y, 5, "#f3f1ea");
      const fx = W * .64, fy = D * .5, fr = Math.min(W, D) * .22;
      s += r(fx - fr - 10, fy - fr - 10, 2 * fr + 20, 2 * fr + 20, "#1a1c1e", 8) + c(fx, fy, fr, "#0e0f10", "#333", 2);
      for (let k = 0; k < 7; ++k) { const a = k * Math.PI * 2 / 7; s += p(`M${fx},${fy} q${Math.cos(a + .6) * fr * .9},${Math.sin(a + .6) * fr * .9} ${Math.cos(a) * fr * .92},${Math.sin(a) * fr * .92}`, "none", "#2b2e31", 9, 'stroke-linecap="round"'); }
      s += c(fx, fy, fr * .32, "#111", "#444", 1.5) + t(fx, fy + 3, "NVIDIA", fr * .13, "#76b900", "middle", 800);
      s += r(W - 34, D * .08, 34, 56, "#2754a8", 3, "#123", 1) + t(W - 17, D * .08 + 66, "RS232", 6);
      s += r(W - 30, D * .78, 30, 40, "url(#rk-metal)", 3, "#6f777c", 1) + t(W - 15, D * .78 + 50, "LAN", 6);
      s += r(W * .45, D - 30, 46, 30, "url(#rk-metal)", 3, "#6f777c", 1) + t(W * .45 + 23, D - 36, "HDMI", 6) + r(W * .7, D - 34, 40, 34, "#e8e6df", 3, "#999", 1) + t(W * .7 + 20, D - 40, "Molex", 6);
      return s + t(fx, D * .12, "NVIDIA Jetson TK1", 11);
    },
  };

  const MOD = {
    lcd: (W, D) => {                                          // GC9A01 1,28": PCB biru, layar bulat besar, header di kiri
      const cx = W * .58, cy = D * .5, R = Math.min(W * .4, D * .44);
      let s = pcb(0, 0, W, D, "#1d4fa3", 14) + c(cx, cy, R + 7, "#c9ced1", "#7d858a", 1.5) + c(cx, cy, R, "#06080b");
      for (let k = 0; k < 60; ++k) { const a = k * Math.PI / 30, l = k % 5 ? 4 : 9; s += p(`M${cx + Math.cos(a) * (R - 3)},${cy + Math.sin(a) * (R - 3)} L${cx + Math.cos(a) * (R - 3 - l)},${cy + Math.sin(a) * (R - 3 - l)}`, "none", k % 15 ? "#3cc8e8" : "#fff", k % 5 ? 1.2 : 2.4); }
      s += t(cx, cy - R * .18, "10:47", R * .42, "#ffffff", "middle", 800) + t(cx, cy + R * .28, "BudakAlit", R * .16, "#4ee6ff", "middle", 700) + t(cx + R * .3, cy - R * .5, "SEL 23", R * .1, "#7ee08a", "middle", 700);
      s += c(cx, cy, R, "url(#rk-gloss)");
      return s + t(W * .58, D - 6, "GC9A01 1.28\"", 7);
    },
    inmp441: (W, D) => pcb(0, 0, W, D, "#16306e") + c(W / 2, D * .4, 13, "url(#rk-tin)", "#6f777c", 1) + c(W / 2, D * .4, 3, "#222") + t(W / 2, D * .72, "INMP441", 8) + smdC(W * .2, D * .3) + smdR(W * .8, D * .3, "103"),
    pcm5102: (W, D) => pcb(0, 0, W, D, "#5b2a86") + r(W * .1, 10, 34, 22, "#111", 3) + c(W * .1 + 17, 21, 6, "#333") + t(W * .1 + 17, 44, "3.5mm", 6) +
      qfn(W * .62, D * .38, 22, 0, "PCM5102A", "", 6) + smdC(W * .4, D * .25) + smdC(W * .85, D * .25) + smdC(W * .85, D * .5) + smdR(W * .4, D * .5, "100"),
    tcs34725: (W, D) => pcb(0, 0, W, D, "#1f6f5c") + c(W * .3, D * .38, 9, "#fffbe6", "#e0d8b0", 1.5) + c(W * .3, D * .38, 4, "#fff") + qfn(W * .62, D * .38, 14, 0, "", "", 3) +
      t(W / 2, D * .68, "TCS34725", 8) + smdR(W * .82, D * .2, "472", 90),
    tca9548a: (W, D) => pcb(0, 0, W, D, "#1b5a8c") + qfn(W / 2, D * .5, 18, 0, "TCA", "9548A", 6) + t(W / 2, D * .5 + 22, "TCA9548A  I2C MUX 8 kanal", 7) + smdR(W * .25, D * .5, "103") + smdR(W * .75, D * .5, "103"),
    bme280: (W, D) => pcb(0, 0, W, D, "#7a2e8e") + r(W * .42, D * .25, 14, 14, "url(#rk-metal)", 1.5, "#6f777c", .8) + c(W * .42 + 10, D * .25 + 4, 1.2, "#333") + t(W / 2, D * .68, "BME280", 8),
    vl53l0x: (W, D) => pcb(0, 0, W, D, "#7a1f2a") + r(W * .42, D * .25, 18, 10, "#0d0d0e", 2) + c(W * .42 + 5, D * .25 + 5, 2.5, "#2b3a55") + c(W * .42 + 13, D * .25 + 5, 2.5, "#552b2b") + t(W / 2, D * .68, "VL53L0X", 8),
    paj7620: (W, D) => pcb(0, 0, W, D, "#1b5a8c") + r(W * .42, D * .22, 16, 16, "#101012", 2) + c(W * .42 + 8, D * .22 + 8, 4, "#2b2f55") + t(W / 2, D * .68, "PAJ7620U2", 8),
    qmc5883: (W, D) => pcb(0, 0, W, D, "#2a5d2a") + qfn(W / 2, D * .38, 14, 0, "5883", "", 4) + t(W / 2, D * .68, "GY-271", 8),
    mlx90614: (W, D) => pcb(0, 0, W, D, "#8a5a12") + c(W / 2, D * .38, 12, "url(#rk-tin)", "#6f777c") + c(W / 2, D * .38, 5, "#202020") + t(W / 2, D * .72, "GY-906", 8),
    motor2: (W, D) => pcb(0, 0, W, D, "#121314", 4) + t(W / 2, D * .58, "DRV8833 / L298N", 9) + r(W * .45, 6, 26, 11, "none", 2, "#f4f4f0", 1.2) +
      r(W * .45 + 3, 8, 8.5, 7, "url(#rk-tin)", 1) + r(W * .45 + 14.5, 8, 8.5, 7, "url(#rk-tin)", 1) + r(W * .45 + 9, 9, 8, 5, "#c9ced1", 1) + t(W * .45 - 4, 15, "J1", 7, "#f4f4f0", "end") +
      qfn(W / 2, D * .34, 16, 0, "", "", 5),
    servo2: (W, D) => pcb(0, 0, W, D, "#203a7a") + t(W / 2, D * .45, "SERVO SG90 x2", 9),
    ds4: (W, D) => {                                          // gamepad generik (tanpa kabel): badan + 2 pegangan, d-pad, 4 tombol, 2 analog
      const body = `M${W * .2},${D * .14} H${W * .8} Q${W * .97},${D * .14} ${W * .99},${D * .62} Q${W},${D * .98} ${W * .86},${D * .98} Q${W * .76},${D * .98} ${W * .68},${D * .7} H${W * .32} Q${W * .24},${D * .98} ${W * .14},${D * .98} Q0,${D * .98} ${W * .01},${D * .62} Q${W * .03},${D * .14} ${W * .2},${D * .14} Z`;
      let s = p(body, "#262b33", "#0e1116", 1.5) + p(body, "url(#rk-gloss)");
      s += r(W * .38, D * .2, W * .24, D * .2, "#3a404b", 4, "#15181d", 1);   // touchpad
      const dx = W * .2, dy = D * .4, a = D * .055;                            // d-pad
      s += r(dx - a, dy - a * 3, a * 2, a * 6, "#11141a", 2) + r(dx - a * 3, dy - a, a * 6, a * 2, "#11141a", 2);
      const bx = W * .8, by = D * .4, o = D * .11, br = D * .05;               // 4 tombol (warna polos)
      s += c(bx, by - o, br, "#3fbf8f") + c(bx + o, by, br, "#e5534b") + c(bx, by + o, br, "#5b8def") + c(bx - o, by, br, "#d27adb");
      [W * .36, W * .64].forEach((x) => { s += c(x, D * .62, D * .1, "#0b0d11", "#4a515c", 1.5) + c(x, D * .62, D * .065, "#2b3039"); });
      s += c(W * .5, D * .52, D * .035, "#8a93a3");                         // tombol home
      s += t(W * .5, D * .09, "Bluetooth", 9, "#2f6fd6");
      for (let k = 1; k <= 3; ++k) s += p(`M${W * .5 - k * 7},${D * .02 - k * 4} Q${W * .5},${D * .02 - k * 9} ${W * .5 + k * 7},${D * .02 - k * 4}`, "none", "#2f6fd6", 1.6, 'stroke-linecap="round" opacity="' + (1 - k * .22) + '"');
      return s;
    },
    hcsr04: (W, D) => pcb(0, 0, W, D, "#1f6fb2") + r(W * .44, D * .1, 16, 7, "url(#rk-metal)", 3) + t(W / 2, D * .62, "HC-SR04", 9),
    esp8266: (W, D) => pcb(0, 0, W, D, "#1f3f9a") + shield(W * .12, D * .1, W * .76, D * .5, "ESP8266MOD", "AI-THINKER") + antenna(W * .2, 2, W * .5) + t(W / 2, D * .72, "ESP-12F", 8),
    usbmic: (W, D) => pcb(0, 0, W, D, "#4a4f55") + r(W * .3, D * .2, W * .4, D * .3, "url(#rk-metal)", 4) + t(W / 2, D * .72, "USB MIC", 8),
    buzzer: (W, D) => pcb(0, 0, W, D, "#222") + c(W / 2, D * .38, 12, "#111", "#444", 2) + c(W / 2, D * .38, 2, "#333"),
    ld2450: (W, D) => pcb(0, 0, W, D, "#e6e6e2") + r(W * .2, D * .15, W * .6, D * .35, "#cfcfca", 3) + t(W / 2, D * .72, "HLK-LD2450", 8, "#333"),
    camera: (W, D) => pcb(0, 0, W, D, "#1a1a1a") + c(W / 2, D * .38, 10, "#000", "#555", 3) + t(W / 2, D * .72, "OV5647", 8),
  };

  /* isi SVG (koordinat px, asal kiri-atas part).  pins: {x,z satuan dari tengah, label, power, bad, side} */
  window.PartArt = {
    G,
    defs: () => (window.RangkaiArt && RangkaiArt.DEFS) || "",
    board(id, Wu, Du, pins) { const f = BOARD[id] || ((w, d) => pcb(0, 0, w, d, "#1b1d22")); return f(Wu * G, Du * G) + holes(pins, Wu / 2, Du / 2); },
    module(m, Wu, Du, pins) { const f = MOD[m] || ((w, d) => pcb(0, 0, w, d, "#335")); return f(Wu * G, Du * G) + holes(pins, Wu / 2, Du / 2); },
    motor() { return window.RangkaiArt ? RangkaiArt.draw({ type: "MOTOR", w: 12, h: 6 }) : ""; },
  };
})();
