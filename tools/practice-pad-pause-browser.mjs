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
  const sample=()=>page.evaluate("(()=>{const g=__polydrift.game;return {paused:g.paused,tick:g.state.tick,clock:g.state.clock,visible:!document.querySelector('#pause').classList.contains('hidden')}})()");
  const frame=()=>page.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))");
  const setPad=(held,index=1,mapping='standard',button=9)=>page.evaluate(`globalThis.padSlots=[]; padSlots[${index}]={id:'test-pad',index:${index},connected:true,mapping:${JSON.stringify(mapping)},axes:[0,0],buttons:Array.from({length:17},(_,i)=>({pressed:i===${button}&&${held},value:i===${button}&&${held}?1:0}))};true`);
  await page.evaluate("globalThis.padSlots=[];Object.defineProperty(navigator,'getGamepads',{value:()=>padSlots});true");
  await setPad(false);
  await run('drift');
  await page.evaluate('__polydrift.game.state.lights=0');
  await page.key('keyDown','KeyW',87,'w');
  await wait('__polydrift.player(__polydrift.game.state).s>3');
  await page.key('keyUp','KeyW',87,'w');
  await setPad(true);
  await frame();
  const paused=await sample();
  assert.ok(paused.paused&&paused.visible,'Start should show the pause overlay from the moving Drift session');
  for(let i=0;i<5;i++)await frame();
  assert.deepEqual(await sample(),paused,'Holding Start must not resume or advance the run');
  await setPad(false);
  await frame();
  assert.deepEqual(await sample(),paused,'Releasing Start must not resume');
  await setPad(true);
  await frame();
  assert.equal((await sample()).paused,false);
  await setPad(false);await frame();
  await tap('Escape','Escape',27);
  assert.equal((await sample()).paused,true);
  // A newly discovered controller with Start already held must not resume.
  await page.evaluate('padSlots=[];true');await frame();
  await setPad(true,0);await frame();
  assert.equal((await sample()).paused,true);
  await setPad(false,0);await frame();
  await setPad(true,0);await frame();
  assert.equal((await sample()).paused,false);
  await tap('Escape','Escape',27);
  await page.evaluate("document.querySelector('#quit').click()");
  await run('rc');
  await frame();
  assert.equal((await sample()).paused,false,'A held button at run start must not stop the countdown');
  await setPad(false,0);await frame();
  await setPad(true,0);await frame();
  assert.equal((await sample()).paused,true);
  assert.equal(await page.evaluate("document.querySelector('#pausePadHint').hidden"),false);
  await setPad(false,0);await frame();
  await page.evaluate("const d=document.createElement('dialog');d.id='test-modal';document.body.append(d);d.showModal();true");
  await setPad(true,0);await frame();
  assert.equal((await sample()).paused,true,'Start must not dismiss the pause state behind an open dialog');
  await page.evaluate("document.getElementById('test-modal').close();true");
  await frame();
  assert.equal((await sample()).paused,true,'Closing a dialog must not replay a held Start press');
  await page.evaluate("document.querySelector('#quit').click()");
  await setPad(false,0);await frame();
  await run('rc');
  await tap('Escape','Escape',27);
  await page.evaluate('globalThis.beforeRetry=__polydrift.game.state');
  await setPad(true,0,'standard',8);await frame();
  assert.ok(await page.evaluate('__polydrift.game.state!==beforeRetry&&!__polydrift.game.paused&&__polydrift.game.state.rc'),
    'View / Select restarts the current RC session from pause');
  await page.evaluate('globalThis.beforeRetry=__polydrift.game.state');await frame();
  assert.ok(await page.evaluate('__polydrift.game.state===beforeRetry'),'Held retry does not repeat');
  await page.evaluate('__polydrift.game.state.lights=0;__polydrift.game.state.finished=true');
  await wait("!__polydrift.game.playing&&!document.getElementById('gameover').classList.contains('hidden')");
  assert.equal(await page.evaluate("document.getElementById('resultPadHint').hidden"),false);
  assert.ok(await page.evaluate('__polydrift.game.state===beforeRetry'),'Held retry does not dismiss results');
  await setPad(false,0,'standard',8);await frame();
  await setPad(true,0,'standard',8);await frame();
  assert.ok(await page.evaluate('__polydrift.game.state!==beforeRetry&&__polydrift.game.playing&&__polydrift.game.state.rc'),
    'Fresh View / Select retries from results');
  await tap('Escape','Escape',27);
  await page.evaluate("document.querySelector('#quit').click()");
  await run('gp');
  await setPad(false,0);await frame();
  await setPad(true,0);await frame();
  assert.equal((await sample()).paused,false,'Start must not change ranked GP');
  assert.equal(await page.evaluate("document.querySelector('#pausePadHint').hidden"),true);
  assert.deepEqual(page.logs.filter(l=>l.level==='error'),[]);
  console.log(JSON.stringify({movingDriftPause:paused,holdAndReleaseStayedPaused:true,freshStartResumed:true,heldReconnectIgnored:true,rcCountdownPause:true,gpUnaffected:true,errors:0}));
} finally {
  if (page) await page.close().catch(() => {});
  browser?.kill();
  server.close();
}

