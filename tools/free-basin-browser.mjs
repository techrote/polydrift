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
  const tap=async (key,code,n)=>{
    await page.key('keyDown',code,n,key);
    await page.key('keyUp',code,n,key);
  };
  const set=expr=>page.evaluate('(()=>{'+expr+';return true})()');
  await set("localStorage.setItem('polydrift.rocket-basin.best.monza','7654321');document.querySelector('[data-route=monza]').click();document.querySelector('[data-mode=gp]').click();document.querySelector('[data-menu-page=challenges]').click();document.querySelector('#freeBasinRoute').value='coast';document.querySelector('#freeBasin').click()");
  await wait('__polydrift.game.state.freeBasin && __polydrift.game.playing');
  const s='__polydrift.game.state', car='__polydrift.player('+s+')';
  assert.equal(await page.evaluate(s+'.lights'),0);
  assert.equal(await page.evaluate(s+'.route.key'),'coast');
  assert.ok(await page.evaluate(s+'.route.basinScale>1 && !'+s+'.rc'));
  const hud='document.getElementById("driftHud")';
  await wait(hud+'.textContent.includes("0° SLIP / BUILD SPEED")');
  assert.equal(await page.evaluate(s+'.drift.handling'),'ice');
  await tap('1','Digit1',49);
  await wait(s+'.drift.handling==="grip"');
  await set(s+'.clock=0');
  await page.key('keyDown','KeyW',87,'w');
  await wait(car+'.speed>18&&'+car+'.s>10');
  await wait(hud+'.textContent.includes("ENTER A TURN")');
  assert.ok(await page.evaluate(hud+'.getBoundingClientRect().left>=0&&'+hud+'.getBoundingClientRect().right<=innerWidth'));

  await page.key('keyDown','ShiftLeft',16,'Shift');
  await wait(car+'.ice.boost>0');
  assert.ok(await page.evaluate("document.getElementById('driftHud').textContent.includes('FREE BASIN')"));
  assert.ok(await page.evaluate("document.getElementById('driftHud').textContent.includes('JET FIRING')"));
  if(process.env.FREE_BASIN_SHOT){
    const shot=await page.send('Page.captureScreenshot',{format:'png'});
    await fs.writeFile(process.env.FREE_BASIN_SHOT,Buffer.from(shot.data,'base64'));
  }
  await page.key('keyUp','ShiftLeft',16,'Shift');
  await page.key('keyDown','KeyD',68,'d');
  await wait('Math.abs('+car+'.x)>1&&Math.abs('+car+'.ice.heading)>.14');
  await tap('Escape','Escape',27);
  await page.key('keyUp','KeyD',68,'d');
  await page.key('keyUp','KeyW',87,'w');
  assert.ok(await page.evaluate('__polydrift.game.paused'));
  const markButton="document.getElementById('rcRetryPoint')";
  assert.ok(await page.evaluate(markButton+".getClientRects().length>0"));
  const position=()=>page.evaluate('({s:'+car+'.s,x:'+car+'.x})');
  const marked=await position();
  const heading=await page.evaluate(car+'.ice.heading');
  assert.ok(Number.isFinite(heading));
  await set(markButton+'.click()');
  assert.deepEqual(await position(),marked,'Marking does not move the car');
  await tap('Escape','Escape',27);
  await page.key('keyDown','KeyW',87,'w');
  await wait(car+'.s>'+marked.s+'+10');
  await tap('2','Digit2',50);
  await wait(s+'.drift.handling==="slide"');
  await tap('Escape','Escape',27);
  await page.key('keyUp','KeyW',87,'w');
  await set("document.getElementById('retryPaused').click()");
  assert.ok(await page.evaluate(s+'.freeBasin&&'+s+'.clock===360&&'+s+'.drift.banked===0&&'+s+'.lights===0'));
  assert.equal(await page.evaluate(s+'.drift.handling'),'slide','Retry keeps the live handling, not the menu default or saved pose handling');
  assert.equal(await page.evaluate(s+'.drift.initialHandling'),'slide');
  assert.deepEqual(await page.evaluate(s+'.drift.modeChanges'),[]);
  assert.deepEqual(await position(),marked,'Restart goes to the same longitudinal and lateral coordinates');
  assert.equal(await page.evaluate(s+'.route.key'),'coast');
  assert.equal(await page.evaluate(car+'.speed'),0);
  const pose=await page.evaluate('({heading:'+car+'.ice?.heading,vx:'+car+'.ice?.vx,vz:'+car+'.ice?.vz,omega:'+car+'.ice?.omega,charge:'+car+'.ice?.charge})');
  assert.deepEqual(pose,{heading,vx:0,vz:0,omega:0,charge:1},'Marked heading survives without carrying momentum, yaw or spent jet fuel');
  await page.key('keyDown','KeyW',87,'w');
  await wait(car+'.speed>3');
  await page.key('keyUp','KeyW',87,'w');
  const exitAngle=await page.evaluate('Math.atan2('+car+'.ice.vx,'+car+'.ice.vz)');
  assert.ok(Math.abs(Math.atan2(Math.sin(exitAngle-heading),Math.cos(exitAngle-heading)))<.2,'Throttle launches in the marked direction');
  console.log(JSON.stringify({marked,heading,exitAngle}));
  await tap('Escape','Escape',27);
  assert.equal(await page.evaluate(markButton+'.textContent'),'Clear basin mark');
  await set(markButton+'.click()');
  await set("document.getElementById('retryPaused').click()");
  assert.deepEqual(await position(),{s:0,x:0},'Clearing restores the original grid');
  await tap('Escape','Escape',27);
  await set("document.getElementById('quit').click()");
  assert.ok(await page.evaluate("document.querySelector('[data-route=monza]').classList.contains('active')&&document.querySelector('[data-mode=gp]').classList.contains('active')"));
  assert.equal(await page.evaluate("localStorage.getItem('polydrift.rocket-basin.best.monza')"),'7654321');
  assert.equal(await page.evaluate("document.querySelector('#freeBasinRoute').value"),'coast');
  for (const circuit of ['grand','pass']) {
    await set("document.querySelector('[data-menu-page=challenges]').click();document.querySelector('#freeBasinRoute').value="+JSON.stringify(circuit)+";document.querySelector('#freeBasin').click()");
    await wait('__polydrift.game.state.freeBasin && __polydrift.game.playing');
    assert.equal(await page.evaluate(s+'.route.key'),circuit);
    assert.equal(await page.evaluate(s+'.drift.handling'),'ice','A new Free Basin session still honors the menu');
    await tap('Escape','Escape',27);
    await set("document.getElementById('quit').click()");
    assert.ok(await page.evaluate("document.querySelector('[data-route=monza]').classList.contains('active')"));
  }
  assert.deepEqual(page.logs.filter(x=>x.level==='error'&&!/Failed to load resource/.test(x.text)),[]);
  console.log(JSON.stringify({freeDriveAtZeroClock:true,noGridDelay:true,heldJet:true,liveSlipCoach:true,markedRestartAndClear:true,retryAndReturn:true,rankedSetupAndRecordUnchanged:true}));
}finally{
  await page?.close();browser?.kill();await new Promise(resolve=>server.close(resolve));
}
