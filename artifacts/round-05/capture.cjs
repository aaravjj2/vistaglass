const {chromium}=require('playwright');
const fs=require('node:fs');
(async()=>{
 const phase=process.env.VG_CAPTURE_PHASE || 'before';
 const dir='artifacts/round-05/'+phase;
 const browser=await chromium.launch({channel:'chrome',args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const report=[];
 for(const [device,viewport] of [['desktop',{width:1440,height:960}],['mobile',{width:390,height:844}]]){
  const page=await browser.newPage({viewport});
  let errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  for(const [name,path] of [['home','/'],['estate','/estate'],['packages','/packages'],['proposal','/proposal'],['tour','/tour'],['model','/model']]){
   errors=[];
   await page.emulateMedia({reducedMotion:'reduce'});
   await page.goto('http://127.0.0.1:5173'+path,{waitUntil:'networkidle'});
   if(name==='model') await page.locator('.model-stage__loader').waitFor({state:'hidden',timeout:25000}).catch(()=>{});
   await page.evaluate(async()=>{await document.fonts.ready; await Promise.allSettled([...document.images].map(i=>{i.loading='eager';return i.decode()}));});
   await page.screenshot({path:dir+'/'+device+'-'+name+'.jpg',quality:87});
   if(name==='home') await page.screenshot({path:dir+'/'+device+'-home-full.jpg',quality:83,fullPage:true});
   report.push({device,name,errors,...await page.evaluate(()=>({width:document.documentElement.scrollWidth,viewport:innerWidth,bytes:performance.getEntriesByType('resource').reduce((n,r)=>n+r.transferSize,0),domContentLoadedMs:Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd),images:[...document.images].filter(i=>i.complete&&!i.naturalWidth).map(i=>i.currentSrc)}))});
  }
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('http://127.0.0.1:5173/?intro=1');
  await page.waitForFunction(()=>document.querySelector('video')?.currentTime > .85);
  await page.screenshot({path:dir+'/'+device+'-opening.jpg',quality:87});
  await page.close();
 }
 fs.writeFileSync(dir+'/browser.json',JSON.stringify(report,null,2)+'\n');
 await browser.close();
})().catch(e=>{console.error(e);process.exitCode=1});
