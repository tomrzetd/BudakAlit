const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const root = path.resolve(__dirname,"..");
const read = p => fs.readFileSync(path.join(root,p),"utf8");
const ff = require(path.join(root,"vendor/fflate.min.js"));
const pack = fs.readFileSync(path.join(root,"core/budakalit-nano.pack"));
const nano = require(path.join(root,"app/nano.js"));
const profiles = ["uno","nano","nano-old","ch592f","bk7238","jl6965a","mt6261da","bk7252n","rp2040usb","edison","vocore","uz801"];

function testUI(board,mode="desktop") {
 const ids = {}, events = [], dest = {value:"/tmp/example.zip"}, failure = {value:false};
 let bytes = null, html = null, downloads = [];
 const el = id => ids[id] || (ids[id] = {id,hidden:false,disabled:false,value:"",open:false,listeners:{},
  setAttribute(k,v){this[k]=v;},addEventListener(k,f){this.listeners[k]=f;},
  showModal(){this.open=true;events.push("modal");},close(){this.open=false;},
  click(){if(this.download)downloads.push(this.download);},remove(){}
 });
 const family = nano.classifyBoard(board);
 el("board").value=board;
 const document = {getElementById:id=>id==="ba-export-qris"?(ids[id]||null):el(id),head:{appendChild(){}},body:{dataset:{family},appendChild(n){if(n.tag==="dialog") ids[n.id]=n;}},
  createElement(tag){return {...el("new-"+tag),tag, listeners:{}};}};
 const ctx = {document,TextEncoder,TextDecoder,URLSearchParams,location:{search:"?board="+board,protocol:"https:",hostname:"localhost"},navigator:{},
  fflate:ff,fetch:async()=>{events.push("fetch");return {ok:true,arrayBuffer:async()=>Uint8Array.from(pack).buffer};},
  btoa:s=>Buffer.from(s,"latin1").toString("base64"),Blob,URL:{createObjectURL:()=>{events.push("blob");return "blob:test";},revokeObjectURL(){}},setTimeout:()=>{}};
 if(mode==="desktop")ctx.__TAURI__={dialog:{save:async opts=>{events.push(["save",opts]);return dest.value;}},core:{invoke:async(cmd,args)=>{
  events.push(["invoke",cmd,args.path]);if(failure.value)throw Error("disk penuh");if(cmd==="write_zip")bytes=Buffer.from(args.zipB64,"base64");else if(cmd==="write_text")html=args.text;else throw Error("unexpected command");
 }}};
 else if(mode==="picker")ctx.showSaveFilePicker=async opts=>{
  events.push(["picker",opts]);if(!dest.value)throw Object.assign(Error("cancel"),{name:"AbortError"});
  return {name:opts.suggestedName,createWritable:async()=>({write:async b=>{events.push("write");bytes=Buffer.from(b);},close:async()=>{events.push("close");},abort:async()=>{}})};
 };
 else if(mode==="broken")ctx.__TAURI__={core:{invoke:async()=>{throw Error("must not invoke");}}};
 vm.runInNewContext(read("app/export-ui.js"),ctx);
 vm.runInNewContext(read("app/nano.js"),ctx);
 return {ids,el,events,dest,failure,get bytes(){return bytes;},get html(){return html;},downloads};
}

(async()=>{
 for(const board of profiles) {
  const t=testUI(board);
  t.el("export").onclick();
  assert.deepEqual(t.events,["modal"],board+": modal must precede any save/fetch");
  const dialog=t.el("ba-export-qris");
  assert(dialog.open);
  assert(dialog.innerHTML.includes("docs/gambar/qris-dukungan.png")&&dialog.innerHTML.includes("ID1026641975259")&&dialog.innerHTML.includes("https://www.paypal.com/donate/"));
  for(const label of ["1. QRIS","2. PayPal","jatihisivalley@gmail.com","Donasi bukan syarat ekspor","tidak menyimpan data pembayaran"]) assert(dialog.innerHTML.includes(label),board+": missing "+label);
  t.el("ba-qris-cancel").onclick();
  assert(!dialog.open);assert.deepEqual(t.events,["modal"]);
  t.el("export").onclick();
  await t.el("ba-qris-go").onclick();
  assert.equal(t.events[2][0],"save");
  const expected=(nano.classifyBoard(board)==="edge"?"budakalit_edge_":"budakalit_nano_")+board+(nano.classifyBoard(board)==="edge"?"_bn1":"")+".zip";
  assert.equal(t.events[2][1].defaultPath,expected);
  assert.equal(t.events[3],"fetch");assert.equal(t.events[4][1],"write_zip");
  const files=ff.unzipSync(t.bytes);
  assert(files["BUILD.txt"]);assert(files[nano.classifyBoard(board)==="edge"?"web/blok_bn1.html":"web/blok_nano.html"]);
  assert(t.el("status").textContent.includes("Tersimpan:"));
  assert(!t.el("export").disabled&&!t.el("board").disabled);
  t.dest.value="/tmp/editor.html";
  await t.el("editor").onclick();
  assert(t.html.includes("<html"));assert.equal(t.events.at(-1)[1],"write_text");
  console.log(board+": native Save/ZIP + editor HTML PASS");
 }
 const cancel=testUI("uno");
 cancel.dest.value=null;cancel.el("export").onclick();await cancel.el("ba-qris-go").onclick();
 assert.equal(cancel.events.length,2);assert.equal(cancel.events[1][0],"save");assert.equal(cancel.el("status").textContent,"Simpan dibatalkan.");
 const gate=testUI("uno");gate.el("gateway").checked=true;gate.el("export").onclick();assert.deepEqual(gate.events,["modal"]);
 await gate.el("ba-qris-go").onclick();assert(ff.unzipSync(gate.bytes)["docs/BN1_TELEGRAM.md"]);
 assert(gate.events[1][1].defaultPath==="budakalit_nano_uno_telegram.zip");
 const esc=testUI("vocore");esc.el("export").onclick();esc.el("ba-export-qris").listeners.cancel({preventDefault(){}});await esc.el("ba-qris-go").onclick();assert.deepEqual(esc.events,["modal"]);
 for(const mode of ["picker","download","broken"]){
  const t=testUI("edison",mode);t.el("export").onclick();assert.deepEqual(t.events,["modal"]);
  await t.el("ba-qris-go").onclick();
  if(mode==="picker"){assert.equal(t.events[1][0],"picker");assert.equal(t.events[2],"fetch");assert(ff.unzipSync(t.bytes)["linux/Makefile"]);}
  else if(mode==="download"){assert.deepEqual(t.downloads,["budakalit_edge_edison_bn1.zip"]);assert(t.el("status").textContent.includes("Periksa unduhan"));}
  else{assert.equal(t.events.length,1);assert(t.el("status").textContent.includes("Gagal simpan"));}
 }
 const saveError=testUI("bk7238");saveError.failure.value=true;saveError.el("export").onclick();await saveError.el("ba-qris-go").onclick();
 assert(saveError.el("status").textContent.includes("disk penuh"));assert(!saveError.el("export").disabled);
 const pickerCancel=testUI("ch592f","picker");pickerCancel.dest.value=null;pickerCancel.el("export").onclick();await pickerCancel.el("ba-qris-go").onclick();
 assert.equal(pickerCancel.events.length,2);assert.equal(pickerCancel.el("status").textContent,"Simpan dibatalkan.");
 // Main Tiny3 retains its existing donation gate and native Save flow.
 const main=read("index.html");
 for(const label of ["1. QRIS","2. PayPal","jatihisivalley@gmail.com","Donasi bukan syarat ekspor","tidak menyimpan data pembayaran"]) assert(main.includes(label));
 assert(main.includes('id="qrisGo"'));assert(main.includes('$("write").onclick = () => { if (exportBlock(last)) return; openQris(true); }'));
 assert(main.includes('$("qrisGo").onclick = async () => { closeQris(); await (window.__exportImpl || exportWeb)(); };'));
 for(const page of ["nano.html","edge.html"])assert(read(page).indexOf('app/export-ui.js')<read(page).indexOf('app/nano.js')&&read(page).includes('app/export-ui.js'));
 assert(read("sw.js").includes('"app/export-ui.js"'));
 console.log("QRIS gate, cancel/Esc, native ZIP and editor, browser picker/download, missing bridge and save failure PASS");
})().catch(e=>{console.error(e);process.exit(1);});

