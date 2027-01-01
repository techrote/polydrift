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
    for (let i=0; i<620; i++) {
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


  const choose=sel=>page.evaluate("document.querySelector("+JSON.stringify(sel)+").click()");
  await choose('[data-route=pass]');
  await choose('[data-mode=drift]');
  assert.equal(await page.evaluate("document.querySelector('#basinXRow').hidden"),false);
  await choose('#basinX');
  await choose('#start');
  await wait("__polydrift.game.playing && __polydrift.game.state.lights===0");
  const mode=()=>page.evaluate("__polydrift.game.state.drift.handling");
  assert.equal(await mode(),'x');
  const key=(type,code,key,v)=>page.send('Input.dispatchKeyEvent',{type,code,key,windowsVirtualKeyCode:v});
  await key('keyDown','KeyW','w',87);await wait("__polydrift.player(__polydrift.game.state).speed>19");await key('keyUp','KeyW','w',87);
  await key('keyDown','Digit2','2',50);await key('keyUp','Digit2','2',50);
  await wait("__polydrift.game.state.drift.handling==='slide'");
  assert.match(await page.evaluate("document.querySelector('#basinXLive').textContent"),/^5 X/);
  await key('keyDown','Digit5','5',53);await key('keyUp','Digit5','5',53);
  await wait("__polydrift.game.state.drift.handling==='x'");
  await page.evaluate(`globalThis.labPad={x:0,y:false,jet:false,gas:true,connected:true};
    Object.defineProperty(navigator,'getGamepads',{value:()=>!labPad.connected?[]:[null,{index:1,id:'lab-pad',mapping:'standard',connected:true,axes:[labPad.x,0,0,0],buttons:Array.from({length:17},(_,i)=>({pressed:i===3?labPad.y:i===5?labPad.jet:i===7?labPad.gas:false,value:0}))}]});`);
  await sleep(130);
  await page.evaluate('labPad.y=true');
  await wait("__polydrift.game.state.drift.handling==='slide'");
  await sleep(180);
  assert.equal(await mode(),'slide','held Y does not oscillate');
  await page.evaluate('labPad.y=false;labPad.jet=true;labPad.x=.45');
  await wait("__polydrift.player(__polydrift.game.state).ice.boost>0");
  await sleep(100);
  const fuel=await page.evaluate('__polydrift.player(__polydrift.game.state).ice.charge');
  await page.evaluate('labPad.y=true');
  await wait("__polydrift.game.state.drift.handling==='x'");
  assert.ok(await page.evaluate('__polydrift.player(__polydrift.game.state).ice.boost>0'));
  assert.ok(await page.evaluate('__polydrift.player(__polydrift.game.state).ice.charge')<=fuel);
  await page.evaluate('labPad.connected=false;labPad.jet=false');await sleep(100);
  await page.evaluate('labPad.connected=true');await sleep(160);
  assert.equal(await mode(),'x','reconnecting with Y held does not switch');
  await page.evaluate('labPad.y=false');await sleep(100);
  await page.evaluate('labPad.y=true');
  await wait("__polydrift.game.state.drift.handling==='slide'");
  // End this smoke fixture, without claiming a completed lap.
  await page.evaluate("__polydrift.game.state.clock=0");
  await wait("!__polydrift.game.playing");
  assert.match(await page.evaluate("document.querySelector('#overText').textContent"),/No record saved/);
  assert.deepEqual(page.logs.filter(log=>log.level==='error'),[]);
  console.log('Basin X: keyboard 2/5, Y edge toggles Slide/X while driving and boosting, held/reconnect guard, unranked result.');
}finally{
 if(page)await page.close().catch(()=>{});
 browser?.kill();server.close();
}
