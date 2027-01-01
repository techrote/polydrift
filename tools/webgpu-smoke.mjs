import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const root=path.resolve(process.argv[2] || process.cwd());
const out=path.dirname(root);
const server=http.createServer(async(req,res)=>{
 try {
  const n=new URL(req.url,'http://localhost').pathname;
  const f=path.resolve(root,'./'+(n==='/'?'index.html':decodeURIComponent(n)));
  if(!f.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  const ext=path.extname(f);
  res.writeHead(200,{'Content-Type':{'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.json':'application/json','.webmanifest':'application/manifest+json'}[ext]||'application/octet-stream'});
  res.end(await fs.readFile(f));
 }catch{res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const args=['--enable-unsafe-webgpu','--disable-background-networking','--no-first-run'];
if(process.env.SOFTWARE==='1')args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader');
const browser=await chromium.launch({headless:true,args,executablePath:process.env.CHROME_BIN || 'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try {
 const page=await browser.newPage({viewport:{width:1024,height:640}});
 const err=[];
 page.on('pageerror',e=>{err.push(e.message);console.log('PAGE:',e.message);});
 page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.type(),m.text().slice(0,450));});
 await page.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:')?route.continue():route.abort());
 await page.goto('http://127.0.0.1:'+server.address().port+'/?drift-test=1',{timeout:45000});
 await page.waitForFunction(()=>globalThis.__polydrift||document.querySelector('#gpuStatus')?.textContent.startsWith('WebGL fallback'),{timeout:35000});
 console.log('GPU:',await page.locator('#gpuStatus').textContent());
 const initial=await page.evaluate(()=>({frames:window.__polydrift?.renderer.rt.frames,engine:(()=>{const g=window.__polydrift?.renderer.rt.adapterInfo;return g?{vendor:g.vendor,architecture:g.architecture,device:g.device,description:g.description}:null})(),graph:window.__polydrift?.renderer.rt.graph?.metrics()}));
 console.log('initial',JSON.stringify(initial).slice(0,4500));
 await page.screenshot({path:path.join(out,'menu.png')});
 assert.ok(initial.frames!==undefined,'WebGPU must be active');
 await page.locator('#start').click();
 await page.waitForTimeout(1150);
 const tick=()=>page.evaluate(()=>window.__polydrift.game.state.elapsed);
 const until=async n=>page.waitForFunction(n=>window.__polydrift.game.state.elapsed>=n,n,{polling:'raf',timeout:15000});
 await page.keyboard.down('ArrowUp');
 let base=await tick();await until(base+130);
 await page.keyboard.down('ArrowRight');await page.keyboard.down('Space');
 base=await tick();await until(base+19);
 await page.keyboard.up('Space');await page.keyboard.up('ArrowRight');
 await page.screenshot({path:path.join(out,'drive.png')});
 const running=await page.evaluate(()=>{
  const {game,renderer,player}=window.__polydrift;const c=player(game.state), gpu=renderer.rt;
  return {elapsed:game.state.elapsed,distance:c.s,speed:c.speed,charge:c.driftCharge,renderFrames:gpu.frames,score:game.state.drift,warnings:[...gpu.warnings],passes:gpu.graph.metrics().passes};
 });
 console.log('running',JSON.stringify(running));
 assert.ok(running.renderFrames>12&&running.distance>10&&running.charge>0);
 assert.equal(err.length,0);
 assert.equal(running.warnings.length,0);
 await page.keyboard.down('ArrowLeft');base=await tick();await until(base+16);await page.keyboard.up('ArrowLeft');
 base=await tick();await until(base+35);await page.keyboard.up('ArrowUp');
 const bank=await page.evaluate(()=>window.__polydrift.game.state.drift.banked);
 console.log('banked keyboard chain:',bank);assert.ok(bank>0,'keyboard drift must bank after a clean catch');
 await page.keyboard.press('x');
 await page.waitForFunction(()=>window.__polydrift.player(window.__polydrift.game.state).jet>0);
 await page.screenshot({path:path.join(out,'jet.png')});
 await page.evaluate(async()=>{const {game,renderer}=window.__polydrift;game.paused=true;game.state.alpha=0;await renderer.rt.device.queue.onSubmittedWorkDone();renderer.draw(game.state);await renderer.rt.device.queue.onSubmittedWorkDone();});
 await page.screenshot({path:path.join(out,'effect-on.png')});
 await page.keyboard.press('f');await page.keyboard.press('v');
 await page.evaluate(async()=>{const {game,renderer}=window.__polydrift;await renderer.rt.device.queue.onSubmittedWorkDone();renderer.draw(game.state);await renderer.rt.device.queue.onSubmittedWorkDone();});
 await page.screenshot({path:path.join(out,'effect-off.png')});
 const toggles=await page.evaluate(()=>({cloud:window.__polydrift.renderer.rt.atmosphereEnabled,waves:window.__polydrift.renderer.rt.waves}));
 assert.deepEqual(toggles,{cloud:false,waves:false});
 const alt=await browser.newPage({viewport:{width:820,height:550}});
 await alt.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:')?route.continue():route.abort());
 await alt.goto('http://127.0.0.1:'+server.address().port+'/?drift-test=1&gpu=off');
 await alt.waitForFunction(()=>globalThis.__polydrift);
 assert.match(await alt.locator('#gpuStatus').textContent(),/WebGL fallback/);
 await alt.locator('#start').click();
 assert.ok(await alt.evaluate(()=>!!window.__polydrift.game.state.drift));
} finally {await browser.close();server.close();}
