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
    return {distance:p.s,x:p.x,speed:p.speed,lights:s.lights,banked:s.drift?.banked,mark:s.rcRetryAt,
      rc:s.rc,focus:document.activeElement.id,paused:game.paused,
      shown:!!document.querySelector('#rcRetryPoint').getClientRects().length,
      disabled:document.querySelector('#rcRetryPoint').disabled,
      hint:document.querySelector('#rcRetryHint').textContent,
      stateMode:s.mode};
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
  await page.evaluate(`document.querySelector('[data-route="monza"]').click();
    document.querySelector('[data-mode="rc"]').click();document.querySelector('#start').click();`);
  const rc=(await read()).rc;
  const pause=()=>tap('Escape','Escape',27);
  await pause();
  assert.ok((await read()).shown&&(await read()).disabled,'Do not offer a duplicate zero-distance mark');
  await pause();
  await page.key('keyDown','KeyW',87,'w');
  await wait('__polydrift.player(__polydrift.game.state).s>105');
  await pause();
  await page.key('keyUp','KeyW',87,'w');
  const arrival=await read();
  await click('#rcRetryPoint');
  const marked=await read();
  assert.equal(marked.mark,Math.round(arrival.distance));
  assert.equal(marked.distance,arrival.distance,'Marking must not move the car');
  assert.ok(marked.hint.includes(marked.mark+' m'));
  await pause();
  await page.key('keyDown','KeyW',87,'w');
  await wait('__polydrift.player(__polydrift.game.state).s>__polydrift.game.state.rcRetryAt+95');
  await pause();
  await page.key('keyUp','KeyW',87,'w');
  await click('#retryPaused');
  let fresh=await read();
  assert.equal(fresh.distance,marked.mark);
  assert.equal(fresh.x,0);
  assert.equal(fresh.speed,0);
  assert.equal(fresh.banked,0);
  assert.equal(fresh.focus,'screen');
  assert.ok(fresh.lights>0);
  assert.deepEqual(fresh.rc,rc);
  await pause();
  assert.ok((await read()).hint.includes(marked.mark+' m'),'Retry retains the mark across attempts');
  if(process.env.RC_RETRY_SHOT){
    const shot=await page.send('Page.captureScreenshot',{format:'png'});
    await fs.writeFile(process.env.RC_RETRY_SHOT,Buffer.from(shot.data,'base64'));
  }
  await click('#rcRetryPoint');
  await click('#retryPaused');
  fresh=await read();
  assert.equal(fresh.distance,0);
  assert.equal(fresh.mark,null);
  await pause();
  await click('#quit');
  await page.evaluate(`document.querySelector('[data-mode="gp"]').click();document.querySelector('#start').click();`);
  await pause();
  assert.ok(!(await read()).shown,'Ranked GP must not expose an RC marker');
  assert.deepEqual(page.logs.filter(x=>x.level==='error'&&!/Failed to load resource/.test(x.text)),[]);
  console.log('RC Monza: drove to '+marked.mark+' m, drove 95 m farther, reset dead still at the marked centreline; cleared back to grid; GP unchanged.');
} finally {
  await page?.close().catch(()=>{});
  browser?.kill();
  server.close();
}
