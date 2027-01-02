import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {existsSync} from 'node:fs';
import {mkdtemp,readFile,writeFile} from 'node:fs/promises';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';

const chrome=process.env.CHROME_BIN||['/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium','/usr/bin/chromium-browser'].find(existsSync);
assert.ok(chrome,'Chrome/Chromium is required for browser acceptance');
const profile=await mkdtemp(join(tmpdir(),'polydrift-bank-chrome-'));
let browser,ws,serial=0;
const pending=new Map(),exceptions=[],consoleErrors=[];
function launch(command,args){return spawn(command,args,{stdio:['ignore','pipe','pipe']});}
async function eventually(fn,label,timeout=20000){
 const start=Date.now();let lastError;
 while(Date.now()-start<timeout){
  try{const value=await fn();if(value)return value;}catch(e){lastError=e;}
  await sleep(85);
 }
 throw new Error('Timed out: '+label+(lastError?' ('+lastError.message+')':''));
}
function call(method,params={}){
 return new Promise((resolve,reject)=>{
  const id=++serial;
  pending.set(id,{resolve,reject});
  ws.send(JSON.stringify({id,method,params}));
  setTimeout(()=>{if(pending.has(id)){pending.delete(id);reject(new Error('CDP timeout: '+method));}},15000).unref();
 });
}
async function evaluate(expression){
 const message=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
 if(message.exceptionDetails)throw new Error('Page evaluation error: '+JSON.stringify(message.exceptionDetails));
 return message.result?.value;
}
async function dispatch(type,x,y,button='none',buttons=0){
 return call('Input.dispatchMouseEvent',{type,x,y,button,buttons,clickCount:type==='mouseMoved'?0:1});
}
async function begin(x,y){
 await dispatch('mouseMoved',x,y);
 await dispatch('mousePressed',x,y,'left',1);
}
async function move(x,y){await dispatch('mouseMoved',x,y,'left',1);}
async function end(x,y){await dispatch('mouseReleased',x,y,'left',0);}
async function state(){return evaluate('({target:document.querySelector("#target").textContent,status:document.querySelector("#status").textContent})');}
function required(value,description){assert.ok(value,description);console.log('PASS '+description);}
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
try{
 browser=launch(chrome,['--headless=new','--window-size=800,600','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--mute-audio','--disable-extensions','--disable-background-networking','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank']);
 const portFile=join(profile,'DevToolsActivePort');
 const port=Number((await eventually(async()=>existsSync(portFile)?(await readFile(portFile,'utf8')).split('\n')[0]:null,'DevTools port')).trim());
 const pages=await eventually(async()=>{const r=await fetch('http://127.0.0.1:'+port+'/json/list');return r.ok?await r.json():null;},'target');
 ws=new WebSocket(pages.find(x=>x.type==='page').webSocketDebuggerUrl);await once(ws,'open');
 ws.addEventListener('message',event=>{
  const m=JSON.parse(event.data);
  if(m.method==='Runtime.exceptionThrown')exceptions.push(m.params.exceptionDetails.text);
  if(m.method==='Fetch.requestPaused')call(m.params.request.url.startsWith(origin+'/')?'Fetch.continueRequest':'Fetch.failRequest',m.params.request.url.startsWith(origin+'/')?{requestId:m.params.requestId}:{requestId:m.params.requestId,errorReason:'BlockedByClient'}).catch(()=>{});
  if(m.id&&pending.has(m.id)){const h=pending.get(m.id);pending.delete(m.id);m.error?h.reject(new Error(JSON.stringify(m.error))):h.resolve(m.result||{});}
 });
 await call('Page.enable');await call('Runtime.enable');await call('Fetch.enable',{patterns:[{urlPattern:'*'}]});
 await call('Page.navigate',{url:origin+'/?gpu=off&drift-test=1'});
 await eventually(()=>evaluate('!!globalThis.__polydrift'),'actual game ready',30000);
 const renderer=await evaluate("(()=>{const gl=document.createElement('canvas').getContext('webgl2');const e=gl?.getExtension('WEBGL_debug_renderer_info');return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):null;})()");
 assert.match(renderer,/swiftshader/i);
 await evaluate(`(async()=>{
   const {worldOf}=await import('/src/game/state.js');
   const {wrapAngle}=await import('/src/game/ice-kart.js');
   const {RELAY,relayLineOffset,foundryLead}=await import('/src/game/basin-relay.js');
   const {basinBank}=await import('/src/game/basin-bank.js');
   const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
   globalThis.bankProof={max:0,ticks:0,last:-1};
   Object.defineProperty(navigator,'getGamepads',{value:()=>{
     const {game,player}=__polydrift,s=game.state;
     if(!s?.basinRelay||!game.playing)return [];
     const c=player(s),v=c.speed,now=worldOf(s.route,c.s,c.x),look=c.s+Math.max(22,v*.63);
     const bank=basinBank(s.route,c.s,c.x);
     if(s.tick!==bankProof.last){bankProof.last=s.tick;bankProof.max=Math.max(bankProof.max,bank.height);if(bank.deck>.1)bankProof.ticks++;}
     let bias=relayLineOffset(RELAY.gates[2].lanes[0],look);
     if(c.s<6810)bias=foundryLead(look,-1);
     if(c.s>=7370&&c.s<7720)bias=-5*Math.min(1,Math.max(0,(7720-c.s)/105));
     if(c.s>=7550&&c.s<7920)bias=-19*ease((look-7550)/140)*ease((7920-look)/115);
     const aim=worldOf(s.route,look,bias),heading=Math.atan2(aim.x-now.x,aim.z-now.z);
     const steer=.75*wrapAngle(heading-(c.ice&&v>1?Math.atan2(c.ice.vx,c.ice.vz):now.a))+.25*wrapAngle(heading-(c.ice?.heading??now.a))-.1*(c.ice?.omega??0);
     const bend=Math.abs(wrapAngle(worldOf(s.route,c.s+v*1.14+25,0).a-now.a));
     const raw=(bend<.27?122:bend<.55?104:bend<.8?89:66)*.85;
     const target=c.s>=7650?60:c.s>=6430&&c.s<6720?Math.min(raw,79):raw;
     const jet=c.s<RELAY.spawn+195;
     return [{id:'bank-proof',index:0,connected:true,mapping:'standard',axes:[Math.abs(steer)>.048?Math.sign(steer):0,0,0,0],
       buttons:Array.from({length:17},(_,i)=>({pressed:i===6?v>target+3:i===7?v<target:i===5&&jet,value:0}))}];
   }});
   localStorage.setItem('polydrift.rocket-basin.best.pass','7654321');
   document.querySelector('[data-menu-page=challenges]').click();
   const choice=document.querySelector('#basinRelayTerrain');choice.value='foundry';choice.dispatchEvent(new Event('change',{bubbles:true}));
   document.querySelector('#basinRelay').click();
 })()`);
 const start=await eventually(()=>evaluate("(()=>{const s=__polydrift.game.state,c=__polydrift.player(s);return s.basinRelay&&s.lights<60?{s:c.s,speed:c.speed,bank:s.route.basinFoundryBank,variant:s.basinRelay.variant}:null})()"),'true grid',30000);
 assert.deepEqual(start,{s:6160,speed:0,bank:true,variant:'foundry'});
 const atBank=await eventually(()=>evaluate("(()=>{const s=__polydrift.game.state,c=__polydrift.player(s);return c.s>7720&&c.s<7810?{s:c.s,x:c.x,hud:document.querySelector('#driftHud').textContent,max:bankProof.max}:null})()"),'actual raised bank',150000);
 assert.match(atBank.hud,/CYAN BANK \/ COAST AND MERGE/);assert.ok(atBank.max>1);
 const shot=await call('Page.captureScreenshot',{format:'png'});await writeFile('bank-browser.png',Buffer.from(shot.data,'base64'));
 const result=await eventually(()=>evaluate("(()=>{const s=__polydrift.game.state,c=__polydrift.player(s);return s.basinRelay.result&&!__polydrift.game.playing?{result:s.basinRelay.result,finish:c.s,bank:bankProof,rank:localStorage.getItem('polydrift.rocket-basin.best.pass'),title:document.querySelector('#overTitle').textContent}:null})()"),'ordinary finish',150000);
 assert.equal(result.result.runout,'SERVICE GANTRY');assert.equal(result.result.walls,0);assert.equal(result.result.misses,0);assert.ok(result.bank.max>1&&result.bank.ticks>20);assert.equal(result.rank,'7654321');assert.deepEqual(exceptions,[]);
 console.log('BROWSER BANK',JSON.stringify({renderer,start,atBank,result}));console.log('PASS actual native software-WebGL bank ride, cue, and unchanged rank');
}finally{try{await call('Browser.close');}catch{}ws?.close();browser?.kill();server.close();}
