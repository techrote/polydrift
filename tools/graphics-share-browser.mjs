import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import http from 'node:http';

const root=new URL('../',import.meta.url);
const html=await readFile(new URL('index.html',root),'utf8');
const dialog=html.match(/<dialog id="graphicsDialog"[\s\S]*?<\/dialog>/)?.[0];
assert.ok(dialog?.includes('graphicsShareText'),'stock did not expose a share panel');
const startup='<html><body><button data-open-graphics>Graphics</button><span id="graphicsSummary"></span>'+dialog+
  '<script type="module">import {wireGraphics} from "/settings.js";const mock={setVisualSettings(values,look){window.active={values,look};}};window.MimirPrettyPlasma={entries:[{id:"kinetic:VOID HALO",group:"Test",name:"Void Halo"},{id:"test:Violet",group:"Test",name:"Violet"}]};wireGraphics({graphics:location.search.includes("fallback")?null:mock,query:new URLSearchParams(),onChange(){}});window.wired=true;</script>';
const listen=s=>new Promise(resolve=>s.listen(0,'127.0.0.1',()=>resolve(s.address().port)));
const tmp=http.createServer();
process.env.CHROME_PORT=String(await listen(tmp));await new Promise(r=>tmp.close(r));
const {launch,open,sleep}=await import('./browser.js');
const js=await readFile(new URL('src/graphics-settings.js',root));
const server=http.createServer((req,res)=>{
 if(req.url==='/settings.js'){res.setHeader('Content-Type','text/javascript');return res.end(js);}
 res.setHeader('Content-Type','text/html');res.end(startup);
});
const port=await listen(server),url='http://127.0.0.1:'+port+'/';
let br,p;
try{
 br=await launch({width:390,height:740});p=await open(url,{width:390,height:740});
 await p.send('Page.enable');
 const wait=async()=>{for(let i=0;i<120;i++){if(await p.evaluate('!!window.wired'))return;await sleep(40);}throw Error('Graphics dialog did not wire');};
 const prep=()=>p.evaluate("document.querySelector('[data-open-graphics]').click(); document.querySelector('.fx-share').open=true");
 const current=()=>p.evaluate('window.active');
 const click=id=>p.evaluate('document.getElementById('+JSON.stringify(id)+').click()');
 const paste=code=>p.evaluate('document.getElementById("graphicsShareText").value='+JSON.stringify(code));
 await wait();await prep();
 await p.evaluate("document.querySelector('[data-visual-preset=\"Fever dream\"]').click();const e=document.getElementById('plasmaLook');e.value='test:Violet';e.dispatchEvent(new Event('change'));const fog=document.getElementById('fx-fogAmount');fog.value='.5';fog.dispatchEvent(new Event('input'));");
 const original=await current();assert.equal(original.values.fogAmount,.5);assert.equal(original.look,'test:Violet');
 await click('exportGraphicsLook');
 const source=await p.evaluate("document.getElementById('graphicsShareText').value");
 const data=JSON.parse(source);assert.deepEqual(Object.keys(data),['format','version','look','values']);
 assert.deepEqual(data.values,original.values);
 assert.equal(await p.evaluate("document.getElementById('graphicsShareText').selectionEnd"),source.length);
 await click('resetGraphics');assert.notDeepEqual(await current(),original);
 for(const code of ['{invalid',JSON.stringify({...data,version:99}),JSON.stringify({...data,look:'wrong'}),JSON.stringify({...data,values:{...data.values,fogAmount:5}})]){
   await paste(code);const before=await current();const storage=await p.evaluate("localStorage.getItem('polydrift.graphics.v2')");
   await click('importGraphicsLook');assert.deepEqual(await current(),before);
   assert.equal(await p.evaluate("localStorage.getItem('polydrift.graphics.v2')"),storage);
 }
 await paste(source);await click('importGraphicsLook');assert.deepEqual(await current(),original);
 assert.match(await p.evaluate("document.getElementById('graphicsSummary').textContent"),/^Custom/);
 await p.send('Page.navigate',{url});await wait();assert.deepEqual(await current(),original);
 await p.send('Page.navigate',{url:url+'?fallback'});await wait();await prep();
 assert.equal(await p.evaluate("document.getElementById('importGraphicsLook').matches(':disabled')"),true);
 assert.deepEqual(p.logs.filter(x=>x.level==='error'&&!/Failed to load resource/.test(x.text)),[]);
 console.log('Graphics share: real dialog controls, exact round trip, invalid inputs unchanged, reload and disabled fallback passed (mock renderer).');
}finally{await p?.close().catch(()=>{});br?.kill();server.close();}
