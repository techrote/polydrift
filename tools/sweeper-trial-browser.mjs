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

  await page.evaluate(`(async () => {
    const {worldOf}=await import('/src/game/state.js');
    const {wrapAngle}=await import('/src/game/ice-kart.js');
    Object.defineProperty(navigator,'getGamepads',{value:()=>{
      const {game,player}=__polydrift,s=game.state;
      if(!s?.sweeper||!game.playing)return [];
      const c=player(s),v=c.speed,now=worldOf(s.route,c.s,c.x);
      const aim=worldOf(s.route,c.s+Math.max(22,v*.63),0);
      const heading=Math.atan2(aim.x-now.x,aim.z-now.z);
      const steer=.75*wrapAngle(heading-(c.ice&&v>1?Math.atan2(c.ice.vx,c.ice.vz):now.a))+
        .25*wrapAngle(heading-(c.ice?.heading??now.a))-.1*(c.ice?.omega??0);
      const bend=Math.abs(wrapAngle(worldOf(s.route,c.s+v*1.14+25,0).a-now.a));
      const target=(bend<.27?122:bend<.55?104:bend<.8?89:66)*.85;
      return [{id:'sweeper-proof',index:0,connected:true,mapping:'standard',axes:[Math.abs(steer)>.048?Math.sign(steer):0,0,0,0],
        buttons:Array.from({length:17},(_,i)=>({pressed:i===6?v>target+3:i===7?v<target:false,value:0}))}];
    }});
    document.querySelector('[data-route=monza]').click();
    document.querySelector('[data-mode=gp]').click();
    document.querySelector('#roadModeStart').value='grip';
    localStorage.setItem('polydrift.rocket-basin.best.pass','7654321');
  })()`);
  assert.ok(await page.evaluate("!!document.querySelector('#sweeperTrial')"),'menu offers the standalone sweeper trial');
  await page.evaluate("document.querySelector('#sweeperTrial').click()");
  await wait('!!__polydrift.game.state.sweeper && __polydrift.game.state.lights<60');
  assert.equal(await page.evaluate('__polydrift.game.state.route.basinScale'),3.4);
  assert.equal(await page.evaluate('__polydrift.game.state.drift.handling'),'grip');
  assert.ok(await page.evaluate('!__polydrift.game.state.rc && !__polydrift.game.state.ghost'));
  await wait('__polydrift.game.state.sweeper.entryTick!==null');
  assert.match(await page.evaluate("document.querySelector('#driftHud').textContent"),/SWEEPER .*EXIT/);
  if(process.env.SWEEPER_PNG){
    const {data}=await page.send('Page.captureScreenshot',{format:'png'});
    await fs.writeFile(process.env.SWEEPER_PNG,Buffer.from(data,'base64'));
  }
  await wait('__polydrift.game.state.sweeper.result!==null && !__polydrift.game.playing');
  const result=await page.evaluate("({ ...__polydrift.game.state.sweeper.result, distance:__polydrift.player(__polydrift.game.state).s, title:document.querySelector('#overTitle').textContent, caption:document.querySelector('#overText').textContent, keys:Object.keys(localStorage).filter(k=>k.startsWith('polydrift.rocket-basin.best.')), previous:localStorage.getItem('polydrift.rocket-basin.best.pass') })");
  assert.ok(result.distance>=7365&&result.distance<7375&&result.ticks>0,'actual simulated distance passes exit');
  assert.equal(result.title,'SWEEPER TRIAL COMPLETE');assert.match(result.caption,/practice only/);
  assert.deepEqual(result.keys,['polydrift.rocket-basin.best.pass']);assert.equal(result.previous,'7654321');
  await page.evaluate("document.querySelector('#retryResult').click()");
  await wait('__polydrift.game.playing && __polydrift.game.state.sweeper?.entryTick===null');
  assert.equal(await page.evaluate('__polydrift.game.state.sweeper.result'),null);
  await page.key('keyDown','Escape',27,'Escape');await page.key('keyUp','Escape',27,'Escape');
  await wait('__polydrift.game.paused');await page.evaluate("document.querySelector('#quit').click()");
  assert.equal(await page.evaluate("document.querySelector('[data-route=monza]').classList.contains('active')"),true);
  await page.evaluate("document.querySelector('#start').click()");
  assert.equal(await page.evaluate('__polydrift.game.state.mode'),'gp');
  assert.ok(await page.evaluate('!__polydrift.game.state.sweeper && !__polydrift.game.state.drift'));
  assert.deepEqual(page.logs.filter(l=>l.level==='error'),[]);
  console.log(JSON.stringify(result));

} finally {
  if (page) await page.close().catch(() => {});
  browser?.kill();
  server.close();
}

