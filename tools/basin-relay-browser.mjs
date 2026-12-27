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
    const {RELAY,relayLineOffset}=await import('/src/game/basin-relay.js');
    Object.defineProperty(navigator,'getGamepads',{value:()=>{
      const {game,player}=__polydrift,s=game.state;
      if(!s?.basinRelay||!game.playing)return [];
      const c=player(s),v=c.speed,now=worldOf(s.route,c.s,c.x);
      const look=c.s+Math.max(22,v*.63); const lane=RELAY.gates[2].lanes[globalThis.relayLine];
      let bias=lane?relayLineOffset(lane,look):0;
      if(globalThis.relayLateMerge&&c.s>=7860&&c.s<8162)bias=28;

      const aim=worldOf(s.route,look,bias);
      const heading=Math.atan2(aim.x-now.x,aim.z-now.z);
      const steer=.75*wrapAngle(heading-(c.ice&&v>1?Math.atan2(c.ice.vx,c.ice.vz):now.a))+
        .25*wrapAngle(heading-(c.ice?.heading??now.a))-.1*(c.ice?.omega??0);
      const bend=Math.abs(wrapAngle(worldOf(s.route,c.s+v*1.14+25,0).a-now.a));
      const raw=(bend<.27?122:bend<.55?104:bend<.8?89:66)*.85;
      const braking=globalThis.relayEarly?7560:RELAY.brakeCue;
      const target=globalThis.relayLateMerge&&c.s>=7960?43:!globalThis.relayFast&&c.s>=braking?63:raw;
      return [{id:'relay-proof',index:0,connected:true,mapping:'standard',axes:[Math.abs(steer)>.048?Math.sign(steer):0,0,0,0],
        buttons:Array.from({length:17},(_,i)=>({pressed:i===6?v>target+3:i===7?v<target:i===5&&((globalThis.relayLaunch&&c.s<RELAY.spawn+195)||(globalThis.relayJet&&c.s>=RELAY.jetCue&&c.s<RELAY.gates[3].at)),value:0}))}];
    }});
    document.querySelector('[data-route=monza]').click();
    document.querySelector('[data-mode=gp]').click();
    document.querySelector('#roadModeStart').value='grip';
    localStorage.setItem('polydrift.rocket-basin.best.pass','7654321');
  })()`);

  const state='__polydrift.game.state', relay=state+'.basinRelay', car='__polydrift.player('+state+')';
  const hud="document.querySelector('#driftHud')";
  const shot=async name=>{
    if(!process.env.RELAY_CAPTURE)return;
    const {data}=await page.send('Page.captureScreenshot',{format:'png'});
    await fs.writeFile(path.join(process.env.RELAY_CAPTURE,name+'.png'),Buffer.from(data,'base64'));
  };
  const receipt=()=>page.evaluate('({...'+relay+'.result,distance:'+car+'.s,title:document.querySelector("#overTitle").textContent,moves:'+state+'.drift.modeChanges})');
  const rows={};
  const witness=process.env.RELAY_LATE_MERGE==='1';
  const lines=witness?[['left',0,false,'LEFT LINE'],['late-merge',0,false,'LEFT LINE']]:[['left',0,false,'LEFT LINE'],['right',1,true,'RIGHT LINE'],['recovery',-1,false,'RECOVERY LINE'],['overspeed',0,true,'LEFT LINE'],['launch',0,false,'LEFT LINE']];
  for(const [key,offset,jet,expect] of lines){
    const first=key==='left';
    await page.evaluate('globalThis.relayLine='+offset+';globalThis.relayJet='+jet+';globalThis.relayLateMerge='+(key==='late-merge')+';globalThis.relayFast='+(['overspeed','late-merge'].includes(key))+';globalThis.relayEarly='+(first||key==='launch')+';globalThis.relayLaunch='+(key==='launch')+';'+
      (first?"document.querySelector('[data-menu-page=challenges]').click();document.querySelector('#basinRelay').click()":
      'document.querySelector("#retryResult").click()'));
    await wait(relay+' && '+state+'.lights<60');
    assert.equal(await page.evaluate(state+'.route.basinScale'),3.4);
    assert.equal(await page.evaluate(car+'.s'),6160);
    assert.equal(await page.evaluate(state+'.drift.handling'),'ice');
    assert.ok(await page.evaluate('!'+state+'.rc && !'+state+'.ghost'));
    if(key==='right')await page.evaluate('globalThis.relayProbe=setInterval(()=>{const g=__polydrift.game;if(g.playing&&g.state.basinRelay&&__polydrift.player(g.state).s>=6810){clearInterval(relayProbe);document.querySelector("[data-road-mode=grip]").click()}},16)');
    if(first){
      await shot('launch-grid');
      await wait(car+'.s>7165');
      await shot('approach');
      await wait(car+'.s>7290');
      assert.match(await page.evaluate(hud+'.textContent'),/TAKE LEFT OR RIGHT/);
      assert.ok(await page.evaluate(`(()=>{const cue=document.querySelector('#driftHud').getBoundingClientRect(),
        modes=document.querySelector('#roadModeHud').getBoundingClientRect();
        return modes.bottom<=cue.top&&cue.bottom<=innerHeight*.87;})()`));
      await shot('split');
    }
    if(key==='right'){
      await wait(car+'.s>7470');
      assert.match(await page.evaluate(hud+'.textContent'),/WHITE BARS MARK JET/);
      await shot('runout');
    }
    if(key==='recovery'){
      await wait(relay+'.recovering');
      assert.match(await page.evaluate(hud+'.textContent'),/RECOVERY GATE/);
      await shot('rejoin');
    }
    if(first){
      await wait(car+'.s>7730');
      await shot('brake-approach');
      await wait(car+'.s>7870');
      await shot('gantry');
    }
    if(key==='overspeed'){
      await wait(relay+'.runoutMiss!==null');
      assert.match(await page.evaluate(hud+'.textContent'),/ESCAPE APRON/);
      await shot('escape-apron');
    }
    if(key==='late-merge'){
      await wait(car+'.s>8151');
      assert.match(await page.evaluate(hud+'.textContent'),/MERGE BETWEEN RED MARKS/);
      assert.equal(await page.evaluate(relay+'.result'),null);
      await shot('late-apron-merge');
    }
    await wait(relay+'.result!==null && !__polydrift.game.playing');
    const row=await receipt();
    rows[key]=row;
    console.log(key,JSON.stringify(row));
    assert.equal(row.line,expect);
    assert.equal(row.title,['recovery','overspeed','late-merge'].includes(key)?'BASIN RELAY RECOVERED':'CLEAN BASIN RELAY');
    assert.equal(row.walls,0);
    assert.equal(row.misses,['recovery','overspeed','late-merge'].includes(key)?1:0);
    assert.equal(row.splits.length,4);
    assert.equal(row.gridTicks,row.ticks+row.launch.ticks);
    if(key==='launch'){
      assert.ok(row.launch.ticks<rows.left.launch.ticks);
      assert.ok(row.launch.charge<rows.left.launch.charge);
      assert.match(await page.evaluate("document.querySelector('#overText').textContent"),/Grid to finish/);
    }
    assert.equal(row.runout,['overspeed','late-merge'].includes(key)?'ESCAPE APRON':'SERVICE GANTRY');
    assert.equal(row.runoutMiss,['overspeed','late-merge'].includes(key)?'Too fast at gantry':null);
    const end=key==='overspeed'?8150:7930;
    if(key==='late-merge')assert.ok(row.distance>8151&&row.distance<8240);else assert.ok(row.distance>=end&&row.distance<end+15);
    if(key==='right')assert.ok(row.jetTicks>0&&row.moves.length===1&&row.moves[0].to==='grip');
  }
  assert.equal(await page.evaluate("localStorage.getItem('polydrift.rocket-basin.best.pass')"),'7654321');
  assert.deepEqual(await page.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('polydrift.rocket-basin.best.'))"),['polydrift.rocket-basin.best.pass']);
  await page.evaluate('document.querySelector("#overBack").click()');
  assert.equal(await page.evaluate("document.querySelector('[data-route=monza]').classList.contains('active')"),true);
  await page.evaluate('document.querySelector("#start").click()');
  assert.equal(await page.evaluate(state+'.mode'),'gp');
  assert.ok(await page.evaluate('!'+relay+' && !'+state+'.drift'));
  assert.deepEqual(page.logs.filter(l=>l.level==='error'),[]);
  console.log(JSON.stringify(rows));
} finally {
  if (page) await page.close().catch(() => {});
  browser?.kill();
  server.close();
}
