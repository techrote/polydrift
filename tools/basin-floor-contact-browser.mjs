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

  await page.evaluate("document.querySelector('[data-menu-page=challenges]').click();document.querySelector('#freeBasinRoute').value='coast';document.querySelector('#freeBasin').click()");
  await wait('__polydrift.game.state.freeBasin && __polydrift.game.playing');
  await page.key('keyDown','KeyW',87,'w');
  await wait('__polydrift.player(__polydrift.game.state).speed>11');
  const receipt=await page.evaluate("(async()=>{const {worldOf}=await import('/src/game/state.js');const {ocean}=await import('/src/game/plasma-ocean.js');const {game,renderer,player}=__polydrift;const s=game.state,c=player(s),t=(s.alpha||0)/60,p=worldOf(s.route,c.s+(c.along??c.speed)*t,c.x+c.vx*t),r=renderer.at(s,c);return {backend:renderer.rt.constructor.name,speed:c.speed,dist:c.s,flatContact:r.y-p.y,oldWaveOffset:ocean(p.x,p.z,s.tick/60+t).y,canvas:[renderer.canvas.width,renderer.canvas.height]};})()");
  assert.equal(receipt.flatContact,0);
  assert.ok(receipt.dist>0);
  const shot=await page.send('Page.captureScreenshot',{format:'png'});
  await fs.writeFile(path.join(root,'flat-contact.png'),Buffer.from(shot.data,'base64'));
  await page.key('keyUp','KeyW',87,'w');
  console.log(JSON.stringify(receipt));
}finally{
  await page?.close();browser?.kill();await new Promise(resolve=>server.close(resolve));
}
