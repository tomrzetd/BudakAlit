const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"..");const ff=require(path.join(root,"vendor/fflate.min.js"));
global.fflate=ff;require(path.join(root,"app/tinycfg.js"));require(path.join(root,"app/exporter.js"));
global.fetch=async name=>({ok:true,arrayBuffer:async()=>Uint8Array.from(fs.readFileSync(path.join(root,name))).buffer});
const nano=require(path.join(root,"app/nano.js"));const pack=nano.decode(Uint8Array.from(fs.readFileSync(path.join(root,"core/budakalit-nano.pack"))).buffer,ff);
const gw="arduino/BudakAlit_BN1_Gateway/";
for(const board of ["uno","nano","nano-old","ch592f","bk7238","jl6965a","mt6261da"]){
 const files=ff.unzipSync(nano.zipBytes(pack,board,ff));assert(files["BUILD.txt"]);assert(files["linux/Makefile"]);assert(files["arduino/BudakAlit_Portable/BudakAlit_Portable.ino"]);
 assert(!files[gw+"BudakAlit_BN1_Gateway.ino"]);assert(!files["docs/BN1_TELEGRAM.md"]);
 const connected=ff.unzipSync(nano.zipBytes(pack,board,ff,{gateway:true}));
 assert(connected[gw+"BudakAlit_BN1_Gateway.ino"]);assert(connected["docs/BN1_TELEGRAM.md"]);
 assert(ff.strFromU8(connected[gw+"gateway_local.h"]).includes('#define TG_BOT_TOKEN ""'));
 assert(ff.strFromU8(connected["BUILD.txt"]).includes("BN1_TELEGRAM.md"));
 assert(ff.strFromU8(connected["web/blok_nano.html"]).includes("tb_tg_recv"));
 if(process.argv[3]&&board===(process.argv[4]||"uno"))for(const key of Object.keys(connected)){const target=path.join(process.argv[3],key);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,connected[key]);}
 assert(ff.strFromU8(files["web/blok_nano.html"]).includes('data-profile="'+(["uno","nano","nano-old"].includes(board)?"avr":"portable")+'"'));
}
(async()=>{
 const cfg=TinyCfg.default_cfg("stm32h562");cfg.features.quran=false;cfg.features.evolusi=false;cfg.features.canvas=false;
 cfg.modules=["telegram"];assert(!TinyCfg.check(cfg).ok);
 cfg.modules=["esp8266","telegram"];assert(TinyCfg.check(cfg).ok);assert(TinyCfg.fqbn(cfg).includes("opt=osstd"));
 const result=await Exporter.makeZipBytes(cfg),files=ff.unzipSync(result.bytes),get=p=>files[result.name+"/"+p];
 assert(get("docs/STM32_TELEGRAM.md"));
 assert(ff.strFromU8(get("arduino/BudakAlit_STM32/config_local.h")).includes("#define TG_BRIDGE_ENABLE 1"));
 assert(ff.strFromU8(get("arduino/BudakAlit_ESP8266_Bridge/gateway_local.h")).includes('#define TG_BOT_TOKEN ""'));
 if(process.argv[2]){for(const key of Object.keys(files)){const target=path.join(process.argv[2],key.slice(result.name.length+1));fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,files[key]);}}
 cfg.modules=["esp8266"];const original=await Exporter.makeZipBytes(cfg);assert(!Object.keys(ff.unzipSync(original.bytes)).some(x=>x.includes("gateway_local.h")));
 console.log("All 7 Nano profiles, optional BN1 gateway and STM32 gateway export/dependency isolation PASS");
})().catch(e=>{console.error(e);process.exit(1);});

