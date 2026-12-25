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

  const tap=async (key,code,n)=>{
    await page.key('keyDown',code,n,key);
    await page.key('keyUp',code,n,key);
  };
  const run=mode=>page.evaluate("document.querySelector('[data-route=monza]').click();"+
    "document.querySelector('[data-mode="+mode+"]').click();"+
    "document.getElementById('driftVenue').value='classic';"+
    "document.getElementById('roadModeStart').value='ice';document.querySelector('#start').click();");
  const end=async ()=>{
    await page.evaluate('__polydrift.game.state.lights=0;__polydrift.game.state.clock=0');
    await wait("!document.querySelector('#gameover').classList.contains('hidden')");
  };
  const recap=()=>page.evaluate("(() => {const p=document.querySelector('#handlingReview');if(!p)return null;return {hidden:p.hidden, open:p.open, text:p.textContent, items:[...p.querySelectorAll('li')].map(x=>x.textContent)};})()");
  const changes=()=>page.evaluate('__polydrift.game.state.drift.modeChanges');
  await run('drift');
  await tap('1','Digit1',49); // Accepted switch on the grid.
  await page.evaluate('__polydrift.game.state.lights=0');
  await page.key('keyDown','KeyW',87,'w');
  await wait('__polydrift.player(__polydrift.game.state).s>4');
  await tap('2','Digit2',50);
  await page.key('keyUp','KeyW',87,'w');
  const trace=await changes();
  assert.deepEqual(trace.map(c=>c.to),['grip','slide']);
  await end();
  const d=await recap();
  assert.ok(d&&!d.hidden,'Drift result should show its handling review');
  assert.equal(trace[0].atGrid,true);
  assert.ok(trace[1].distance>0);
  assert.ok(d.text.includes('Started in Ice')&&d.text.includes('2 switches'));
  assert.deepEqual(d.items,['Grid: Ice to Grip',trace[1].distance+' m: Grip to Slide']);
  assert.equal(d.open,false);
  await page.evaluate("document.querySelector('#handlingReview summary').click()");
  assert.equal((await recap()).open,true);
  assert.match(await page.evaluate("document.querySelector('#overText').textContent"),/mixed-handling personal best/);
  await page.evaluate("document.querySelector('#retryResult').click()");
  assert.deepEqual(await changes(),[]);
  await end();
  const retry=await recap();
  assert.ok(!retry.open&&!retry.items.length&&retry.text.includes('No switches'));
  await page.evaluate("document.querySelector('#overBack').click()");
  await run('rc');
  for(const n of [2,1,2,1,2,1,1])await tap(String(n),'Digit'+n,48+n);
  assert.equal((await changes()).length,6,'Re-selecting the active slot is not a switch');
  await end();
  const long=await recap();
  assert.match(long.text,/6 switches/);
  assert.match(long.text,/Last 4 switches/);
  assert.deepEqual(long.items,['Grid: Grip to Slide','Grid: Slide to Grip','Grid: Grip to Slide','Grid: Slide to Grip']);
  assert.match(await page.evaluate("document.querySelector('#overText').textContent"),/no completed lap/i);
  await page.evaluate("document.querySelector('#overBack').click()");
  await run('gp');await end();
  assert.equal((await recap()).hidden,true);
  assert.deepEqual(page.logs.filter(x=>x.level==='error'&&!/Failed to load resource/.test(x.text)),[]);
  console.log('Handling review: actual keys on grid and while driving, result, retry, RC and hidden ranked recap pass.');
} finally {
  await page?.close().catch(()=>{});
  browser?.kill();
  server.close();
}
