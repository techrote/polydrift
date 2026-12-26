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
  browser = await launch({width:1024, height:670});
  page = await open('about:blank', {width:1024, height:670});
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
  // Test the actual game entry points without synthesizing or playing audio.
  await page.evaluate(`(async () => {
    const {Sound} = await import('/src/audio.js');
    const log = window.__audioRoutes = [];
    Sound.prototype.wake = function () { return null; };
    Sound.prototype.start = function () { if (this.on) log.push('start'); };
    Sound.prototype.stop = function () { log.push('stop'); };
    document.querySelector('#start').click();
  })()`);
  const read=()=>page.evaluate("({audio:__audioRoutes.slice(),paused:__polydrift.game.paused,tick:__polydrift.game.state.tick,focus:document.activeElement.id,shown:!document.querySelector('#pause').classList.contains('hidden')})");
  const tapEsc=async()=>{
    await page.key('keyDown','Escape',27,'Escape');
    await page.key('keyUp','Escape',27,'Escape');
  };
  assert.deepEqual((await read()).audio,['start']);
  await tapEsc();
  const first=await read();
  assert.ok(first.paused&&first.shown);
  assert.deepEqual(first.audio,['start','stop']);
  await sleep(100);
  assert.equal((await read()).tick,first.tick);
  await page.evaluate("document.querySelector('#resume').focus();document.querySelector('#resume').click()");
  await wait('__polydrift.game.state.tick>'+first.tick);
  const button=await read();
  assert.ok(!button.paused&&!button.shown);
  // Assert this first on the old version: it did resume ticks but left the engine stopped.
  assert.deepEqual(button.audio,['start','stop','start'],'Resume button must restart engine audio');
  assert.equal(button.focus,'screen','Resume returns focus to the driving canvas');
  await page.evaluate("document.querySelector('#btnPause').click()");
  const second=await read();
  assert.ok(second.paused&&second.shown);
  assert.deepEqual(second.audio,['start','stop','start','stop']);
  await tapEsc();
  await wait('__polydrift.game.state.tick>'+second.tick);
  const keyboard=await read();
  assert.ok(!keyboard.paused&&!keyboard.shown);
  assert.deepEqual(keyboard.audio,['start','stop','start','stop','start']);
  assert.equal(keyboard.focus,'screen');
  assert.deepEqual(page.logs.filter(x=>x.level==='error'&&!/Failed to load resource/.test(x.text)),[]);
  console.log('Resume button and Escape both resume ticks, focus and engine audio lifecycle.');
} finally {
  await page?.close().catch(()=>{});
  browser?.kill();
  server.close();
}
