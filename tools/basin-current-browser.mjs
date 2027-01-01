import {currentInput} from './basin-current-test.mjs';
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


  await page.evaluate(`(async()=>{
    const {worldOf}=await import('/src/game/state.js');
    const {wrapAngle}=await import('/src/game/ice-kart.js');
    const {currentAt}=await import('/src/game/basin-current.js');
    const drive=${currentInput.toString()};
    globalThis.lead=3; globalThis.pace=38;
    Object.defineProperty(navigator,'getGamepads',{value:()=>{
      const {game,player}=__polydrift,s=game.state;
      if(!s?.slalom||!game.playing||s.lights>0)return [];
      const i=drive(s,player(s),lead,true,pace);
      return [{id:'slalom-proof',index:0,connected:true,mapping:'standard',axes:[i.steer,0,0,0],
        buttons:Array.from({length:17},(_,b)=>({pressed:b===6?i.brake:b===7?i.throttle:false,value:0}))}];
    }});
    document.querySelector('[data-route=monza]').click();
    document.querySelector('[data-mode=gp]').click();
    localStorage.setItem('polydrift.rocket-basin.best.grand','7654321');
    document.querySelector('[data-menu-page=challenges]').click();
    document.querySelector('#offsetSlalomLayout').value='crosscurrent-slalom';
    document.querySelector('#offsetSlalom').click();
  })()`);
  const s='__polydrift.game.state';
  const done=`!!${s}.slalom?.result && !__polydrift.game.playing`;
  const receipt=()=>page.evaluate(`({...(${s}.slalom.result),margins:${s}.slalom.gates.map(g=>g.margin),title:document.querySelector('#overTitle').textContent,note:document.querySelector('#overText').textContent})`);
  await wait(`${s}.slalom && ${s}.route.key==='grand' && ${s}.drift.handling==='grip'`);
  await wait(`__polydrift.player(${s}).s>171`);
  const hud=await page.evaluate("document.querySelector('#driftHud').textContent");
  assert.match(hud,/GATE 1 LEFT.*FLOW RIGHT/);
  if(process.env.SLALOM_SHOT){
    const shot=await page.send('Page.captureScreenshot',{format:'png'});
    await fs.writeFile(process.env.SLALOM_SHOT,Buffer.from(shot.data,'base64'));
  }
  await wait(done);
  const aimed=await receipt();
  assert.ok(aimed.passed&&aimed.cleared===3&&aimed.walls===0,JSON.stringify(aimed));
  assert.equal(aimed.title,'CROSSCURRENT SLALOM CLEARED');
  await page.evaluate("lead=0; document.querySelector('#offsetSlalomLayout').value='offset-slalom'; document.querySelector('#retryResult').click()");
  await wait(`__polydrift.game.playing&&${s}.slalom&&${s}.slalom.gates.length===0`);
  assert.equal(await page.evaluate(`${s}.slalom.crosscurrent`),true,'Retry keeps the current');
  await wait(done);
  const centre=await receipt();
  assert.ok(!centre.passed&&centre.cleared<3&&centre.walls===0,JSON.stringify(centre));
  assert.ok(centre.margins.every((m,i)=>m<aimed.margins[i]-2));
  await page.evaluate("lead=4; pace=52; document.querySelector('#retryResult').click()");
  await wait(`__polydrift.game.playing&&${s}.slalom?.crosscurrent`);
  await wait(done);
  const other=await receipt();
  assert.ok(other.passed&&other.walls===0&&other.ticks<aimed.ticks-100,JSON.stringify(other));
  await page.evaluate("document.querySelector('#overBack').click()");
  assert.ok(await page.evaluate("document.querySelector('[data-route=monza]').classList.contains('active')&&document.querySelector('[data-mode=gp]').classList.contains('active')"));
  assert.equal(await page.evaluate("localStorage.getItem('polydrift.rocket-basin.best.grand')"),'7654321');
  assert.deepEqual(page.logs.filter(row=>row.level==='error'),[]);
  console.log(JSON.stringify({aimed,centre,other,hud}));
}finally{
  await page?.close();browser?.kill();await new Promise(resolve=>server.close(resolve));
}
