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
    const {Sound}=await import('/src/audio.js');
    Sound.prototype.wake=Sound.prototype.start=()=>{};
  })()`);
  const check = async (mode, venue, auto) => {
    await page.evaluate(`(() => {
      if (__polydrift.game.playing) document.querySelector('#quit').click();
      document.querySelector('[data-mode="${mode}"]').click();
      document.querySelector('#driftVenue').value='${venue}';
      document.querySelector('#roadModeStart').value='ice';
      document.querySelector('#driftPractice').checked=true;
      document.querySelector('#start').click();
    })()`);
    await wait('!document.querySelector("#driftHud").hidden && /JET/.test(document.querySelector("#driftHud").textContent)');
    const snapshot = () => page.evaluate(`({
      hint:document.querySelector('#driftHud').textContent,
      mode:__polydrift.game.state.drift.handling,
      held:__polydrift.game.state.drift.holdHandbrake,
      fits:(() => { const r=document.querySelector('#driftHud').getBoundingClientRect();
        return r.left>=0 && r.right<=document.documentElement.clientWidth; })()
    })`);
    await wait('__polydrift.game.state.tick > 3');
    const first=await snapshot();
    assert.equal(first.held,auto);
    assert.match(first.hint,auto ? /AUTO HANDBRAKE/ : /HOLD DRIFT IN A TURN/, 'The live HUD must describe the actual handbrake');
    assert.match(first.hint,/STRAIGHTEN TO BANK/);
    assert.equal(first.fits,true,'The drift hint fits the narrow game window');
    if (auto) return;
    await page.evaluate(`document.querySelector('[data-road-mode="drift"]').click()`);
    await wait('__polydrift.game.state.drift.handling==="drift" && /AUTO HANDBRAKE/.test(document.querySelector("#driftHud").textContent)');
    await page.evaluate(`document.querySelector('[data-road-mode="ice"]').click()`);
    await wait('__polydrift.game.state.drift.handling==="ice" && /HOLD DRIFT IN A TURN/.test(document.querySelector("#driftHud").textContent)');
  };
  await check('rc','basin',true);
  await check('drift','classic',true);
  await check('drift','basin',false);
  assert.deepEqual(page.logs.filter(x=>x.level==='error'&&!/Failed to load resource/.test(x.text)),[]);
  console.log('Drift HUD: RC, original circuit, Basin manual, and live Basin Drift/Ice switching passed.');
} finally {
  await page?.close().catch(()=>{});
  browser?.kill();
  server.close();
}

