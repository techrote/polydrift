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
const port=await listen(server),url='http://127.0.0.1:'+port+'/?gpu=off&drift-test=1';let br,p;
const summary={};
try{
 br=await launch({width:1024,height:670});p=await open('about:blank',{width:1024,height:670});
 await p.send('Page.enable');await p.send('Network.enable');await p.send('Network.setBlockedURLs',{urls:['https://*']});
 const wait=async e=>{for(let i=0;i<200;i++){if(await p.evaluate(e))return;await sleep(55);}throw Error(e+' unavailable '+JSON.stringify(p.logs.slice(-8)));};
 const nav=async()=>{await p.send('Page.navigate',{url});await wait('!!window.__polydrift && !__polydrift.game.playing');};
 const down=(code,key,n)=>p.key('keyDown',code,n,key),up=(code,key,n)=>p.key('keyUp',code,n,key);
 const tap=async(code,key,n)=>{await down(code,key,n);await up(code,key,n);};
 const read=()=>p.evaluate("({paused:__polydrift.game.paused,tick:__polydrift.game.state.tick,visible:!document.querySelector('#pause').classList.contains('hidden'),speed:__polydrift.player(__polydrift.game.state).speed})");
 const fireRepeat=()=>p.send('Input.dispatchKeyEvent',{type:'keyDown',code:'Escape',key:'Escape',windowsVirtualKeyCode:27,autoRepeat:true});
 await nav();
 await p.evaluate("document.querySelector('#start').click()");
 await wait('__polydrift.game.state.lights<=0');
 await down('KeyW','w',87);
 await wait('__polydrift.player(__polydrift.game.state).speed>=16');
 await down('Escape','Escape',27);
 summary.firstPause=await read();summary.repeats=[];
 await up('KeyW','w',87);
 for(let i=0;i<3;i++){await fireRepeat();await sleep(75);summary.repeats.push(await read());}
 await up('Escape','Escape',27);
 summary.afterRelease=await read();
 await tap('Escape','Escape',27);
 if(!(await read()).paused)await wait('__polydrift.game.state.tick>'+summary.firstPause.tick);
 summary.freshPress=await read();
 await p.evaluate("document.querySelector('#btnPause').click()");await sleep(75);summary.button=await read();
 const stable=x=>x.paused&&x.visible&&x.tick===summary.firstPause.tick&&x.speed===summary.firstPause.speed;
 summary.passed=stable(summary.firstPause)&&summary.repeats.every(stable)&&stable(summary.afterRelease)&&!summary.freshPress.paused&&!summary.freshPress.visible&&summary.freshPress.tick>summary.firstPause.tick&&summary.button.paused&&summary.button.visible;
 summary.errors=p.logs.filter(x=>x.level==='error'&&!/Failed to load resource/.test(x.text));
 await fs.writeFile(path.join(out,'pause-browser-proof.json'),JSON.stringify(summary,null,2));
 console.log(JSON.stringify(summary));
 assert.ok(summary.passed,'Holding Escape must freeze the tick until a new press');
 assert.deepEqual(summary.errors,[]);
}finally{await p?.close().catch(()=>{});br?.kill();server.close();}

