const {chromium}=require("playwright");
const fs=require("fs"),path=require("path"),http=require("http"),assert=require("assert/strict");
const root=path.resolve(__dirname,".."),ff=require(path.join(root,"vendor/fflate.min.js"));
const server=http.createServer((q,r)=>{
 const f=path.resolve(root,"."+new URL(q.url,"http://localhost").pathname);
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}
 const types={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".png":"image/png",".pack":"application/octet-stream"};
 r.writeHead(200,{"Content-Type":types[path.extname(f)]||"application/octet-stream"});fs.createReadStream(f).pipe(r);
});
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const base="http://127.0.0.1:"+server.address().port;
 const b=await chromium.launch({...(process.env.BA_BROWSER_EXECUTABLE?{executablePath:process.env.BA_BROWSER_EXECUTABLE}:{}),headless:true});
 try{
 const context=await b.newContext();
 await context.addInitScript(()=>{
  window.calls=[];window.cancelSave=false;window.__TAURI__={
   dialog:{save:async o=>{calls.push({step:"save",name:o.defaultPath});return cancelSave?null:"C:/Temp/"+o.defaultPath}},
   core:{invoke:async(cmd,args)=>{calls.push({step:cmd,args});return args.path}}
  };
 });
 const page=await context.newPage();
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 for(const board of ["uno","nano","nano-old","ch592f","bk7238","jl6965a","mt6261da","bk7252n","rp2040usb","edison","vocore","uz801"]){
  const edge=["edison","vocore","uz801"].includes(board),name=(edge?"budakalit_edge_":"budakalit_nano_")+board+(edge?"_bn1":"")+".zip";
  await page.goto(base+"/"+(edge?"edge":"nano")+".html?board="+board);
  const gateway=["bk7238","mt6261da"].includes(board);if(gateway)await page.locator("#gateway").check();
  await page.locator("#export").click();
  assert(await page.locator("#ba-export-qris").isVisible());
  const donation=page.locator("#ba-export-qris");
  assert((await donation.innerText()).includes("jatihisivalley@gmail.com"));
  assert.equal(await donation.locator("a").getAttribute("href"),"https://www.paypal.com/donate/?business=jatihisivalley%40gmail.com&currency_code=USD");
  await page.locator("#ba-qris-img").evaluate(async el=>{await el.decode()});
  assert.equal(await page.locator("#ba-qris-img").evaluate(el=>el.naturalWidth),298);
  assert.equal(await page.evaluate(()=>calls.length),0);
  await page.locator("#ba-qris-cancel").click();
  assert.equal(await page.evaluate(()=>calls.length),0);
  await page.locator("#export").click();
  await page.keyboard.press("Escape");
  assert.equal(await page.evaluate(()=>calls.length),0);
  assert(!(await page.locator("#ba-export-qris").isVisible()));
  await page.locator("#export").click();
  await page.locator("#ba-qris-go").click();
  await page.waitForFunction(()=>document.getElementById("status").textContent.includes("Tersimpan:"));
  const calls=await page.evaluate(()=>window.calls);
  assert.deepEqual(calls.map(c=>c.step),["save","write_zip"]);assert.equal(calls[0].name,gateway?"budakalit_nano_"+board+"_telegram.zip":name);
  const zip=ff.unzipSync(Buffer.from(calls[1].args.zipB64,"base64"));
  assert.equal(!!zip["docs/BN1_TELEGRAM.md"],gateway);assert(zip["BUILD.txt"]);assert(zip[edge?"web/blok_bn1.html":"web/blok_nano.html"]);
  await page.locator("#editor").click();
  await page.waitForFunction(()=>window.calls.length===4);
  const calls2=await page.evaluate(()=>window.calls);
  assert.equal(calls2[3].step,"write_text");assert(calls2[3].args.text.includes("<html"));
  console.log("Chromium + Tauri mock:",board,"QRIS visible, cancel/Esc, ZIP validated, editor native save PASS");
 }
 assert.deepEqual(errors,[]);
 await context.close();

 const web=await b.newContext({acceptDownloads:true});
 await web.addInitScript(()=>{ Object.defineProperty(window,"showSaveFilePicker",{value:undefined,configurable:true}); });
 const p=await web.newPage();
 await p.goto(base+"/edge.html?board=vocore"); await p.locator("#export").click();
 const dl=p.waitForEvent("download");await p.locator("#ba-qris-go").click();
 const download=await dl;const content=ff.unzipSync(fs.readFileSync(await download.path()));
 assert(download.suggestedFilename()==="budakalit_edge_vocore_bn1.zip"&&content["linux/Makefile"]);
 console.log("Chromium real browser fallback download: ZIP file opened and verified PASS");
 await web.close();

 const picker=await b.newContext();
 await picker.addInitScript(()=>{
  window.picked=[];window.showSaveFilePicker=async o=>{picked.push({step:"picker",active:navigator.userActivation.isActive,name:o.suggestedName});return {name:o.suggestedName,createWritable:async()=>({write:async data=>{picked.push({step:"write",data:Array.from(data)})},close:async()=>picked.push({step:"close"})})}};
 });
 const pp=await picker.newPage();await pp.goto(base+"/nano.html?board=uno");await pp.locator("#export").click();
 assert.equal(await pp.evaluate(()=>picked.length),0);
 await pp.locator("#ba-qris-go").click();await pp.waitForFunction(()=>picked.length===3);
 const picked=await pp.evaluate(()=>window.picked);assert(picked[0].active);assert(ff.unzipSync(Uint8Array.from(picked[1].data))["BUILD.txt"]);
 console.log("Chromium picker mock: user activation preserved & bytes checked PASS");
 await picker.close();
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exit(1)});

