import http from 'node:http';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {createReadStream} from 'node:fs';
import {readFile,readdir,realpath,stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const entry=fileURLToPath(import.meta.url);
const root=fileURLToPath(new URL('../',import.meta.url));
const host='127.0.0.1';
const identityPath='/.well-known/polydrift-preview';
const format='polydrift-static-preview-v1';
const localMessage='Local-only preview: shared scores and ghosts are unavailable.';
const mime={'.html':'text/html; charset=UTF-8','.css':'text/css; charset=UTF-8','.js':'text/javascript; charset=UTF-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
const allow=/^(?:index\.html|styles\.css|manifest\.webmanifest|(?:icons|src)\/[a-z0-9_.\/-]+)$/i;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const address=port=>'http://'+host+':'+port+'/';

async function collect(directory,prefix,files) {
  for (const item of await readdir(path.join(directory,prefix),{withFileTypes:true})) {
    const name=prefix+'/'+item.name;
    if (item.isDirectory()) await collect(directory,name,files);
    else if (item.isFile() && allow.test(name)) files.push(name);
  }
}

// Use the actual delivered bytes, not a branch name, title or Git installation.
export async function previewIdentity(directory=root) {
  const home=await realpath(directory);
  const files=['index.html','styles.css','manifest.webmanifest','tools/preview.mjs'];
  for (const prefix of ['src','icons']) await collect(home,prefix,files);
  const hash=createHash('sha256').update(format+'\0'+home+'\0');
  for (const name of files.sort()) {
    const data=await readFile(path.join(home,name));
    hash.update(name+'\0'+data.length+'\0').update(data);
  }
  return hash.digest('hex');
}

export async function createPreview(directory=root) {
  const identity=Buffer.from(JSON.stringify({format,identity:await previewIdentity(directory),localOnly:true}));
  return http.createServer(async(req,res)=>{
    try {
      if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
      const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
      if(pathname===identityPath){
        res.writeHead(200,{'Content-Type':'application/json; charset=UTF-8','Content-Length':identity.length,'Cache-Control':'no-store'});
        res.end(req.method==='HEAD'?undefined:identity);return;
      }
      const name=pathname==='/'?'index.html':pathname.slice(1);
      if(!allow.test(name)||name.split('/').some(x=>x==='.'||x==='..')){res.writeHead(404).end();return;}
      const file=path.join(directory,name);
      const headers={'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'};
      if(name==='index.html'){
        const raw=await readFile(file,'utf8');
        const html=Buffer.from(raw.replace('</title>',' | Local-only preview</title>')
          .replace('<header class="launch-mast">','<header class="launch-mast"><p class="fineprint" role="note">'+localMessage+'</p>'));
        // Ghosts in the inherited app may otherwise query its remote default
        // even on localhost. Serve no shared endpoints and allow no remote fetches.
        res.writeHead(200,{...headers,'Content-Length':html.length,'Content-Security-Policy':"connect-src 'self'"});
        res.end(req.method==='HEAD'?undefined:html);return;
      }
      const info=await stat(file);
      if(!info.isFile()){res.writeHead(404).end();return;}
      res.writeHead(200,{...headers,'Content-Length':info.size});
      if(req.method==='HEAD')res.end(); else createReadStream(file).on('error',()=>res.destroy()).pipe(res);
    } catch{res.writeHead(404).end();}
  });
}

function probe(port,identity) {
  return new Promise(resolve=>{
    const req=http.get(address(port)+identityPath.slice(1),{timeout:400},res=>{
      if(res.statusCode!==200){res.resume();resolve('other');return;}
      let data='';
      res.setEncoding('utf8');
      res.on('data',chunk=>{
        data+=chunk;
        if(data.length>1024){res.destroy();resolve('other');}
      });
      res.on('error',()=>resolve('other'));
      res.on('end',()=>{
        try{
          const actual=JSON.parse(data);
          resolve(actual.format===format && actual.identity===identity && actual.localOnly===true?'match':'other');
        }catch{resolve('other');}
      });
    });
    req.on('timeout',()=>{resolve('other');req.destroy();});
    req.on('error',error=>resolve(error.code==='ECONNREFUSED'?'empty':'other'));
  });
}

function startServer(port) {
  const child=spawn(process.execPath,[entry],{
    detached:true,windowsHide:true,stdio:'ignore',env:{...process.env,POLYDRIFT_PORT:String(port)}
  });
  let failed=false;
  child.once('error',()=>{failed=true;});
  child.once('exit',()=>{failed=true;});
  child.unref();
  return ()=>failed;
}

export async function selectPreview(directory,firstPort,start=startServer,lastPort=Math.min(firstPort+11,65535)) {
  const identity=await previewIdentity(directory);
  let vacant;
  for(let port=firstPort;port<=lastPort;port++){
    const status=await probe(port,identity);
    if(status==='match')return address(port);
    if(status==='empty' && vacant===undefined)vacant=port;
  }
  // Prefer a matching already-open origin (its browser-local saves survive),
  // otherwise bind the first spare port. Never stop an unrelated listener.
  if(vacant!==undefined) {
    const failed=await start(vacant);
    for(let attempt=0;attempt<60;attempt++){
      const status=await probe(vacant,identity);
      if(status==='match')return address(vacant);
      if(status==='other'||failed?.()) break;
      await sleep(75);
    }
  }
  throw new Error('Could not start this Polydrift checkout on loopback ports '+firstPort+' through '+lastPort+'. Set POLYDRIFT_PORT to another port, or use npm start for board-backed play.');
}

if(process.argv[1] && path.resolve(process.argv[1])===entry) {
  try {
    const port=Number(process.env.POLYDRIFT_PORT||41728);
    if(!Number.isInteger(port)||port<1||port>65535)throw new Error('POLYDRIFT_PORT must be a valid TCP port.');
    if(process.argv[2]==='--launch')console.log(await selectPreview(root,port));
    else {
      const server=await createPreview(root);
      server.on('error',error=>{console.error(error.message);process.exitCode=1;});
      server.listen(port,host,()=>console.log('Polydrift local-only preview listening at '+address(port)));
    }
  } catch(error) {console.error(error.message);process.exitCode=1;}
}
