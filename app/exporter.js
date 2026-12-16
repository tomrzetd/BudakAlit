/* BudakAlit Configurator - ekspor sumber build di browser.
 * Muat core/budakalit.pack, pilih sumber untuk board terpilih,
 * suntik berkas hasil generator, lalu bungkus jadi zip.
 * fflate menyediakan unzipSync/zipSync/strToU8.
 */
(function (root) {
"use strict";
var fflate = root.fflate;
var KEY = (function (s) { var a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 0xff; return a; })("BudakAlit:pack:v1:7f3c9a2e5b1d");

var rawCache = null, rawPromise = null, packCache = null;
function loadRaw() {                                    // unduh + dekode sekali, simpan di memori
  if (rawCache) return Promise.resolve(rawCache);
  if (rawPromise) return rawPromise;
  rawPromise = fetch("core/budakalit.pack").then(function (r) {
    if (!r.ok) throw new Error("Gagal memuat core/budakalit.pack (" + r.status + ")");
    return r.arrayBuffer();
  }).then(function (buf) {
    var enc = new Uint8Array(buf);
    for (var i = 0; i < enc.length; i++) enc[i] ^= KEY[i % KEY.length];
    rawCache = enc; return enc;
  });
  rawPromise.catch(function () { rawPromise = null; });
  return rawPromise;
}
function loadPack() {
  if (packCache) return Promise.resolve(packCache);
  return loadRaw().then(function (raw) {
    if (!packCache) packCache = fflate.unzipSync(raw);   // {path: Uint8Array}
    return packCache;
  });
}
var tgCache = null;
function gatewayOverlay() {
  if (!tgCache) tgCache = fetch("core/budakalit-stm-tg.pack").then(function(r) {
    if (!r.ok) throw new Error("Gagal memuat overlay Telegram STM32");
    return r.arrayBuffer();
  }).then(function(b) {
    var data=new Uint8Array(b);for(var i=0;i<data.length;i++)data[i]^=KEY[i%KEY.length];
    var files=fflate.unzipSync(data);
    if(!files["docs/STM32_TELEGRAM.md"]||!files["arduino/BudakAlit_ESP8266_Bridge/gateway_local.h"])throw Error("Overlay Telegram tidak lengkap");
    return files;
  }).catch(function(e){tgCache=null;throw e;});
  return tgCache;
}
function stamp() {
  var d = new Date(), z = function (n) { return (n < 10 ? "0" : "") + n; };
  return "" + d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + "-" + z(d.getHours()) + z(d.getMinutes());
}

// pilih berkas sumber untuk satu board (meniru tinycfg.export()).
function selectFor(pack, cfg) {
  var B = root.TinyCfg.BOARDS[cfg.board], out = {}, k;
  var mods = cfg.modules;
  function copy(rel) { if (pack[rel]) out[rel] = pack[rel]; }
  if (B.fmt === "linux") {
    for (k in pack) {
      if (k.indexOf("linux/") === 0) out[k] = pack[k];
      else if (k.indexOf("common/") === 0 && !/_esp\.(c|h)$/.test(k)) out[k] = pack[k];
      else if (k.indexOf("web/") === 0) out[k] = pack[k];
    }
    copy("model/TINY3_M.BIN"); copy("model/TINY3_S.BIN");
    copy("docs/LINUX.md"); copy("docs/EVOLUSI.md"); copy("tools/es_push.py");
  } else {
    var sk = "arduino/" + B.sketch + "/";
    for (k in pack) if (k.indexOf(sk) === 0) out[k] = pack[k];
    if (mods.indexOf("esp8266") >= 0) {
      for (k in pack) if (k.indexOf("arduino/BudakAlit_ESP8266_Bridge/") === 0) out[k] = pack[k];
      copy("docs/ESP8266_BRIDGE.md");
    }
    copy("web/blok_usb.html"); copy("tools/es_push.py"); copy("docs/EVOLUSI.md"); copy("docs/SENSOR_I2C.md");
    copy({ stm: "docs/STM32.md", pico: "docs/PICO2W.md", esp: "docs/INSTALL.md" }[B.fmt]);
    if (mods.indexOf("inmp441") >= 0) { copy("tools/record_audio_serial.py"); copy("docs/ACOUSTIC_V11.md"); }
  }
  return out;
}

// bangun bytes zip (tanpa unduh). Kembalikan {name, bytes}.
function makeZipBytes(cfg) {
  var gen = root.TinyCfg.generate(cfg);
  if (!gen.ok) throw new Error("Masih ada error: perbaiki dulu di panel Pemeriksaan.");
  return Promise.all([loadPack(), cfg.board === "stm32h562" && cfg.modules.indexOf("esp8266") >= 0 ? gatewayOverlay() : Promise.resolve(null)]).then(function (parts) {
    var picked = selectFor(parts[0], cfg);
    if(parts[1]) Object.keys(parts[1]).forEach(function(rel){if(cfg.modules.indexOf("telegram") >= 0 || rel === "arduino/BudakAlit_STM32/BudakAlit_STM32.ino")picked[rel]=parts[1][rel];});
    Object.keys(gen.files).forEach(function (rel) { picked[rel] = fflate.strToU8(gen.files[rel]); });
    var name = "budakalit_" + cfg.board + "_" + stamp();
    var tree = {};
    Object.keys(picked).forEach(function (rel) { tree[name + "/" + rel] = picked[rel]; });
    return { name: name, files: Object.keys(tree).length, bytes: fflate.zipSync(tree, { level: 6 }) };
  });
}

// bangun zip -> unduh (untuk web/PWA). Kembalikan {name, files, mb}.
function buildZip(cfg) {
  return makeZipBytes(cfg).then(function (z) {
    var blob = new Blob([z.bytes], { type: "application/zip" });
    var url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = z.name + ".zip"; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 4000);
    return { name: z.name, files: z.files, mb: (z.bytes.length / 1e6).toFixed(1) };
  });
}

root.Exporter = { buildZip: buildZip, makeZipBytes: makeZipBytes, loadPack: loadPack };
})(typeof window !== "undefined" ? window : globalThis);
