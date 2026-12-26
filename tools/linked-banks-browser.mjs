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
  const s='__polydrift.game.state';
  const hud='document.getElementById("driftHud")';
  await page.evaluate(`(() => {
    let started=null;
    Object.defineProperty(navigator,'getGamepads',{value:()=>{
      const {game, player}=__polydrift,s=game.state;
      if(!game.playing||!s?.freeBasin||s.drift.handling!=='drift')return [];
      const c=player(s);
      if(started===null&&c.speed>=17.25)started=s.tick;
      const n=started===null?-1:s.tick-started;
      const braking=n>=0&&(n<19||(n>=84&&n<103));
      const steer=n<0?0:n<19?-1:n<37?1:n<84?0:n<103?1:n<121?-1:0;
      return [{id:'linked-bank-proof',index:0,connected:true,mapping:'standard',axes:[steer,0,0,0],
        buttons:Array.from({length:17},(_,i)=>({pressed:i===6?braking:i===7?!braking:i===0?braking:false,value:0}))}];
    }});
    document.querySelector('#roadModeStart').value='drift';
    document.querySelector('#driftPractice').checked=true;
    document.querySelector('#freeBasinRoute').value='pass';
    document.querySelector('[data-menu-page=challenges]').click();
    document.querySelector('#freeBasin').click();
  })()`);
  await wait(`${s}.freeBasin && ${s}.drift.handling==='drift'`);
  await wait(`${hud}.textContent.includes('BANK THE OTHER WAY')`);
  await wait(`${hud}.textContent.includes('LINKED 1')`);
  const proof=await page.evaluate(`({linked:${s}.linkedBanks.links, banked:${s}.drift.banked, hud:${hud}.textContent,
    fits:${hud}.getBoundingClientRect().left>=0&&${hud}.getBoundingClientRect().right<=innerWidth})`);
  assert.ok(proof.banked>0&&proof.fits&&proof.linked===1,JSON.stringify(proof));
  assert.deepEqual(page.logs.filter(x=>x.level==='error'&&!/Failed to load resource/.test(x.text)),[]);
  console.log(JSON.stringify(proof));
}finally{
  await page?.close();browser?.kill();await new Promise(resolve=>server.close(resolve));
}
