/* Shared BN1 source pack; hardware classification is separate from runtime choice. */
(function(root){
"use strict";
const KEY=new TextEncoder().encode("BudakAlit:pack:v1:7f3c9a2e5b1d");
const BOARDS=Object.freeze({uno:"arduino:avr:uno",nano:"arduino:avr:nano:cpu=atmega328","nano-old":"arduino:avr:nano:cpu=atmega328old"});
const PORTS=Object.freeze({
 ch592f:{name:"CH592F",guide:"SDK resmi openwch/ch592 bukan Arduino core. Untuk Arduino: install core CH592F yang sesuai modul (lihat docs/PORTS.md). Buka arduino/BudakAlit_Portable/BudakAlit_Portable.ino, pilih board persis, edit pins_local.h lalu Verify. Tidak ada FQBN yang ditebak."},
 bk7238:{name:"BK7238",guide:"Windows Arduino IDE: install SparkleIOT Beken dari URL https://github.com/Sparkleiot/BKduino/releases/download/global/package_Sparkleiot_BK_index.json, pilih BK7238, edit pins_local.h, Verify. Alternatif LibreTiny: pio run (jangan samakan nomor pin kedua core)."},
 jl6965a:{name:"JL_AC6965A",guide:"Install Arduino core/SDK JL AC6965A dari ArduBoard (https://arduboard.nyaahibi.web.id/); pastikan versi / board yang benar. Edit pins_local.h, pilih board pada IDE dan Verify. API dan FQBN belum terverifikasi."}
});
const EDGE=Object.freeze({
 edison:{name:"EDISON",label:"Intel Edison",cpu:"x86 Intel Atom · 2 core · 500 MHz",ram:"1 GB",storage:"4 GB eMMC",os:"Yocto Linux",gpio:"sysfs / libmraa (opsional, belum diuji pada Edison)",guide:"cd linux\nmake\n./budakalit-bn1 --board EDISON\n\n# Jika libmraa + header yang cocok dengan Yocto tersedia:\n# make clean && make MRAA=1\n# Setelah verifikasi pinmux, tambahkan --pin N (nomor GPIO yang aman)."},
 vocore:{name:"VOCORE",label:"VoCore 1.0 RT5350F",cpu:"MIPS32 little-endian · 360 MHz",ram:"32 MB",storage:"16 MB NOR",os:"OpenWrt",gpio:"sysfs GPIO (pinmux dan akses wajib diverifikasi)",guide:"# Gunakan SDK OpenWrt yang cocok dengan firmware board.\ncd linux\nmake CC=/path/to/target-mipsel-gcc\n# Salin executable ke board melalui SSH / media yang sesuai.\n./budakalit-bn1 --board VOCORE\n# Setelah verifikasi pinmux, tambahkan --pin N (nomor GPIO yang aman)."}
});
let cache=null;
const has=(obj,b)=>Object.prototype.hasOwnProperty.call(obj,b);
const isAvr=b=>has(BOARDS,b);
const classifyBoard=b=>isAvr(b)||has(PORTS,b)?"nano":has(EDGE,b)?"edge":null;
function profileHtml(files,board,ff){
 if(!classifyBoard(board))throw Error("Board tidak dikenal");
 let html=ff.strFromU8(files["web/blok_nano.html"]).replace('data-profile="avr"', 'data-profile="'+(isAvr(board)?"avr":"portable")+'"');
 if(classifyBoard(board)==="edge")html=html.replace(/BudakAlit Nano · Blockly/g,"BudakAlit Edge Linux · Blockly");
 return ff.strToU8(html);
}

function decode(raw,ff){
 const b=new Uint8Array(raw);for(let i=0;i<b.length;i++)b[i]^=KEY[i%KEY.length];
 const files=ff.unzipSync(b);
 for(const name of ["arduino/BudakAlit_Nano/BudakAlit_Nano.ino","arduino/BudakAlit_Nano/nano_vm.c","arduino/BudakAlit_Nano/nano_vm.h","web/blok_nano.html","docs/NANO.md"])if(!files[name])throw new Error("Paket Nano tidak lengkap: "+name);
 return files;
}
function buildText(board){
 if(!isAvr(board)){if(!Object.prototype.hasOwnProperty.call(PORTS,board))throw Error("Board tidak dikenal");return PORTS[board].guide+"\n";}
 return "arduino-cli core install arduino:avr\narduino-cli compile --fqbn "+BOARDS[board]+" arduino/BudakAlit_Nano\narduino-cli upload --fqbn "+BOARDS[board]+" -p COMx arduino/BudakAlit_Nano\n";
}
function zipBytes(files,board,ff,options={}){
 if(classifyBoard(board)!=="nano")throw Error("Board bukan MCU Nano; gunakan Edge Linux");
 const gateway=!!options.gateway;
 const gatewayOnly=name=>name.startsWith("arduino/BudakAlit_BN1_Gateway/")||name==="docs/BN1_TELEGRAM.md"||name==="tests/test_bn_gateway.c";
 if(gateway&&!files["arduino/BudakAlit_BN1_Gateway/BudakAlit_BN1_Gateway.ino"])throw Error("Paket gateway belum tersedia; perbarui Configurator.");
 const out={};for(const name of Object.keys(files))if(/^(arduino|web|docs|tests|linux)\//.test(name)&&(gateway||!gatewayOnly(name)))out[name]=files[name];
 out["web/blok_nano.html"]=profileHtml(files,board,ff);
 if(!isAvr(board)){const path="arduino/BudakAlit_Portable/pins_local.h";if(!files[path])throw Error("Portable pack lama; refresh.");out[path]=ff.strToU8(ff.strFromU8(files[path]).replace('"PORTABLE"','"'+PORTS[board].name+'"'));}
 out["BUILD.txt"]=ff.strToU8(buildText(board)+(gateway?"\nGateway ESP8266: baca docs/BN1_TELEGRAM.md, buka arduino/BudakAlit_BN1_Gateway/BudakAlit_BN1_Gateway.ino (core ESP8266 3.1.2).\n":""));
 return ff.zipSync(out,{level:6});
}
function edgeBuildText(board){
 if(!has(EDGE,board))throw Error("Board bukan Edge Linux BN1");
 return EDGE[board].guide+"\n";
}
function edgeZipBytes(files,board,ff){
 if(!has(EDGE,board))throw Error("Board bukan Edge Linux BN1");
 const out={},source="arduino/BudakAlit_Portable/";
 for(const name of ["bn_cli.c","bn_cli.h","nano_vm.c","nano_vm.h"]){
  if(!files[source+name])throw Error("Sumber BN1 tidak lengkap: "+name);
  out["runtime/bn1/"+name]=files[source+name];
 }
 for(const name of ["linux/main.c","linux/Makefile"])if(!files[name])throw Error("Sumber Linux tidak lengkap: "+name);
 out["linux/main.c"]=files["linux/main.c"];
 const make=ff.strFromU8(files["linux/Makefile"]),old="PORT := ../arduino/BudakAlit_Portable";
 if(!make.includes(old))throw Error("Lokasi sumber Linux berubah; perbarui eksportir");
 out["linux/Makefile"]=ff.strToU8(make.replace(old,"PORT := ../runtime/bn1"));
 out["web/blok_bn1.html"]=profileHtml(files,board,ff);
 out["BUILD.txt"]=ff.strToU8(edgeBuildText(board));
 const b=EDGE[board];
 out["README.md"]=ff.strToU8([
  "# BudakAlit Edge Linux — "+b.label,
  b.cpu+"; RAM "+b.ram+"; "+b.storage+"; "+b.os+".",
  "Runtime tersedia: BN1 deterministik, tanpa LLM. CI cross-compile generik MIPS32/i686 lolos; ABI firmware dan GPIO perangkat fisik BELUM diuji. Tiny3 S/M masih kandidat port, tidak disertakan.",
  "## Build dan uji",
  "Cek uname -m dan firmware board. Build di board jika gcc/make tersedia, atau cross-compile dengan toolchain dan sysroot versi firmware yang tepat. Jangan memakai binary glibc modern pada OpenWrt uClibc/musl atau Yocto lama. Baca BUILD.txt.",
  "Jalankan tanpa --pin terlebih dahulu untuk uji CLI; perintah /info, /blok status dan /blok stop. GPIO ditolak tanpa izin eksplisit; jangan menebak nomor pin. Gunakan --pin N berulang (maks 16) hanya setelah pinmux diverifikasi; sysfs memakai nomor GPIO Linux, libmraa memakai pemetaan MRAA. Akses sysfs/privilege wajib sesuai firmware.",
  "Editor offline: buka web/blok_bn1.html, ekspor program.bn1, pindahkan ke board dan jalankan dari linux/ dengan ./budakalit-bn1 --board "+b.name+" --program program.bn1 --run (tambahkan --pin N yang valid hanya jika membutuhkan GPIO).",
  "CLI lokal/SSH/serial stdio saja; GPIO digital; tidak ada network listener, PWM, ADC, atau pull-up internal. Gunakan LAN terisolasi untuk OS lama. STOP/fault melepas pin yang dimiliki, bukan jaminan keselamatan hardware.",
  "Sumber BN1 dibagi dengan Nano di paket distribusi internal, tetapi board ini adalah komputer Linux dan ZIP tidak menyertakan sketch Arduino."
 ].join("\n\n")+"\n");
 return ff.zipSync(out,{level:6});
}
async function load(){
 if(!cache)cache=fetch("core/budakalit-nano.pack").then(r=>{if(!r.ok)throw Error("HTTP "+r.status);return r.arrayBuffer();}).then(b=>decode(b,root.fflate)).catch(e=>{cache=null;throw e;});
 return cache;
}
if(typeof module!=="undefined"&&module.exports){module.exports={decode,zipBytes,buildText,edgeZipBytes,edgeBuildText,classifyBoard,profileHtml};return;}
const $=id=>document.getElementById(id);
const edge=document.body.dataset.family==="edge";
const requested=new URLSearchParams(location.search).get("board");
if(requested&&classifyBoard(requested)==="edge"&&!edge){location.replace("edge.html?board="+encodeURIComponent(requested));return;}
if(requested&&classifyBoard(requested)===(edge?"edge":"nano"))$("board").value=requested;
function preview(){
 const b=$("board").value;
 if(edge){
  const e=EDGE[b];$("build").textContent=edgeBuildText(b);$("cpu").textContent=e.cpu;$("ram").textContent=e.ram;$("storage").textContent=e.storage;$("os").textContent=e.os;$("gpio").textContent=e.gpio;
  return;
 }
 $("build").textContent=buildText(b);$("facts").hidden=!isAvr(b);$("avrInfo").hidden=!isAvr(b);$("avrGuide").hidden=!isAvr(b);$("portGuide").hidden=isAvr(b);$("badge").textContent=isAvr(b)?"AVR · BN1":"Eksperimental · adapter BN1";
}
$("board").onchange=preview;preview();
let busy=false;
async function action(editor,b,gateway=false){
 if(busy)return;
 if(classifyBoard(b)!==(edge?"edge":"nano")){$("status").textContent="Galat: board tidak sesuai.";return;}
 busy=true;
 $("export").disabled=$("editor").disabled=$("board").disabled=true;if(!edge)$("gateway").disabled=true;
 $("status").textContent="Pilih lokasi simpan…";
 try{
  const name=editor?(edge?"blok_bn1.html":"blok_nano.html"):(edge?"budakalit_edge_":"budakalit_nano_")+b+(edge?"_bn1":gateway?"_telegram":"")+".zip";
  const result=await root.BudakAlitExportUI.saveFile(name,editor?"html":"zip",async()=>{
   $("status").textContent="Menyiapkan sumber BN1…";
   const f=await load();
   return editor?profileHtml(f,b,root.fflate):edge?edgeZipBytes(f,b,root.fflate):zipBytes(f,b,root.fflate,{gateway});
  });
  if(result.kind==="cancelled")$("status").textContent="Simpan dibatalkan.";
  else if(result.kind==="saved")$("status").textContent="✅ Tersimpan: "+result.path;
  else $("status").textContent="Permintaan unduh dikirim: "+result.path+". Periksa unduhan browser.";
 }catch(e){$("status").textContent="Gagal simpan: "+(e.message||e);}
 finally{busy=false;$("export").disabled=$("editor").disabled=$("board").disabled=false;if(!edge)$("gateway").disabled=false;}
}
$("editor").onclick=()=>action(true,$("board").value);
$("export").onclick=()=>{
 if(busy)return;
 const b=$("board").value,gateway=!edge&&!!$("gateway").checked;
 try{root.BudakAlitExportUI.confirmZip(()=>action(false,b,gateway));}
 catch(e){$("status").textContent="Gagal membuka modal dukungan: "+(e.message||e);}
};
if("serviceWorker" in navigator&&!root.__TAURI__&&location.protocol!=="tauri:"&&!/(^|\.)tauri\.localhost$/.test(location.hostname))navigator.serviceWorker.register("sw.js").catch(()=>{});
})(typeof globalThis!=="undefined"?globalThis:this);
