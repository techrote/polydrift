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
    const{worldOf}=await import('/src/game/state.js');
    const{wrapAngle}=await import('/src/game/ice-kart.js');
    globalThis.catchProfile={at:1710,hold:24,useX:false};
    let trial=null,atTick=null;
    Object.defineProperty(navigator,'getGamepads',{value:()=>{
      const {game,player}=__polydrift,s=game.state;
      if(!s?.coastCatch||!game.playing||s.lights>0)return [];
      if(trial!==s.coastCatch){trial=s.coastCatch;atTick=null;}
      const c=player(s),v=c.speed,now=worldOf(s.route,c.s,c.x);
      if(atTick===null&&c.s>=catchProfile.at)atTick=s.tick;
      const pulsing=atTick!==null&&s.tick-atTick<catchProfile.hold;
      const swap=catchProfile.useX&&atTick!==null&&s.tick-atTick>=catchProfile.hold&&s.tick-atTick<catchProfile.hold+10;
      const aim=worldOf(s.route,c.s+Math.max(22,v*.63),0),heading=Math.atan2(aim.x-now.x,aim.z-now.z);
      const steer=.75*wrapAngle(heading-Math.atan2(c.ice?.vx||0,c.ice?.vz||1))+
        .25*wrapAngle(heading-(c.ice?.heading??now.a))-.1*(c.ice?.omega??0);
      const bend=Math.abs(wrapAngle(worldOf(s.route,c.s+v*1.14+25,0).a-now.a));
      const brakeApron=catchProfile.recover&&s.coastCatch.gate?.margin<0&&c.s<1868;
      const target=brakeApron?61:(bend<.27?122:bend<.55?104:bend<.8?89:66)*.72;
      return [{id:'catch-proof',index:0,connected:true,mapping:'standard',axes:[pulsing?1:Math.abs(steer)>.048?Math.sign(steer):0,0,0,0],
        buttons:Array.from({length:17},(_,i)=>({pressed:i===0?pulsing:i===3?swap:i===6?pulsing||v>target+3:i===7?!pulsing&&v<target:false,value:0}))}];
    }});
    document.querySelector('[data-route=monza]').click();
    document.querySelector('[data-mode=gp]').click();
    localStorage.setItem('polydrift.rocket-basin.best.coast','7654321');
  })()`);
  const receipt=()=>page.evaluate("({...__polydrift.game.state.coastCatch.result,heading:__polydrift.game.state.drift.handling,title:document.querySelector('#overTitle').textContent,pb:localStorage.getItem('polydrift.rocket-basin.best.coast')})");
  const done="!!__polydrift.game.state.coastCatch?.result && !__polydrift.game.playing";
  await page.evaluate("document.querySelector('[data-menu-page=challenges]').click();document.querySelector('#coastCatch').click()");
  await wait("!!__polydrift.game.state.coastCatch && __polydrift.game.playing");
  assert.equal(await page.evaluate('__polydrift.game.state.drift.handling'),'slide');
  await wait(done); const lateSlide=await receipt();
  assert.ok(!lateSlide.cleared&&lateSlide.margin<0&&lateSlide.walls===0&&!lateSlide.recovered&&lateSlide.recovery.margin>0&&lateSlide.recovery.speed>72,JSON.stringify(lateSlide));
  await page.evaluate("catchProfile.useX=true;document.querySelector('#retryResult').click()");
  await wait("__polydrift.game.playing && __polydrift.game.state.coastCatch && !__polydrift.game.state.coastCatch.gate");
  await wait("__polydrift.player(__polydrift.game.state).s>1758");
  if(process.env.COAST_CATCH_SCREENSHOT){
    const shot=await page.send('Page.captureScreenshot',{format:'png'});
    await fs.writeFile(process.env.COAST_CATCH_SCREENSHOT,Buffer.from(shot.data,'base64'));
  }
  await wait(done); const lateX=await receipt();
  assert.ok(lateX.cleared&&lateX.heading==='x'&&lateX.walls===0,JSON.stringify(lateX));
  await page.evaluate("catchProfile={at:1690,hold:19,useX:false};document.querySelector('#retryResult').click()");
  await wait("__polydrift.game.playing && __polydrift.game.state.coastCatch && !__polydrift.game.state.coastCatch.gate");
  await wait(done); const earlySlide=await receipt();
  assert.ok(earlySlide.cleared&&earlySlide.heading==='slide'&&earlySlide.pb==='7654321',JSON.stringify(earlySlide));
  await page.evaluate("catchProfile={at:1710,hold:24,useX:false,recover:true};document.querySelector('#retryResult').click()");
  await wait("__polydrift.game.playing && __polydrift.game.state.coastCatch?.gate?.margin<0 && !__polydrift.game.state.coastCatch.recovery");
  if(process.env.COAST_CATCH_SCREENSHOT){
    const shot=await page.send('Page.captureScreenshot',{format:'png'});
    await fs.writeFile(process.env.COAST_CATCH_SCREENSHOT.replace(/\.png$/,'-recovery.png'),Buffer.from(shot.data,'base64'));
  }
  await wait(done); const apron=await receipt();
  assert.equal(apron.offset,lateSlide.offset);
  assert.ok(apron.recovered&&!apron.cleared&&!apron.bankedLine&&apron.walls===0&&apron.pb==='7654321',JSON.stringify(apron));
  await page.evaluate("document.querySelector('#overBack').click()");
  assert.ok(await page.evaluate("document.querySelector('[data-route=monza]').classList.contains('active') && document.querySelector('[data-mode=gp]').classList.contains('active')"));
  assert.deepEqual(page.logs.filter(row=>row.level==='error'),[]);
  console.log(JSON.stringify({lateSlide,lateX,earlySlide,apron}));

}finally{
  await page?.close();browser?.kill();await new Promise(resolve=>server.close(resolve));
}
