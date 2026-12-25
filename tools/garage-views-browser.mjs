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
  const snapshot=()=>page.evaluate(`(() => {
    const canvas=document.querySelector('#rallyBodyPreview'), view=document.querySelector('#rallyBodyAngle');
    const selection=document.querySelector('#rallyBody'), ctx=canvas.getContext('2d');
    const rgba=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    let hash=2166136261;
    for(let i=0;i<rgba.length;i++)hash=Math.imul(hash^rgba[i],16777619);
    const right=Math.max(...[canvas,view,selection].map(e=>e.getBoundingClientRect().right));
    return {
      shown:!canvas.hidden&&!!canvas.getClientRects().length,angleType:view.tagName,
      angle:view.value,label:canvas.getAttribute('aria-label'),body:selection.value,hash,
      right,viewport:document.documentElement.clientWidth,
    };
  })()`);
  const choose=(id,value)=>page.evaluate(`(() => {
    const input=document.getElementById(${JSON.stringify(id)});
    input.value=${JSON.stringify(value)};
    input.dispatchEvent(new Event('change',{bubbles:true}));
  })()`);
  const orig=await snapshot();
  assert.ok(orig.shown,'Stock Cloudline must have a garage preview');
  assert.equal(orig.body,'original');
  assert.equal(orig.angleType,'SELECT','Choose a specific camera view directly');
  assert.ok(orig.right<=orig.viewport,'Garage controls and preview must fit a narrow viewport');
  await choose('rallyBodyAngle','side');
  const originalSide=await snapshot();
  assert.match(originalSide.label,/Original Cloudline, side profile view/);
  assert.notEqual(orig.hash,originalSide.hash,'Stock side view must be drawn differently');
  await choose('rallyBody','mr2-aw11-heritage');
  const mr2=await snapshot();
  assert.equal(mr2.body,'mr2-aw11-heritage');
  assert.equal(mr2.angle,'side','Same view lets you compare two bodies');
  assert.notEqual(mr2.hash,originalSide.hash,'Different body rendered at the same angle');
  await choose('rallyBodyAngle','front');
  const mr2Front=await snapshot();
  assert.match(mr2Front.label,/MR2.*front three-quarter view/);
  assert.notEqual(mr2Front.hash,mr2.hash);
  await choose('rallyBody','ae86-heritage');
  const ae86=await snapshot();
  assert.equal(ae86.body,'ae86-heritage');
  assert.equal(ae86.angle,'front');
  assert.notEqual(ae86.hash,mr2Front.hash);
  await page.evaluate(`(async () => {
    const {Sound}=await import('/src/audio.js');
    Sound.prototype.wake=Sound.prototype.start=()=>{};
    document.querySelector('[data-mode="rc"]').click();
    document.querySelector('#start').click();
  })()`);
  assert.equal(await page.evaluate('__polydrift.game.state.playerShell'),'ae86-heritage',
               'Launch uses the exact inspected body');
  await page.send('Page.reload',{ignoreCache:true});
  await wait('!!globalThis.__polydrift && document.querySelector("#rallyBody")?.value==="ae86-heritage"');
  const restored=await snapshot();
  assert.equal(restored.angle,'rear','Angle is session-only, body persists');
  assert.deepEqual(page.logs.filter(x=>x.level==='error'&&!/Failed to load resource/.test(x.text)),[]);
  console.log('Narrow garage: stock preview, direct angles, same-angle body comparison, RC launch and body reload passed.');
} finally {
  await page?.close().catch(()=>{});
  browser?.kill();
  server.close();
}
