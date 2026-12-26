import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const listen = server => new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));
const portPicker = http.createServer();
process.env.CHROME_PORT = await listen(portPicker);
await new Promise(resolve => portPicker.close(resolve));
const {launch, open, sleep} = await import('./browser.js');
const server = http.createServer(async (req, res) => {
  try {
    const name = new URL(req.url, 'http://127.0.0.1').pathname.slice(1) || 'index.html';
    const file = path.resolve(root, name);
    if (path.relative(root, file).startsWith('..')) return res.writeHead(403).end();
    const type = {'.js':'application/javascript','.css':'text/css','.html':'text/html','.png':'image/png'}[path.extname(file)];
    if (type) res.setHeader('Content-Type', type);
    res.end(await fs.readFile(file));
  } catch { res.writeHead(404).end(); }
});
let browser, page;
try {
  const port = await listen(server);
  browser = await launch({width:390, height:740});
  page = await open('about:blank', {width:390, height:740});
  await page.send('Page.enable');
  await page.send('Network.enable');
  await page.send('Network.setBlockedURLs', {urls:['https://*']});
  const wait = async expr => {
    for (let i=0; i<160; i++) {
      if (await page.evaluate(expr)) return;
      await sleep(50);
    }
    throw new Error(expr + ' unavailable ' + JSON.stringify(page.logs.slice(-8)));
  };
  const url='http://127.0.0.1:'+port+'/?gpu=off&drift-test=1';
  await page.send('Page.navigate', {url});
  await wait('!!globalThis.__polydrift');
  await page.evaluate(`(async () => {
    const {Sound} = await import('/src/audio.js');
    Sound.prototype.wake = Sound.prototype.start = Sound.prototype.stop = () => {};
  })()`);


  const frame=()=>page.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))");
  const setPad=async (buttons=[],index=1,id='test-pad')=>{
    await page.evaluate('globalThis.padConfig='+JSON.stringify({buttons,index,id})+';true');
    await frame();
  };
  const tap=async (button,other=[])=>{await setPad([...other,button]);await setPad(other);};
  const snapshot=()=>page.evaluate("(()=>{const {game,player}=__polydrift;const s=game.state;return {mode:s.drift?.handling??null,changes:s.drift?.modeChanges.map(x=>x.to)??[],paused:game.paused,boost:player(s).ice?.boost??0,heldBrake:s.drift?.holdHandbrake??null}})()");
  const run=(mode,{equip=false,lab=false}={})=>page.evaluate("document.querySelector('[data-route=monza]').click();"+
    "document.querySelector('[data-mode="+mode+"]').click();"+
    "document.getElementById('driftVenue').value='"+(lab?"basin":"classic")+"';"+
    "document.getElementById('roadModeStart').value='ice';"+
    "document.getElementById('driftPractice').checked="+equip+";"+
    "document.getElementById('basinX').checked="+lab+";"+
    "document.querySelector('#start').click();");
  const quit=async()=>{await setPad([9]);await setPad([]);await page.evaluate("document.querySelector('#quit').click()");};
  await page.evaluate("globalThis.padConfig=null;Object.defineProperty(navigator,'getGamepads',{value:()=>{const c=padConfig,a=[];if(c)a[c.index]={id:c.id,index:c.index,mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},(_,i)=>({pressed:c.buttons.includes(i),value:c.buttons.includes(i)?1:0}))};return a;}});true");
  await setPad([7]);
  await run('drift');
  await wait('__polydrift.game.state.lights<=0&&__polydrift.player(__polydrift.game.state).speed>18');
  await setPad([5,7]);
  await wait('__polydrift.player(__polydrift.game.state).ice.boost>0');
  await setPad([4,5,7]);
  const inBoost=await snapshot();
  assert.equal(inBoost.mode,'grip','LB must switch the moving car Ice to Grip');
  assert.ok(inBoost.boost>0,'Switch must not release the held jet');
  for(let i=0;i<4;i++)await frame();
  assert.deepEqual((await snapshot()).changes,['grip']);
  await setPad([7]);await tap(2,[7]);
  assert.equal((await snapshot()).mode,'ice','X cycles backwards');
  await tap(2,[7]);assert.equal((await snapshot()).mode,'slide');
  await tap(4,[7]);assert.equal((await snapshot()).mode,'ice');
  await setPad([2,4,7]);assert.equal((await snapshot()).mode,'ice');
  await setPad([]);
  await page.evaluate("globalThis.padConfig=null;true");await frame();
  await setPad([4],0,'replacement-pad');
  assert.equal((await snapshot()).mode,'ice','First observation of held LB must not change mode');
  await setPad([],1);await setPad([9]);await setPad([]);
  assert.ok((await snapshot()).paused);
  await tap(4);
  assert.equal((await snapshot()).mode,'ice','Paused cycle must not queue a mode change');
  await page.evaluate("document.querySelector('#quit').click()");
  await run('rc',{equip:true});await frame();await tap(4);
  assert.equal((await snapshot()).mode,'drift','RC includes equipped Drift slot');
  await tap(4);assert.equal((await snapshot()).mode,'grip');
  const rc=await snapshot();
  await quit();await run('drift',{lab:true});await frame();
  assert.equal((await snapshot()).mode,'x');
  await tap(3);assert.equal((await snapshot()).mode,'slide');
  await tap(3);assert.equal((await snapshot()).mode,'x');
  await quit();await run('gp');await frame();
  await tap(4);await tap(2);
  assert.equal((await snapshot()).mode,null);
  assert.equal((await snapshot()).paused,false);
  assert.deepEqual(page.logs.filter(l=>l.level==='error'&&!/Failed to load resource/.test(l.text)),[]);
  console.log(JSON.stringify({inBoost,rc,bothButtonsIgnored:true,heldReconnectIgnored:true,pauseGuard:true,labYUnchanged:true,gpUnchanged:true}));
} finally {
  if (page) await page.close().catch(() => {});
  browser?.kill();
  server.close();
}
