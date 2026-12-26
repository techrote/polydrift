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
  browser = await launch({width:640, height:450, extraArgs:['--enable-unsafe-webgpu']});
  page = await open('about:blank', {width:640, height:450});
  await page.send('Page.enable');
  await page.send('Network.enable');
  await page.send('Network.setBlockedURLs', {urls:['https://*']});
  const wait = async expr => {
    for (let i=0; i<620; i++) {
      if (await page.evaluate(expr)) return;
      await sleep(50);
    }
    throw new Error(expr + ' unavailable ' + JSON.stringify({logs:page.logs.slice(-8), state:await page.evaluate('globalThis.witness')}));
  };
  const url='http://127.0.0.1:'+port+'/?drift-test=1';
  await page.send('Page.navigate', {url});
  await wait('!!globalThis.__polydrift');
  await page.evaluate(`(async () => {
    const {Sound} = await import('/src/audio.js');
    Sound.prototype.wake = Sound.prototype.start = Sound.prototype.stop = () => {};
  })()`);

  const set=expr=>page.evaluate('(()=>{'+expr+';return true})()');
  assert.equal(await page.evaluate('__polydrift.renderer.rt.constructor.name'),'DriftGPU','Requires actual WebGPU renderer');
  await page.evaluate(`(async()=>{
    const {BasinAfterwake}=await import('/src/render/mimir/basin-afterwake.js');
    const original=BasinAfterwake.prototype.draw;
    globalThis.drive={jets:false, throttle:0, steer:0};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[{
      id:'afterwake-pad',index:0,connected:true,mapping:'standard',axes:[drive.steer,0,0,0],
      buttons:Array.from({length:17},(_,i)=>({pressed:i===5?drive.jets:i===7&&drive.throttle>0,value:i===7?drive.throttle:0}))
    }]});
    globalThis.witness={quads:0};
    BasinAfterwake.prototype.draw=function(g,s,c,p){
      const quad=g.quad;
      let n=0;
      g.quad=function(...v){n++;return quad.apply(this,v)};
      try{original.call(this,g,s,c,p)}finally{g.quad=quad}
      Object.assign(witness,{quads:n, tick:s.tick, jet:c.jet,
        points:this.points.length, active:g.visual.wakes, speed:c.speed, boost:c.ice?.boost, charge:c.ice?.charge, slip:this.points.at(-1)?.drift||0});
    };
  })()`);
  await set("document.querySelector('[data-visual-preset=\x22Clear line\x22]').click();document.querySelector('[data-menu-page=challenges]').click();document.querySelector('#freeBasinRoute').value='coast';document.querySelector('#freeBasin').click()");
  const s='__polydrift.game.state', car='__polydrift.player('+s+')';
  await wait(s+'.freeBasin && witness.tick>0');
  assert.equal(await page.evaluate('witness.quads'),0);
  await set('drive.throttle=1');
  await wait(car+'.speed>15');
  await set('drive.jets=true');
  await wait('witness.jet>0 && witness.quads>=1');
  await set('drive.jets=false;drive.steer=.58');
  await wait('witness.jet===0 && witness.quads>=1');
  const cooling=await page.evaluate('({...witness})');
  if(process.env.AFTERWAKE_SHOT){
    const shot=await page.send('Page.captureScreenshot',{format:'png'});
    await fs.writeFile(process.env.AFTERWAKE_SHOT,Buffer.from(shot.data,'base64'));
  }
  await set('drive.throttle=0;drive.steer=0');
  await page.key('keyDown','Escape',27,'Escape');
  await page.key('keyUp','Escape',27,'Escape');
  await wait('__polydrift.game.paused');
  const before=await page.evaluate('witness.tick');
  await sleep(400);
  assert.equal(await page.evaluate('witness.tick'),before);
  await set("document.querySelector('#retryPaused').click()");
  await wait(s+'.freeBasin && !__polydrift.game.paused && witness.tick<'+before);
  assert.equal(await page.evaluate('witness.quads'),0);
  assert.equal(await page.evaluate('globalThis.__polydrift.game.state.route.key'),'coast');
  assert.deepEqual(page.logs.filter(row=>row.level==='error'),[]);
  console.log(JSON.stringify({cooling,retry:await page.evaluate('({...witness})'),backend:'WebGPU'}));
}finally{
  await page?.close();browser?.kill();await new Promise(resolve=>server.close(resolve));
}
