import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const [dir,out]=process.argv.slice(2);
const listen=s=>new Promise(r=>s.listen(0,'127.0.0.1',()=>r(s.address().port)));
const tmp=http.createServer();process.env.CHROME_PORT=await listen(tmp);await new Promise(r=>tmp.close(r));
const {launch,open,sleep}=await import(pathToFileURL(path.join(dir,'tools/browser.js')).href);
const server=http.createServer(async(q,s)=>{try{const n=new URL(q.url,'http://127.0.0.1').pathname.slice(1)||'index.html';const f=path.resolve(dir,n);if(!f.startsWith(dir+path.sep))return s.writeHead(403).end();s.setHeader('Content-Type',{'.js':'application/javascript','.css':'text/css','.html':'text/html','.png':'image/png'}[path.extname(f)]||'application/octet-stream');s.end(await fs.readFile(f));}catch{s.writeHead(404).end();}});
const port=await listen(server),url='http://127.0.0.1:'+port+'/?gpu=off&drift-test=1&touch=1';let br,p;
const summary={};
try{
 br=await launch({width:1024,height:670});p=await open('about:blank',{width:1024,height:670});
 await p.send('Page.enable');await p.send('Network.enable');await p.send('Network.setBlockedURLs',{urls:['https://*']});
 const wait=async e=>{for(let i=0;i<200;i++){if(await p.evaluate(e))return;await sleep(55);}throw Error(e+' unavailable '+JSON.stringify(p.logs.slice(-8)));};
 const nav=async()=>{await p.send('Page.navigate',{url});await wait('!!window.__polydrift && !__polydrift.game.playing');};
 const down=(code,key,n)=>p.key('keyDown',code,n,key),up=(code,key,n)=>p.key('keyUp',code,n,key);
 const tap=async(code,key,n)=>{await down(code,key,n);await up(code,key,n);};
 const read=()=>p.evaluate("(()=>{const {game,player}=__polydrift,s=game.state,k=player(s);return {mode:s.drift.handling,practice:s.drift.driftPractice,changes:s.drift.modeChanges,charge:k.ice?.charge,speed:k.speed,jet:k.jet,selected:[...document.querySelectorAll('#roadModeHud [aria-pressed=true]')].map(x=>x.dataset.roadMode)};})()");

 await nav();await p.evaluate("document.querySelector('#start').click()");await wait('__polydrift.game.state.lights<=0');
 await p.evaluate("document.querySelector('#stick').addEventListener('gotpointercapture',e=>window.heldPointer=e.pointerId)");
 const b=await p.evaluate("(()=>{const r=document.querySelector('#stick').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
 const x=Math.round(b.x),y=Math.round(b.y); console.log(JSON.stringify({b,target:await p.evaluate('document.elementFromPoint('+x+','+y+')?.id'),touch:await p.evaluate('document.querySelector(\'#touch\').className')}));
 await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
 await p.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+36,y:y-36,id:1}]});
 await wait("window.heldPointer && document.querySelector('#knob').style.transform.includes('calc')");
 const before=await p.evaluate("document.querySelector('#knob').style.transform");
 await p.evaluate("document.querySelector('#stick').dispatchEvent(new PointerEvent('lostpointercapture',{pointerId:window.heldPointer}))");
 await p.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+145,y:y-145,id:1}]});
 await sleep(120);
 const after=await p.evaluate("document.querySelector('#knob').style.transform");
 assert.equal(after,'translate(-50%, -50%)','lostpointercapture handler centers the active browser stick before touch ends');
 await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 assert.deepEqual(p.logs.filter(x=>x.level==='error'&&!/Failed to load resource/.test(x.text)),[]);
 await fs.writeFile(path.join(out,'capture-loss-browser.json'),JSON.stringify({before,after,cdpTouchContact:true,syntheticCaptureLossEvent:true,softwareWebGL:true},null,2));
 await fs.writeFile(path.join(out,'touch-release.png'),await p.screenshot());console.log('browser touch contact plus injected capture-loss event PASS');
}finally{await p?.close().catch(()=>{});br?.kill();server.close();}
