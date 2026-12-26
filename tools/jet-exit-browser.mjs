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
    const {JET_EXIT:C}=await import('/src/game/jet-exit.js');
    globalThis.jetTiming='early';
    Object.defineProperty(navigator,'getGamepads',{value:()=>{
      const {game,player}=__polydrift,s=game.state;
      if(!s?.jetExit||!game.playing)return [];
      const c=player(s),v=c.speed,now=worldOf(s.route,c.s,c.x);
      const aim=worldOf(s.route,c.s+Math.max(22,v*.63),0),heading=Math.atan2(aim.x-now.x,aim.z-now.z);
      const steer=.75*wrapAngle(heading-(c.ice&&v>1?Math.atan2(c.ice.vx,c.ice.vz):now.a))+
        .25*wrapAngle(heading-(c.ice?.heading??now.a))-.1*(c.ice?.omega??0);
      const bend=Math.abs(wrapAngle(worldOf(s.route,c.s+v*1.14+25,0).a-now.a));
      const target=(bend<.27?122:bend<.55?104:bend<.8?89:66)*.77;
      const jet=jetTiming==='early'?c.s>=C.entry&&c.s<C.release:c.s>=C.release+3&&c.s<C.release+90;
      return [{id:'coast-proof',index:0,connected:true,mapping:'standard',axes:[Math.abs(steer)>.048?Math.sign(steer):0,0,0,0],
        buttons:Array.from({length:17},(_,i)=>({pressed:i===5?jet:i===6?v>target+3:i===7?v<target:false,value:0}))}];
    }});
    document.querySelector('[data-route=monza]').click();
    document.querySelector('[data-mode=gp]').click();
    localStorage.setItem('polydrift.rocket-basin.best.coast','7654321');
  })()`);
  await page.evaluate("document.querySelector('[data-menu-page=challenges]').click();document.querySelector('#jetExit').click()");
  await wait('!!__polydrift.game.state.jetExit && __polydrift.game.state.lights<60');
  assert.equal(await page.evaluate('__polydrift.game.state.drift.handling'),'grip');
  await wait('__polydrift.game.state.jetExit.entry!==null');
  assert.match(await page.evaluate("document.querySelector('#driftHud').textContent"),/SAVE 50%/);
  await wait('__polydrift.game.state.jetExit.result!==null && !__polydrift.game.playing');
  const receipt=()=>page.evaluate("({...__polydrift.game.state.jetExit.result,title:document.querySelector('#overTitle').textContent,pb:localStorage.getItem('polydrift.rocket-basin.best.coast')})");
  const early=await receipt();
  assert.equal(early.title,'JET EXIT ATTEMPT');assert.ok(early.charge<.50);
  await page.evaluate("jetTiming='late'; document.querySelector('#retryResult').click()");
  await wait('__polydrift.game.state.jetExit.entry===null && __polydrift.game.playing');
  await wait('__polydrift.player(__polydrift.game.state).s>=1780 && __polydrift.game.playing');
  if(process.env.JET_EXIT_APPROACH){
    const shot=await page.send('Page.captureScreenshot',{format:'png'});
    await fs.writeFile(process.env.JET_EXIT_APPROACH,Buffer.from(shot.data,'base64'));
  }
  await wait('__polydrift.game.state.jetExit.result!==null && !__polydrift.game.playing');
  const late=await receipt();
  assert.equal(late.title,'JET EXIT CLEARED');assert.equal(late.walls,0);
  assert.ok(late.jetTicks>=12&&late.charge>=.50);
  assert.equal(late.pb,'7654321');
  if(process.env.JET_EXIT_SCREENSHOT){
    const shot=await page.send('Page.captureScreenshot',{format:'png'});
    await fs.writeFile(process.env.JET_EXIT_SCREENSHOT,Buffer.from(shot.data,'base64'));
  }
  await page.evaluate("document.querySelector('#overBack').click()");
  assert.ok(await page.evaluate("document.querySelector('[data-route=monza]').classList.contains('active')"));
  console.log(JSON.stringify({early,late}));
}finally{
  await page?.close();browser?.kill();await new Promise(resolve=>server.close(resolve));
}
