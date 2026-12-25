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
  const show = () => page.evaluate(`(async () => {
    const {Sound}=await import('/src/audio.js');
    Sound.prototype.wake=Sound.prototype.start=()=>{};
    document.querySelector('[data-mode="rc"]').click();
    document.querySelector('#start').click();
    document.querySelector('#btnPause').click();
    document.querySelector('#rcPause').click();
    return document.querySelector('#rcDialog').open;
  })()`);
  const click = id => page.evaluate(`document.getElementById(${JSON.stringify(id)})?.click()`);
  const importTune = async value => {
    await page.evaluate(`document.querySelector('#rcPreset').value=${JSON.stringify(value)}`);
    await click('rcImport');
  };
  const state = () => page.evaluate(`(() => {
    const {state,paused}=__polydrift.game;
    return {
      fields:[state.rc.bodyScale,state.rc.driveLow,state.rc.cameraFov],
      inputs:['bodyScale','driveLow','cameraFov'].map(k=>+document.querySelector('#rc-'+k).value),
      tick:state.tick,paused,
      previous:!!document.querySelector('#rcPrevious'),
      disabled:document.querySelector('#rcPrevious')?.disabled,
      status:document.querySelector('#rcStatus').textContent,
    };
  })()`);
  const fields = async expected => {
    const now=await state();
    assert.deepEqual(now.fields,expected,'Live RC simulation should use the exact tune');
    assert.deepEqual(now.inputs,expected,'RC form should match the simulation');
  };
  assert.equal(await show(),true);
  const before=await state();
  assert.ok(before.previous,'RC pause settings lack a way to recover an overwritten tune');
  assert.equal(before.disabled,true);
  await fields([0.5,82,45]);
  await importTune('{"bodyScale":0.8,"driveLow":114,"cameraFov":65}');
  await fields([0.8,114,65]);
  assert.equal((await state()).disabled,false);
  await click('rcApply'); // a no-op must not replace the previous tune
  await importTune('{"driveLow":"banana"}');
  assert.match((await state()).status,/Invalid/);
  await click('rcClose');
  await click('rcPause');
  await click('rcPrevious');
  await fields([0.5,82,45]);
  await click('rcPrevious');
  await fields([0.8,114,65]);
  await click('rcReset');
  await fields([0.5,82,45]);
  await click('rcPrevious');
  await fields([0.8,114,65]);
  const after=await state();
  assert.equal(after.paused,true);
  assert.equal(after.tick,before.tick,'Replacing tunes must not restart or advance a paused run');
  await page.send('Page.reload',{ignoreCache:true});
  await wait('!!globalThis.__polydrift');
  assert.equal(await show(),true);
  await fields([0.8,114,65]);
  assert.equal((await state()).disabled,true,'Only the active tune persists, not session history');
  assert.deepEqual(page.logs.filter(x=>x.level==='error'&&!/Failed to load resource/.test(x.text)),[]);
  console.log('RC tune swap: original/imported/reset, invalid JSON, unchanged Apply, close/reopen, live state and reload passed.');
} finally {
  await page?.close().catch(()=>{});
  browser?.kill();
  server.close();
}

