
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=process.env.POLY_MENU_ROOT ? path.resolve(process.env.POLY_MENU_ROOT) : fileURLToPath(new URL('../',import.meta.url));
const listen=server=>new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve(server.address().port)));
const stop=server=>new Promise(resolve=>server.close(resolve));
const debug=http.createServer();
process.env.CHROME_PORT=await listen(debug);
await stop(debug);
const {launch,open,sleep}=await import('./browser.js');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png'};
const server=http.createServer(async(req,res)=>{
  try {
    const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
    const file=path.resolve(root,name);
    if(path.relative(root,file).startsWith('..'))return res.writeHead(403).end();
    res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');
    res.end(await fs.readFile(file));
  } catch {res.writeHead(404).end();}
});
let browser,page;
const checks=[];
try {
  const port=await listen(server);
  browser=await launch({width:1280,height:800});
  const url='http://127.0.0.1:'+port+'/?gpu=off&drift-test=1';
  for(const width of [1280,390]){
    const height=width===390?740:800;
    page=await open('about:blank',{width,height,mobile:width===390});
    await page.send('Page.enable');
    await page.send('Network.enable');
    await page.send('Network.setBlockedURLs',{urls:['https://*']});
    await page.send('Page.navigate',{url});
    const wait=async expr=>{
      for(let i=0;i<180;i++){
        if(await page.evaluate(expr))return;
        await sleep(50);
      }
      assert.fail(expr+' / '+JSON.stringify(page.logs.slice(-6)));
    };
    const assertPage=async expr=>assert.ok(await page.evaluate(expr),expr);
    const click=async selector=>{
      const target=await page.evaluate('(s=>{const e=document.querySelector(s);if(!e?.getClientRects().length)return null;e.scrollIntoView({block:"nearest"});const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return e.contains(document.elementFromPoint(x,y))?{x,y}:null;})('+JSON.stringify(selector)+')');
      assert.ok(target,'Reachable: '+selector);
      const {x,y}=target;
      if(width===390){
        await page.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
        await page.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } else {
        await page.send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,x,y});
        await page.send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,x,y});
      }
    };
    const key=async (key,code)=>{
      const windowsVirtualKeyCode = {Escape:27,Enter:13,Space:32,Tab:9,KeyK:75}[code];
      const text = {Enter:'\r',Space:' ',KeyK:'k'}[code] || '';
      await page.send('Input.dispatchKeyEvent',{type:'keyDown',key,code,windowsVirtualKeyCode,text,unmodifiedText:text});
      await page.send('Input.dispatchKeyEvent',{type:'keyUp',key,code,windowsVirtualKeyCode});
    };
    const shot=async prefix=>{
      if(!process.env.POLY_MENU_SHOTS)return;
      const result=await page.send('Page.captureScreenshot',{format:'png'});
      await fs.writeFile(path.join(process.env.POLY_MENU_SHOTS,prefix+'-'+width+'.png'),Buffer.from(result.data,'base64'));
    };
    const nav=name=>click('[data-menu-page="'+name+'"]');
    await wait('!!globalThis.__polydrift');
    await assertPage('!document.querySelector("#menu-drive").hidden && document.querySelector("#menu-challenges").hidden && document.querySelector("#start").getBoundingClientRect().bottom <= innerHeight && document.querySelector("#menu .panel").scrollWidth <= document.querySelector("#menu .panel").clientWidth');
    await shot('drive');
    await click('.circuit-picker summary');
    await click('#circuitSearch');
    await page.send('Input.insertText',{text:'Monaco'});
    await assertPage('document.querySelector("#circuitCount").textContent==="1 circuit"');
    await click('[data-route=monaco]');
    await assertPage('!document.querySelector(".circuit-picker").open && document.querySelector("#driveSelection").textContent==="Monaco"');
    await click('[data-mode=gp]');
    await nav('records');
    await assertPage('!document.querySelector("#scoresBox").hidden && document.querySelector("#scoresLevel").textContent.toLowerCase().includes("monaco")');
    await nav('drive');
    await assertPage('document.querySelector("#routeBlurb").textContent.length>20');
    await click('#start');
    await wait('__polydrift.game.playing && document.querySelector("#menu").classList.contains("hidden")');
    const startedAt=await page.evaluate('__polydrift.game.state.tick');
    await wait('__polydrift.game.state.tick>'+String(startedAt+12));
    await key('Escape','Escape');
    await wait('__polydrift.game.paused');
    await click('#quit');
    await wait('!__polydrift.game.playing && !document.querySelector("#menu-drive").hidden');
    await nav('garage');
    await assertPage('document.querySelector("#rallyBodyPreview").getBoundingClientRect().width>0');
    await nav('settings');
    await click('#controlsBox summary');
    await assertPage('document.querySelectorAll("#keysBody tr").length===6');
    if(width===1280){
      const focus=selector=>page.evaluate('document.querySelector('+JSON.stringify(selector)+').focus()');
      const bindings='localStorage.getItem("polydrift.bindings.v1")';
      const original=await page.evaluate(bindings);

      await click('#keysBody .keyBtn');
      await assertPage('document.querySelector("#bindHint").textContent.startsWith("Press a key")');
      await nav('drive');
      await key('Tab','Tab'); // Drive -> Challenges
      await assertPage('document.activeElement.dataset.menuPage==="challenges"');
      await key('Enter','Enter');
      await assertPage('!document.querySelector("#menu-challenges").hidden');
      assert.equal(await page.evaluate(bindings),original,'Leaving Controls cancels rebind without consuming Enter');

      await key('Tab','Tab'); // Challenges -> Garage
      await key(' ','Space');
      await assertPage('!document.querySelector("#menu-garage").hidden');
      await nav('settings');
      await click('#keysBody .keyBtn');
      await click('#controlsBox summary');
      await key('Enter','Enter'); // Re-open Controls, not a driving bind.
      await assertPage('document.querySelector("#controlsBox").open');
      assert.equal(await page.evaluate(bindings),original);

      await focus('#keysBody .keyBtn');
      await key('Enter','Enter');
      await key('k','KeyK');
      assert.notEqual(await page.evaluate(bindings),original,'An intentional in-panel binding saves');
      await assertPage('document.activeElement.matches("#keysBody button") && document.querySelector("#bindHint").textContent.startsWith("Key applied")');
    }
    await click('#controlsBox summary');
    await click('.settings-graphics');
    await wait('document.querySelector("#graphicsDialog").open');
    await click('#graphicsDialog button[aria-label="Close graphics lab"]');
    await wait('!document.querySelector("#graphicsDialog").open');
    await nav('challenges');
    await assertPage('document.querySelector(".panelFooter").hidden && ["#freeBasin","#basinRelay","#sweeperTrial","#reversalLab","#jetExit","#coastCatch"].every(id=>!!document.querySelector(id)?.getClientRects().length)');
    await shot('challenges');
    await click('#coastCatch');
    await wait('__polydrift.game.playing && !!__polydrift.game.state.coastCatch');
    await key('Escape','Escape');
    await wait('__polydrift.game.paused');
    await click('#quit');
    await wait('!__polydrift.game.playing');
    await assertPage('!document.querySelector("#menu-drive").hidden && document.querySelector("#driveSelection").textContent==="Monaco" && document.querySelector("[data-mode=gp]").classList.contains("active")');
    await click('#rcModeEntry');
    await click('#rcSetup');
    await wait('document.querySelector("#rcDialog").open');
    await click('#rcClose');
    await click('#start');
    await wait('__polydrift.game.playing && !!__polydrift.game.state.rc');
    await key('Escape','Escape');
    await wait('__polydrift.game.paused');
    await click('#rcPause');
    await wait('document.querySelector("#rcDialog").open');
    await shot('rc-tuning');
    await click('#rcClose');
    if(width===1280){
      await page.evaluate('document.querySelector("#resume").focus()');
      await key(' ','Space');
    }else await click('#resume');
    await wait('!__polydrift.game.paused && __polydrift.game.playing');
    assert.deepEqual(page.logs.filter(x=>x.level==='error'),[]);
    checks.push({width,realInputs:width===390?'touch emulation + keyboard':'mouse + Tab/Enter/Space + rebind',circuit:'Monaco',coastCatch:true,rcMenuAndPause:true});
    await page.close();page=null;
  }
  console.log(JSON.stringify(checks));
} finally {
  await page?.close();browser?.kill();await stop(server);
}
