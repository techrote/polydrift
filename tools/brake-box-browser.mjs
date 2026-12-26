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


  const jet=process.env.TEST_JET_BOX==="1";
  await page.evaluate(`(()=>{
    globalThis.testBrakeAt=${jet?165:120};
    globalThis.jetProof=${jet};
    Object.defineProperty(navigator,'getGamepads',{value:()=>{
      const {game,player}=__polydrift,s=game.state;
      if(!s?.brakeBox||!game.playing)return [];
      const car=player(s),go=car.s<testBrakeAt,jet=jetProof&&go&&car.s>=65;
      return [{id:'brake-proof',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],
        buttons:Array.from({length:17},(_,i)=>({pressed:(i===(go?7:6)||jet&&i===5),value:(i===(go?7:6)||jet&&i===5)?1:0}))}];
    }});
    document.querySelector('[data-route=spa]').click();
    document.querySelector('[data-mode=gp]').click();
    localStorage.setItem('polydrift.rocket-basin.best.monza','7654321');
    document.querySelector('[data-menu-page=challenges]').click();
    if(jetProof)document.querySelector('#brakeBoxVariant').value='jet-brake-box';
    document.querySelector('#brakeBox').click();
  })()`);
  await wait('!!__polydrift.game.state.brakeBox && __polydrift.game.state.lights<60');
  assert.equal(await page.evaluate('__polydrift.game.state.drift.handling'),'grip');
  assert.ok(await page.evaluate('!__polydrift.game.state.route.basinScale && !__polydrift.game.state.drift.holdHandbrake'));
  await wait('__polydrift.game.state.brakeBox.result!==null && !__polydrift.game.playing');
  const receipt=()=>page.evaluate("({...__polydrift.game.state.brakeBox.result,title:document.querySelector('#overTitle').textContent,pb:localStorage.getItem('polydrift.rocket-basin.best.monza')})");
  const late=await receipt();
  assert.equal(late.title,(jet?'JET ':'')+'BRAKE BOX ATTEMPT');assert.equal(late.reason,'overshot the box');
  await page.evaluate(`testBrakeAt=${jet?130:85}; document.querySelector('#brakeBoxVariant').value='brake-box'; document.querySelector('#retryResult').click()`);
  await wait('__polydrift.game.state.brakeBox.started===null && __polydrift.game.playing');
  await wait("__polydrift.player(__polydrift.game.state).s>="+(jet?150:105)+" && __polydrift.game.playing");
  if(process.env.BRAKE_BOX_SHOT){
    const shot=await page.send('Page.captureScreenshot',{format:'png'});
    await fs.writeFile(process.env.BRAKE_BOX_SHOT,Buffer.from(shot.data,'base64'));
  }
  await wait('__polydrift.game.state.brakeBox.result!==null && !__polydrift.game.playing');
  const good=await receipt();
  assert.equal(good.title,(jet?'JET ':'')+'BRAKE BOX CLEARED');assert.equal(good.reason,'stopped in box');
  assert.ok(good.entryKmh>=(jet?380:260));assert.equal(good.pb,'7654321');
  await page.evaluate("document.querySelector('#overBack').click()");
  assert.ok(await page.evaluate("document.querySelector('[data-route=spa]').classList.contains('active')"));
  assert.deepEqual(page.logs.filter(x=>x.level==='error'&&!/Failed to load resource/.test(x.text)),[]);
  console.log(JSON.stringify({late,good}));
}finally{
  await page?.close();browser?.kill();await new Promise(resolve=>server.close(resolve));
}
