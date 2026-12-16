/* Separate Nano pack: keep TinyCfg v1 / legacy exporter untouched. */
(function(root){
"use strict";
const KEY=new TextEncoder().encode("BudakAlit:pack:v1:7f3c9a2e5b1d");
const BOARDS=Object.freeze({uno:"arduino:avr:uno",nano:"arduino:avr:nano:cpu=atmega328","nano-old":"arduino:avr:nano:cpu=atmega328old"});
let cache=null;
function decode(raw,ff){
 const b=new Uint8Array(raw);for(let i=0;i<b.length;i++)b[i]^=KEY[i%KEY.length];
 const files=ff.unzipSync(b);
 for(const name of ["arduino/BudakAlit_Nano/BudakAlit_Nano.ino","arduino/BudakAlit_Nano/nano_vm.c","arduino/BudakAlit_Nano/nano_vm.h","web/blok_nano.html","docs/NANO.md"])if(!files[name])throw new Error("Paket Nano tidak lengkap: "+name);
 return files;
}
function buildText(board){
 if(!Object.prototype.hasOwnProperty.call(BOARDS,board))throw Error("Board tidak dikenal");
 return "arduino-cli core install arduino:avr\narduino-cli compile --fqbn "+BOARDS[board]+" arduino/BudakAlit_Nano\narduino-cli upload --fqbn "+BOARDS[board]+" -p COMx arduino/BudakAlit_Nano\n";
}
function zipBytes(files,board,ff){
 const out={};for(const name of Object.keys(files))if(/^(arduino|web|docs|tests)\//.test(name))out[name]=files[name];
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
function preview(){$("build").textContent=buildText($("board").value);}
$("board").onchange=preview;preview();
async function action(editor){
 $("export").disabled=$("editor").disabled=true;$("status").textContent="Memuat paket Nano…";
 try{
  const f=await load();
  if(editor)download("blok_nano.html",f["web/blok_nano.html"],"text/html");
  else download("budakalit_nano_"+$("board").value+".zip",zipBytes(f,$("board").value,root.fflate),"application/zip");
  $("status").textContent="Unduhan dimulai. Ekspor tidak menyertakan model.";
 }catch(e){$("status").textContent="Galat: "+e.message;}
 finally{$("export").disabled=$("editor").disabled=false;}
}
$("editor").onclick=()=>action(true);$("export").onclick=()=>action(false);
})(typeof globalThis!=="undefined"?globalThis:this);
