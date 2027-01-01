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
const coaching=process.env.RELAY_COACH==='1';
const brakeProof=process.env.RELAY_BRAKE_PROOF==='1';
const islandProof=process.env.RELAY_ISLAND_PROOF;
const foundry=process.env.RELAY_FOUNDRY==='1';
const collectorProof=foundry&&process.env.RELAY_COLLECTOR_PROOF==='1';
const foundryContact=foundry&&process.env.RELAY_FOUNDRY_CONTACT==='1';
const earlyGateProof=foundry&&process.env.RELAY_EARLY_GATE_PROOF==='1';
const earlyOnly=earlyGateProof&&process.env.RELAY_EARLY_ONLY==='1';
const floodgate=process.env.RELAY_FLOODGATE==='1';
const ghostProof=floodgate&&process.env.RELAY_GHOST_PROOF==='1';
const guideGhostProof=coaching&&process.env.RELAY_GUIDE_GHOST_PROOF==='1';
const course=floodgate?'floodgate':foundry?'foundry':process.env.RELAY_COMBINED?'rift-tide':'tide';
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
    const where=await page.evaluate("(()=>{const s=__polydrift.game.state,c=__polydrift.player(s);return {s:c.s,x:c.x,speed:c.speed,heading:c.ice?.heading,relay:s.basinRelay}})()").catch(()=>null);
    throw new Error(expr + ' unavailable ' + JSON.stringify({where,logs:page.logs.slice(-8)}));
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
    const {RELAY,relayLineOffset,foundryLead,floodLead,floodRunout,riftLeeLead,riftPumpLead}=await import('/src/game/basin-relay.js');
    const {riftCatchBounds}=await import('/src/game/basin-current.js');
    Object.defineProperty(navigator,'getGamepads',{value:()=>{
      const {game,player}=__polydrift,s=game.state;
      if(!s?.basinRelay||!game.playing)return [];
      const c=player(s),v=c.speed,now=worldOf(s.route,c.s,c.x);
      const look=c.s+Math.max(22,v*.63); const lane=RELAY.gates[2].lanes[globalThis.relayLine];
      let bias=lane?relayLineOffset(lane,look):0;
      if(s.basinRelay.variant==='foundry'&&c.s<6810)bias=foundryLead(look,globalThis.relayLine===1?1:-1);
      if(s.basinRelay.variant==='floodgate'&&c.s<7370)bias=floodLead(look,globalThis.relayLine);
      if(globalThis.earlyGateProof&&c.s<6500)bias=c.s<6413?33:12;
      if(globalThis.foundryContact&&!s.basinRelay.foundryContact&&c.s<6660)bias=0;
      if(c.s>=7370&&c.s<(s.basinRelay.variant==='floodgate'?7930:7720)){
        const fade=Math.min(1,Math.max(0,(7720-c.s)/105));
        bias=s.basinRelay.variant==='floodgate'?floodRunout(Math.min(7905,look),globalThis.relayLine):(globalThis.relayLine===1?13:-5)*fade;
      }
      if(s.basinRelay.variant==='rift-tide'){
        if(globalThis.relayLine===0&&look>=7440&&look<7930)bias=riftLeeLead(look);
        if(globalThis.relayLine===1&&c.s>=7585&&c.s<7840){
          const [l,r]=riftCatchBounds(look); bias=(l+r)*.5*Math.min(1,Math.max(0,(7875-look)/60));
        }
        if(look>=8080)bias=riftPumpLead(Math.min(8740,look));
      }
      if(globalThis.relayShunt&&s.basinRelay.runoutMiss)bias=-18;
      const aim=worldOf(s.route,look,bias);
      const heading=Math.atan2(aim.x-now.x,aim.z-now.z);
      const steer=.75*wrapAngle(heading-(c.ice&&v>1?Math.atan2(c.ice.vx,c.ice.vz):now.a))+
        .25*wrapAngle(heading-(c.ice?.heading??now.a))-.1*(c.ice?.omega??0);
      const bend=Math.abs(wrapAngle(worldOf(s.route,c.s+v*1.14+25,0).a-now.a));
      const raw=(bend<.27?122:bend<.55?104:bend<.8?89:66)*.85;
      const braking=s.basinRelay.variant==='rift-tide'?(globalThis.relayLine===0?7640:7674):globalThis.relayEarly?7650:RELAY.brakeCue;
      const target=globalThis.earlyGateProof&&c.s<6500?36:s.basinRelay.variant==='rift-tide'&&c.s>=8060?(c.s<8610?40:49):s.basinRelay.variant==='floodgate'&&s.basinRelay.runoutMiss?(globalThis.relayShunt?51:60):globalThis.foundryContact&&c.s>=6480&&c.s<6690?34:!globalThis.relayFast&&c.s>=braking?60:(s.basinRelay.variant==='foundry'||s.basinRelay.variant==='floodgate')&&c.s>=6430&&c.s<6720?Math.min(raw,s.basinRelay.variant==='floodgate'?56:globalThis.relayLaunch?56:79):raw;
      return [{id:'relay-proof',index:0,connected:true,mapping:'standard',axes:[Math.abs(steer)>.048?Math.sign(steer):0,0,0,0],
        buttons:Array.from({length:17},(_,i)=>({pressed:i===6?v>target+3:i===7?v<target:i===5&&((globalThis.relayLaunch&&c.s<RELAY.spawn+195)||(globalThis.relayJet&&c.s>=RELAY.jetCue&&c.s<RELAY.gates[3].at)),value:0}))}];
    }});
    document.querySelector('[data-route=monza]').click();
    document.querySelector('[data-mode=gp]').click();
    document.querySelector('#roadModeStart').value='grip';
    document.querySelector('#basinRelayTerrain').value='${course}';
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
  for(const [key,offset,jet,expect] of [['left',0,false,'LEFT LINE'],['right',1,false,'RIGHT LINE'],['recovery',1,false,'RIGHT LINE']].filter(([id])=>(!earlyOnly||id==='recovery')&&(!foundryContact||id==='left')&&(!brakeProof||id==='right')&&(!(islandProof||collectorProof)||id!=='recovery')&&(islandProof!=='right'||id==='right'))){
    const first=earlyOnly||brakeProof||islandProof==='right'||key==='left';
    if(coaching){
      if(key==='right')await page.evaluate("document.querySelector('#overBack').click()");
      await page.evaluate(`document.querySelector('[data-menu-page=challenges]').click();
        document.querySelector('#basinRelayCoach').value='${key==='right'?'amber':'cyan'}';
        document.querySelector('#basinRelayCoach').dispatchEvent(new Event('change'));`);
      if(first){
        assert.match(await page.evaluate("document.querySelector('#basinRelayBrief').textContent"),/early cyan boards/);
        await page.evaluate("document.getElementById('basinRelayBrief').scrollIntoView({block:'center'})");
        await shot('cyan-brief');
      }
    }
    if(ghostProof&&key==='recovery')await page.evaluate("document.querySelector('#basinRelayGhost').checked=false");
    await page.evaluate('globalThis.foundryContact='+foundryContact+';globalThis.relayLine='+offset+';globalThis.relayJet='+jet+';globalThis.earlyGateProof='+(earlyGateProof&&key==='recovery')+';globalThis.relayFast='+(key==='recovery'&&!earlyGateProof)+';globalThis.relayShunt='+(key==='recovery'&&process.env.RELAY_SHUNT==='1')+';globalThis.relayEarly='+(key==='left')+';globalThis.relayLaunch='+collectorProof+';'+
      (first||(coaching&&key==='right')?"document.querySelector('[data-menu-page=challenges]').click();document.querySelector('#basinRelay').click()":
      'document.querySelector("#retryResult").click()'));
    await wait(relay+' && '+state+'.lights<60');
    if(floodgate)await page.evaluate(`(()=>{
      clearInterval(globalThis.floodTrack);
      globalThis.floodWitness={walls:[],passes:[]};
      let last=0;
      globalThis.floodTrack=setInterval(()=>{
        const s=__polydrift.game.state, r=s?.basinRelay;
        if(!r||!__polydrift.game.playing)return;
        const c=__polydrift.player(s);
        if(r.walls>last){if(floodWitness.walls.length<8)floodWitness.walls.push([r.walls,c.s,c.x]);last=r.walls;}
        const n=floodWitness.passes.length;
        if(n<2&&c.s>=([6542,6685][n]))floodWitness.passes.push([c.s,c.x]);
      },12);
    })()`);
    assert.equal(await page.evaluate(relay+'.variant'),floodgate?'floodgate':foundry?'foundry':course==='rift-tide'?'rift-tide':'tidal-reach');
    if(floodgate||foundry||course==='rift-tide')assert.equal(await page.evaluate(state+".route.basinVariant"),'rift-cut');
    assert.equal(await page.evaluate(car+'.s'),6160);
    assert.equal(await page.evaluate(relay+'.coach'),coaching?(first?'cyan':'amber'):'off');
    if(guideGhostProof){
      const ref=await page.evaluate(relay+'.reference');
      if(key==='recovery'){
        assert.equal(ref.variant,'rift-tide');
        assert.ok(ref.tape.length>100);
        assert.equal(ref.gateTicks.at(-1),rows.right.gridTicks);
        assert.equal(ref.points,rows.right.points);
        assert.notEqual(ref.points,rows.left.points);
        await page.evaluate("(async()=>{globalThis.guideGhostPose=(await import('/src/game/basin-relay.js')).relayGhostPose})()");
        await wait("!!guideGhostPose("+relay+","+state+".tick) && "+car+".s>6230");
        await shot("amber-guide-ghost");
      }else assert.equal(ref,null);
    }
    if(key!=='left')await page.evaluate('globalThis.relayProbe=setInterval(()=>{const g=__polydrift.game;if(g.playing&&g.state.basinRelay&&__polydrift.player(g.state).s>=6810){clearInterval(relayProbe);document.querySelector("[data-road-mode=grip]").click()}},16)');
    if(floodgate){
      await wait(car+'.s>6450 && '+car+'.s<6510');
      assert.match(await page.evaluate(hud+'.textContent'),/FLOODGATES/);
      await shot('floodgate-approach-'+key);
    }
    if(earlyGateProof&&key==='recovery'){
      await wait(relay+'.earlyGateMiss===0');
      assert.match(await page.evaluate(hud+'.textContent'),/APPROACH MERGE/);
      await shot('approach-merge');
      await wait(relay+'.splits.length===1 && '+relay+'.earlyGateMiss===null');
      assert.equal(await page.evaluate(relay+'.misses'),1);
      assert.equal(await page.evaluate(relay+'.ghostTape'),null);
    }
    if(foundry){
      await wait(car+'.s>6470 && '+car+'.s<6535');
      assert.match(await page.evaluate(hud+'.textContent'),/FOUNDRY SPLIT/);
      await shot('foundry-approach-'+key);
      if(collectorProof){
        await wait(car+'.s>=6610 && '+car+'.s<6660');
        const live=await page.evaluate('({x:'+car+'.x,s:'+car+'.s,fuel:'+car+'.ice.charge,extra:'+relay+'.collectorCharge||0,cue:'+hud+'.textContent})');
        if(key==='left'){assert.ok(live.extra>.12,JSON.stringify(live));assert.match(live.cue,/COLLECTOR \/ RELEASE JET/);}
        else assert.equal(live.extra,0);
        await shot('foundry-collector-'+key);
      }
    }
    if(ghostProof){
      await page.evaluate("(async()=>{globalThis.practiceGhostPose=(await import('/src/game/basin-relay.js')).relayGhostPose})()");
      const probe="(()=>{const s=__polydrift.game.state,c=__polydrift.player(s),r=s.basinRelay,g=practiceGhostPose(r,s.tick);return {live:g&&[g.s,g.x],mine:[c.s,c.x],toggle:r.showGhost,ranked:s.ghost,tape:r.reference?.tape?.length??0};})()";
      const visible=await page.evaluate(probe);
      assert.equal(visible.ranked,null);
      if(key==='left')assert.deepEqual([visible.live,visible.tape],[null,0]);
      else{
        assert.ok(visible.tape>100);
        assert.equal(visible.toggle,key==='right');
        if(key==='right'){
          assert.ok(visible.live&&Math.abs(visible.live[1]-visible.mine[1])>5,JSON.stringify(visible));
          await shot('practice-ghost-crosscut');
        }else assert.equal(visible.live,null);
      }
    }
    if(foundryContact){
      await wait(relay+'.foundryContact===true');
      assert.match(await page.evaluate(hud+'.textContent'),/CASTING BED HIT/);
      await shot('foundry-contact');
      await page.evaluate('document.querySelector("[data-road-mode=grip]").click()');
    }
    if((floodgate||foundry||course==='rift-tide')&&key==='left'){
      await wait(car+'.s>7280');
      assert.match(await page.evaluate(hud+'.textContent'),/NARROW RIFT/);
      await shot('rift-neck');
    }
    if(floodgate){
      await wait(car+'.s>=7560 && '+car+'.s<7610');
      const witness=await page.evaluate('({x:'+car+'.x,hud:'+hud+'.textContent})');
      assert.ok(offset===0?witness.x<0:witness.x>8,JSON.stringify(witness));
      assert.match(witness.hud,offset===0?/STAY SHELTERED/:/USE CURRENT/);
      await shot('spillway-route-'+key);
      await wait(car+'.s>=7730 && '+car+'.s<7790');
      const brakeLane=await page.evaluate('({x:'+car+'.x,hud:'+hud+'.textContent})');
      assert.ok(offset===0?brakeLane.x<-2.75:brakeLane.x>2.75,JSON.stringify(brakeLane));
      assert.match(brakeLane.hud,/BRAKE IN LANE|HOLD LANE/);
      await shot('braking-caisson-'+key);
    }
    if(foundry&&collectorProof){
      await wait(car+'.s>=7512 && '+car+'.s<7575');
      const side=await page.evaluate(car+'.x');
      assert.ok(key==='left'?side<0:side>7,side);
      assert.match(await page.evaluate(hud+'.textContent'),/EXHAUST PUSHES OUT/);
      await shot('foundry-exhaust-'+key);
    }
    if(key==='right'&&!floodgate&&!collectorProof){
      await wait(car+'.s>7520');
      assert.match(await page.evaluate(hud+'.textContent'),/RIGHT CURRENT/);
      await shot('tidal-runout');
    }
    if(islandProof&&key==='left'){
      await wait(car+'.s>7468');
      await shot('spillway-left');
    }
    if(brakeProof){
      await wait(car+'.s>7745 && '+car+'.s<7900');
      const cue=await page.evaluate(hud+'.textContent');
      assert.match(cue,/(?:BRAKE|PACE OK) (?:>)?\d+\/250 KM\/H \/ (?:CENTERED|MOVE LEFT|MOVE RIGHT)/);
      console.log('live gantry cue',cue);
      await shot('gantry-approach');
    }
    if(floodgate&&key==='left'&&process.env.RELAY_LANDMARK_PROOF==='1'){
      await wait(car+'.s>=7840 && '+car+'.s<7900');
      await shot('floodgate-service-bridge');
    }
    if(floodgate&&key==='recovery'){
      await wait(relay+'.apronTick!=null && '+relay+'.result===null');
      assert.match(await page.evaluate(hud+'.textContent'),/DRAINAGE RETURN/);
      await shot('drainage-return');
    }
    if(course==='rift-tide'){
      await wait(car+'.s>=8340 && '+car+'.s<8370');
      const intake=await page.evaluate('({s:'+car+'.s,x:'+car+'.x,hud:'+hud+'.textContent})');
      assert.ok(intake.x>3,JSON.stringify(intake));
      assert.match(intake.hud,/KEEP RIGHT OF THE INTAKES/);
      await shot('pump-intake-'+key);
      await wait(car+'.s>=8560 && '+car+'.s<8590');
      const house=await page.evaluate('({s:'+car+'.s,x:'+car+'.x,hud:'+hud+'.textContent})');
      assert.ok(house.x<-3,JSON.stringify(house));
      assert.match(house.hud,/CROSS LEFT/);
      await shot('pump-house-'+key);
      console.log('normal pump sector',JSON.stringify({key,intake,house}));
    }
    await wait(relay+'.result!==null && !__polydrift.game.playing');
    const row=await receipt();rows[key]=row;
    if(guideGhostProof&&key!=='recovery')assert.match(await page.evaluate("document.querySelector('#overText').textContent"),/First clean run saved for this terrain and line guide/);
    if(floodgate&&process.env.RELAY_REFERENCE_PROOF==='1'){
      const resultText=await page.evaluate("document.querySelector('#overText').textContent");
      const ref=await page.evaluate(relay+'.reference');
      if(key==='left'){
        assert.equal(ref,null);
        assert.match(resultText,/First clean run saved/);
      }else{
        assert.equal(ref.variant,'floodgate');
        assert.equal(ref.gateTicks.at(-1),rows.left.gridTicks);
        assert.equal(ref.points,rows.left.points);
        assert.match(resultText,key==='recovery'?/not compared at the gantry/:/banked points vs reference/);
      }
    }
    if(floodgate){
      row.housings=await page.evaluate('globalThis.floodWitness');
      assert.deepEqual(row.floodSides,[offset===0?'LEFT':'RIGHT','LEFT']);
      assert.equal(row.floodContact,0);
      assert.match(await page.evaluate("document.body.textContent"),offset===0?/OUTSIDE ARC/:/CROSS-CUT/);
    }
    if(collectorProof){
      row.collectorCharge=await page.evaluate(relay+'.collectorCharge||0');
      assert.ok(key==='left'?row.collectorCharge>.18:row.collectorCharge===0,JSON.stringify(row));
      assert.ok(row.launch.charge<.78,JSON.stringify(row.launch));
    }
    console.log(key,JSON.stringify(row));
    if(floodgate){
      const pass=row.housings.passes;
      assert.equal(pass.length,2);
      assert.ok((offset===0?pass[0][1]<-6.5:pass[0][1]>.5)&&pass[1][1]<1.5,JSON.stringify(pass));
    }
    if(foundry)assert.equal(row.foundrySide,offset===0?'CASTING BED LEFT':'CASTING BED RIGHT');
    assert.equal(row.line,expect);
    assert.equal(row.misses,key==='recovery'?1:0);
    if(foundryContact){assert.ok(row.walls>0&&row.foundryContact);assert.match(await page.evaluate('document.body.textContent'),/AFTER CONTACT/);}
    else if(!floodgate)assert.equal(row.walls,0);
    if(earlyGateProof&&key==='recovery')assert.deepEqual(row.earlyGateMisses,['APPROACH']);
    assert.equal(row.runout,key==='recovery'&&!earlyGateProof?(floodgate?(process.env.RELAY_SHUNT==='1'?'LEFT SERVICE SHUNT':'DRAINAGE RETURN'):'ESCAPE APRON'):'SERVICE GANTRY');
    const end=course==='rift-tide'?8740:key==='recovery'&&!earlyGateProof?(floodgate?8240:8150):7930;
    if(course==='rift-tide'){assert.equal(row.finishGate,'TIDE PUMP LOCK');assert.equal(row.splits.length,5);}
    assert.ok(row.distance>=end&&row.distance<end+(floodgate&&key==='recovery'?150:15));
    if(floodgate&&key==='recovery'){assert.ok(row.apronTick>0&&row.gridTicks>row.apronTick&&row.entryKmh>250);await shot('drainage-result');}
    if(key==='left')assert.equal(row.tidalTicks,0);
    else assert.ok(row.tidalTicks>45&&row.moves.length===1&&row.moves[0].to==='grip');
    assert.equal(row.jetTicks,0);
  }
  assert.equal(await page.evaluate("localStorage.getItem('polydrift.rocket-basin.best.pass')"),'7654321');
  assert.deepEqual(await page.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('polydrift.rocket-basin.best.'))"),['polydrift.rocket-basin.best.pass']);
  await page.evaluate('document.querySelector("#overBack").click()');
  assert.equal(await page.evaluate("document.querySelector('[data-route=monza]').classList.contains('active')"),true);
  await page.evaluate('document.querySelector("#start").click()');
  assert.equal(await page.evaluate(state+'.mode'),'gp');
  assert.ok(await page.evaluate('!'+relay+' && !'+state+'.drift'));
  assert.deepEqual(page.logs.filter(l=>l.level==='error'),[]);
  if(floodgate)for(const [key,row] of Object.entries(rows))assert.equal(row.walls,0,key+' never touched a housing or wall');
  console.log(JSON.stringify(rows));
} finally {
  if (page) await page.close().catch(() => {});
  browser?.kill();
  server.close();
}
