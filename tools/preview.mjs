import http from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const port=Number(process.env.POLYDRIFT_PORT||41728);
const host='127.0.0.1';
const mime={'.html':'text/html; charset=UTF-8','.css':'text/css; charset=UTF-8','.js':'text/javascript; charset=UTF-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
const allow=/^(?:index\.html|styles\.css|manifest\.webmanifest|(?:icons|src)\/[a-z0-9_.\/-]+)$/i;
http.createServer(async(req,res)=>{
 try{
   if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
   const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
   const name=pathname==='/'?'index.html':pathname.slice(1);
   if(!allow.test(name)||name.split('/').some(x=>x==='.'||x==='..')){res.writeHead(404).end();return;}
   const f=path.join(root,name),s=await stat(f);
   if(!s.isFile()){res.writeHead(404).end();return;}
   res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream','Content-Length':s.size,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
   if(req.method==='HEAD')res.end(); else createReadStream(f).on('error',()=>res.destroy()).pipe(res);
 } catch{res.writeHead(404).end();}
}).listen(port,host,()=>console.log('Polydrift listening at http://'+host+':'+port+'/'));

