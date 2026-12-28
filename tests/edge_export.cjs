const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.resolve(__dirname,".."),read=p=>fs.readFileSync(path.join(root,p),"utf8");
const ff=require(path.join(root,"vendor/fflate.min.js")),api=require(path.join(root,"app/nano.js"));
const pack=api.decode(Uint8Array.from(fs.readFileSync(path.join(root,"core/budakalit-nano.pack"))).buffer,ff);
assert.equal(api.classifyBoard("edison"),"edge");assert.equal(api.classifyBoard("vocore"),"edge");assert.equal(api.classifyBoard("uno"),"nano");
assert.equal(api.classifyBoard("toString"),null);assert.equal(api.classifyBoard("uz801"),"edge");assert.equal(api.classifyBoard("mt6261da"),"nano");
assert.throws(()=>api.zipBytes(pack,"edison",ff),/Edge Linux/);assert.throws(()=>api.edgeZipBytes(pack,"uno",ff));
for(const board of ["edison","vocore","uz801"]){
 const files=ff.unzipSync(api.edgeZipBytes(pack,board,ff));
 assert.deepEqual(Object.keys(files).sort(),["BUILD.txt","README.md","linux/Makefile","linux/main.c","runtime/bn1/bn_cli.c","runtime/bn1/bn_cli.h","runtime/bn1/nano_vm.c","runtime/bn1/nano_vm.h","web/blok_bn1.html",...(board==="uz801"?["linux/inventory.sh","linux/telegram_bridge.py"]:[])].sort());
 const get=p=>ff.strFromU8(files[p]);
 assert(get("BUILD.txt").includes("--board "+board.toUpperCase()));
 assert(get("linux/Makefile").includes("PORT := ../runtime/bn1"));
 assert(get("web/blok_bn1.html").includes('data-profile="portable"'));
 assert(get("web/blok_bn1.html").includes("BudakAlit Edge Linux · Blockly"));
 if(board==="uz801"){
  assert(get("linux/main.c").includes("GPIO_GET_LINEHANDLE_IOCTL"));
  assert(get("linux/main.c").includes("--gpiochip"));
  assert(!get("linux/main.c").includes("/dev/mem"));
  assert(get("README.md").includes("Tiny3 S/M"));
  assert(get("linux/telegram_bridge.py").includes("BN_TG_CHAT_ID"));
 }else assert(get("README.md").includes("Tiny3 S/M masih kandidat port"));
 if(process.argv[2])for(const [key,value] of Object.entries(files)){
  const dest=path.join(process.argv[2],board,key);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,value);
 }
}
const nano=read("nano.html"),edge=read("edge.html"),main=read("index.html");
assert(!nano.includes('value="edison"')&&!nano.includes('value="vocore"'));
assert(edge.includes('value="edison"')&&edge.includes('value="vocore"'));
assert(edge.includes("Tiny3 S/M · AI")&&edge.includes("Port dan benchmark belum tersedia"));
assert(main.includes("edge.html?board=edison")&&main.includes("edge.html?board=vocore")&&main.includes("button.bd[data-b]"));
assert(edge.includes("index.html?board=opi_lite2")&&edge.includes("index.html?board=jetson_tk1"));
assert(read("sw.js").includes('"edge.html"'));const prepare=JSON.parse(read("desktop/package.json")).scripts.frontend;assert(prepare.includes("'nano.html'")&&prepare.includes("'edge.html'"));assert(read(".github/workflows/desktop.yml").includes("npm --prefix desktop run frontend"));
// Execute UI initialization without real browser; verify selected card and old deep-link redirect.
function init(family,query){
 const ids={};let redirect=null;
 const ctx={TextEncoder,URLSearchParams,location:{search:query,protocol:"https:",hostname:"example.com",replace:s=>redirect=s},navigator:{},
  document:{body:{dataset:{family}},getElementById:id=>ids[id]||(ids[id]={value:id==="board"?(family==="edge"?"edison":"uno"):""})}};
 vm.runInNewContext(read("app/nano.js"),ctx);return {ids,redirect};
}
let a=init("edge","?board=vocore");assert.equal(a.ids.board.value,"vocore");assert.equal(a.ids.ram.textContent,"32 MB");assert.equal(a.ids.os.textContent,"OpenWrt");
a=init("edge","?board=edison");assert.equal(a.ids.ram.textContent,"1 GB");
a=init("nano","?board=edison");assert.equal(a.redirect,"edge.html?board=edison");
a=init("edge","?board=uz801");assert.equal(a.ids.board.value,"uz801");assert(a.ids.edgeRuntime.textContent.includes("Eksperimental"));
a=init("nano","?board=mt6261da");assert.equal(a.ids.mtGuide.hidden,false);assert(a.ids.build.textContent.includes("pio run"));
a=init("nano","?board=uno");assert.equal(a.ids.board.value,"uno");assert.equal(a.ids.badge.textContent,"AVR · BN1");
console.log("Edge Linux classification, navigation, all Linux-only ZIP exports, editor branding and PWA/desktop assets PASS");

