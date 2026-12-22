import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const port=42173;
const server=spawn(process.execPath,['tools/preview.mjs'],{env:{...process.env,POLYDRIFT_PORT:String(port)},windowsHide:true});
let browser;
try{
 for(let i=0;i<30;i++){try{if((await fetch('http://127.0.0.1:'+port)).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-webgpu','--no-first-run','--disable-background-networking']});
 const page=await browser.newPage({viewport:{width:1152,height:700}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:')?r.continue():r.abort());
 await page.goto('http://127.0.0.1:'+port+'/?drift-test=1&sky=plasma');
 await page.waitForFunction(()=>window.__polydrift);
 await page.locator('#roadModeStart').selectOption('grip');
 await page.locator('#start').click();
 await page.keyboard.down('ArrowUp');
 await page.waitForFunction(()=>__polydrift.player(__polydrift.game.state).speed>=17);
 const state=()=>page.evaluate(()=>{const {game,player,renderer}=__polydrift,s=game.state,c=player(s);return {mode:s.drift.handling,changes:s.drift.modeChanges,frames:renderer.rt.frames,warnings:[...renderer.rt.warnings],adapter:renderer.rt.adapterInfo,speed:c.speed,boost:c.ice.boost,charge:c.ice.charge};});
 assert.equal((await state()).mode,'grip');
 await page.keyboard.down('ArrowRight');await page.keyboard.down('Space');
 await page.keyboard.press('2');await page.waitForFunction(()=>__polydrift.game.state.drift.handling==='slide');
 await page.keyboard.press('x');await page.waitForFunction(()=>__polydrift.player(__polydrift.game.state).ice.boost>0);
 await page.keyboard.press('3');await page.waitForFunction(()=>__polydrift.game.state.drift.handling==='ice');
 assert.equal(await page.locator('[data-road-mode=ice]').getAttribute('aria-pressed'),'true');
 await page.keyboard.up('Space');await page.keyboard.up('ArrowRight');await page.keyboard.up('ArrowUp');
 await page.screenshot({path:process.env.POLY_OUT+'/live-ice.png'});
 await page.locator('[data-road-mode=grip]').click();
 await page.waitForFunction(()=>__polydrift.game.state.drift.handling==='grip');
 await page.screenshot({path:process.env.POLY_OUT+'/live-grip.png'});
 const result=await state();assert.equal(result.changes.length,3);assert.ok(result.adapter);assert.deepEqual(result.warnings,[]);assert.deepEqual(errors,[]);console.log(JSON.stringify(result));
}finally{await browser?.close();server.kill();}

