/* Separate Nano pack: keep TinyCfg v1 / legacy exporter untouched. */
(function(root){
"use strict";
const KEY=new TextEncoder().encode("BudakAlit:pack:v1:7f3c9a2e5b1d");
const BOARDS=Object.freeze({uno:"arduino:avr:uno",nano:"arduino:avr:nano:cpu=atmega328","nano-old":"arduino:avr:nano:cpu=atmega328old"});
const PORTS=Object.freeze({
 ch592f:{name:"CH592F",guide:"SDK resmi openwch/ch592 bukan Arduino core. Untuk Arduino: install core CH592F yang sesuai modul (lihat docs/PORTS.md). Buka arduino/BudakAlit_Portable/BudakAlit_Portable.ino, pilih board persis, edit pins_local.h lalu Verify. Tidak ada FQBN yang ditebak."},
 bk7238:{name:"BK7238",guide:"Windows Arduino IDE: install SparkleIOT Beken dari URL https://github.com/Sparkleiot/BKduino/releases/download/global/package_Sparkleiot_BK_index.json, pilih BK7238, edit pins_local.h, Verify. Alternatif LibreTiny: pio run (jangan samakan nomor pin kedua core)."},
 jl6965a:{name:"JL_AC6965A",guide:"Install Arduino core/SDK JL AC6965A dari ArduBoard (https://arduboard.nyaahibi.web.id/); pastikan versi / board yang benar. Edit pins_local.h, pilih board pada IDE dan Verify. API dan FQBN belum terverifikasi."},
 edison:{name:"EDISON",guide:"Pada Intel Edison: cd linux; make MRAA=1 (libmraa + header cocok dengan Yocto); ./budakalit-bn1 --board EDISON --pin N. Atau make untuk sysfs jika pinmux benar."},
 vocore:{name:"VOCORE",guide:"Gunakan SDK OpenWrt yang persis cocok dengan firmware VoCore RT5350F. cd linux; make CC=<toolchain-mipsel>; salin executable; ./budakalit-bn1 --board VOCORE --pin N. Tidak perlu LLM."}
});
let cache=null;
const isAvr=b=>Object.prototype.hasOwnProperty.call(BOARDS,b);
function profileHtml(files,board,ff){const html=ff.strFromU8(files["web/blok_nano.html"]);return ff.strToU8(html.replace('data-profile="avr"', 'data-profile="'+(isAvr(board)?"avr":"portable")+'"'));}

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
function zipBytes(files,board,ff){
 const out={};for(const name of Object.keys(files))if(/^(arduino|web|docs|tests|linux)\//.test(name))out[name]=files[name];
 out["web/blok_nano.html"]=profileHtml(files,board,ff);
 if(!isAvr(board)){const path="arduino/BudakAlit_Portable/pins_local.h";if(!files[path])throw Error("Portable pack lama; refresh.");out[path]=ff.strToU8(ff.strFromU8(files[path]).replace('"PORTABLE"','"'+PORTS[board].name+'"'));}
 out["BUILD.txt"]=ff.strToU8(buildText(board));
 return ff.zipSync(out,{level:6});
}
async function load(){
 if(!cache)cache=fetch("core/budakalit-nano.pack").then(r=>{if(!r.ok)throw Error("HTTP "+r.status);return r.arrayBuffer();}).then(b=>decode(b,root.fflate)).catch(e=>{cache=null;throw e;});
 return cache;
}
function download(name,b,type){
 const url=URL.createObjectURL(new Blob([b],{type})),a=document.createElement("a");
 a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
if(typeof module!=="undefined"&&module.exports){module.exports={decode,zipBytes,buildText};return;}
const $=id=>document.getElementById(id);
function preview(){const b=$("board").value;$("build").textContent=buildText(b);$("facts").hidden=!isAvr(b);$("avrInfo").hidden=!isAvr(b);$("avrGuide").hidden=!isAvr(b);$("portGuide").hidden=isAvr(b);$("badge").textContent=isAvr(b)?"Build AVR lolos":"Eksperimental · adapter BN1";}
$("board").onchange=preview;preview();
async function action(editor){
 $("export").disabled=$("editor").disabled=true;$("status").textContent="Memuat paket Nano…";
 try{
  const f=await load();
  if(editor)download("blok_nano.html",profileHtml(f,$("board").value,root.fflate),"text/html");
  else download("budakalit_nano_"+$("board").value+".zip",zipBytes(f,$("board").value,root.fflate),"application/zip");
  $("status").textContent="Unduhan dimulai. Ekspor tidak menyertakan model.";
 }catch(e){$("status").textContent="Galat: "+e.message;}
 finally{$("export").disabled=$("editor").disabled=false;}
}
$("editor").onclick=()=>action(true);$("export").onclick=()=>action(false);
})(typeof globalThis!=="undefined"?globalThis:this);
