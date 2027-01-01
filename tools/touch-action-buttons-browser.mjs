import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';

const root=path.resolve(import.meta.dirname,'..');
const listen=s=>new Promise(r=>s.listen(0,'127.0.0.1',()=>r(s.address().port)));
const temporary=http.createServer();
process.env.CHROME_PORT=String(await listen(temporary));
await new Promise(r=>temporary.close(r));
const {launch,open,sleep}=await import('./browser.js');
const server=http.createServer(async(q,s)=>{
  try{
    const name=new URL(q.url,'http://127.0.0.1').pathname.slice(1)||'index.html';
    const file=path.resolve(root,name);
    if(!file.startsWith(root+path.sep))return s.writeHead(403).end();
    const types={'.js':'application/javascript','.css':'text/css','.html':'text/html','.png':'image/png'};
    s.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');
    s.end(await fs.readFile(file));
  }catch{s.writeHead(404).end();}
});
const port=await listen(server);
let browser,page;
try{
  browser=await launch({width:1024,height:670});
  page=await open('about:blank',{width:1024,height:670});
  const wait=async expr=>{
    for(let i=0;i<180;i++){if(await page.evaluate(expr))return;await sleep(40);}
    throw Error('Not observed: '+expr+' '+JSON.stringify(page.logs.slice(-4)));
  };
  await page.send('Page.enable');
  await page.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
  await page.send('Network.enable');
  await page.send('Network.setBlockedURLs',{urls:['https://*']});
  await page.send('Page.navigate',{url:'http://127.0.0.1:'+port+'/?gpu=off&drift-test=1&touch=1'});
  await wait('!!window.__polydrift');
  await page.evaluate(`document.querySelector('[data-route=monaco]').click(); document.querySelector('#start').click();
    for(const id of ['btnJet','btnDrift']){
      document.getElementById(id).addEventListener('pointerdown',e=>window[id+'Owner']=e.pointerId);
    }`);
  await wait('__polydrift.game.state.lights<=0');
  const point=(id,touchId)=>page.evaluate(`(()=>{const e=document.getElementById('${id}'),r=e.getBoundingClientRect();
    const x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2);
    if(document.elementFromPoint(x,y)!==e)throw Error('Touch pad not available: ${id}');
    return {x,y,id:${touchId}};})()`);
  const jet=await point('btnJet',1),brake=await point('btnDrift',2);
  const touch=(type,touchPoints)=>page.send('Input.dispatchTouchEvent',{type,touchPoints});
  const player='__polydrift.player(__polydrift.game.state)';
  await page.key('keyDown','ArrowUp',38,'ArrowUp');
  await wait(player+'.speed>=17');
  await touch('touchStart',[jet]);
  await touch('touchMove',[{...jet,x:jet.x+3}]);
  await wait('!!window.btnJetOwner && '+player+'.jet===1');
  await page.evaluate("document.getElementById('btnJet').dispatchEvent(new PointerEvent('lostpointercapture',{pointerId:btnJetOwner+1000}))");
  assert.equal(await page.evaluate("document.getElementById('btnJet').classList.contains('pressed')"),true,'foreign capture loss must not release the held jet button');
  await touch('touchStart',[{...jet,x:jet.x+3},brake]);
  await touch('touchMove',[{...jet,x:jet.x+3},{...brake,x:brake.x+3}]);
  await wait("document.getElementById('btnDrift').classList.contains('pressed')");
  await page.evaluate("document.getElementById('btnDrift').dispatchEvent(new PointerEvent('lostpointercapture',{pointerId:btnDriftOwner+1000}))");
  assert.equal(await page.evaluate("document.getElementById('btnDrift').classList.contains('pressed')"),true,'foreign capture loss must not drop held brake');
  await touch('touchEnd',[]);
  await page.key('keyUp','ArrowUp',38,'ArrowUp');
  await wait(player+'.jet===0');
  assert.equal(await page.evaluate("document.querySelectorAll('#btnDrift.pressed,#btnJet.pressed').length"),0);
  console.log('Browser: independent real contacts, ignored foreign capture loss, and normal release PASS');
}finally{
  await page?.close().catch(()=>{});
  browser?.kill();
  server.close();
}
