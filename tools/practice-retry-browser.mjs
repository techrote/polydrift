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
  await page.evaluate(`(async () => {
    const {Sound} = await import('/src/audio.js');
    Sound.prototype.wake = Sound.prototype.start = Sound.prototype.stop = () => {};
  })()`);
  const read=()=>page.evaluate(`(() => {
    const {game,player}=__polydrift, s=game.state, p=player(s);
    return {
      retryPaused:!!document.querySelector('#retryPaused')?.getClientRects().length,
      retryResult:!!document.querySelector('#retryResult')?.getClientRects().length,
      pauseShown:!document.querySelector('#pause').classList.contains('hidden'),
      resultShown:!document.querySelector('#gameover').classList.contains('hidden'),
      playing:game.playing, paused:game.paused, lights:s.lights,
      distance:p.s, speed:p.speed, banked:s.drift?.banked ?? null,
      classicBrake:s.drift?.holdHandbrake ?? null, rc:s.rc??null,
      focus:document.activeElement.id,
    };
  })()`);
  const click=async selector=>{
    const target=await page.evaluate(`(() => {
      const el=document.querySelector(${JSON.stringify(selector)});
      if(!el||!el.getClientRects().length)return null;
      el.scrollIntoView({block:'center'});
      const r=el.getBoundingClientRect();
      return {x:r.left+r.width/2,y:r.top+r.height/2};
    })()`);
    assert.ok(target,selector+' must be visible and clickable');
    await page.send('Input.dispatchMouseEvent',{type:'mousePressed',...target,button:'left',clickCount:1});
    await page.send('Input.dispatchMouseEvent',{type:'mouseReleased',...target,button:'left',clickCount:1});
  };
  const tap=async (key,code,n)=>{
    const text=code==='Enter'?'\r':code==='Space'?' ':'';
    await page.send('Input.dispatchKeyEvent',{type:'keyDown',key,code,windowsVirtualKeyCode:n,text,unmodifiedText:text});
    await page.key('keyUp',code,n,key);
  };
  const inject=()=>page.evaluate(`(() => {
    const {game,player}=__polydrift, p=player(game.state);
    window.__before=game.state;
    p.s=20; p.speed=15; game.state.drift.banked=42;
  })()`);
  const fresh=async rc=>{
    await wait('__before!==__polydrift.game.state');
    const next=await read();
    assert.ok(next.playing&&!next.paused&&!next.pauseShown&&!next.resultShown);
    assert.ok(next.lights>0, 'A new countdown has begun');
    assert.equal(next.distance,0);
    assert.equal(next.speed,0);
    assert.equal(next.banked,0);
    assert.equal(next.classicBrake,true);
    assert.deepEqual(next.rc,rc,'Current setup must survive a practice retry');
    assert.equal(next.focus,'screen');
  };
  // Pick an original circuit; RC also guarantees the Classic route.
  await page.evaluate(`document.querySelector('[data-route="monza"]').click();
    document.querySelector('[data-mode="rc"]').click();document.querySelector('#start').click();`);
  const rc=(await read()).rc;
  assert.ok(rc);
  await tap('Escape','Escape',27);
  assert.ok((await read()).retryPaused,'No visible mouse/touch retry from the RC pause menu');
  assert.equal((await read()).focus,'resume','Escape makes Resume keyboard-ready');
  await tap(' ','Space',32);
  await wait('__polydrift.game.playing && !__polydrift.game.paused');
  assert.equal((await read()).focus,'screen');
  await tap('Escape','Escape',27);
  await tap('Tab','Tab',9);
  assert.equal((await read()).focus,'retryPaused','Tab reaches restart directly from Resume');
  await inject();
  await tap('Enter','Enter',13);
  await fresh(rc);
  await inject();
  await page.evaluate('__polydrift.game.state.lights=0;__polydrift.game.state.clock=0');
  await wait("!document.querySelector('#gameover').classList.contains('hidden')");
  assert.ok((await read()).retryResult);
  assert.equal((await read()).focus,'retryResult','Practice results put focus on Try Again');
  await tap('Enter','Enter',13);
  await fresh(rc);
  await inject();
  await tap('r','KeyR',82);
  await fresh(rc);
  await tap('Escape','Escape',27);
  await click('#quit');
  await page.evaluate(`document.querySelector('[data-mode="drift"]').click();
    document.querySelector('#driftVenue').value='classic';
    document.querySelector('#start').click();`);
  await tap('Escape','Escape',27);
  await inject();
  await click('#retryPaused');
  await fresh(null);
  await tap('Escape','Escape',27);
  await click('#quit');
  await page.evaluate(`document.querySelector('[data-mode="gp"]').click();document.querySelector('#start').click();`);
  await tap('Escape','Escape',27);
  const ranked=await read();
  assert.ok(ranked.pauseShown&&!ranked.retryPaused,'Grand Prix must not gain a practice restart');
  assert.deepEqual(page.logs.filter(x=>x.level==='error'&&!/Failed to load resource/.test(x.text)),[]);
  console.log('Keyboard-only pause/resume/retry, R key, Classic Drift mouse retry and hidden ranked retry passed.');
} finally {
  await page?.close().catch(()=>{});
  browser?.kill();
  server.close();
}
