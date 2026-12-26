import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const root=path.resolve(process.argv[2] || process.cwd());
const out=process.env.POLY_OUT || path.dirname(root);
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
 const page=await browser.newPage({viewport:{width:1024,height:650}});
 const err=[];
 page.on('pageerror',e=>err.push(e.message));
 await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:')?r.continue():r.abort());
 const url='http://127.0.0.1:'+server.address().port+'/?drift-test=1';
 const ready=async()=>{await page.goto(url);await page.waitForFunction(()=>window.__polydrift);};
 for(const [key,venue,basin,mode] of [
  ['monaco','auto',false,'drift'],['spa','auto',false,'drift'],['monza','auto',false,'drift'],
  ['pass','classic',false,'drift'],['spa','basin',true,'drift'],['monaco','auto',false,'qual']]){
  await ready();
  await page.locator('[data-route="'+key+'"]').click();
  await page.locator('#driftVenue').selectOption(venue);
  if(mode==='qual'){
   await page.locator('[data-mode="qual"]').click();
   assert.equal(await page.locator('#driftVenue').isVisible(),false);
  }
  await page.locator('#start').click();
  const before=await page.evaluate(()=>__polydrift.renderer.rt.frames);
  await page.waitForFunction(n=>__polydrift.renderer.rt.frames>n+5,before);
  const state=await page.evaluate(()=>{
   const {game,player,renderer}=__polydrift,s=game.state;
   return {route:s.route.key,scale:s.route.basinScale||0,drift:!!s.drift,nodeCount:s.route.nodes.length,
    tunnel:s.route.nodes.some(n=>n.tunnel>0),world:renderer.worldOf,gpu:[...renderer.rt.warnings],
    webgpu:!!renderer.rt.adapterInfo};
  });
  assert.equal(state.webgpu,true);
  assert.deepEqual(err,[]);assert.deepEqual(state.gpu,[]);
  assert.equal(state.route,key);assert.equal(state.drift,mode==='drift');assert.equal(!!state.scale,basin);
  assert.equal(state.world,key+(basin?'/ice-basin':''));
  if(key==='monaco')assert.equal(state.tunnel,true);
  if(mode==='drift'&&!basin){
   await page.keyboard.down('ArrowUp');
   await page.waitForFunction(()=>__polydrift.player(__polydrift.game.state).speed>=17);
   await page.keyboard.press('x');
   await page.waitForFunction(()=>__polydrift.player(__polydrift.game.state).jet>0);
   await page.keyboard.up('ArrowUp');
  }
  await page.screenshot({path:path.join(out,'classic-'+key+'-'+mode+'-'+venue+'.png')});
  console.log(JSON.stringify(state));
 }
} finally {await browser.close();server.close();}
