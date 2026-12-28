const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,".."),ff=require(path.join(root,"vendor/fflate.min.js")),api=require(path.join(root,"app/nano.js"));
const pack=api.decode(fs.readFileSync(path.join(root,"core/budakalit-nano.pack")),ff);
const dir="arduino/BudakAlit_Portable/";
for(const gateway of [false,true]){
 const mt=ff.unzipSync(api.zipBytes(pack,"mt6261da",ff,{gateway}));
 const get=p=>ff.strFromU8(mt[p]);
 assert(get(dir+"platformio.ini").includes("https://github.com/Wiz-IO/wizio-mtk"));
 assert(!get(dir+"platformio.ini").includes("libretiny"));
 assert(get(dir+"platformio.ini").includes("upload_command = $PYTHONEXE verify_only.py"));
 assert(mt[dir+"verify_only.py"]);
 assert(get(dir+"pins_local.h").includes('"MT6261DA"')&&get(dir+"pins_local.h").includes("{-1,0}"));
 assert(get("docs/MT6261DA.md").includes("compile probe"));
 assert.equal(!!mt["docs/BN1_TELEGRAM.md"],gateway);
 if(gateway)assert(get("docs/BN1_TELEGRAM.md").includes("MT6261DA"));
}
const uz=ff.unzipSync(api.edgeZipBytes(pack,"uz801",ff));
assert(uz["linux/telegram_bridge.py"]&&uz["linux/inventory.sh"]);
assert(!Object.keys(uz).some(p=>p.startsWith("arduino/")||p.startsWith("model/")));
assert(ff.strFromU8(uz["BUILD.txt"]).includes("--board UZ801"));
console.log("MT6261DA compile-probe + gateway isolation; UZ801 Linux-only export PASS");
