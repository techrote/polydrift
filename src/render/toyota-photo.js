import { md, shade } from './colour.js';

// New metre-scale meshes drafted from side/front/rear photography.
// Axes: +Z nose, +Y up, ground Y=0. No chibi or previous Toyota geometry.
const C=(r,g,b)=>md(r,g,b), dark=C(34,35,37), rubber=C(48,48,48),
  bright=C(212,218,215), amber=C(214,117,26), tail=C(175,35,38),
  tailDark=C(127,28,33), g0=C(48,59,64), g1=C(70,84,92),
  fog=C(234,194,65), alloy=C(149,152,150);
const mix=(a,b,t)=>a+(b-a)*t, V=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const S=[-1,1], U=[0,1,0], D=[0,-1,0];
const cars={
 aw:{
  name:'MR2 AW11',note:'First-generation G-Limited: period alloys, closed pop-ups, right-hand intake and flying-buttress rear quarters.',
  dims:[3.925,1.665,1.250,2.320], front:1.177, track:[1.440,1.425], tyre:[.289,.0925],
  paint:[182,37,41], sill:.194, cut:.337,
  // Stations Z, outermost width/2, shoulder width/2, shoulder Y, deck crown Y.
  // Profile landmarks sampled from Toyota UK side photograph, corrected to the factory axle span.
  body:[[1.9625,.695,.642,.610,.632],[1.93,.748,.705,.644,.682],[1.88,.787,.749,.674,.701],
    [1.75,.813,.773,.697,.721],[1.55,.825,.786,.735,.756],[1.31,.8325,.798,.762,.780],
    [1.09,.829,.805,.789,.807],[.885,.82,.797,.809,.823],[.73,.805,.768,.825,.843],
    [.42,.805,.766,.831,.843],[.02,.809,.770,.832,.848],[-.36,.815,.783,.837,.856],
    [-.68,.824,.795,.842,.854],[-1.02,.8325,.804,.845,.855],[-1.26,.830,.799,.846,.857],
    [-1.49,.825,.793,.845,.859],[-1.69,.815,.783,.842,.855],[-1.82,.797,.771,.817,.836],
    [-1.91,.765,.738,.811,.832],[-1.9625,.701,.680,.785,.820]],
  cabin:{cowl:[.74,.739,.839], A:[.065,.598,1.240], B:[-.495,.587,1.246],
    C:[-.591,.589,1.230], rear:[-.798,.701,.851], sail:[-1.237,.773,.845], belt:[.839,.844]},
 },
 ae:{
  name:'AE86 Corolla Levin GT coupe',note:'1983 Zenki two-door notchback: fixed rectangular lamps, white-over-black body, yellow fogs and separate boot.',
  dims:[4.18,1.625,1.335,2.400], front:1.325,track:[1.355,1.345],tyre:[.286,.0925],
  paint:[218,218,211], sill:.172,cut:.337,
  body:[[2.09,.693,.667,.697,.718],[2.065,.741,.714,.704,.735],[2.00,.778,.743,.733,.752],
    [1.86,.798,.764,.754,.779],[1.63,.806,.768,.802,.828],[1.37,.8125,.775,.845,.868],
    [1.12,.806,.773,.880,.905],[.91,.800,.769,.912,.934],[.795,.795,.759,.934,.951],
    [.52,.798,.762,.935,.952],[.12,.8,.765,.937,.952],[-.27,.800,.767,.939,.953],
    [-.60,.807,.771,.942,.955],[-.91,.8125,.778,.948,.957],[-1.14,.811,.782,.953,.960],
    [-1.36,.809,.782,.954,.963],[-1.54,.805,.776,.949,.962],[-1.72,.800,.773,.938,.954],
    [-1.91,.789,.764,.923,.945],[-2.04,.747,.722,.908,.933],[-2.09,.704,.685,.895,.921]],
  cabin:{cowl:[.825,.735,.951], A:[.139,.620,1.319], B:[-.430,.612,1.335],
    C:[-.849,.605,1.315], rear:[-1.456,.730,.954], sail:[-1.473,.759,.952], belt:[.935,.952]},
 },
};
function build(spec,aw){
 const {dims,front,track,tyre,sill,cut,body,cabin:k}=spec;
 const rear=front-dims[3], N=dims[0]/2, [rad,tireHalf]=tyre;
 const p=C(...spec.paint), facets=[];
 const key=(s,x,y,z)=>[s*x,y,z];
 const lat=s=>[s,0,0], end=s=>[0,0,s];
 function face(col,dir,v,paint=false){
  const a=v[0], b=v[1], c=v[2], u=b.map((x,i)=>x-a[i]),w=c.map((x,i)=>x-a[i]);
  const n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];
  if(Math.hypot(...n)<1e-10)return;
  if(n.reduce((sum,x,i)=>sum+x*dir[i],0)<0)v.reverse();
  facets.push([col,v.flat(),paint]);
 }
 const painted=(dir,v,t=1)=>face(shade(p,t),dir,v,true);
 function station(z){
  z=clamp(z,-N,N);
  let j=1;while(j<body.length-1&&z<body[j][0])j++;
  const a=body[j-1],b=body[j], t=(a[0]-z)/(a[0]-b[0]);
  const [,w,h,y,high]=V(a,b,t);
  let arch=sill;
  for(const ax of [front,rear]){
   const off=Math.abs(z-ax);
   if(off<cut)arch=Math.max(arch,rad+Math.sqrt(cut*cut-off*off));
  }
  // Lower front/rear valance lifts at the very ends, not the whole rocker.
  arch=Math.max(arch,sill+.099*clamp((Math.abs(z)-(N-.28))/.28)**2);
  return {z,w,h,y,high,arch};
 }
 const shapeX=(q,y)=>{
  const bottom=sill, heights=aw?[bottom,.277,.444,.565,q.y]:[bottom,.262,.509,.636,q.y],
   widths=[q.w-.083,q.w-.062,q.w-.008,q.w,q.h];
  let i=1;while(i<4&&y>heights[i])i++;
  return mix(widths[i-1],widths[i],clamp((y-heights[i-1])/(heights[i]-heights[i-1])));
 };
 const side=(q,s,y,off=0)=>key(s,shapeX(q,y)+off,y,q.z);
 const bulge=(q,u)=>{
  const f=Math.abs(u);
  return q.high+(q.y-q.high)*(f*f*f*.78+f*.22);
 };
 const deck=(q,u,b=0)=>[q.h*u,bulge(q,u)+b,q.z];
 const deckAt=(x,z,lift=.003)=>{
  const q=station(z);
  return [x,bulge(q,clamp(x/q.h,-1,1))+lift,z];
 };
 const Z=new Set(body.map(a=>a[0]));
 for(const ax of [front,rear]){
  const t=Math.asin((sill-rad)/cut);
  for(let i=0;i<=24;i++)Z.add(ax+cut*Math.cos(mix(t,Math.PI-t,i/24)));
 }
 // Straight sections retain the photo stations; only the arch needs dense cuts.
 const stations=[...Z].sort((a,b)=>b-a).map(station);
 const sideBands=aw?[[sill,.247,dark],[.247,.442,1.0],[.442,.467,.91],[.467,.495,.39],
  [.495,.508,1.04],[.508,.647,1.02],[.647,1.6,1.10]]:
  [[sill,.265,shade(dark,.87)],[.265,.478,dark],[.478,.519,.91],[.519,.561,dark],
  [.561,.668,1.02],[.668,1.6,1.065]];
 for(let i=1;i<stations.length;i++){
  const a=stations[i-1],b=stations[i];
  for(const s of S){
   const rings=[0,.47,.79,1];
   for(let j=1;j<rings.length;j++){
    const u=s*rings[j-1],v=s*rings[j];
    painted(U,[deck(a,u),deck(b,u),deck(b,v),deck(a,v)],1.099-.017*j);
   }
   for(const [lo,hi,col] of sideBands){
    const crop=(q,y)=>clamp(y,q.arch,q.y),
     pts=[side(a,s,crop(a,lo)),side(b,s,crop(b,lo)),side(b,s,crop(b,hi)),side(a,s,crop(a,hi))];
    // Degenerate at one crossing: a triangle, not a torn section.
    if(Math.abs(pts[1][1]-pts[2][1])<1e-8)pts.splice(2,1);
    if(Math.abs(crop(a,lo)-crop(a,hi))<1e-8)pts.pop();
    if(pts.length<3)continue;
    if(col<=2)painted(lat(s),pts,col);else face(col,lat(s),pts);
   }
   const q=side(a,s,a.arch), r=side(b,s,b.arch);
   if(Math.max(a.arch,b.arch)>sill+.015 && Math.min(...[front,rear].map(ax=>Math.abs((a.z+b.z)/2-ax)))<cut){
    const edge=(o,o2)=>[o[0]-s*.054,o[1]-.012,o2.z];
    face(aw?shade(p,.63):dark,[s,-1,0],[q,r,edge(r,b),edge(q,a)]);
    face(rubber,[0,-1,0],[edge(q,a),edge(r,b),[s*.485,r[1]-.019,r[2]],[s*.485,q[1]-.019,q[2]]]);
   } else {
    face(dark,D,[q,r,[0,r[1],r[2]],[0,q[1],q[2]]]);
   }
  }
 }
 // End panels connect to the outer stations. Low-poly has real bumper depth,
 // not a translucent plane of independently floating lights.
 function cap(s){
  const q=station(s*N), bumperLo=aw?.273:.236, bumperHi=aw?.426:.503;
  const panel=(x,y)=>[x,y,q.z-s*.006*(Math.abs(x)/q.h)**2];
  for(let j=-7;j<7;j++){
   const u=j/7,v=(j+1)/7,a=q.h*u,b=q.h*v;
   const band=(lo,hi,col,paint)=>face(col,end(s),[panel(a,lo),panel(b,lo),panel(b,hi(b)),panel(a,hi(a))],paint);
   band(q.arch,()=>bumperLo,shade(dark,.80),false);
   band(bumperLo,()=>bumperHi,aw?shade(p,.88):dark,aw);
   band(bumperHi,x=>bulge(q,x/q.h),shade(p,.98),true);
  }
 }
 cap(1);cap(-1);
 function panel(s,x0,x1,y0,y1,c,b=.005){
  const z=s*(N+b);
  face(c,end(s),[[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]]);
 }
 const both=(s,x0,x1,y0,y1,c,b)=>S.forEach(i=>panel(s,i*x0,i*x1,y0,y1,c,b));
 function stripe(s,z0,z1,y0,y1,c,off=.003){
  const n=Math.max(1,Math.ceil(Math.abs(z1-z0)/.046));
  for(let j=0;j<n;j++){
   const a=station(mix(z0,z1,j/n)),b=station(mix(z0,z1,(j+1)/n));
   if(Math.min(a.y,b.y)<y1 || Math.max(a.arch,b.arch)>y0)continue;
   face(c,lat(s),[side(a,s,y0,off),side(b,s,y0,off),side(b,s,y1,off),side(a,s,y1,off)]);
  }
 }
 function seam(s,a,b,col,width=.0023){
  const [z,y]=a,[Z,Y]=b,d=Math.hypot(Z-z,Y-y), dx=(Y-y)*width/d,dy=(z-Z)*width/d;
  const N=Math.max(1,Math.ceil(d/.039));
  for(let i=0;i<N;i++){
   const g=(j,k)=>{
    const q=station(mix(z,Z,j/N)+k*dx),h=mix(y,Y,j/N)+k*dy;
    return side(q,s,clamp(h,q.arch,q.y),.0105);
   };
   face(col,lat(s),[g(i,1),g(i+1,1),g(i+1,-1),g(i,-1)]);
  }
 }
 function deckQuad(col,x0,x1,z0,z1,l=.004){
  face(col,U,[deckAt(x0,z0,l),deckAt(x1,z0,l),deckAt(x1,z1,l),deckAt(x0,z1,l)]);
 }
 function deckLine(a,b,col,width=.0035){
  const [x,z]=a,[X,Z]=b,d=Math.hypot(X-x,Z-z),dx=(Z-z)*width/d,dz=(x-X)*width/d,N=Math.max(1,Math.ceil(d/.05));
  if(!N)return;
  for(let i=0;i<N;i++){
   const g=(j,k)=>deckAt(mix(x,X,j/N)+k*dx,mix(z,Z,j/N)+k*dz,.009);
   face(col,U,[g(i,1),g(i+1,1),g(i+1,-1),g(i,-1)]);
  }
 }
 const rakes=new Set([k.A,k.B,k.C]);
 const corners=(r,s)=>key(s,r[1],r[2]-(rakes.has(r)?.024:0),r[0]);
 // Shared vertices at glass, side pillars and roof, rather than a narrow strip
 // of "windshield" on top of a separate box.
 function screen(a,b,frontGlass){
  const dir=frontGlass?[0,.6,1]:[0,.7,-1], us=[-1,-.96,-.918,-.66,-.33,0,.33,.66,.918,.96,1];
  const ts=[0,.04,.09,.14,.38,.65,.88,.952,1];
  const g=(t,u)=>{
   const r=V(a,b,t), crown=.021*Math.sin(Math.PI*t)*(1-u*u);
   return [r[1]*u,r[2]+crown-.024*t*u*u,r[0]+(frontGlass?1:-1)*crown*.59];
  };
  for(let i=1;i<ts.length;i++)for(let j=1;j<us.length;j++){
   const u=us[j-1],v=us[j],t=ts[i-1],T=ts[i], edge=Math.max(Math.abs(u),Math.abs(v)),
    pts=[g(t,u),g(t,v),g(T,v),g(T,u)];
   if(edge>.96||i===ts.length-1)painted(dir,pts,1.01);
   else face(edge>.92||i<3 ? dark : shade(frontGlass?g1:g0,.92+T*.095),dir,pts);
  }
  if(frontGlass){
   for(const s of S){
    const a0=g(.065,s*.29),b0=g(.103,s*.68),c0=g(.115,s*.67),d0=g(.079,s*.29);
    face(dark,dir,[a0,b0,c0,d0].map(([x,y,z])=>[x,y+.003,z+.003]));
   }
  }
 }
 screen(k.cowl,k.A,true);screen(k.rear,k.C,false);
 const roof=(r,u)=>[r[1]*u,r[2]-.024*u*u,r[0]];
 const R=[k.A,k.B,k.C], roofCuts=[-1,-.93,-.71,-.36,0,.36,.71,.93,1];
 for(let i=1;i<R.length;i++)for(let j=1;j<roofCuts.length;j++){
  const a=R[i-1],b=R[i],u=roofCuts[j-1],v=roofCuts[j],m=(u+v)/2;
  painted(U,[roof(a,u),roof(a,v),roof(b,v),roof(b,u)],1.16-Math.abs(m)*.08);
 }
 for(const s of S){
  const A=corners(k.A,s), B=corners(k.B,s), H=corners(k.C,s), bottomA=corners(k.cowl,s),
   bZ=aw?-.555:-.563, bottomB=key(s,aw?.753:.746,aw?.843:.939,bZ),
   bottomC=corners(k.sail,s), back=corners(k.rear,s);
  function insetWindow(poly,glass,r=.052){
   const center=poly.reduce((sum,a)=>sum.map((x,i)=>x+a[i]/poly.length),[0,0,0]),
    border=poly.map(a=>V(a,center,r)), pane=poly.map(a=>V(a,center,r+.055));
   for(let i=0;i<poly.length;i++){
    const j=(i+1)%poly.length;
    painted(lat(s),[poly[i],poly[j],border[j],border[i]],.97);
    face(dark,lat(s),[border[i],border[j],pane[j],pane[i]]);
   }
   face(glass,lat(s),pane);
  }
  insetWindow([bottomA,A,B,bottomB],g1,aw?.070:.055);
  if(aw){
   const T=V(B,H,.42), L=V(bottomB,bottomC,.70);
   insetWindow([bottomB,B,T,L],shade(g0,1.01),.09);
   // Broad red sail panels, with an inset backlight between them.
   painted(lat(s),[L,T,H,bottomC],1.075);
   painted([0,.4,-1],[H,back,bottomC],.91);
  }else{
   insetWindow([bottomB,B,H,bottomC],shade(g0,1.04),.09);
   painted(lat(s),[bottomC,H,back],1.00);
  }
  // Separate B-pillar, avoids a thin decorative line over a continuous pane.
  const a=V(B,A,.032),b=V(B,H,.115), c=V(bottomB,bottomC,.066),d=V(bottomB,bottomA,.025);
  face(dark,lat(s),[a,b,c,d].map(([x,y,z])=>[x+s*.0028,y,z]));
  const door=[ [aw?.857:.846,aw?.802:.922],[aw?.813:.887,aw?.429:.401],[aw?.754:.850,sill+.048],
   [aw?-.522:-.577,sill+.046],[aw?-.551:-.623,aw?.813:.920] ];
  for(let i=1;i<door.length;i++)seam(s,door[i-1],door[i],shade(p,aw?.47:.60),.0032);
  stripe(s,aw?-.405:-.371,aw?-.569:-.541,aw?.735:.818,aw?.773:.856,dark,.006);
  stripe(s,aw?-.428:-.389,aw?-.548:-.517,aw?.757:.841,aw?.763:.848,rubber,.007);
  const mz=aw?.583:.60,mx=aw?.76:.754,my=aw?.865:.958;
  const Q=(dx,dy,dz)=>key(s,mx+dx,my+dy,mz+dz);
  const v=[Q(.008,0,-.043),Q(.122,.007,-.050),Q(.163,.025,.021),Q(.12,.073,.06),Q(.029,.072,.058),Q(.018,.057,-.049)];
  painted(U,[v[1],v[2],v[3],v[4],v[5]],.9);
  face(dark,lat(s),[v[1],v[2],v[3]]);
  face(shade(g0,1.36),end(-1),[v[0],v[1],v[3],v[5]]);
 }
 function lip(z0,z1,x0,x1,y0,y1,color,paint=false){
  const v=[[-x0,y0,z0],[x0,y0,z0],[x1,y1,z1],[-x1,y1,z1]], low=v.map(([x,y,z])=>[x,y-.029,z]);
  face(color,U,[...v],paint);face(shade(color,.76),D,[...low],paint);
  for(let i=0;i<4;i++){const j=(i+1)%4;face(shade(color,.85),i===0?end(1):i===2?end(-1):lat(i===1?1:-1),[v[i],v[j],low[j],low[i]],paint)}
 }
 if(aw){
  const seamColor=shade(p,.48);
  for(const s of S){
   const rect=[[s*.396,1.893],[s*.699,1.866],[s*.706,1.58],[s*.398,1.563],[s*.396,1.893]];
   for(let i=1;i<rect.length;i++)deckLine(rect[i-1],rect[i],seamColor);
   deckLine([s*.708,1.82],[s*.668,.871],shade(p,.64));
   for(let i=0;i<7;i++){
    const z=-.935-i*.040;
    deckQuad(dark,s*.135,s*.514,z,z-.016,.004);
    deckQuad(shade(p,.70),s*.14,s*.508,z-.014,z-.020,.006);
   }
   stripe(s,1.455,1.348,.505,.533,amber);
   if(s===1){
    stripe(s,-.607,-.887,.55,.782,shade(p,.62),.007);
    stripe(s,-.626,-.867,.565,.768,shade(p,.39),.008);
    for(let i=0;i<6;i++)stripe(s,-.635,-.856,.574+i*.031,.587+i*.031,dark,.010);
   } else {
    for(const e of [[[-.90,.778],[-1.07,.778]],[[-1.07,.778],[-1.07,.663]],[[-1.07,.663],[-.90,.663]],[[-.90,.663],[-.90,.778]]])
     seam(s,e[0],e[1],shade(p,.67),.0022);
   }
  }
  panel(1,-.68,.68,.430,.554,dark);
  panel(1,-.486,.486,.329,.394,dark);
  for(let i=0;i<4;i++)panel(1,-.46,.46,.333+i*.014,.337+i*.014,rubber,.007);
  both(1,.446,.66,.462,.534,amber,.008);
  both(1,.448,.527,.471,.525,bright,.010);
  panel(-1,-.677,.677,.544,.804,dark,.006);
  both(-1,.227,.659,.664,.779,tail,.01);
  both(-1,.224,.640,.579,.650,tailDark,.011);
  both(-1,.296,.451,.587,.646,bright,.014);
  both(-1,.469,.633,.588,.645,amber,.014);
  panel(-1,-.175,.175,.625,.710,alloy,.016);
  lip(-1.626,-1.890,.646,.715,.885,.957,p,true);
  for(const s of S){
   const Q=(x,y,z)=>key(s,x,y,z);
   painted(lat(s),[Q(.570,.842,-1.59),Q(.641,.842,-1.85),Q(.653,.931,-1.872),Q(.605,.892,-1.64)],.86);
  }
 }else{
  const crease=shade(p,.66);
  for(const s of S){
   deckLine([s*.684,1.983],[s*.630,.926],crease,.0026);
   deckLine([s*.632,-1.49],[s*.700,-1.99],crease,.0025);
   stripe(s,1.971,1.83,.660,.708,amber,.008);
   stripe(s,-1.969,-2.054,.698,.795,amber,.005);
   const bottom=aw?.435:.515; stripe(s,.73,.65,bottom,bottom+.009,shade(p,.87));
  }
  panel(1,-.682,.682,.557,.704,dark,.006);
  panel(1,-.706,.706,.502,.547,p,.009);
  panel(1,-.658,.658,.298,.487,rubber,.012);
  panel(1,-.47,.47,.342,.411,dark,.014);
  for(let i=0;i<6;i++)panel(1,-.325,.325,.575+i*.018,.578+i*.018,rubber,.012);
  both(1,.353,.633,.574,.694,bright,.012);
  both(1,.635,.693,.577,.696,amber,.014);
  for(const s of S)for(let i=0;i<9;i++){
   const x=s*(.363+i*.027);
   panel(1,x,x+s*.0035,.580,.688,C(174,183,182),.014);
  }
  both(1,.391,.585,.326,.400,dark,.025);
  both(1,.407,.571,.337,.390,fog,.031);
  both(1,.590,.661,.422,.449,amber,.018);
  lip(2.08,1.93,.687,.729,.252,.244,dark);
  panel(-1,-.691,.691,.697,.882,dark,.012);
  both(-1,.233,.665,.721,.863,tail,.018);
  both(-1,.266,.612,.732,.778,tailDark,.021);
  both(-1,.291,.436,.741,.772,bright,.024);
  both(-1,.590,.671,.744,.851,amber,.024);
  panel(-1,-.183,.183,.705,.764,alloy,.027);
  panel(-1,-.68,.68,.469,.519,p,.008);
  lip(-1.843,-2.055,.651,.709,.957,.985,dark);
 }
 return {name:spec.name,note:spec.note,group:'JDM Icons',style:'heritage',
  meterShell:true,drawScale:1,dimensions:dims,shell:facets,
  wheelX:track[0]/2,rearWheelX:track[1]/2,wheelZ:front,rearWheelZ:rear,wheelRadius:rad,wheelWidth:tireHalf,noseZ:N};
}
export const TOYOTA_PHOTO=Object.freeze({'mr2-aw11':build(cars.aw,true),ae86:build(cars.ae,false)});
