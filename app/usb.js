(function(root){
"use strict";
const BASE="ports/usb-rp2040/";
const FILES=["README.md","requirements.txt","host.py","firmware/USB_IO/config.h","firmware/USB_IO/protocol.h","firmware/USB_IO/USB_IO.ino","android/settings.gradle","android/build.gradle","android/app/build.gradle","android/app/src/main/AndroidManifest.xml","android/app/src/main/java/id/budakalit/usb/MainActivity.java","android/app/src/main/java/id/budakalit/usb/Protocol.java"];
function crc(bytes,n=bytes.length){let c=65535;for(let i=0;i<n;i++){c^=bytes[i]<<8;for(let j=0;j<8;j++)c=((c&32768)?(c<<1)^0x1021:c<<1)&65535;}return c;}
function frame(op,seq,payload=[]){if(payload.length>56)throw Error("Payload terlalu panjang");const b=new Uint8Array(64);b.set([66,65,1,op,seq,payload.length]);b.set(payload,6);const c=crc(b,62);b[62]=c&255;b[63]=c>>8;return b;}
function parse(b,op,seq){if(b.length!==64||b[0]!==66||b[1]!==65||b[2]!==1||b[3]!== (op|128)||b[4]!==seq||b[5]<1||b[5]>56||crc(b,62)!==(b[62]|b[63]<<8))throw Error("Frame USB tidak valid");if(b[6])throw Error("Status target "+b[6]);return b.slice(7,6+b[5]);}
async function kit(ff,fetcher){const files={};await Promise.all(FILES.map(async p=>{const r=await fetcher(BASE+p);if(!r.ok)throw Error("Gagal mengambil "+p);files[p]=new Uint8Array(await r.arrayBuffer());}));return ff.zipSync(files,{level:6});}
if(typeof module!=="undefined"&&module.exports){module.exports={crc,frame,parse,kit,FILES};return;}
const $=id=>document.getElementById(id);
let port=null,reader=null,writer=null,seq=0,busy=false;
const buttons=Array.from(document.querySelectorAll("button[data-op]"));
function controls(){ $("connect").disabled=busy||!!port;$("disconnect").disabled=busy||!port;for(const b of buttons)b.disabled=busy||!port;}
function log(s){const el=$("terminal");el.textContent=(el.textContent+"\n"+s).slice(-16000);el.scrollTop=el.scrollHeight;}
async function close(){const r=reader,w=writer,p=port;reader=writer=port=null;
 if(r){try{await r.cancel();}catch(_){}try{r.releaseLock();}catch(_){}}
 if(w)try{w.releaseLock();}catch(_){}
 if(p)try{await p.close();}catch(_){} }
async function call(op,payload=[]){
 seq=(seq+1)&255;await writer.write(frame(op,seq,payload));
 const chunks=new Uint8Array(64);let got=0;let timer;
 try{await Promise.race([(async()=>{while(got<64){const {value,done}=await reader.read();if(done||!value)throw Error("USB terputus");if(got+value.length>64)throw Error("Frame USB berlebih");chunks.set(value,got);got+=value.length;}})(),new Promise((_,reject)=>timer=setTimeout(()=>reject(Error("USB timeout")),2000))]);}
 catch(e){await close();throw e;}finally{clearTimeout(timer);}
 return parse(chunks,op,seq);
}
async function operation(fn){if(busy)return;busy=true;controls();try{await fn();}catch(e){log("ERR "+e.message);}finally{busy=false;controls();}}
$("connect").onclick=()=>operation(async()=>{if(!navigator.serial)throw Error("Web Serial tidak tersedia; gunakan host.py / APK native.");try{port=await navigator.serial.requestPort();await port.open({baudRate:115200});await port.setSignals({dataTerminalReady:true,requestToSend:true});reader=port.readable.getReader();writer=port.writable.getWriter();const name=new TextDecoder().decode(await call(1));if(name!=="BA-USB1")throw Error("Firmware bukan BA-USB1");log("HELLO OK · ARM manual");}catch(e){await close();throw e;}});
$("disconnect").onclick=()=>operation(async()=>{try{await call(3);}finally{await close();$("verified").checked=false;log("Terputus");}});
for(const b of buttons)b.onclick=()=>operation(async()=>{const op=Number(b.dataset.op);if(op!==1&&op!==3&&!$("verified").checked)throw Error("Periksa wiring dahulu");const p=Number($("pin").value);if((op===5||op===8)&&(!Number.isInteger(p)||p<0||p>28))throw Error("GPIO tidak valid");const result=await call(op,op===5?[p]:op===8?[p,100,0]:[]);log(op===1?new TextDecoder().decode(result):"OK "+Array.from(result).map(x=>x.toString(16).padStart(2,"0")).join(" "));});
function preview(){const isAndroid=$("host").value==="android";$("hostInfo").textContent=isAndroid?"Native Activity Android · USB Host API, tanpa root / internet.":"Python API / CLI · Windows dan Linux x86/x64; tidak mengakses GPIO motherboard.";$("build").textContent=isAndroid?"Buka android/ di Android Studio\nJDK 17 · SDK 35 · Gradle 8.9\ngradle :app:assembleDebug":"py -3 -m pip install -r requirements.txt\npy -3 host.py COM11 info\npy -3 host.py COM11 blink 15 --arm\n# Linux: python3 host.py /dev/ttyACM0 info";}
if(new URLSearchParams(location.search).get("host")==="android")$("host").value="android";
$("host").onchange=preview;preview();controls();
$("export").onclick=()=>root.BudakAlitExportUI.confirmZip(async()=>{try{$("export").disabled=true;const result=await root.BudakAlitExportUI.saveFile("budakalit_usb_rp2040.zip","zip",()=>kit(root.fflate,fetch));$("status").textContent=result.kind==="cancelled"?"Simpan dibatalkan.":result.kind==="saved"?"Tersimpan: "+result.path:"Unduhan dikirim: "+result.path;}catch(e){$("status").textContent="Gagal: "+e.message;}finally{$("export").disabled=false;}});
if("serviceWorker" in navigator&&location.protocol==="https:"&&!/(^|\.)tauri\.localhost$/.test(location.hostname))navigator.serviceWorker.register("sw.js").catch(()=>{});
})(typeof window!=="undefined"?window:globalThis);
