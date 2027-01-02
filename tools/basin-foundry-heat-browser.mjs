import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.POLYDRIFT_PLAYWRIGHT||'playwright-core');
const root=fileURLToPath(new URL('../',import.meta.url));
const server=http.createServer(async(req,res)=>{
 try{
  const name=new URL(req.url,'http://127.0.0.1').pathname.slice(1)||'index.html';
  const file=path.resolve(root,name);
  if(path.relative(root,file).startsWith('..'))return res.writeHead(403).end();
  const mime={'.js':'application/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.json':'application/json','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
  res.end(await fs.readFile(file));
 }catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME||undefined,headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio','--disable-extensions','--disable-background-networking']});
 const context=await browser.newContext({viewport:{width:800,height:600},serviceWorkers:'block'});
 await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
 const page=await context.newPage(), errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(origin+'/?gpu=off&drift-test=1');
 await page.waitForFunction(()=>!!globalThis.__polydrift);
 const renderer=await page.evaluate(()=>{const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2');const ext=gl?.getExtension('WEBGL_debug_renderer_info');return {webgl2:Boolean(gl),renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null};});
 assert.ok(renderer.webgl2&&/swiftshader/i.test(renderer.renderer||''),JSON.stringify(renderer));
 await page.evaluate(async()=>{
  const {worldOf}=await import('/src/game/state.js');
  const {wrapAngle}=await import('/src/game/ice-kart.js');
  const {RELAY,relayLineOffset,foundryLead}=await import('/src/game/basin-relay.js');
  Object.defineProperty(navigator,'getGamepads',{value:()=>{
   const {game,player}=__polydrift,s=game.state;
   if(!s?.basinRelay||!game.playing)return [];
   const c=player(s),v=c.speed,now=worldOf(s.route,c.s,c.x),look=c.s+Math.max(22,v*.63);
   const {line,boost}=globalThis.heatTrial;
   let bias=relayLineOffset(RELAY.gates[2].lanes[line],look);
   if(c.s<6810)bias=foundryLead(look,line===1?1:-1);
   if(c.s>=7370&&c.s<7720)bias=(line===1?13:-5)*Math.min(1,Math.max(0,(7720-c.s)/105));
   const aim=worldOf(s.route,look,bias),heading=Math.atan2(aim.x-now.x,aim.z-now.z);
   const steer=.75*wrapAngle(heading-(c.ice&&v>1?Math.atan2(c.ice.vx,c.ice.vz):now.a))+.25*wrapAngle(heading-(c.ice?.heading??now.a))-.1*(c.ice?.omega??0);
   const bend=Math.abs(wrapAngle(worldOf(s.route,c.s+v*1.14+25,0).a-now.a));
   const raw=(bend<.27?122:bend<.55?104:bend<.8?89:66)*.85;
   const target=c.s>=(line===0?7650:RELAY.brakeCue)?60:c.s>=6430&&c.s<6720?Math.min(raw,79):raw;
   const jet=c.s<RELAY.spawn+195||(boost&&c.s>=RELAY.jetCue&&c.s<RELAY.jetCue+32);
   return [{id:'heat-relay-proof',index:0,connected:true,mapping:'standard',axes:[Math.abs(steer)>.048?Math.sign(steer):0,0,0,0],
    buttons:Array.from({length:17},(_,i)=>({pressed:i===6?v>target+3:i===7?v<target:i===5&&jet,value:0}))}];
  }});
  localStorage.setItem('polydrift.rocket-basin.best.pass','7654321');
 });
 await page.locator('[data-menu-page=challenges]').click();
 await page.locator('#basinRelayTerrain').selectOption('foundry');
 assert.match(await page.locator('#basinRelayBrief').textContent(),/HEAT RELAY: collect 12%, spend 8%/);
 const rows=[];
 for(const [line,boost] of [[0,true],[0,false],[1,true]]){
  await page.evaluate(({line,boost})=>{globalThis.heatTrial={line,boost};},{line,boost});
  if(rows.length)await page.locator('#retryResult').click();else await page.locator('#basinRelay').click();
  await page.waitForFunction(()=>__polydrift.game.state?.basinRelay&&__polydrift.game.state.lights<60,{},{timeout:30000});
  const start=await page.evaluate(()=>{const s=__polydrift.game.state,c=__polydrift.player(s);return {s:c.s,speed:c.speed,variant:s.basinRelay.variant,collect:s.basinRelay.collectorCharge??0,burn:s.basinRelay.heatBurn??0};});
  assert.deepEqual(start,{s:6160,speed:0,variant:'foundry',collect:0,burn:0});
  if(line===1)await page.evaluate(()=>{const h=setInterval(()=>{const s=__polydrift.game.state;if(__polydrift.player(s).s>=6810){clearInterval(h);document.querySelector('[data-road-mode=grip]').click();}},8);});
  await page.waitForFunction(()=>__polydrift.player(__polydrift.game.state).s>=7500,{},{timeout:150000});
  const hud=await page.locator('#driftHud').textContent();
  assert.match(hud,/HEAT [0-9]+\/12% TAKEN, [0-9]+\/8% USED/);
  await page.waitForFunction(()=>__polydrift.game.state.basinRelay.result&&!__polydrift.game.playing,{},{timeout:150000});
  const result=await page.evaluate(()=>{const s=__polydrift.game.state;return {result:s.basinRelay.result,finish:__polydrift.player(s).s,modeChanges:s.drift.modeChanges,title:document.querySelector('#overTitle').textContent,text:document.querySelector('#overText').textContent};});
  assert.equal(result.result.runout,'SERVICE GANTRY');
  assert.equal(result.result.misses,0);assert.equal(result.result.walls,0);
  assert.equal(result.result.heatRelay.complete,line===0&&boost);
  assert.ok(line===0?result.result.heatRelay.collected>=.12:result.result.heatRelay.collected===0);
  assert.ok(boost?result.result.heatRelay.burned>=.08:result.result.heatRelay.burned===0);
  assert.match(result.text,line===0&&boost?/Heat Relay: COMPLETE/:/Heat Relay: NOT COMPLETE/);
  assert.equal(result.title,'CLEAN FOUNDRY CIRCUIT');
  assert.equal(result.modeChanges.length,line);
  rows.push({line,boost,...result,hud});
  console.log('BROWSER RUN',JSON.stringify(rows.at(-1)));
 }
 assert.equal(await page.evaluate(()=>localStorage.getItem('polydrift.rocket-basin.best.pass')),'7654321');
 assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('polydrift.rocket-basin.best.'))),['polydrift.rocket-basin.best.pass']);
 assert.deepEqual(errors,[]);
 console.log('SOFTWARE WEBGL2',JSON.stringify(renderer),'PASS actual UI standing grid/kart/retry and Heat Relay results');
}finally{await browser?.close();server.close();}
