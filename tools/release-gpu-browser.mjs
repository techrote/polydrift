import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('..',import.meta.url));
const listen=s=>new Promise(resolve=>s.listen(0,'127.0.0.1',()=>resolve(s.address().port)));
const stop=s=>new Promise(resolve=>s.close(resolve));
const debug=http.createServer();
process.env.CHROME_PORT=String(await listen(debug));
await stop(debug);
const {launch,open,sleep}=await import('./browser.js');
const types={'.html':'text/html','.css':'text/css','.js':'application/javascript','.png':'image/png','.json':'application/json'};
const server=http.createServer(async(request,response)=>{
  try {
    const pathname=decodeURIComponent(new URL(request.url,'http://localhost').pathname);
    const file=path.resolve(root,pathname.slice(1)||'index.html');
    if (path.relative(root,file).startsWith('..')) return response.writeHead(403).end();
    response.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');
    response.end(await fs.readFile(file));
  } catch { response.writeHead(404).end(); }
});
let browser,page;
const results=[];
try {
  const port=await listen(server);
  const angle=process.env.POLY_GPU_ANGLE||(process.platform==='win32'?'d3d11':'swiftshader');
  browser=await launch({width:960,height:640,extraArgs:['--use-angle='+angle,'--enable-unsafe-webgpu','--disable-background-networking']});
  for(const mode of ['native','late','early','off']){
    page=await open('about:blank',{width:960,height:640});
    await page.send('Page.enable');
    await page.send('Network.enable');
    await page.send('Network.setBlockedURLs',{urls:['https://*']});
    await page.send('Page.addScriptToEvaluateOnNewDocument',{source:`{
      const mode=${JSON.stringify(mode)};
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(kind,...args){
        if (this.id==='screen' && !window.qaOriginal) window.qaOriginal=this;
        return get.call(this,kind,...args);
      };
      if (mode==='early' && globalThis.GPU) GPU.prototype.requestAdapter=async()=>null;
      if (mode==='late' && globalThis.GPUCanvasContext) {
        const configure=GPUCanvasContext.prototype.configure;
        GPUCanvasContext.prototype.configure=function(options) {
          configure.call(this,options);
          window.qaLateFault=true;
          throw new Error('QA after canvas is claimed');
        };
      }
    }`});
    await page.send('Page.navigate',{url:'http://127.0.0.1:'+port+'/?drift-test=1'+(mode==='off'?'&gpu=off':'')});
    const until=async expr=>{
      for(let n=0;n<180;n++){try{if(await page.evaluate(expr))return;}catch{}await sleep(100);}
      assert.fail(mode+': '+expr+' '+JSON.stringify(page.logs.slice(-6)));
    };
    await until('!!window.__polydrift');
    const state=await page.evaluate(`(()=>{
      const next=document.querySelector('#screen');
      const original=window.qaOriginal;
      return {native:typeof window.__polydrift.renderer.rt.frames==='number',
        same:next===original, focusable:next.tabIndex===0, originalPresent:!!original,
        late:!!window.qaLateFault,status:document.querySelector('#gpuStatus').textContent,
        attributes:[...next.attributes].map(a=>a.name+'='+a.value).filter(x=>!(/^(width|height|style)=/.test(x))).join('|'),
        originalAttributes:[...original.attributes].map(a=>a.name+'='+a.value).filter(x=>!(/^(width|height|style)=/.test(x))).join('|')};
    })()`);
    assert.equal(state.native,mode==='native',JSON.stringify(state));
    assert.equal(state.same,mode!=='late',JSON.stringify(state));
    assert.equal(state.late,mode==='late',JSON.stringify(state));
    assert.equal(state.attributes,state.originalAttributes);
    assert.ok(state.originalPresent&&state.focusable);
    await page.evaluate('document.querySelector("#start").click()');
    await until('window.__polydrift.game.playing && window.__polydrift.game.state.tick>12');
    assert.ok(!(page.logs||[]).find(x=>x.level==='error'),JSON.stringify(page.logs));
    results.push({mode,status:state.status,newCanvas:!state.same,gameAdvanced:true});
    await page.close();page=null;
  }
  console.log(JSON.stringify(results));
} finally {
  await page?.close();browser?.kill();await stop(server);
}
