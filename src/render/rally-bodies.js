import {md,shade} from './colour.js';
import { JDM_REFERENCE } from './jdm-reference.js';
import { TOYOTA_PHOTO } from './toyota-photo.js';
// Original chibi bodies. Front is +Z. Each station is [z, shoulder width/height,
// upper width/height, surface extending to the previous station].
const specs={
's1-rally':['Sport quattro S1','Group B','Blunt four-eyed wedge and squared fenders.',[245,220,150],[216,131,30],[1.03,-1,.94,.49,.23],[
[1.62,.89,.66,.76,.75],[1.36,1.04,.8,.9,.89],[.59,.92,.86,.79,.95],[.15,.86,.88,.64,1.65,'W'],[-.62,.91,.91,.69,1.69,'R'],[-1.03,1.0,.87,.77,1.02,'B'],[-1.49,.94,.68,.79,.74]],'quad','block','box',[-1.27,1.36,1.04,.3],'shovel'],
'205-t16':['205 T16 Evo 2','Group B','Tiny sloping bonnet, deep hatch and gigantic rear haunches.',[248,236,208],[54,85,189],[.92,-1.02,.88,.46,.20],[
[1.36,.72,.52,.62,.58],[1.15,.91,.65,.76,.72],[.46,.85,.72,.68,.77],[.04,.86,.82,.59,1.58,'W'],[-.57,.94,.86,.62,1.66,'R'],[-.99,1.04,.83,.68,1.48,'B'],[-1.28,1.09,.77,.75,.86,'B'],[-1.43,.99,.65,.77,.69]],'bar','split','bulge',[-1.18,1.46,.99,.32],'intake'],
'delta-s4':['Delta S4','Group B','Upright hatch with deep rear-quarter scoops.',[224,228,240],[199,38,88],[1.01,-1.01,.92,.49,.21],[
[1.55,.91,.62,.77,.70],[1.31,.97,.73,.85,.82],[.53,.90,.80,.76,.89],[.17,.88,.92,.66,1.69,'W'],[-.80,.92,.94,.71,1.75,'R'],[-1.16,1.0,.91,.72,1.53,'B'],[-1.39,1.02,.82,.78,.88,'B'],[-1.51,.96,.72,.79,.76]],'quad','stack','box',[-1.29,1.37,.98,.25],'intake'],
'rs200':['RS200','Group B','Bubble canopy, round lamps and hollow loop spoiler.',[215,238,239],[40,123,177],[.98,-.98,.87,.47,.20],[
[1.47,.61,.46,.49,.53],[1.19,.90,.58,.70,.66],[.63,.94,.68,.66,.74],[.30,.92,.75,.53,1.11,'W'],[-.02,.93,.81,.50,1.44,'W'],[-.39,.96,.84,.53,1.50,'R'],[-.63,.97,.83,.62,1.33,'B'],[-.93,1.0,.80,.70,.85,'B'],[-1.34,.92,.64,.71,.72]],'round','split','round',[-1.13,1.11,.86,.24,'loop'],'intake'],
'metro-6r4':['Metro 6R4','Group B','Tall square shopping trolley with a huge front tray.',[235,225,198],[31,157,126],[.84,-.81,.93,.51,.24],[
[1.17,.88,.65,.71,.71],[.97,1.02,.75,.83,.85],[.44,.87,.84,.71,.94],[.19,.85,1.0,.68,1.83,'W'],[-.68,.86,1.01,.70,1.88,'R'],[-.97,1.03,.91,.70,1.69,'B'],[-1.23,.98,.70,.74,.80,'B']],'block','stack','box',[-1.01,1.72,1.03,.23],'tray'],
'lancia-037':['Rally 037','Group B','Long pointed bonnet, low cockpit and flat tail with buttresses.',[240,222,206],[211,66,46],[1.06,-1.08,.86,.45,.19],[
[1.81,.67,.43,.54,.48],[1.54,.87,.49,.69,.55],[.48,.90,.58,.69,.67],[-.03,.88,.67,.53,1.28,'W'],[-.49,.92,.71,.55,1.36,'R'],[-.77,.96,.73,.59,1.18,'B'],[-1.01,.97,.68,.72,.73,'B'],[-1.56,.91,.61,.74,.66]],'quadround','dots','round',[-1.28,.98,.89,.25],'fins'],
'pikes-s1':['Sport quattro S1 / Pikes Peak','Pikes Peak','Audi wedge buried under a plough and towering twin planes.',[247,230,160],[237,86,26],[1.04,-1.0,.95,.49,.24],[
[1.63,.90,.57,.74,.68],[1.37,1.07,.77,.87,.86],[.56,.92,.87,.78,.96],[.14,.87,.93,.64,1.63,'W'],[-.63,.91,.92,.68,1.69,'R'],[-1.04,1.02,.87,.77,.98,'B'],[-1.43,1.0,.72,.83,.79]],'quad','block','box',[-1.22,1.99,1.15,.33,'twin'],'peak'],
'pikes-405':['405 T16 / Pikes Peak','Pikes Peak','Three-box saloon with a proper boot under a huge wing.',[205,220,241],[142,57,188],[1.14,-1.14,.95,.48,.23],[
[1.71,.89,.55,.77,.64],[1.38,1.02,.68,.87,.75],[.61,.96,.77,.76,.84],[.23,.93,.85,.63,1.56,'W'],[-.43,.96,.86,.68,1.60,'R'],[-.98,1.02,.79,.76,.84,'B'],[-1.63,.94,.67,.81,.77]],'bar','block','bulge',[-1.39,1.87,1.15,.32,'pedestal'],'peak'],
'mr2-aw11':['MR2 AW11','JDM Icons','Pop-up lights, angular notchback and mid-engine side intake.',[214,48,51],[255,189,110],[.96,-.99,.82,.44,.18],[
[1.48,.73,.43,.61,.50],[1.23,.84,.51,.73,.57],[.60,.86,.62,.71,.69],[.06,.85,.72,.59,1.36,'W'],[-.63,.86,.74,.61,1.40,'R'],[-.76,.90,.74,.68,.83,'B'],[-1.13,.91,.67,.76,.77],[-1.37,.84,.61,.70,.68]],'pop','panel','flat',[-1.12,.92,.76,.17,'loop'],'intake'],
'ae86':['AE86 Trueno hatch','JDM Icons','Panda lower body, pop-ups and a long sloping glass hatch.',[243,237,218],[54,52,55],[1,-1,.83,.44,.175],[
[1.53,.77,.48,.66,.54],[1.27,.86,.60,.72,.68],[.46,.86,.69,.70,.77],[.06,.86,.79,.59,1.57,'W'],[-.57,.87,.82,.62,1.59,'R'],[-1.22,.89,.73,.70,.99,'B'],[-1.47,.84,.61,.72,.76]],'pop','split','flat',null,'panda'],
'r34':['Skyline GT-R R34','JDM Icons','Squared blue coupe, four red taillight rings and pedestal wing.',[40,126,244],[139,203,248],[1.09,-1.10,.91,.48,.21],[
[1.77,.94,.60,.80,.73],[1.48,1.02,.70,.87,.80],[.54,.97,.80,.80,.88],[-.02,.93,.86,.66,1.42,'W'],[-.51,.97,.88,.70,1.47,'R'],[-1.03,1.02,.83,.77,.89,'B'],[-1.56,.96,.77,.85,.84]],'bar','halo','bulge',[-1.29,1.37,.92,.24,'pedestal'],'mouth'],
};
const dark=md(28,28,37),glass=md(37,57,82),wind=md(69,111,139),lamp=md(255,239,191),red=md(255,55,51),amber=md(245,145,36),white=md(217,230,242);
const signs=[-1,1],up=[0,1,0],front=[0,0,1],rear=[0,0,-1];
const lerp=(a,b,t)=>a+(b-a)*t;
function make([name,group,note,palette,trim,axles,stations,head,tail,arch,wing,kit],heritage=false){
 const [ax,rx,track,radius,width]=axles, body=md(...palette),accent=md(...trim),shell=[];
 function face(c,d,...p){
  const [a,b,k]=p,[x,y,z]=b.map((v,i)=>v-a[i]),[u,v,w]=k.map((v,i)=>v-a[i]);
  if((y*w-z*v)*d[0]+(z*u-x*w)*d[1]+(x*v-y*u)*d[2]<0)p.reverse();
  shell.push([c,p.flat()]);
 }
 function box(c,x,y,z,W,H,D){
  const a=x-W,b=x+W,h=y+H,n=z+D,k=z-D;
  face(c,up,[a,h,n],[b,h,n],[b,h,k],[a,h,k]);
  for(const [q,e] of [[n,front],[k,rear]])face(shade(c,.8),e,[a,y,q],[b,y,q],[b,h,q],[a,h,q]);
  for(const [X,s] of [[a,-1],[b,1]])face(shade(c,.72),[s,0,0],[X,y,n],[X,y,k],[X,h,k],[X,h,n]);
 }
 function rect(c,x,y,z,w,h,dir){face(c,dir,[x-w,y-h,z],[x+w,y-h,z],[x+w,y+h,z],[x-w,y+h,z]);}
 function disc(c,x,y,z,w,h,dir){
  const p=Array.from({length:8},(_,i)=>{const t=(i+.5)*Math.PI/4;return[x+Math.cos(t)*w,y+Math.sin(t)*h,z];});
  // Triangles keep the renderer's quads/triangles fast path.
  for(let i=1;i<7;i++)face(c,dir,p[0],p[i],p[i+1]);
 }
 const [n,nw,nh,nc,ny]=stations[0],[t,tw,th,tc,ty]=stations.at(-1);
 function cap(z,w,h,c,y,dir){
  face(shade(body,.83),dir,[-w,.16,z],[w,.16,z],[w,h,z],[-w,h,z]);
  face(body,dir,[-w,h,z],[w,h,z],[c,y,z],[-c,y,z]);
 }
 cap(n,nw,nh,nc,ny,front);cap(t,tw,th,tc,ty,rear);
 function at(z){
  for(let i=1;i<stations.length;i++){const a=stations[i-1],b=stations[i];if(z>=b[0]){const f=(a[0]-z)/(a[0]-b[0]);return[lerp(a[1],b[1],f),lerp(a[2],b[2],f)];}}
  return [tw,th];
 }
 const shape=arch==='box'?[[-1.16,.29],[-.93,1.39],[-.60,1.65],[.60,1.65],[.93,1.39],[1.16,.29]]:
  [[-1.16,.29],[-.91,1.24],[-.52,1.70],[0,1.88],[.52,1.70],[.91,1.24],[1.16,.29]];
 const zs=[...new Set([...stations.map(x=>x[0]),...[ax,rx].flatMap(k=>shape.map(([f])=>Math.max(t,Math.min(n,k+f*radius))))])].sort((a,b)=>b-a);
 function cut(z){
  const [x,y]=at(z);let h=.16,d=0;
  for(const k of [ax,rx])for(let i=1;i<shape.length;i++){
   const [a,b]=shape[i-1],[c,f]=shape[i],u=(z-k)/radius;
   if(u<a-1e-8||u>c+1e-8)continue;
   h=Math.max(h,radius*lerp(b,f,(u-a)/(c-a)));d=Math.max(d,Math.max(0,1-Math.abs(u)/1.16));
  }
  return[x,y,Math.min(h,y-.07),x+d*(heritage?(arch==='flat'?.027:arch==='bulge'?.063:.053):(arch==='flat'?.07:arch==='bulge'?.18:.15))];
 }
 for(let i=1;i<zs.length;i++){
  const z=zs[i-1],zz=zs[i],[x,y,h,w]=cut(z),[xx,yy,hh,ww]=cut(zz);
  for(const s of signs){
   const d=[s,0,0],q=(x,y,z)=>[s*x,y,z],b=shade(body,s<0?.72:.83);
   if(kit==='panda'){
    const m=lerp(h,y,.61),mm=lerp(hh,yy,.61),v=lerp(w,x,.61),vv=lerp(ww,xx,.61);
    face(dark,d,q(w,h,z),q(ww,hh,zz),q(vv,mm,zz),q(v,m,z));
    face(b,d,q(v,m,z),q(vv,mm,zz),q(xx,yy,zz),q(x,y,z));
   }else face(b,d,q(w,h,z),q(ww,hh,zz),q(xx,yy,zz),q(x,y,z));
   if(h>.23||hh>.23)face(shade(body,1.07),d,q(w+.017,h,z),q(ww+.017,hh,zz),q(ww+.012,Math.min(hh+.062,yy),zz),q(w+.012,Math.min(h+.062,y),z));
   else if(kit!=='panda'&&z-zz>.04)face(shade(accent,.77),d,q(w+.012,.18,z),q(ww+.012,.18,zz),q(ww+.009,.27,zz),q(w+.009,.27,z));
  }
 }
 for(let i=1;i<stations.length;i++){
  const [z,x,y,w,h]=stations[i-1],[zz,xx,yy,ww,hh,k]=stations[i];
  face(k==='W'?wind:k==='B'?glass:shade(body,k==='R'?1.12:1.03),up,[-w,h,z],[w,h,z],[ww,hh,zz],[-ww,hh,zz]);
  for(const s of signs){
   const d=[s,.2,0],a=[x,y,z],b=[xx,yy,zz],c=[ww,hh,zz],e=[w,h,z];
   const p=(u,v,o=0)=>a.map((k,j)=>lerp(lerp(k,b[j],u),lerp(e[j],c[j],u),v)*(j===0?s:1)+(j===0?s*o:0));
   face(shade(body,.9),d,p(0,0),p(1,0),p(1,1),p(0,1));
   if(k&&Math.max(h-y,hh-yy)>.32)face(k==='W'?wind:glass,d,p(.075,.17,.018),p(.925,.17,.018),p(.925,.94,.018),p(.075,.94,.018));
   else if((kit==='peak'||kit==='shovel')&&z<1.4&&z>.54)face(accent,d,p(.04,.1,.013),p(.8,.1,.013),p(.97,.9,.013),p(.6,.9,.013));
  }
 }
 const N=n+.017,T=t-.017;
 box(kit==='peak'||kit==='tray'?accent:dark,0,.17,n-.035,nw*(kit==='peak'?1.25:kit==='tray'?1.14:1.01),.085,kit==='peak'?.32:kit==='shovel'?.23:.105);
 rect(dark,0,.36,N,nw*(kit==='mouth'?.62:.34),.087,front);
 rect(dark,0,.32,T,tw*.96,.11,rear);
 if(tail==='halo'||tail==='panel')rect(dark,0,th-.105,T-.008,tw*.95,.12,rear);
 for(const s of signs){
  if(head==='pop'){
   const x=s*nw*.65;
   box(shade(body,1.10),x,ny-.075,n-.27,.176,.32,.17);
   rect(dark,x,ny+.143,n-.088,.164,.093,front);
   rect(lamp,x,ny+.143,n-.080,.130,.065,front);
   rect(amber,x,.34,N,.114,.040,front);
  }else if(head==='round'||head==='quadround'){
   disc(dark,s*nw*.70,nh-.069,N,.148,.121,front);disc(lamp,s*nw*.70,nh-.069,N+.009,.113,.09,front);
   if(head==='quadround')disc(lamp,s*nw*.31,nh-.073,N+.011,.092,.077,front);
  }else if(head==='quad'){
   rect(dark,s*nw*.59,nh-.083,N,.233,.095,front);
   for(const w of [.45,.72])rect(lamp,s*nw*w,nh-.081,N+.008,.082,.067,front);
  }else{
   rect(dark,s*nw*.68,nh-.074,N,.212,.093,front);
   rect(lamp,s*nw*.67,nh-.061,N+.009,.173,head==='bar'?.056:.077,front);
   rect(amber,s*nw*.84,nh-.065,N+.012,.04,.044,front);
  }
  if(tail==='halo'||tail==='dots'){
   for(const [x,r] of [[.70,.132],[.40,.098]]){
    disc(red,s*tw*x,th-.082,T-.024,r,r,rear);
    if(tail==='halo')disc(shade(red,.30),s*tw*x,th-.082,T-.033,r*.63,r*.63,rear);
   }
  }else if(tail==='stack'){
   rect(red,s*tw*.82,th-.139,T-.02,.102,.149,rear);
   rect(amber,s*tw*.82,th-.055,T-.028,.078,.040,rear);
   rect(white,s*tw*.82,th-.162,T-.030,.075,.031,rear);
  }else{
   rect(red,s*tw*.64,th-.089,T-.019,.207,.086,rear);
   rect(tail==='split'?amber:white,s*tw*.74,th-.111,T-.027,.075,.031,rear);
  }
  if(kit==='intake'){
   const [x,y]=at(-.35),[xx,yy]=at(-.72);
   face(dark,[s,0,0],[s*(x+.078),y-.19,-.35],[s*(xx+.16),yy-.11,-.72],[s*(xx+.16),yy-.33,-.72],[s*(x+.078),y-.33,-.35]);
  }
  if(kit==='fins')face(shade(body,1.05),[s,1,0],[s*.66,1.12,-.58],[s*.87,.76,-.74],[s*.91,.66,-1.37],[s*.66,.77,-1.37]);
 }
 if(wing){
  const [z,y,w,d,kind]=wing,base=at(z)[1]-.055;
  for(const s of signs){
   box(kind==='loop'?body:dark,s*w*(kind==='loop'?.91:kind==='pedestal'?.48:.71),base,z,.054,y-base,.090);
   if(kind==='twin'||!kind)box(accent,s*w,y-.13,z,.033,.27,d*.90);
  }
  box(kind==='loop'?body:accent,0,y,z,w,.074,d);
  if(kind==='twin')box(body,0,y-.28,z+.025,w*.94,.074,d*.82);
 }
 rect(white,0,th-.228,T-.012,.10,.028,rear);
 return {name,group,note,shell,wheelX:track,wheelZ:ax,rearWheelZ:rx,wheelRadius:radius,wheelWidth:width,noseZ:n};
}
// Metres: length, width, roof height, wheelbase, front overhang, tyre radius,
// wheel track (centre-to-centre), tyre width. Measured road-car envelopes;
// Group B aero and Pikes Peak body packs use visual estimates where trim varies.
export const HERITAGE_DIMENSIONS=Object.freeze({
 's1-rally':[4.16,1.86,1.344,2.224,1.025,.319,1.466,.235],
 '205-t16':[3.825,1.75,1.35,2.54,.725,.315,1.483,.205],
 'delta-s4':[3.99,1.88,1.37,2.44,.815,.323,1.507,.235],
 'rs200':[4.00,1.75,1.32,2.53,.735,.307,1.492,.225],
 'metro-6r4':[3.657,1.82,1.375,2.413,.637,.308,1.433,.235],
 'lancia-037':[3.915,1.85,1.245,2.44,.800,.309,1.510,.225],
 'pikes-s1':[4.24,1.86,1.344,2.224,1.075,.319,1.502,.245],
 'pikes-405':[4.52,1.92,1.36,2.605,.990,.327,1.602,.265],
 'mr2-aw11':[3.925,1.665,1.250,2.320,.766,.289,1.430,.185],
 'ae86':[4.205,1.625,1.335,2.400,.870,.292,1.342,.185],
 'r34':[4.600,1.785,1.360,2.665,.920,.326,1.480,.245],
});
function scaleHeritage(id, spec){
 const [name,group,note,paint,accent,wheels,stations,head,tail,arch,wing,kit]=spec;
 const d=HERITAGE_DIMENSIONS[id];
 const [len,width,roof,wb,overhang,radius,track,tread]=d;
 // Body stations reference bumper faces. Keep the real front/rear axle
 // breakpoints, not just the overall car length. Reserve room for the splitter.
 const front=len*.5-overhang,back=front-wb,nose=len*.5-(kit==='peak'?.285:kit==='shovel'?.19:.078),rear=-len*.5+.020;
 const z0=stations[0][0],z1=stations.at(-1)[0], [f,r]=wheels;
 function z(x){
  if(x>=f)return lerp(front,nose,(x-f)/(z0-f));
  if(x>=r)return lerp(back,front,(x-r)/(f-r));
  return lerp(rear,back,(x-z1)/(r-z1));
 }
 const peak=Math.max(...stations.map(p=>p[4])), oldWidth=Math.max(...stations.map(p=>p[1]));
 const xx=width*.5-.052;
 const profile=stations.map(([p,w,h,c,j,k])=>[z(p),w/oldWidth*xx,h/peak*roof,c/oldWidth*xx,j/peak*roof,k]);
 const aero=wing&&[z(wing[0]),wing[1]/peak*roof,Math.min(wing[2]/oldWidth*xx,width*.52),wing[3]*.84,wing[4]];
 return {...make([name,group,note,paint,accent,[front,back,track*.5,radius,tread*.5],profile,head,tail,arch,aero,kit],true),style:'heritage',dimensions:d};
}
const chibi=Object.entries(specs).map(([key,s])=>[key,{...make(s),style:'chibi'}]);
const heritage=Object.entries(specs).map(([key,s])=>[key+'-heritage',TOYOTA_PHOTO[key]??JDM_REFERENCE[key]??scaleHeritage(key,s)]);
export const RALLY_BODIES=Object.freeze(Object.fromEntries([...heritage,...chibi]));
export const BODY_KEY='polydrift.body.v1';
export function bodyChoice(raw){return typeof raw==='string'&&Object.hasOwn(RALLY_BODIES,raw)?raw:'original';}
