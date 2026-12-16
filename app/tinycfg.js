/* BudakAlit configurator - otak (port dari tools/configurator/tinycfg.py).
 * Jalan di browser tanpa server/Python. Data board/modul + pemeriksa bentrok +
 * pembagi pin + generator build. Angka memori = PERKIRAAN dari build sebelumnya.
 * Dipakai index.html (UI) dan exporter.js (ekspor zip).
 */
(function (root) {
"use strict";

// ---------------------------------------------------------------- utilitas kecil
function rng(a, b) { var o = []; for (var i = a; i <= b; i++) o.push(i); return o; }
function stm(spec) {                                      // 'PA0-PA7,PB2' -> ['PA0',...,'PB2']
  var out = [];
  spec.split(",").forEach(function (part) {
    if (part.indexOf("-") >= 0) {
      var ab = part.split("-"), a = ab[0], b = ab[1];
      for (var n = parseInt(a.slice(2), 10); n <= parseInt(b.slice(2), 10); n++) out.push(a.slice(0, 2) + n);
    } else out.push(part);
  });
  return out;
}
function setOf(arr) { var s = new Set(); arr.forEach(function (x) { s.add(x); }); return s; }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function hex2(n) { var s = (n & 0xff).toString(16).toUpperCase(); return s.length < 2 ? "0" + s : s; }
function pct(u, c) { return Math.round(100 * u / c); }
function numfmt(n) { return Number(n).toLocaleString("id"); }

var STM_ALL = stm("PA0-PA7,PA9,PA10,PA15,PB0-PB15,PC0-PC7,PC13,PD0,PD1,PD3-PD15,PE0-PE15");
var STM_ADC = setOf(stm("PA0-PA7,PB0,PB1,PC0-PC5"));
var STM_PWM = setOf(stm("PA0-PA3,PA5-PA7,PA9,PA10,PA15,PB0,PB1,PB3-PB11,PB13-PB15,PC6-PC7,PD12-PD15,PE5,PE6,PE9,PE11,PE13,PE14"));

// ---------------------------------------------------------------- board
var BOARDS = {
  esp32p4: {
    name: "ESP32-P4 (DFRobot FireBeetle 2)", mcu: "ESP32-P4 RISC-V 2x400 MHz", sketch: "BudakAlit_P4",
    fmt: "esp", target: "CONFIG_IDF_TARGET_ESP32P4",
    flash_kb: 6144, ram_kb: 32 * 1024, ram_note: "PSRAM 32 MB", wifi: "ESP32-C6 (SDIO)",
    model: "M", pins: [3, 4, 5, 7, 8, 20, 21, 22, 23, 28, 29, 30, 31, 49, 50, 51, 52],
    adc: setOf(rng(16, 23).concat(rng(49, 54))), pwm: "all", i2s: 3, pwm_ch: 8,
    notes: { 3: "LED bawaan", 7: "I2C/kamera SDA", 8: "I2C/kamera SCL" },
    i2c: { sda: [7], scl: [8], any: true },
    fqbn: "esp32:esp32:esp32p4:PSRAM=enabled,FlashSize=16M,PartitionScheme=custom,CDCOnBoot=cdc,DebugLevel=none",
    support: { inmp441: "ok", pcm5102: "ok", camera: "ok", ld2450: "ok", buzzer: "ok", ws2812: "ok" }
  },
  esp32s3: {
    name: "ESP32-S3 DevKitC-1 (N16R8)", mcu: "ESP32-S3 Xtensa 2x240 MHz", sketch: "BudakAlit_P4",
    fmt: "esp", target: "CONFIG_IDF_TARGET_ESP32S3",
    flash_kb: 6144, ram_kb: 8192, ram_note: "PSRAM 8 MB (model, buffer); SRAM internal ±300 KB untuk stack/task: lihat peringatan",
    wifi: "bawaan", model: "M", pins: [1, 2].concat(rng(4, 18)).concat([21]).concat(rng(38, 42)).concat([47]),
    adc: setOf(rng(1, 10)), adc2: setOf(rng(11, 20)), pwm: "all", i2s: 2, pwm_ch: 8,
    notes: { 38: "LED RGB di board v1.1", 17: "radar LD2450 bawaan", 18: "radar LD2450 bawaan" },
    builtin: { 48: "LED RGB WS2812" },
    i2c: { sda: [8], scl: [9], any: true },
    fqbn: "esp32:esp32:esp32s3:PSRAM=opi,FlashMode=qio,FlashSize=16M,PartitionScheme=custom,CDCOnBoot=default,DebugLevel=none",
    support: { inmp441: "exp", pcm5102: "ok", camera: "no", ld2450: "ok", buzzer: "ok", ws2812: "ok" }
  },
  stm32h562: {
    name: "WeAct STM32H562VGT6", mcu: "Cortex-M33 250 MHz", sketch: "BudakAlit_STM32",
    fmt: "stm", flash_kb: 992, ram_kb: 640, ram_note: "SRAM 640 KB (arena model 192 KB)",
    wifi: "tidak ada (pakai jembatan ESP8266)", model: "S", pins: STM_ALL.slice(),
    adc: STM_ADC, pwm: STM_PWM, i2s: 0, pwm_ch: 30,
    notes: { PB2: "LED biru", PC13: "tombol KEY", PA9: "USART1 TX (jembatan)", PA10: "USART1 RX (jembatan)" },
    i2c: { sda: ["PB7", "PB9"], scl: ["PB6", "PB8"], any: false },
    spi_fixed: { sck: "PA5", mosi: "PA7" },
    fqbn: "STMicroelectronics:stm32:GenH5:pnum=WEACT_H562RG,usb=CDCgen,opt=o3std,upload_method=dfuMethod",
    support: { inmp441: "no", pcm5102: "no", camera: "no", ld2450: "no", buzzer: "no", ws2812: "no", esp8266: "ok", telegram: "exp" }
  },
  pico2w: {
    name: "Raspberry Pi Pico 2 W", mcu: "RP2350 2x Cortex-M33 150 MHz", sketch: "BudakAlit_Pico2W",
    fmt: "pico", flash_kb: 3072, ram_kb: 520, ram_note: "SRAM 520 KB (tanpa PSRAM)",
    wifi: "CYW43439", model: "M", pins: rng(0, 22).concat([26, 27, 28]),
    adc: setOf([26, 27, 28]), pwm: "all", i2s: 2, pwm_ch: 24,
    notes: {}, builtin: { 64: "LED (lewat CYW43)" },
    i2c: { sda: [0, 4, 8, 12, 16, 20], scl: [1, 5, 9, 13, 17, 21], any: false },
    spi1: { sck: [10, 14], mosi: [11, 15] },
    fqbn: "rp2040:rp2040:rpipico2w:flash=4194304_1048576,freq=150,opt=Optimize3,usbstack=picosdk",
    support: { inmp441: "no", pcm5102: "ok", camera: "no", ld2450: "no", buzzer: "no", ws2812: "no" }
  },
  opi_lite2: {
    name: "Orange Pi Lite2 (Allwinner H6)", mcu: "4x Cortex-A53 1,8 GHz, Linux (Armbian)", sketch: null,
    fmt: "linux", conf: "h6-orangepi.conf", make: "h6", flash_kb: 8 * 1024 * 1024, ram_kb: 1024 * 1024,
    ram_note: "RAM 1 GB (Linux)", wifi: "bawaan (AP6255)", model: "M",
    pins: [3, 5, 7, 11, 12, 13, 15, 16, 18, 19, 21, 22, 23, 24, 26], adc: setOf([]), pwm: "all", i2s: 0, pwm_ch: 13,
    notes: { 3: "I2C0 SDA (overlay i2c0)", 5: "I2C0 SCL", 7: "PWM0 (PD22)", 15: "S_PWM", 19: "SPI1 MOSI", 21: "SPI1 MISO", 23: "SPI1 CLK", 24: "SPI1 CS" },
    i2c: { sda: [3], scl: [5], any: false },
    support: { inmp441: "no", pcm5102: "no", camera: "no", ld2450: "no", buzzer: "no", ws2812: "no", lcd: "no", usbmic: "ok", hcsr04: "ok" }
  },
  jetson_tk1: {
    name: "NVIDIA Jetson TK1 (Tegra K1)", mcu: "4x Cortex-A15 2,3 GHz, Ubuntu 14.04 armhf (gcc 4.8)", sketch: null,
    fmt: "linux", conf: "tk1.conf", make: "tk1", flash_kb: 16 * 1024 * 1024, ram_kb: 2 * 1024 * 1024,
    ram_note: "RAM 2 GB (Linux)", wifi: "tidak ada (LAN / dongle USB)", model: "M",
    pins: [57, 160, 161, 162, 163, 164, 165, 166, "SDA", "SCL"], adc: setOf([]), pwm: "all", i2c_pins_fixed: true, i2s: 0, pwm_ch: 8,
    notes: { 57: "PH1 J3A1-50", 160: "PU0 J3A2-40", 161: "PU1 J3A2-43", 162: "PU2 J3A2-46", 163: "PU3 J3A2-49", 164: "PU4 J3A2-52", 165: "PU5 J3A2-55", 166: "PU6 J3A2-58", SDA: "GEN2_I2C J3A1", SCL: "GEN2_I2C J3A1" },
    i2c: { sda: ["SDA"], scl: ["SCL"], any: false },
    support: { inmp441: "no", pcm5102: "no", camera: "no", ld2450: "no", buzzer: "no", ws2812: "no", lcd: "no", usbmic: "ok", hcsr04: "ok" }
  }
};
// Stik DS4 butuh Bluetooth Classic (BR/EDR): hanya Pico 2 W (CYW43439). ESP32-S3/P4 & lainnya: tidak.
Object.keys(BOARDS).forEach(function (k) {
  if (!Object.prototype.hasOwnProperty.call(BOARDS[k].support, "ds4")) BOARDS[k].support.ds4 = k === "pico2w" ? "ok" : "no";
  if (!Object.prototype.hasOwnProperty.call(BOARDS[k].support, "telegram")) BOARDS[k].support.telegram = ["esp", "pico", "linux"].indexOf(BOARDS[k].fmt) >= 0 ? "ok" : "no";
});

var LAYOUT = {
  esp32s3: [["!3V3", "!3V3", "!RST", 4, 5, 6, 7, 15, 16, 17, 18, 8, "!3", "!46", 9, 10, 11, 12, 13, 14, "!5V", "!GND"],
            ["!GND", "!TX", "!RX", 1, 2, 42, 41, 40, 39, 38, "!37", "!36", "!35", "!0", "!45", "!48", 47, 21, "!20", "!19", "!GND", "!GND"]],
  pico2w: [[0, 1, "!GND", 2, 3, 4, 5, "!GND", 6, 7, 8, 9, "!GND", 10, 11, 12, 13, "!GND", 14, 15],
           ["!VBUS", "!VSYS", "!GND", "!3V3EN", "!3V3", "!VREF", 28, "!GND", 27, 26, "!RUN", 22, "!GND", 21, 20, 19, 18, "!GND", 17, 16]],
  opi_lite2: [["!3V3", 3, 5, 7, "!GND", 11, 13, 15, "!3V3", 19, 21, 23, "!GND"],
              ["!5V", "!5V", "!GND", "!TX", "!RX", 12, "!GND", 16, 18, "!GND", 22, 24, 26]]
};
(function () {                                            // WeAct H562: 2 baris ganda kiri + 2 kanan
  var q = Math.floor((STM_ALL.length + 3) / 4);
  LAYOUT.stm32h562 = [["!3V3"].concat(STM_ALL.slice(0, q)).concat(["!GND"]),
                      ["!5V"].concat(STM_ALL.slice(q, 2 * q)).concat(["!GND"]),
                      ["!3V3"].concat(STM_ALL.slice(2 * q, 3 * q)).concat(["!GND"]),
                      ["!5V"].concat(STM_ALL.slice(3 * q)).concat(["!GND"])];
})();

// ---------------------------------------------------------------- modul
var MODULES = {
  lcd: { name: "LCD bulat GC9A01 240x240", kind: "spi", flash: 24, ram: 3,
         roles: [["sck", "spi_sck"], ["mosi", "spi_mosi"], ["cs", "out"], ["dc", "out"], ["rst", "out"], ["bl", "out?"]],
         keys: { sck: "LCD_SCK", mosi: "LCD_MOSI", cs: "LCD_CS", dc: "LCD_DC", rst: "LCD_RST", bl: "LCD_BL" },
         enable: "LCD_ENABLE", desc: "wajah Tiny, teks blok, kanvas" },
  inmp441: { name: "Mic INMP441 (AI Suara)", kind: "i2s", flash: 40, ram: 60, ram_internal: 24,
             roles: [["sck", "i2s_bck"], ["ws", "i2s_lck"], ["sd", "i2s_d"]],
             keys: { sck: "AUDIO_SCK", ws: "AUDIO_WS", sd: "AUDIO_SD" }, enable: "AUDIO_ENABLE",
             desc: "pengenal suara + evolusi suara; L/R ke GND" },
  pcm5102: { name: "DAC I2S PCM5102", kind: "i2s", flash: 4, ram: 6, ram_internal: 4,
             roles: [["bck", "i2s_bck"], ["lck", "i2s_lck"], ["din", "i2s_d"]],
             keys: { bck: "DAC_BCK", lck: "DAC_LCK", din: "DAC_DIN" }, enable: "DAC_ENABLE",
             desc: "speaker nada jernih (blok 🔊 DAC); SCK/FMT ke GND, XSMT ke 3V3" },
  tcs34725: { name: "Sensor warna TCS34725", kind: "i2c", addr: [0x29], flash: 2, ram: 0, desc: "R/G/B, lux, K, nama warna (blok 🎨)" },
  tca9548a: { name: "Multiplexer I2C TCA9548A", kind: "i2c", addr: [0x70], flash: 2, ram: 0, desc: "8 kanal: sensor beralamat sama bisa dipakai bersama (atur kanal tiap sensor)" },
  bme280: { name: "BME280 suhu/lembap/tekanan", kind: "i2c", addr: [0x76], flash: 3, ram: 0, desc: "" },
  vl53l0x: { name: "VL53L0X jarak laser", kind: "i2c", addr: [0x29], flash: 4, ram: 0, desc: "" },
  paj7620: { name: "PAJ7620 gestur", kind: "i2c", addr: [0x73], flash: 2, ram: 0, desc: "" },
  qmc5883: { name: "Kompas QMC5883L/HMC5883L", kind: "i2c", addr: [0x0D], flash: 2, ram: 0, desc: "" },
  mlx90614: { name: "MLX90614 suhu IR", kind: "i2c", addr: [0x5A], flash: 1, ram: 0, desc: "maks 100 kHz" },
  motor2: { name: "2 motor DC + driver L298N/DRV8833", kind: "pwm", flash: 0, ram: 0,
            roles: [["kiri_a", "pwm"], ["kiri_b", "pwm"], ["kanan_a", "pwm"], ["kanan_b", "pwm"]], desc: "daya motor dari baterai terpisah, GND bersama" },
  servo2: { name: "2 servo SG90", kind: "pwm", flash: 0, ram: 0, freq: 50,
            roles: [["servo1", "pwm"], ["servo2", "pwm"]], desc: "5 V dari regulator terpisah" },
  hcsr04: { name: "Ultrasonik HC-SR04", kind: "gpio", flash: 0, ram: 0,
            roles: [["trig", "out"], ["echo", "gpio"]], desc: "echo 5 V: pakai pembagi tegangan" },
  buzzer: { name: "Buzzer pasif (Tiny Pet)", kind: "pwm", flash: 0, ram: 0,
            roles: [["pin", "pwm"]], keys: { pin: "PET_BUZZER_PIN" }, desc: "" },
  ld2450: { name: "Radar HLK-LD2450", kind: "uart", flash: 6, ram: 4,
            roles: [["rx", "gpio"], ["tx", "out"]], keys: { rx: "RADAR_RX_PIN", tx: "RADAR_TX_PIN" }, desc: "5 V, 256000 baud" },
  camera: { name: "Kamera OV5647 (MIPI-CSI)", kind: "csi", flash: 60, ram: 600, desc: "pakai I2C 7/8 (SCCB)" },
  usbmic: { name: "Mic USB / ALSA (AI Suara Linux)", kind: "alsa", flash: 40, ram: 64, desc: "make AUDIO=1 (libasound2-dev); tanpa pin header" },
  esp8266: { name: "Jembatan Wi-Fi ESP8266 (AI-Thinker ESP-12F)", kind: "uart", flash: 3, ram: 2,
             fixed: { tx: "PA9", rx: "PA10" }, enable: "BRIDGE_ENABLE", desc: "halaman web Tiny untuk STM32; sketch BudakAlit_ESP8266_Bridge" },
  ds4: { name: "Stik DS4 (Bluetooth)", kind: "bt", flash: 165, ram: 24, enable: "PAD_ENABLE",
         desc: "stik PS4 tanpa kabel: blok 🎮, setir 2 motor & servo; pasang dengan /stik pasang" },
  telegram: { name: "Bot Telegram", kind: "net", flash: 120, ram: 40, enable: "TG_ENABLE",
              flash_by: { stm32h562: 8, esp32p4: 272, pico2w: 100, opi_lite2: 0, jetson_tk1: 0 },
              ram_by: { stm32h562: 3, pico2w: 50, opi_lite2: 4096, jetson_tk1: 4096 },
              desc: "kirim & terima pesan lewat Wi-Fi internet: ngobrol dengan Tiny, blok 📨; token diisi lewat /telegram" }
};

var FEATURES = {
  quran: { name: "Al-Qur'an 12 surah", flash: 117, flag: "TINY_NO_QURAN" },
  facts: { name: "Kamus fakta pasti (guru /evolusi)", flash: 85, flag: "TINY_NO_FACTS" },
  pet: { name: "Tiny Pet", flash: 7, flag: "TINY_NO_PET" },
  canvas: { name: "Blok Kanvas", flash: 9, flag: "TINY_NO_CANVAS" },
  evolusi: { name: "Evolusi (ES) adapter di RAM", flash: 7, ram_S: 19, ram_M: 30 },
  watermark: { name: "Nama pembuat di firmware", flash: 0, flag: "TINY_NO_WATERMARK", inverse: true }
};
var BASE = { esp32p4: [1570, 220], esp32s3: [1550, 150], stm32h562: [120, 230], pico2w: [485, 210], opi_lite2: [2000, 60000], jetson_tk1: [2000, 60000] };
var MODEL_KB = { S: [700, 84], M: [1144, 120] };

var DEFAULT_PINS = {
  esp32p4: { lcd: { sck: 20, mosi: 21, cs: 22, dc: 23, rst: 28, bl: null }, inmp441: { sck: 29, ws: 30, sd: 31 }, pcm5102: { bck: 49, lck: 50, din: 51 },
             i2c: { sda: 7, scl: 8 }, motor2: { kiri_a: 4, kiri_b: 5, kanan_a: 50, kanan_b: 51 }, servo2: { servo1: 52, servo2: 49 } },
  esp32s3: { lcd: { sck: 12, mosi: 11, cs: 10, dc: 13, rst: 14, bl: 21 }, inmp441: { sck: 4, ws: 5, sd: 6 }, pcm5102: { bck: 41, lck: 42, din: 47 },
             i2c: { sda: 8, scl: 9 }, motor2: { kiri_a: 1, kiri_b: 2, kanan_a: 15, kanan_b: 16 }, servo2: { servo1: 39, servo2: 40 }, ld2450: { rx: 17, tx: 18 } },
  stm32h562: { lcd: { sck: "PA5", mosi: "PA7", cs: "PB0", dc: "PB1", rst: "PB10", bl: null }, i2c: { sda: "PB7", scl: "PB6" },
               motor2: { kiri_a: "PA0", kiri_b: "PA1", kanan_a: "PA2", kanan_b: "PA3" }, servo2: { servo1: "PB8", servo2: "PB9" } },
  pico2w: { lcd: { sck: 10, mosi: 11, cs: 13, dc: 14, rst: 15, bl: null }, pcm5102: { bck: 16, lck: 17, din: 18 }, i2c: { sda: 4, scl: 5 },
            motor2: { kiri_a: 2, kiri_b: 3, kanan_a: 6, kanan_b: 7 }, servo2: { servo1: 20, servo2: 21 } }
};

var MUX_DEV = { bme280: "BME280", vl53l0x: "VL53L0X", paj7620: "PAJ7620", qmc5883: "KOMPAS", mlx90614: "MLX90614", tcs34725: "TCS34725" };
var LINUX_MUX = { bme280: "bme", vl53l0x: "tof", paj7620: "ges", qmc5883: "mag", mlx90614: "ir", tcs34725: "col" };

// ---------------------------------------------------------------- utilitas pin
function isStr(v) { return typeof v === "string"; }
function pin_label(board, p) {
  if (p === null || p === undefined) return "-";
  var f = BOARDS[board].fmt;
  if (f === "linux") return (board === "opi_lite2" && !isStr(p)) ? ("pin " + p) : (!isStr(p) ? "gpio " + p : p);
  return ({ esp: "GPIO", pico: "GP", stm: "" }[f]) + p;
}
function pin_c(board, p) {
  if (p === null || p === undefined) return "-1";
  if (BOARDS[board].fmt === "stm") { var port = "ABCDE".indexOf(p[1]); return "(" + port + " * 16 + " + parseInt(p.slice(2), 10) + ")"; }
  return String(p);
}
function norm_pin(board, v) {
  if (v === null || v === undefined || v === "" || v === "-" || v === -1 || v === "-1") return null;
  if (BOARDS[board].fmt === "stm") return String(v).toUpperCase();
  var s = String(v).toUpperCase().replace("GPIO", "").replace("GP", "").replace("PIN", "").trim();
  var n = parseInt(s, 10);
  return (String(n) === s) ? n : s;
}
function has_cap(board, p, need) {
  var b = BOARDS[board];
  if (need === "gpio" || need === "out" || need === "out?" || need === "i2s_bck" || need === "i2s_lck" || need === "i2s_d") return true;
  if (need === "adc") return b.adc.has(p);
  if (need === "pwm") return b.pwm === "all" || b.pwm.has(p);
  if (need === "spi_sck" || need === "spi_mosi") {
    if (b.spi_fixed) return p === b.spi_fixed[need === "spi_sck" ? "sck" : "mosi"];
    if (b.spi1) return b.spi1[need === "spi_sck" ? "sck" : "mosi"].indexOf(p) >= 0;
    return true;
  }
  return true;
}

// ---------------------------------------------------------------- konfigurasi
function default_cfg(board) {
  board = board || "esp32s3";
  var b = BOARDS[board];
  return { board: board, modules: [], pins: {},
           features: { quran: true, facts: b.model === "M", pet: board !== "stm32h562", canvas: true, evolusi: true, watermark: true },
           model: b.model, i2c_hz: 100000 };
}
function i2c_modules(cfg) { return cfg.modules.filter(function (m) { return (MODULES[m] || {}).kind === "i2c"; }); }
function mux_on(cfg) { return cfg.modules.indexOf("tca9548a") >= 0; }
function mux_sensors(cfg) { return i2c_modules(cfg).filter(function (m) { return m !== "tca9548a"; }); }
function needs_i2c(cfg) { return i2c_modules(cfg).length > 0 || cfg.modules.indexOf("camera") >= 0; }
function roles_of(cfg) {
  var out = [];
  if (needs_i2c(cfg)) out.push(["i2c", "sda", "i2c_sda"], ["i2c", "scl", "i2c_scl"]);
  cfg.modules.forEach(function (m) { ((MODULES[m] || {}).roles || []).forEach(function (rn) { out.push([m, rn[0], rn[1]]); }); });
  return out;
}
function allowed(board, need, p, used) {
  var b = BOARDS[board];
  if (used.has(p)) return false;
  if (need === "i2c_sda") return b.i2c.sda.indexOf(p) >= 0 || b.i2c.any;
  if (need === "i2c_scl") return b.i2c.scl.indexOf(p) >= 0 || b.i2c.any;
  if (b.fmt === "esp" && need === "adc" && board === "esp32s3") return b.adc.has(p);
  return has_cap(board, p, need);
}
function hasNote(b, p) { return Object.prototype.hasOwnProperty.call(b.notes, String(p)); }

function auto_assign(cfg, overwrite) {
  cfg = clone(cfg);
  var board = cfg.board, b = BOARDS[board];
  var pins = cfg.pins || (cfg.pins = {});
  var roles = roles_of(cfg);
  var valid = {}; roles.forEach(function (r) { valid[r[0] + "." + r[1]] = 1; });
  Object.keys(pins).forEach(function (k) { if (!valid[k]) delete pins[k]; });
  var used = new Set();
  Object.keys(pins).forEach(function (k) { var v = pins[k]; if (v !== null && v !== "") used.add(norm_pin(board, v)); });
  var fixed = cfg.modules.indexOf("esp8266") >= 0 ? (MODULES.esp8266.fixed || {}) : {};
  Object.keys(fixed).forEach(function (k) { used.add(fixed[k]); });
  // yang paling terbatas dulu (stabil)
  var order = roles.map(function (r, i) {
    var need = r[2], rank = (need.indexOf("i2c") === 0 || need.indexOf("spi") === 0 || need.indexOf("adc") === 0) ? 0 : (need === "pwm" ? 1 : 2);
    return { r: r, rank: rank, i: i };
  }).sort(function (a, c) { return a.rank - c.rank || a.i - c.i; }).map(function (x) { return x.r; });
  order.forEach(function (tr) {
    var m = tr[0], role = tr[1], need = tr[2], key = m + "." + role;
    if (pins[key] !== null && pins[key] !== "" && pins[key] !== undefined && !overwrite) return;
    if (need === "out?") { pins[key] = null; return; }
    var pref = ((DEFAULT_PINS[board] || {})[m] || {});
    pref = Object.prototype.hasOwnProperty.call(pref, role) ? pref[role] : undefined;
    var cand = (pref !== undefined && pref !== null ? [pref] : []).concat(b.pins);
    if (b.fmt === "pico" && need === "i2s_lck") {                 // LRCK = BCK + 1
      var bck = norm_pin(board, pins[m + "." + (m === "pcm5102" ? "bck" : "sck")]);
      cand = (bck !== null) ? [bck + 1] : cand;
    }
    var pick = null, i;
    for (i = 0; i < cand.length; i++) { var p = cand[i]; if (b.pins.indexOf(p) >= 0 && allowed(board, need, p, used) && !hasNote(b, p)) { pick = p; break; } }
    if (pick === null) for (i = 0; i < cand.length; i++) { var p2 = cand[i]; if (b.pins.indexOf(p2) >= 0 && allowed(board, need, p2, used)) { pick = p2; break; } }
    pins[key] = pick;
    if (pick !== null) used.add(pick);
  });
  var mux = cfg.mux || (cfg.mux = {});
  var sens = mux_sensors(cfg);
  Object.keys(mux).forEach(function (k) { if (sens.indexOf(k) < 0) delete mux[k]; });
  if (mux_on(cfg)) {
    var taken = new Set();
    Object.keys(mux).forEach(function (k) { if (mux[k] !== null && mux[k] >= 0) taken.add(mux[k]); });
    sens.forEach(function (m) {
      if (mux[m] === null || mux[m] === undefined || overwrite) {
        var c = -1; for (var ch = 0; ch < 8; ch++) if (!taken.has(ch)) { c = ch; break; }
        mux[m] = c; taken.add(c);
      }
    });
  }
  return cfg;
}

// ---------------------------------------------------------------- pemeriksa
function budget(cfg) {
  var board = cfg.board, model = cfg.model || "M", b = BOARDS[board];
  var base = BASE[board], mk = MODEL_KB[model];
  var items_f = [["Firmware inti (mesin Tiny, blok Tiny, biologi, identitas, sensor, Arduino core)", base[0]], ["Model " + model, mk[0]]];
  var items_r = [["Inti + stack", base[1]], ["Arena model " + model, mk[1]]];
  Object.keys(FEATURES).forEach(function (k) {
    var f = FEATURES[k], on = !!cfg.features[k];
    if (f.inverse) return;
    if (on && f.flash) items_f.push([f.name, f.flash]);
    if (on && k === "evolusi") items_r.push(["Adapter evolusi", f["ram_" + model]]);
  });
  cfg.modules.forEach(function (m) {                 // biaya bisa berbeda per board (diukur dari build)
    var md = MODULES[m], by = function (o, d) { return o && Object.prototype.hasOwnProperty.call(o, board) ? o[board] : d; };
    var fm = by(md.flash_by, md.flash), rm = by(md.ram_by, md.ram);
    if (fm) items_f.push([md.name, fm]);
    if (rm) items_r.push([md.name, rm]);
  });
  if (b.wifi !== "tidak ada (pakai jembatan ESP8266)" && board !== "stm32h562") {
    items_f.push(["Wi-Fi + halaman web", board.indexOf("esp32") === 0 ? 0 : 180]);
    items_r.push(["Wi-Fi + web", board.indexOf("esp32") === 0 ? 40 : 70]);
  }
  var tf = 0, tr = 0; items_f.forEach(function (x) { tf += x[1]; }); items_r.forEach(function (x) { tr += x[1]; });
  return { flash: { used: tf, cap: b.flash_kb, items: items_f }, ram: { used: tr, cap: b.ram_kb, items: items_r, note: b.ram_note } };
}

function check(cfg) {
  cfg = auto_assign(cfg);
  var board = cfg.board, b = BOARDS[board];
  var issues = [], recs = [], bad = {};
  function add(level, msg, fix, pin) {
    issues.push({ level: level, msg: msg, fix: fix || "" });
    if (pin !== null && pin !== undefined && level === "error") bad[String(pin)] = msg;
  }
  // dukungan modul
  cfg.modules.forEach(function (m) {
    var sup = Object.prototype.hasOwnProperty.call(b.support, m) ? b.support[m] : (m === "usbmic" ? "no" : "ok");
    if (m === "esp8266" && board !== "stm32h562") add("error", "Jembatan ESP8266 hanya untuk STM32H562 (board ini sudah punya Wi-Fi).", "Lepas modul jembatan.");
    else if (m === "telegram" && board === "stm32h562") {
      if (cfg.modules.indexOf("esp8266") < 0) add("error", "Telegram STM32 membutuhkan jembatan ESP8266.", "Pilih modul Jembatan Wi-Fi ESP8266.");
      else add("warn", "Telegram via ESP8266 eksperimental: TLS dan bot di ESP; perkiraan STM32 8 KB flash / 3 KB RAM belum diukur.", "Uji kedua firmware; optimasi STM32 Smallest (-Os), mode STA saja, editor Blockly lewat USB.");
    }
    else if (sup === "no") add("error", MODULES[m].name + " tidak didukung di " + b.name + ".",
      ({ inmp441: "AI Suara: pakai ESP32-P4 atau Linux.", pcm5102: "DAC: pakai ESP32/Pico.", camera: "Kamera hanya ESP32-P4." })[m] || "Lepas modul ini.");
    else if (sup === "exp") add("warn", MODULES[m].name + " di " + b.name + ": EKSPERIMENTAL (RAM internal sempit, perlu AUDIO_ALLOW_S3).",
      "Untuk demo stabil: ESP32-P4. Di S3: matikan fitur lain, jangan ngobrol saat mendengar.");
  });
  // pin
  var owner = {};
  Object.keys(cfg.pins).forEach(function (key) {
    var p = cfg.pins[key], parts = key.split("."), m = parts[0], role = parts[1];
    var rd = {}; ((MODULES[m] || {}).roles || []).forEach(function (rn) { rd[rn[0]] = rn[1]; });
    var need = rd[role] || (m === "i2c" ? "i2c_" + role : "gpio");
    if (p === null || p === undefined) {
      if (need !== "out?") add("error", (MODULES[m] ? MODULES[m].name : "I2C") + ": pin " + role + " belum ada yang cocok/bebas.", "Kurangi modul atau pilih pin manual.");
      return;
    }
    p = norm_pin(board, p);
    if (b.pins.indexOf(p) < 0) {
      add("error", pin_label(board, p) + " tidak tersedia di " + b.name + " (" + key + ").",
        "Pin yang boleh: " + b.pins.slice(0, 40).map(function (x) { return pin_label(board, x); }).join(", "), p);
      return;
    }
    if (Object.prototype.hasOwnProperty.call(owner, p)) add("error", "BENTROK: " + pin_label(board, p) + " dipakai " + owner[p] + " dan " + key + ".", "Pindahkan salah satu (Atur otomatis).", p);
    owner[p] = key;
    if (!allowed(board, need, p, new Set())) add("error", pin_label(board, p) + " tidak bisa " + need + " (" + key + ").",
      ({ i2c_sda: "SDA harus " + b.i2c.sda.map(function (x) { return pin_label(board, x); }).join("/"),
         i2c_scl: "SCL harus " + b.i2c.scl.map(function (x) { return pin_label(board, x); }).join("/"),
         spi_sck: "SCK harus pin SPI1", spi_mosi: "MOSI harus pin SPI1",
         pwm: "Pilih pin ber-timer/PWM", adc: "Pilih pin ADC" })[need] || "", p);
    if (hasNote(b, p)) add("info", pin_label(board, p) + " = " + b.notes[String(p)] + " (dipakai " + key + ").");
    if (board === "esp32s3" && b.adc2 && b.adc2.has(p) && need === "adc") add("warn", pin_label(board, p) + " adalah ADC2: tidak bisa dibaca saat Wi-Fi aktif.", "Pakai GPIO1-10 (ADC1).");
  });
  if (cfg.modules.indexOf("esp8266") >= 0) Object.keys(owner).forEach(function (k) { if (k === "PA9" || k === "PA10") add("error", "PA9/PA10 dipakai jembatan ESP8266 sekaligus " + owner[k] + "."); });
  // Pico: LRCK = BCK + 1
  if (b.fmt === "pico" && cfg.modules.indexOf("pcm5102") >= 0) {
    var bck = norm_pin(board, cfg.pins["pcm5102.bck"]), lck = norm_pin(board, cfg.pins["pcm5102.lck"]);
    if (bck !== null && lck !== bck + 1) add("error", "Pico: LCK DAC harus tepat BCK + 1 (GP" + bck + " -> GP" + (bck + 1) + ").", "Atur otomatis memperbaikinya.", lck);
  }
  // I2C alamat (TCA9548A: bentrok hanya bila kanal sama / salah satu di bus langsung)
  var mux = mux_on(cfg), chs = cfg.mux || {}, sens = mux_sensors(cfg);
  function ch(m) { return Object.prototype.hasOwnProperty.call(chs, m) ? chs[m] : -1; }
  if (mux && sens.filter(function (m) { return ch(m) >= 0; }).length > 8) add("error", "TCA9548A hanya punya 8 kanal.");
  sens.forEach(function (m, i_) {
    sens.slice(0, i_).forEach(function (n) {
      var inter = MODULES[m].addr.filter(function (a) { return MODULES[n].addr.indexOf(a) >= 0; });
      if (!inter.length) return;
      var cm = mux ? ch(m) : -1, cn = mux ? ch(n) : -1, a = inter[0];
      if (cm < 0 || cn < 0 || cm === cn) {
        var where = (cm < 0 || cn < 0) ? "bus langsung" : "kanal " + cm;
        add("error", "Alamat I2C 0x" + hex2(a) + ": " + MODULES[n].name + " dan " + MODULES[m].name + " sama-sama di " + where + ".",
          mux ? "Pasang di kanal TCA9548A berbeda." : "Tambah modul 'Multiplexer I2C TCA9548A' (didukung driver) lalu pasang di kanal berbeda.");
      } else add("info", "0x" + hex2(a) + ": " + MODULES[n].name + " di kanal " + cn + ", " + MODULES[m].name + " di kanal " + cm + " (TCA9548A).");
    });
  });
  if (mux && sens.some(function (m) { return MODULES[m].addr.indexOf(0x70) >= 0; })) add("error", "Ada sensor beralamat 0x70, sama dengan TCA9548A.", "Ubah jumper A0-A2 TCA9548A (0x71-0x77).");
  if (cfg.modules.indexOf("mlx90614") >= 0 && (cfg.i2c_hz || 100000) > 100000) add("warn", "MLX90614 maksimal 100 kHz.", "Set I2C 100 kHz.");
  // sumber daya
  var i2s = cfg.modules.filter(function (m) { return MODULES[m].kind === "i2s"; }).length;
  if (i2s > b.i2s) add("error", "Butuh " + i2s + " periferal I2S, board ini punya " + b.i2s + ".");
  var pwm = 0; cfg.modules.forEach(function (m) { (MODULES[m].roles || []).forEach(function (rn) { if (rn[1] === "pwm") pwm++; }); });
  if (pwm > b.pwm_ch) add("error", "Butuh " + pwm + " kanal PWM, board ini " + b.pwm_ch + ".");
  if (b.fmt === "pico" && cfg.modules.indexOf("servo2") >= 0 && cfg.modules.indexOf("motor2") >= 0) {
    var sl = {};
    Object.keys(cfg.pins).forEach(function (k) { var p = cfg.pins[k], m0 = k.split(".")[0]; if (p !== null && (m0 === "servo2" || m0 === "motor2")) { var s = norm_pin(board, p) >> 1; (sl[s] = sl[s] || []).push(k); } });
    Object.keys(sl).forEach(function (s) {
      var ks = sl[s], fams = {}; ks.forEach(function (k) { fams[k.split(".")[0]] = 1; });
      if (Object.keys(fams).length > 1) add("error", "Pico: " + ks.join(" & ") + " berbagi slice PWM " + s + " (servo 50 Hz vs motor) -> frekuensi harus sama.",
        "Pisahkan ke pasangan pin lain (GP2/3, GP6/7 untuk motor; GP20/21 servo).");
    });
  }
  if (b.fmt === "stm") add("info", "STM32: pin pada timer yang sama berbagi frekuensi PWM (servo 50 Hz vs motor). Lihat docs/STM32.md.");
  // memori
  var bud = budget(cfg);
  [["flash", "Flash"], ["ram", "RAM"]].forEach(function (kl) {
    var u = bud[kl[0]].used, c = bud[kl[0]].cap;
    if (u > c) add("error", kl[1] + " perkiraan " + u + " KB > " + c + " KB.", "Matikan fitur besar (Al-Qur'an, fakta) atau pakai model S.");
    else if (u > 0.85 * c) add("warn", kl[1] + " perkiraan " + u + " KB dari " + c + " KB (" + pct(u, c) + "%).");
  });
  if (board === "esp32s3") {
    var heavy = cfg.modules.filter(function (m) { return m === "inmp441" || m === "lcd" || m === "pcm5102"; });
    var need_int = 150; heavy.forEach(function (m) { need_int += (MODULES[m].ram_internal !== undefined ? MODULES[m].ram_internal : 3); });
    if (cfg.modules.indexOf("inmp441") >= 0 && heavy.length >= 2) add("warn", "S3: RAM internal ±" + need_int + " KB dari ±300 KB (stack Wi-Fi, mDNS, LCD, I2S). Uji lapangan: mDNS gagal start.", "Normal: tiny.local tidak jalan; pakai alamat IP. Jangan tambah fitur lagi.");
  }
  if (board === "stm32h562" && cfg.model === "M") add("error", "Model M (1,1 MB) tidak muat di flash STM32 1 MB.", "Pakai model S.");
  if (board === "stm32h562" && cfg.features.facts) add("warn", "Kamus fakta di STM32 biasanya membuat sketch terlalu besar.", "Matikan fakta (bawaan STM32).");
  if (b.fmt === "linux") {
    add("info", "Linux: PWM lewat pwmchip bila dipetakan di berkas board, selain itu PWM perangkat lunak (servo bisa bergetar).");
    if (needs_i2c(cfg)) add("info", "Linux: aktifkan bus I2C (overlay i2c0 di /boot/armbianEnv.txt; TK1: GEN2_I2C) lalu cek /dev/i2c-*.");
    if (board === "jetson_tk1") add("info", "TK1: gcc 4.8 tidak kenal __has_include: fitur TINY_NO_* ditulis lewat CFLAGS di build.sh.");
  }
  // saran
  if (cfg.modules.indexOf("esp8266") < 0 && board === "stm32h562") recs.push("Ingin halaman web untuk STM32? Tambah modul 'Jembatan Wi-Fi ESP8266' (AI-Thinker ESP-12F).");
  if (cfg.modules.indexOf("tcs34725") >= 0 && cfg.modules.indexOf("vl53l0x") >= 0 && !mux) recs.push("TCS34725 + VL53L0X (sama-sama 0x29): tambah TCA9548A, atau ganti VL53L0X dengan HC-SR04.");
  if (mux) recs.push("TCA9548A: A0-A2 ke GND (0x70). Sensor di kanal SDx/SCx; cek dengan /i2c. Beberapa sensor SEJENIS: blok '🔀 pakai kanal n' sebelum membaca.");
  if (cfg.modules.indexOf("motor2") >= 0) recs.push("Motor: daya dari baterai terpisah ke driver, GND disatukan; jangan dari pin ESP/USB.");
  if (cfg.modules.indexOf("servo2") >= 0) recs.push("Servo: 5 V dari regulator terpisah (mis. 5V L298N atau step-down), bukan 3V3 board.");
  if (cfg.modules.indexOf("ds4") >= 0) {
    recs.push("Stik DS4: setelah flash ketik /stik pasang sambil menahan SHARE + PS sampai lampu berkedip cepat. Berikutnya cukup tekan PS.");
    if (cfg.modules.indexOf("motor2") >= 0) recs.push("Setir: analog kiri menggerakkan 2 motor (tahan L1 = pelan, /stik setir 1-3 ganti mode); d-pad menggerakkan servo, segitiga = tengah. Motor berhenti saat stik putus atau program blok jalan.");
    else recs.push("Tanpa modul motor: stik dipakai lewat blok kategori 'Stik 🎮'.");
  }
  if (cfg.modules.indexOf("telegram") >= 0) {
    if(board === "stm32h562") recs.push("Telegram STM32: isi gateway_local.h di sketch ESP8266 secara lokal (SSID, token, chat ID). Mode STA saja. Lihat docs/STM32_TELEGRAM.md.");
    else recs.push("Bot Telegram: buat bot di @BotFather, lalu di terminal: /telegram token <token>, kirim /start ke bot, /telegram izinkan <chat ID>. Papan harus tersambung Wi-Fi internet (/wifi).");
    if (b.fmt === "pico") recs.push("Pico: mode Wi-Fi bawaan (AP mandiri) tidak punya internet. Ketik /wifi mode otomatis lalu /wifi \"Nama WiFi\" sandi.");
    if (b.fmt === "linux") recs.push("Linux: board harus terhubung internet (LAN/Wi-Fi). Token tersimpan di ~/.tiny21/telegram milik user yang menjalankan tiny21 (sudo = root).");
  }
  if (cfg.modules.indexOf("inmp441") >= 0) recs.push("AI Suara: rekam 'unknown' paling banyak (bising + kata mirip), lalu /audio contoh + /audio evolusi di board.");
  if (cfg.features.evolusi) recs.push("Evolusi teks: host/es_tune di PC lalu tools/es_push.py; di board berfakta: /evolusi mulai 5.");
  if (bud.flash.used > 0.85 * bud.flash.cap && cfg.features.quran) recs.push("Flash mepet: matikan Al-Qur'an (hemat ±104 KB).");
  var ord = { error: 0, warn: 1, info: 2 };
  issues = issues.map(function (x, i) { return { x: x, i: i }; }).sort(function (a, c) { return ord[a.x.level] - ord[c.x.level] || a.i - c.i; }).map(function (z) { return z.x; });
  var ok = !issues.some(function (i) { return i.level === "error"; });
  cfg._bad = bad;
  return { cfg: cfg, issues: issues, recs: recs, budget: bud, ok: ok };
}

// ---------------------------------------------------------------- generator
function config_local(cfg) {
  var board = cfg.board, b = BOARDS[board];
  var L = ["// Dibuat tools/configurator untuk " + b.name + " -- jangan diedit manual, jalankan configurator lagi.", "#pragma once"];
  if (b.fmt === "esp") L.push("#if !" + b.target, '#error "config_local.h ini dibuat untuk ' + b.name + ': jalankan configurator untuk board lain"', "#endif");
  function d(key, val) { L.push("#undef " + key); L.push("#define " + key + " " + val); }
  var mods = cfg.modules;
  if (b.fmt === "esp" || b.fmt === "stm" || b.fmt === "pico") {
    d("I2C_ENABLE", needs_i2c(cfg) ? 1 : 0);
    if (needs_i2c(cfg)) { d("I2C_SDA", pin_c(board, cfg.pins["i2c.sda"])); d("I2C_SCL", pin_c(board, cfg.pins["i2c.scl"])); d("I2C_HZ", cfg.i2c_hz || 100000); }
  }
  ["lcd", "inmp441", "pcm5102"].forEach(function (m) {
    var md = MODULES[m];
    if ((Object.prototype.hasOwnProperty.call(b.support, m) ? b.support[m] : "ok") === "no" && m !== "lcd") return;
    var on = mods.indexOf(m) >= 0;
    d(md.enable, on ? 1 : 0);
    if (on) Object.keys(md.keys).forEach(function (role) {
      if (b.fmt === "stm" && m === "lcd" && (role === "sck" || role === "mosi")) return;
      d(md.keys[role], pin_c(board, cfg.pins[m + "." + role]));
    });
  });
  if (mods.indexOf("inmp441") >= 0 && board === "esp32s3") d("AUDIO_ALLOW_S3", 1);
  if (b.fmt === "esp") ["buzzer", "ld2450"].forEach(function (m) {
    var md = MODULES[m];
    Object.keys(md.keys).forEach(function (role) { d(md.keys[role], mods.indexOf(m) >= 0 ? pin_c(board, cfg.pins[m + "." + role]) : "-1"); });
  });
  if (b.fmt === "stm") { d("BRIDGE_ENABLE", mods.indexOf("esp8266") >= 0 ? 1 : 0); d("TG_BRIDGE_ENABLE", mods.indexOf("telegram") >= 0 ? 1 : 0); d("TG_BRIDGE_ASK", 0); }
  if (b.fmt === "esp" || b.fmt === "pico") d("TG_ENABLE", mods.indexOf("telegram") >= 0 ? 1 : 0);
  if (b.fmt === "pico") {
    var ds4 = mods.indexOf("ds4") >= 0;
    d("PAD_ENABLE", ds4 ? 1 : 0);
    if (ds4) {
      [["kiri_a", "PAD_MOTOR_L_A"], ["kiri_b", "PAD_MOTOR_L_B"], ["kanan_a", "PAD_MOTOR_R_A"], ["kanan_b", "PAD_MOTOR_R_B"]].forEach(function (x) {
        d(x[1], mods.indexOf("motor2") >= 0 ? pin_c(board, cfg.pins["motor2." + x[0]]) : "-1");
      });
      [["servo1", "PAD_SERVO1"], ["servo2", "PAD_SERVO2"]].forEach(function (x) {
        d(x[1], mods.indexOf("servo2") >= 0 ? pin_c(board, cfg.pins["servo2." + x[0]]) : "-1");
      });
    }
  }
  d("I2C_MUX_ENABLE", mux_on(cfg) ? 1 : 0);
  if (mux_on(cfg)) {
    d("I2C_MUX_ADDR", "0x70");
    Object.keys(MUX_DEV).forEach(function (m) { if (mods.indexOf(m) >= 0) d("I2C_MUX_CH_" + MUX_DEV[m], (cfg.mux || {})[m] !== undefined ? (cfg.mux || {})[m] : -2); });
  }
  return L.join("\n") + "\n";
}
function build_local(cfg) {
  var L = ["/* Dibuat tools/configurator -- fitur perangkat lunak untuk " + BOARDS[cfg.board].name + " */", "#pragma once"];
  Object.keys(FEATURES).forEach(function (k) {
    var flag = FEATURES[k].flag; if (!flag) return;
    if (!(cfg.features[k] === undefined ? true : cfg.features[k])) L.push("#ifndef " + flag + "\n#define " + flag + "\n#endif");
  });
  return L.join("\n") + "\n";
}
function flags(cfg) { return Object.keys(FEATURES).filter(function (k) { return FEATURES[k].flag && !(cfg.features[k] === undefined ? true : cfg.features[k]); }).map(function (k) { return FEATURES[k].flag; }); }

// fqbn arduino-cli; stik DS4 menambah Bluetooth ke stack Wi-Fi Pico 2 W
function fqbn(cfg) {
  var b = BOARDS[cfg.board], f = b.fqbn || "";
  if (b.fmt === "pico" && cfg.modules.indexOf("ds4") >= 0) f += ",ipbtstack=ipv4btcble";
  if (b.fmt === "stm" && cfg.modules.indexOf("telegram") >= 0) f = f.replace("opt=o3std","opt=osstd");
  return f;
}

function build_scripts(cfg, port) {
  port = port || "COM8";
  var b = BOARDS[cfg.board];
  if (b.fmt === "linux") {
    var cc = "gcc" + flags(cfg).map(function (f) { return " -D" + f; }).join("");
    var audio = cfg.modules.indexOf("usbmic") >= 0 ? 1 : 0;
    var tg = cfg.modules.indexOf("telegram") >= 0 ? 1 : 0;
    var sh = ["#!/bin/sh", "# BudakAlit untuk " + b.name + " (dibuat configurator). Jalankan DI board Linux.", "set -e",
      'cd "$(dirname "$0")/linux"', "# paket: sudo apt install build-essential" + (audio ? " libasound2-dev" : "") + (tg ? " libcurl4-openssl-dev" : ""),
      'make BOARD=' + b.make + ' AUDIO=' + audio + ' TG=' + tg + ' CC="' + cc + '"',
      "echo 'Uji pin dulu:  sudo ./tiny21 --pins -b boards/rakitan.conf'",
      "echo 'Jalankan:      sudo ./tiny21 -b boards/rakitan.conf   (web: http://<ip-board>:8021/)'"];
    return [sh.join("\n") + "\n", null];
  }
  var sk = "arduino/" + b.sketch;
  var core = { esp: "esp32:esp32", stm: "STMicroelectronics:stm32", pico: "rp2040:rp2040" }[b.fmt];
  var url = { esp: "https://espressif.github.io/arduino-esp32/package_esp32_index.json",
             stm: "https://github.com/stm32duino/BoardManagerFiles/raw/main/package_stmicroelectronics_index.json",
             pico: "https://github.com/earlephilhower/arduino-pico/releases/download/global/package_rp2040_index.json" }[b.fmt];
  var e8 = "esp8266:esp8266:generic:eesz=4M,FlashMode=dio,baud=115200";
  var sh = ["#!/bin/sh", "# Build BudakAlit untuk " + b.name + " (dibuat configurator). Pemakaian: sh build.sh /dev/ttyACM0", "set -e",
    'PORT="${1:-/dev/ttyACM0}"', 'cd "$(dirname "$0")"',
    "arduino-cli core install " + core + " --additional-urls " + url,
    "arduino-cli compile --fqbn " + fqbn(cfg) + " " + sk,
    'arduino-cli upload -p "$PORT" --fqbn ' + fqbn(cfg) + " " + sk];
  var bat = ["@echo off", "REM Build BudakAlit untuk " + b.name + " (dibuat configurator). Pemakaian: build.bat COM8",
    "set PORT=%1", 'if "%PORT%"=="" set PORT=' + port, "cd /d %~dp0",
    "arduino-cli core install " + core + " --additional-urls " + url,
    "arduino-cli compile --fqbn " + fqbn(cfg) + " " + sk + " || exit /b 1",
    "arduino-cli upload -p %PORT% --fqbn " + fqbn(cfg) + " " + sk];
  if (cfg.modules.indexOf("esp8266") >= 0) {
    sh = sh.concat(["# Jembatan ESP8266 (USB-TTL, GPIO0 ke GND saat flashing): sh build.sh PORT_STM PORT_ESP",
      "arduino-cli core install esp8266:esp8266 --additional-urls https://arduino.esp8266.com/stable/package_esp8266com_index.json",
      "arduino-cli compile --fqbn " + e8 + " arduino/BudakAlit_ESP8266_Bridge",
      'arduino-cli upload -p "${2:-/dev/ttyUSB0}" --fqbn ' + e8 + " arduino/BudakAlit_ESP8266_Bridge"]);
    bat = bat.concat(["REM Jembatan ESP8266: build.bat COM_STM COM_ESP",
      "arduino-cli core install esp8266:esp8266 --additional-urls https://arduino.esp8266.com/stable/package_esp8266com_index.json",
      "arduino-cli compile --fqbn " + e8 + " arduino/BudakAlit_ESP8266_Bridge || exit /b 1",
      'if not "%2"=="" arduino-cli upload -p %2 --fqbn ' + e8 + " arduino/BudakAlit_ESP8266_Bridge"]);
  }
  return [sh.join("\n") + "\n", bat.join("\r\n") + "\r\n"];
}

function pin_plan(cfg) {
  var board = cfg.board, rows = [];
  Object.keys(cfg.pins).sort().forEach(function (key) {
    var p = cfg.pins[key], parts = key.split("."), m = parts[0], role = parts[1];
    rows.push([(MODULES[m] ? MODULES[m].name : "Bus I2C"), role, (p !== null && p !== undefined) ? pin_label(board, norm_pin(board, p)) : "3V3/-"]);
  });
  if (cfg.modules.indexOf("esp8266") >= 0) rows.push(["Jembatan ESP8266", "PA9 TX -> GPIO13", "PA9"], ["Jembatan ESP8266", "PA10 RX <- GPIO15", "PA10"]);
  i2c_modules(cfg).forEach(function (m) {
    var ch = (mux_on(cfg) && m !== "tca9548a") ? ((cfg.mux || {})[m] !== undefined ? (cfg.mux || {})[m] : -1) : -1;
    rows.push([MODULES[m].name, "I2C 0x" + hex2(MODULES[m].addr[0]), ch >= 0 ? ("TCA9548A SD" + ch + "/SC" + ch) : "SDA/SCL bersama"]);
  });
  return rows;
}
function linux_conf(cfg) {
  var b = BOARDS[cfg.board];
  var base = (root.GEN_ASSETS || {})[b.conf];
  if (base === undefined) throw new Error("GEN_ASSETS tidak punya " + b.conf);
  var plan = ["# ---- rakitan (configurator): pin yang dipakai modul ----"];
  pin_plan(cfg).forEach(function (r) { plan.push("# " + pad(r[0], 36) + " " + pad(r[1], 12) + " " + r[2]); });
  if (mux_on(cfg)) plan.push("i2c_mux = 0x70 " + mux_sensors(cfg).filter(function (m) { return LINUX_MUX[m]; }).map(function (m) { return LINUX_MUX[m] + "=" + ((cfg.mux || {})[m] !== undefined ? (cfg.mux || {})[m] : -2); }).join(" "));
  else plan.push("i2c_mux = off");
  return base.replace(/\s+$/, "") + "\n\n" + plan.join("\n") + "\n";
}
function pad(s, n) { s = String(s); while (s.length < n) s += " "; return s; }

function generate(cfg) {
  var r = check(cfg); cfg = r.cfg;
  var b = BOARDS[cfg.board];
  var sb = build_scripts(cfg), sh = sb[0], bat = sb[1];
  var plan = pin_plan(cfg);
  var md = ["# Rakitan BudakAlit: " + b.name, "",
    "Dibuat tools/configurator. Model: " + cfg.model + ". Perkiraan flash " + r.budget.flash.used + "/" + r.budget.flash.cap + " KB, RAM " + r.budget.ram.used + "/" + r.budget.ram.cap + " KB.", "",
    "| Modul | Fungsi | Pin |", "|---|---|---|"].concat(plan.map(function (x) { return "| " + x[0] + " | " + x[1] + " | " + x[2] + " |"; })).concat([""]);
  if (r.issues.length) md = md.concat(["## Pemeriksaan", ""]).concat(r.issues.map(function (i) { return "- **" + i.level + "**: " + i.msg + " " + i.fix; })).concat([""]);
  if (r.recs.length) md = md.concat(["## Saran", ""]).concat(r.recs.map(function (x) { return "- " + x; })).concat([""]);
  var files;
  if (b.fmt === "linux") {
    md = md.concat(["## Langkah", "", "1. Salin folder ini ke board (scp / flashdisk).", "2. `sh build.sh` di board.",
      "3. `sudo ./tiny21 --pins -b boards/rakitan.conf` untuk cek pin, lalu jalankan tanpa `--pins`."]);
    files = {}; files["linux/boards/rakitan.conf"] = linux_conf(cfg); files["build.sh"] = sh; files["RAKITAN.md"] = md.join("\n") + "\n";
  } else {
    md = md.concat(["## Langkah", "", "1. `build.bat COM8` (Windows) atau `sh build.sh /dev/ttyACM0` (perlu arduino-cli).",
      "2. Atau buka `arduino/" + b.sketch + "` di Arduino IDE: config_local.h & src/tiny_build_local.h sudah terpasang, model sudah di src."]);
    files = {};
    files["arduino/" + b.sketch + "/config_local.h"] = config_local(cfg);
    files["arduino/" + b.sketch + "/src/tiny_build_local.h"] = build_local(cfg);
    files["build.sh"] = sh; files["build.bat"] = bat; files["RAKITAN.md"] = md.join("\n") + "\n";
  }
  return { files: files, cfg: cfg, issues: r.issues, recs: r.recs, budget: r.budget, ok: r.ok };
}

// ---------------------------------------------------------------- db untuk UI
function db() {
  function ser(v) { return (v instanceof Set) ? Array.from(v).sort(function (a, b) { return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0; }) : v; }
  var boards = {};
  Object.keys(BOARDS).forEach(function (k) {
    var v = BOARDS[k], o = {};
    Object.keys(v).forEach(function (kk) { if (kk !== "notes" && kk !== "builtin") o[kk] = ser(v[kk]); });
    o.notes = {}; Object.keys(v.notes || {}).forEach(function (a) { o.notes[String(a)] = v.notes[a]; });
    o.builtin = {}; Object.keys(v.builtin || {}).forEach(function (a) { o.builtin[String(a)] = v.builtin[a]; });
    o.labels = v.pins.map(function (p) { return pin_label(k, p); });
    o.layout = LAYOUT[k] || [v.pins.slice(0, Math.ceil(v.pins.length / 2)), v.pins.slice(Math.ceil(v.pins.length / 2))];
    boards[k] = o;
  });
  var mods = {}; Object.keys(MODULES).forEach(function (k) { mods[k] = MODULES[k]; });
  return { boards: boards, modules: mods, features: FEATURES };
}

root.TinyCfg = { db: db, default_cfg: default_cfg, check: check, generate: generate, auto_assign: auto_assign, fqbn: fqbn,
                 BOARDS: BOARDS, MODULES: MODULES, FEATURES: FEATURES, _internal: { pin_label: pin_label, pin_c: pin_c, norm_pin: norm_pin } };

})(typeof window !== "undefined" ? window : globalThis);
