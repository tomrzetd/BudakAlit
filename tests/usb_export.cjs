const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,".."),ff=require("../vendor/fflate.min.js"),usb=require("../app/usb.js"),nano=require("../app/nano.js");
(async()=>{
 const pack=nano.decode(fs.readFileSync(path.join(root,"core/budakalit-nano.pack")),ff);
 const bk=ff.unzipSync(nano.zipBytes(pack,"bk7252n",ff));
 assert(ff.strFromU8(bk["BUILD.txt"]).includes("tomrzetd:bk7252:a9_bk7252n_compile"));
 assert(!bk["arduino/BudakAlit_Portable/platformio.ini"]);
 assert(ff.strFromU8(bk["arduino/BudakAlit_Portable/pins_local.h"]).includes("{-1,0}"));
 if(process.argv[3])for(const [k,v] of Object.entries(bk)){const dest=path.join(process.argv[3],k);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,v);}
 const rp=ff.unzipSync(nano.zipBytes(pack,"rp2040usb",ff,{gateway:true}));
 assert(!rp["docs/BN1_TELEGRAM.md"]);assert(ff.strFromU8(rp["BUILD.txt"]).includes("rp2040:rp2040:rpipico"));
 for(const [k,v] of Object.entries(rp))if(process.argv[2]){
  const dest=path.join(process.argv[2],k);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,v);
 }
 const zip=ff.unzipSync(await usb.kit(ff,async name=>({ok:true,arrayBuffer:async()=>fs.readFileSync(path.join(root,name))})));
 assert.deepEqual(Object.keys(zip).sort(),usb.FILES.slice().sort());
 assert(ff.strFromU8(zip["firmware/USB_IO/config.h"]).includes("BA_GPIO_MASK 0u"));
 assert(usb.FILES.every(p=>fs.readFileSync(path.join(root,"sw.js"),"utf8").includes("ports/usb-rp2040/"+p)));
 const b=usb.frame(129,42,[0,66,65,45,85,83,66,49]);assert.equal(Buffer.from(usb.parse(b,1,42)).toString(),"BA-USB1");
 b[10]^=1;assert.throws(()=>usb.parse(b,1,42));
 assert(fs.readFileSync(path.join(root,"index.html"),"utf8").includes("usb.html?host=android"));
 console.log("BK7252N Verify-only + RP2040 BN1 default deny + USB kit ZIP + protocol + cache PASS");
})().catch(e=>{console.error(e);process.exit(1)});
