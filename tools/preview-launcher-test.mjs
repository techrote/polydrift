import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import http from 'node:http';
import {cp,mkdtemp,rm,appendFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {promisify} from 'node:util';
import {createPreview,previewIdentity,selectPreview} from './preview.mjs';

const here=fileURLToPath(new URL('../',import.meta.url));
const listen=(s,p)=>new Promise((resolve,reject)=>{
  const fail=err=>reject(err);
  s.once('error',fail);
  s.listen(p,'127.0.0.1',()=>{s.removeListener('error',fail);resolve(s.address().port);});
});
const close=s=>new Promise(resolve=>s.close(resolve));
const exec=promisify(execFile);
const old=http.createServer((req,res)=>res.end('<title>POLYDRIFT / Cloudline</title>'));
const patch=await mkdtemp(path.join(tmpdir(),'polydrift-launcher-proof-'));
let fresh;
try {
  let first;
  try {first=await listen(old,41728);}
  catch (error) {
    if(error.code!=='EADDRINUSE')throw error;
    // Do not disturb the real user's preview if the default port is occupied.
    first=await listen(old,0);
  }
  assert.ok(first<65535);
  const original=await (await fetch('http://127.0.0.1:'+first+'/')).text();
  assert.match(original,/POLYDRIFT \/ Cloudline/);
  await assert.rejects(selectPreview(here,first,()=>assert.fail('must not replace the old listener'),first),/Could not start this Polydrift checkout/);
  let starts=0;
  const address=await selectPreview(here,first,async port=>{
    starts++;
    fresh=await createPreview(here);
    await listen(fresh,port);
  });
  assert.equal(starts,1);
  assert.notEqual(new URL(address).port,String(first));
  assert.equal(await (await fetch('http://127.0.0.1:'+first+'/')).text(),original,'old title server remains untouched');
  assert.equal(await selectPreview(here,first,()=>assert.fail('should reuse right build')),address);

  const home=await fetch(address);
  assert.equal(home.status,200);
  assert.equal(home.headers.get('content-security-policy'),"connect-src 'self'");
  assert.match(await home.text(),/Local-only preview: shared scores and ghosts are unavailable\./);
  assert.equal((await fetch(address+'highscores',{method:'POST'})).status,405);
  assert.equal((await fetch(address+'ghost')).status,404);
  assert.equal((await fetch(address+'src/main.js')).status,200);
  const remote=await (await fetch(address+'.well-known/polydrift-preview')).json();
  assert.equal(remote.identity,await previewIdentity(here));

  for(const f of ['index.html','styles.css','manifest.webmanifest','tools','src','icons'])
    await cp(path.join(here,f),path.join(patch,f),{recursive:true});
  const before=await previewIdentity(patch);
  assert.notEqual(before,remote.identity,'same bytes at another checkout is not this checkout');
  await appendFile(path.join(patch,'src/config.js'),'\n// changed test worktree bytes\n');
  assert.notEqual(await previewIdentity(patch),before,'changing delivered source changes the identity');

  if(process.platform==='win32'){
    const {stdout}=await exec('cmd.exe',['/d','/c','call','Open Polydrift.cmd','--print-url'],{
      cwd:here,env:{...process.env,POLYDRIFT_PORT:String(first)},windowsHide:true
    });
    assert.equal(stdout.trim(),address,'the actual Windows launcher verified and reused the right build');
  }
  console.log('Launcher passed: wrong title listener on '+first+' left intact; verified '+address+' reused; local-only HTTP policy and content/build identities checked.');
} finally {
  if(fresh)await close(fresh);
  await close(old);
  if (path.dirname(path.resolve(patch))===path.resolve(tmpdir()) && path.basename(patch).startsWith('polydrift-launcher-proof-')) {
    await rm(patch,{recursive:true,force:true});
  }
}
