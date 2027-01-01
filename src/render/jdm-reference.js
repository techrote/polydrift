import { md,shade } from './colour.js';

// New reference meshes. Metres, positive Z forward. Dimension envelope excludes
// mirrors and the raised pop-ups. No old race/chibi geometry is transformed.
const C=(r,g,b)=>md(r,g,b), JET=C(19,20,26), TRIM=C(37,40,47), GLASS=C(36,52,67),
 WARM=C(255,237,189), WHITE=C(215,231,243), RED=C(237,43,35), RED_DARK=C(91,8,14),
 AMBER=C(227,117,27), ALLOY=C(174,180,187), CORE=C(75,84,94);
const lr=(a,b,t)=>a+(b-a)*t;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const sides=[-1,1], top=[0,1,0], fore=[0,0,1], aft=[0,0,-1];
const P={
 r34:{
  name:'Skyline GT-R R34',note:'V·spec II: NACA bonnet, split lamps, wide rear quarters and four round tails.',
  dims:[4.600,1.780,1.360,2.665], frontOverhang:.910, track:[1.48,1.49], tire:[.327,.1225],
  color:[45,111,213], sill:.18, rub:.42, deckKind:'coupe',
  // Z, maximum width, upper wing/fender width, outer lip Y, crown Y.
  plan:[[2.30,.698,.664,.589,.608],[2.267,.78,.73,.615,.639],[2.17,.84,.80,.662,.687],
   [1.91,.86,.833,.709,.739],[1.58,.878,.845,.742,.752],[1.32,.874,.842,.751,.754],
   [1.06,.849,.818,.763,.771],[.77,.844,.815,.790,.803],[.49,.85,.80,.815,.834],
   [.20,.851,.81,.825,.838],[-.18,.86,.824,.818,.826],[-.47,.87,.844,.828,.837],
   [-.84,.89,.859,.843,.856],[-1.22,.888,.862,.827,.840],[-1.46,.886,.862,.818,.826],
   [-1.76,.873,.844,.804,.830],[-2.00,.864,.833,.782,.823],[-2.19,.827,.811,.771,.802],[-2.30,.747,.727,.738,.751]],
  // Cabin rings from cowl through A-pillar, roof rails and C-pillar to boot.
  cab:[[.745,.746,.813,.681,.834],[.59,.757,.817,.666,.974],
   [.39,.759,.822,.631,1.167],[.205,.750,.825,.577,1.306],
   [.055,.753,.827,.568,1.351],[-.235,.766,.830,.566,1.36],[-.55,.780,.831,.555,1.352],[-.596,.783,.832,.555,1.348],
   [-.78,.789,.833,.566,1.298],[-.956,.799,.834,.593,1.184],[-1.135,.809,.835,.641,1.056],
   [-1.315,.822,.842,.730,.923],[-1.465,.824,.839,.782,.846]],
 },
 aw11:{
  name:'MR2 AW11',note:'Mk1 G-Limited: a flat two-seat wedge, pop-up housings, notchback and vented mid-engine deck.',
  dims:[3.925,1.665,1.250,2.320],frontOverhang:.755,track:[1.44,1.425],tire:[.282,.0925],
  color:[193,38,47],sill:.167,rub:.425,deckKind:'mid',
  plan:[[1.9625,.655,.634,.455,.479],[1.934,.746,.722,.475,.494],[1.818,.790,.761,.501,.528],
   [1.56,.809,.771,.521,.554],[1.30,.828,.781,.566,.571],[1.02,.824,.785,.601,.610],
   [.770,.814,.772,.640,.650],[.479,.815,.755,.670,.688],[.155,.812,.756,.700,.711],
   [-.22,.818,.771,.718,.729],[-.54,.826,.786,.730,.740],[-.85,.8325,.793,.727,.735],
   [-1.16,.831,.791,.708,.722],[-1.39,.824,.784,.699,.714],[-1.66,.810,.775,.678,.697],
   [-1.83,.779,.756,.658,.681],[-1.9625,.713,.691,.591,.619]],
  cab:[[.56,.708,.668,.669,.699],[.39,.718,.686,.642,.865],[.18,.725,.700,.583,1.080],
   [.02,.715,.715,.536,1.215],[-.105,.717,.721,.523,1.250],[-.343,.726,.728,.523,1.249],
   [-.555,.741,.735,.527,1.234],[-.605,.746,.736,.534,1.221],[-.712,.752,.739,.553,1.171],[-.762,.754,.742,.576,1.035],
   [-.804,.765,.738,.629,.891],[-.842,.775,.732,.685,.752]],
 },
 ae86:{
  name:'AE86 Corolla Levin GT coupe',note:'1983 white-over-black two-door: rectangular lamps, notchback boot, yellow fogs and polished mesh alloys.',
  dims:[4.200,1.625,1.335,2.40],frontOverhang:.850,track:[1.380,1.385],tire:[.289,.096],
  color:[235,235,228],sill:.218,rub:.53,deckKind:'levin',
  // Body and glass stations traced from the side photo, rectified at both axles.
  plan:[[2.100,.743,.717,.676,.686],[2.075,.759,.736,.691,.708],
   [1.988,.779,.750,.718,.742],[1.784,.793,.762,.753,.777],
   [1.537,.808,.775,.798,.816],[1.250,.8125,.782,.832,.847],
   [1.025,.810,.785,.859,.873],[.807,.808,.785,.884,.898],
   [.650,.807,.785,.897,.910],[.417,.807,.786,.899,.910],
   [.150,.807,.787,.898,.909],[-.190,.807,.788,.896,.907],
   [-.520,.807,.789,.894,.905],[-.795,.807,.790,.893,.904],
   [-1.150,.8125,.789,.892,.903],[-1.363,.810,.782,.888,.902],
   [-1.477,.806,.779,.877,.886],[-1.760,.795,.771,.849,.859],
   [-1.986,.782,.760,.814,.831],[-2.100,.747,.724,.785,.797]],
  cab:[[.831,.755,.889,.745,.901],[.720,.752,.896,.728,.957],
   [.552,.749,.896,.704,1.055],[.336,.745,.896,.672,1.180],
   [.126,.740,.896,.639,1.302],[.021,.738,.895,.626,1.323],
   [-.180,.737,.894,.625,1.335],[-.426,.737,.893,.625,1.335],
   [-.511,.737,.892,.626,1.329],[-.637,.739,.892,.640,1.309],
   [-.745,.741,.892,.658,1.264],[-.920,.746,.891,.686,1.174],
   [-1.111,.750,.890,.715,1.067],[-1.280,.754,.890,.740,.967],
   [-1.404,.755,.889,.756,.902]],
 },
};
function mesh(def,key){
 const {name,note,dims,track,tire,plan,cab,sill,rub,deckKind}=def;
 const [length,width,,wb]=dims, N=length*.5, F=N-def.frontOverhang,R=F-wb;
 const [rad,tireHalf]=tire, paint=C(...def.color), brighter=shade(paint,1.075), facets=[];
 function face(color,dir,...v){
  const p=v[0],q=v[1],r=v[2],a=q.map((x,i)=>x-p[i]),b=r.map((x,i)=>x-p[i]);
  const cross=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  if(Math.hypot(...cross)<1e-9)return;
  if(cross.some(n=>!Number.isFinite(n)))throw Error('Nonfinite car face '+key);
  if(cross.reduce((n,x,i)=>n+x*dir[i],0)<0)v.reverse();
  facets.push([color,v.flat()]);
 }
 const sideDir=s=>[s,0,0];
 const P=(s,x,y,z)=>[s*x,y,z];
 const between=(a,b,t)=>a.map((x,i)=>lr(x,b[i],t));
 const notch=(z)=>{
  for(let i=1;i<plan.length;i++){
   const a=plan[i-1],b=plan[i];
   if(z>=b[0])return between(a,b,clamp((a[0]-z)/(a[0]-b[0])));
  }
  return plan.at(-1);
 };
 function roundedShape(station){
  const [z,w,rib,y,high]=station,archR=rad+.044;
  let arch=sill;
  for(const axle of [F,R]){
   const dx=Math.abs(z-axle);
   if(dx<archR){
    const lift=Math.sqrt(archR*archR-dx*dx);
    arch=Math.max(arch,rad+lift);
   }
  }
  arch=Math.min(y-.018,arch);
  const swell=1-Math.min(1,Math.min(Math.abs(z-F),Math.abs(z-R))/.60);
  const lowW=w-.044+(arch>sill?swell*.026:0);
  return {z,w,rib,y,high,arch,lowW};
 }
 const cuts=new Set(plan.map(p=>p[0]));
 // True openings originate at a circle around a stock-sized tyre. An under-
 // fender tunnel behind the rim prevents seeing through to the far side.
 for(const a of [F,R]){
  const rr=rad+.044, start=Math.asin(clamp((sill-rad)/rr,-1,1)), end=Math.PI-start;
  for(let k=0;k<=18;k++)cuts.add(Math.max(-N,Math.min(N,a+rr*Math.cos(lr(start,end,k/18)))));
 }
 function upper(q,u,s=1,bias=0){
  const outer=q.rib*u;
  return P(s,outer,lr(q.high,q.y,u**3)+bias,q.z);
 }
 function skirt(q,u,s){
  const low=q.arch, y=lr(low,q.y,u);
  const x=deckKind==='levin'
   ? (u<.22?lr(q.lowW,q.w,u/.22):u<.77?q.w:lr(q.w,q.rib,(u-.77)/.23))
   : u<.63?lr(q.lowW,q.w,u/.63):lr(q.w,q.rib,(u-.63)/.37);
  return P(s,x,y,q.z);
 }
 const line=[...cuts].sort((a,b)=>b-a).map(z=>roundedShape(notch(z)));
 for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i];
  for(const s of sides){
   for(const [u,v] of [[0,.50],[.50,.84],[.84,1]])face(v<.88?brighter:paint,top,upper(a,u,s),upper(b,u,s),upper(b,v,s),upper(a,v,s));
   if(deckKind==='levin'){
    const stripes=[[sill,.270,TRIM],[.270,.434,JET],[.434,.482,paint],[.482,.535,JET],[.535,1.5,paint]];
    for(const [lo,hi,color] of stripes){
     const t=(q,y)=>clamp((y-q.arch)/(q.y-q.arch));
     face(color,sideDir(s),skirt(a,t(a,lo),s),skirt(b,t(b,lo),s),skirt(b,t(b,hi),s),skirt(a,t(a,hi),s));
    }
   }else for(const [u,v] of [[0,.35],[.35,.74],[.74,1]]){
    const h=(skirt(a,u,s)[1]+skirt(b,v,s)[1])*.5;
    const color=deckKind==='hatch'&&h<rub?TRIM:shade(paint,v<.65?.86:v>.82?1.045:.95);
    face(color,sideDir(s),skirt(a,u,s),skirt(b,u,s),skirt(b,v,s),skirt(a,v,s));
   }
   if(Math.max(a.arch,b.arch)>sill+.02){
    const x=skirt(a,0,s),y=skirt(b,0,s), tucked=p=>[p[0]-s*.11,p[1]-.028,p[2]];
    face(TRIM,[s,-.5,0],x,y,tucked(y),tucked(x));
    face(JET,[s,-1,0],tucked(x),tucked(y),[s*.47,y[1]-.09,y[2]],[s*.47,x[1]-.09,x[2]]);
   }else{
    const x=skirt(a,0,s),y=skirt(b,0,s);
    face(JET,[0,-1,0],x,y,[0,y[1],y[2]],[0,x[1],x[2]]);
   }
  }
 }
 function hood(x,z,offset=.008){
  const q=roundedShape(notch(z)), u=Math.min(.999,Math.abs(x)/q.rib);
  return upper(q,u,Math.sign(x)||1,offset);
 }
 function raisedQuad(color,points){face(color,top,...points.map(([x,z])=>hood(x,z)));}
 function strip(color,points,w=.009){
  for(let i=1;i<points.length;i++){
   const [x,z]=points[i-1],[u,v]=points[i],d=Math.hypot(u-x,v-z)||1,dx=-(v-z)*w/d,dz=(u-x)*w/d;
   raisedQuad(color,[[x+dx,z+dz],[u+dx,v+dz],[u-dx,v-dz],[x-dx,z-dz]]);
  }
 }
 const levinGlass=C(55,60,59), levinTrim=C(33,35,33), rubber=C(79,82,78);
 function shellSide(s,ring,t){
  // Windows curve in over the roof from a true painted shoulder.
  const [z,w,base,rail,high]=ring;
  return P(s,lr(w,rail,t)+(deckKind==='levin'?0:Math.sin(Math.PI*t)*.020),lr(base,high-.037,t),z);
 }
 const solidGlazing=(mode,z)=>{
  if(mode==='coupe')return z>.158?1:z<-.823?-1:0;
  if(mode==='mid')return z>-.070?1:z<-.685?-1:0;
  return z>.087?1:z<-.604?-1:0;
 };
 for(let i=1;i<cab.length;i++){
  const a=cab[i-1],b=cab[i], kind=solidGlazing(deckKind,(a[0]+b[0])*.5);
  const pts=(r,u,lift=0)=>[r[3]*u,r[4]-.037*Math.pow(Math.abs(u),2)+lift,r[0]];
  for(let k=-6;k<6;k++){
   const u=k/6,v=(k+1)/6;
   let color=kind?shade(deckKind==='levin'?levinGlass:GLASS,kind===1?1.23:.94):brighter;
   if(deckKind==='levin'&&kind&&((kind===1&&a[0]>.70)||(kind===-1&&b[0]<-1.28)))color=paint;
   if(kind && (Math.abs(u)>.81||Math.abs(v)>.81))color=deckKind==='levin'?rubber:JET;
   if(!kind && Math.abs((u+v)*.5)>.75)color=paint;
   face(color,top,pts(a,u),pts(b,u),pts(b,v),pts(a,v));
  }
  for(const s of sides){
   const d=sideDir(s),p=(r,u)=>shellSide(s,r,u);
   const z=(a[0]+b[0])*.5;
   if(deckKind==='levin'){
    const bounds=r=>{
     const z=r[0],span=Math.max(.001,r[4]-.037-r[2]);
     const lo=clamp(.024/span);
     const nose=clamp((.734-z)/.183), tail=clamp((z+1.355)/.254);
     return [lo,Math.max(lo,Math.min(1-.027/span,lo+Math.min(nose,tail)))];
    };
    const [al,ah]=bounds(a),[bl,bh]=bounds(b), k=z<-.426&&z>-.511;
    face(paint,d,p(a,0),p(b,0),p(b,bl),p(a,al));
    face(paint,d,p(a,ah),p(b,bh),p(b,1),p(a,1));
    const aa=al+(ah-al)*.065,ab=ah-(ah-al)*.065,ba=bl+(bh-bl)*.065,bb=bh-(bh-bl)*.065;
    face(rubber,d,p(a,al),p(b,bl),p(b,ba),p(a,aa));
    face(rubber,d,p(a,ab),p(b,bb),p(b,bh),p(a,ah));
    face(k?levinTrim:shade(levinGlass,z<-.511?.87:1.25),d,p(a,aa),p(b,ba),p(b,bb),p(a,ab));
    continue;
   }
   const pillar=deckKind==='coupe'?z<-.56&&z>-.81:deckKind==='mid'?z<-.56&&z>-.64:z<-.48&&z>-.63;
   for(const [u,v] of [[0,.12],[.12,.21],[.21,.48],[.48,.74],[.74,.91],[.91,1]]){
    const color=(v<=.21||u>=.91||pillar)?(v<=.12||u>=.91?paint:TRIM):shade(GLASS,u>.5?1.02:1.20);
    face(color,d,p(a,u),p(b,u),p(b,v),p(a,v));
   }
  }
 }
 function panel(s,z,x0,x1,y0,y1,c,offset=.003){
  const faceZ=xf=>s*(N-.011-(deckKind==='levin'?.043:.116)*Math.pow(Math.abs(xf)/(width*.5),3)+offset);
  face(c,s===1?fore:aft,[x0,y0,faceZ(x0)],[x1,y0,faceZ(x1)],[x1,y1,faceZ(x1)],[x0,y1,faceZ(x0)]);
 }
 function faceplate(s){
  const [z,w,rib,y,h]=s===1?plan[0]:plan.at(-1);
  if(deckKind==='levin'){
   for(let k=-8;k<8;k++){
    const a=k*w/8,b=(k+1)*w/8,H=x=>lr(h,y,(Math.min(1,Math.abs(x)/rib))**3);
    face(paint,s===1?fore:aft,[a,sill,z],[b,sill,z],[b,H(b),z],[a,H(a),z]);
   }
   return;
  }
  for(let k=-8;k<8;k++){
   const a=k/8*w,b=(k+1)/8*w;
   for(const [lo,hi,col] of [[sill,.257,TRIM],[.257,.446,paint],[.446,Math.max(.449,y-.025),paint],[Math.max(.449,y-.025),h,brighter]])
    if(hi>lo&&deckKind!=='levin')panel(s,z,a,b,lo,hi,col,-.006);
  }
 }
 faceplate(1);faceplate(-1);
 function sideMark(s,z0,z1,lo,hi,c,bias=.022){
  const a=roundedShape(notch(z0)),b=roundedShape(notch(z1));
  const vertex=(q,y)=>{const z=skirt(q,clamp((y-q.arch)/(q.y-q.arch)),s);z[0]+=s*bias;z[1]=y;return z;};
  face(c,sideDir(s),vertex(a,lo),vertex(b,lo),vertex(b,hi),vertex(a,hi));
 }
 function sidePoint(s,z,y,off=.004){
  const q=roundedShape(notch(z)),p=skirt(q,clamp((y-q.arch)/(q.y-q.arch)),s);
  return [p[0]+s*off,y,z];
 }
 function doorSeam(s,front,rear,high,low){
  const loop=[[front,high],[front-.018,high-.08],[front-.024,low+.061],[front-.063,low+.007],
    [(front+rear)*.5,low],[rear+.070,low+.011],[rear+.022,low+.057],[rear,high]];
  const sm=shade(paint,.68);
  for(let k=1;k<loop.length;k++){
   const [z,y]=loop[k-1],[w,v]=loop[k];
   const h=Math.hypot(z-w,y-v),dz=(v-y)*.0045/h,dy=(z-w)*.0045/h;
   face(sm,sideDir(s),sidePoint(s,z+dz,y+dy),sidePoint(s,w+dz,v+dy),sidePoint(s,w-dz,v-dy),sidePoint(s,z-dz,y-dy));
  }
 }
 function mirror(s,z,y,w,d){
  const a=.706, split=.822;
  const A=P(s,a,y-.02,z),B=P(s,split,y-.014,z+d),D=P(s,split-.012,y+.080,z+d*.65),E=P(s,a,y+.045,z-d*.65);
  face(paint,top,A,B,D,E);
  face(TRIM,sideDir(s),B,P(s,split-.018,y-.015,z-d),P(s,split-.02,y+.07,z-d*.7),D);
  face(shade(GLASS,1.40),aft,P(s,a+.023,y-.007,z-d*.78),P(s,split-.018,y-.015,z-d),P(s,split-.02,y+.07,z-d*.7),E);
 }
 function rings(s,cx,cy,r,color,zB,inner=0){
  const seq=r<.026?6:20;
  for(let i=0;i<seq;i++){
   const a=i*Math.PI*2/seq,b=(i+1)*Math.PI*2/seq;
   const K=(t,e)=>[cx+Math.cos(t)*e,cy+Math.sin(t)*e,s*zB];
   if(inner>0)face(color,s===1?fore:aft,K(a,r),K(b,r),K(b,inner),K(a,inner));
   else face(color,s===1?fore:aft,[cx,cy,s*zB],K(a,r),K(b,r));
  }
 }
 function shapedBand(col,z0,z1,y0,y1,w0,w1){
  const a=[-w0,y0,z0],b=[w0,y0,z0],c=[w1,y1,z1],d=[-w1,y1,z1];
  face(col,top,a,b,c,d);face(shade(col,.64),[0,-1,0],a.map((x,i)=>i===1?x-.031:x),b.map((x,i)=>i===1?x-.031:x),c.map((x,i)=>i===1?x-.031:x),d.map((x,i)=>i===1?x-.031:x));
  face(shade(col,.83),aft,d,c, [w1,y1-.031,z1],[-w1,y1-.031,z1]);
  for(const s of sides)face(shade(col,.81),sideDir(s),P(s,w0,y0,z0),P(s,w1,y1,z1),P(s,w1,y1-.031,z1),P(s,w0,y0-.031,z0));
 }
 function lamps(s,layout){
  for(const [x0,x1,y0,y1,color,offset] of layout){
   for(const sign of sides)panel(s,0,sign*x0,sign*x1,y0,y1,color,offset);
  }
 }
 function popups(){
  const tip=key==='ae86'?1.91:1.79,root=tip-.29;
  for(const s of sides){
   const x=.52,w=.133,p1=hood(s*(x-w),tip),p2=hood(s*(x+w),tip),h=p1[1]+.143;
   const a=P(s,x-w,h,tip-.014),b=P(s,x+w,h-.016,tip-.014);
   face(paint,top,a,b,hood(s*(x+w),root),hood(s*(x-w),root));
   face(TRIM,fore,p1,p2,b,a);
   face(shade(paint,.79),sideDir(s),p2,hood(s*(x+w),root),b);
   const z=tip+.004;
   face(WARM,fore,P(s,x-w+.018,h-.12,z),P(s,x+w-.020,h-.127,z),P(s,x+w-.025,h-.035,z),P(s,x-w+.018,h-.026,z));
  }
 }
 function slots(col,s,x0,x1,y0,y1,n){
  for(let i=0;i<n;i++){
   const y=lr(y0,y1,i/n);panel(s,0,x0,x1,y,y+.005,col,.032);
  }
 }
 if(key==='r34'){
  for(const s of sides){
   mirror(s,.43,.905,.14,.089);
   doorSeam(s,.608,-.641,.796,.251);
   sideMark(s,.56,.30,.768,.782,shade(paint,.64));
   sideMark(s,-.31,-.51,.734,.766,shade(paint,.70));
   sideMark(s,-.342,-.455,.751,.762,ALLOY,.024);
   sideMark(s,-1.68,-1.88,.795,.803,shade(paint,.64));
   sideMark(s,-.76,-.97,.217,.252,shade(paint,.69));
   strip(shade(paint,.73),[[s*.737,1.974],[s*.686,1.70],[s*.660,1.27],[s*.660,.821]],.006);
  }
  raisedQuad(JET,[[.252,1.588],[.382,1.588],[.340,1.315],[.29,1.302]]);
  strip(C(102,129,178),[[.251,1.588],[.29,1.302],[.34,1.315],[.382,1.588]],.008);
  panel(1,0,-.282,.282,.512,.598,JET,.013);
  slots(C(77,80,91),1,-.256,.256,.534,.587,3);
  panel(1,0,-.494,.494,.251,.415,JET,.017);
  slots(C(104,114,125),1,-.453,.453,.276,.382,8);
  lamps(1,[[.329,.747,.499,.611,TRIM,.037],[.352,.729,.514,.598,C(182,199,218),.040],
   [.353,.449,.526,.589,WHITE,.047],[.460,.581,.524,.590,ALLOY,.049],[.595,.672,.521,.587,WHITE,.051],
   [.687,.728,.523,.578,AMBER,.052],[.615,.735,.301,.401,JET,.025]]);
  for(const s of sides){
   for(const d of [.400,.514,.634])rings(1,s*d,.556,.024,WHITE,N+.037-.116*Math.pow(d/(width*.5),3),.016);
  }
  panel(-1,0,-.71,.71,.489,.722,shade(paint,.79),.013);
  for(const s of sides){
   for(const [d,r] of [[.599,.104],[.393,.078]]){
    const z=N-.005-.116*Math.pow(d/(width*.5),3);
    rings(-1,s*d,.613,r+.009,JET,z,.0);
    rings(-1,s*d,.613,r,RED,z+.004,r*.73);
    rings(-1,s*d,.613,r*.67,RED_DARK,z+.006);
    rings(-1,s*d,.613,r*.58,s>0?RED_DARK:C(149,23,29),z+.008);
   }
   face(TRIM,sideDir(s),P(s,.46,.778,-1.89),P(s,.54,.801,-1.55),P(s,.58,1.121,-1.66),P(s,.55,1.146,-1.994));
   face(shade(paint,.84),top,P(s,.39,.806,-1.88),P(s,.47,.79,-1.91),P(s,.55,1.126,-1.87),P(s,.483,1.13,-1.66));
  }
  shapedBand(brighter,-1.62,-2.018,1.130,1.167,.747,.815);
  for(const s of sides)face(paint,sideDir(s),P(s,.776,1.10,-1.62),P(s,.806,1.103,-2.022),P(s,.815,1.199,-2.018),P(s,.768,1.176,-1.62));
  panel(-1,0,-.263,.263,.369,.477,JET,.019);
  panel(-1,0,-.181,.181,.397,.445,WHITE,.023);
  panel(-1,0,-.705,.695,.189,.296,TRIM,.025);
  rings(-1,-.573,.240,.060,ALLOY,N-.040,.045);
  rings(-1,-.573,.240,.043,JET,N-.039);
 }else if(key==='aw11'){
  for(const s of sides){
   mirror(s,.37,.823,.115,.079);
   doorSeam(s,.538,-.404,.688,.252);
   sideMark(s,1.91,1.51,.382,.428,TRIM);
   sideMark(s,.811,-.58,.414,.456,JET);
   sideMark(s,-1.31,-1.88,.412,.454,TRIM);
   sideMark(s,-.455,-.757,.568,.698,shade(paint,.66));
   sideMark(s,-.472,-.738,.585,.689,JET,.028);
   for(let i=0;i<6;i++)sideMark(s,-.487-i*.035,-.502-i*.035,.595,.677,CORE,.033);
   sideMark(s,-.38,-.56,.686,.703,TRIM);
   strip(shade(paint,.60),[[s*.657,1.73],[s*.647,1.411],[s*.584,.761]],.0065);
   strip(shade(paint,.64),[[s*.696,-.931],[s*.685,-1.34],[s*.620,-1.578]],.006);
  }
  popups();
  panel(1,0,-.656,.656,.282,.404,JET,.015);
  panel(1,0,-.374,.374,.213,.293,TRIM,.018);slots(C(94,96,95),1,-.348,.348,.231,.263,3);
  lamps(1,[[.471,.682,.307,.361,AMBER,.024],[.333,.447,.313,.353,WHITE,.023]]);
  for(let i=0;i<10;i++){
   const z=-.935-i*.047;
   raisedQuad(TRIM,[[-.554,z],[.565,z],[.565,z-.020],[-.554,z-.020]]);
  }
  strip(shade(paint,.58),[[-.644,-1.56],[0,-1.56],[.644,-1.56]],.007);
  panel(-1,0,-.694,.694,.395,.582,JET,.015);
  lamps(-1,[[.291,.672,.405,.570,RED_DARK,.021],[.45,.655,.468,.547,RED,.026],[.31,.445,.470,.549,AMBER,.027],[.335,.493,.421,.453,WHITE,.028]]);
  panel(-1,0,-.172,.172,.357,.433,WHITE,.029);
  shapedBand(paint,-1.647,-1.881,.759,.792,.662,.710);
  for(const s of sides)face(shade(paint,.83),sideDir(s),P(s,.59,.66,-1.844),P(s,.568,.682,-1.62),P(s,.642,.748,-1.68),P(s,.655,.768,-1.854));
 }else{
  const lens=C(211,222,224),fog=C(252,217,74), silver=C(178,184,186);
  for(const s of sides){
   mirror(s,.652,.884,.121,.070);
   doorSeam(s,.610,-.520,.883,.267);
   sideMark(s,-.345,-.502,.778,.821,TRIM,.006);
   sideMark(s,-.368,-.494,.810,.816,ALLOY,.010);
   sideMark(s,2.075,1.985,.558,.681,AMBER,.006);
   sideMark(s,-2.019,-2.098,.573,.786,AMBER,.007);
   sideMark(s,.77,.592,.510,.523,TRIM,.006);
   sideMark(s,-.842,-.984,.449,.464,TRIM,.003);
   strip(shade(paint,.67),[[s*.683,1.975],[s*.671,1.721],[s*.635,1.33],[s*.594,.820]],.0035);
   strip(shade(paint,.60),[[s*.64,-1.422],[s*.657,-1.878],[s*.552,-1.934]],.0038);
   // The period add-on yellow lamps are forward of the black air dam.
   const x=s*.426,z=2.139;
   face(JET,fore,[x-.095,.238,z-.015],[x+.095,.238,z-.015],[x+.095,.325,z-.015],[x-.095,.325,z-.015]);
   face(fog,fore,[x-.083,.251,z+.005],[x+.083,.251,z+.005],[x+.083,.308,z+.005],[x-.083,.308,z+.005]);
   for(let i=0;i<6;i++){
    const at=x-.072+i*.028;
    face(shade(fog,.72),fore,[at,.252,z+.006],[at+.004,.252,z+.006],[at+.004,.307,z+.006],[at,.307,z+.006]);
   }
  }
  panel(1,0,-.752,.752,.358,.545,JET,.057);
  panel(1,0,-.743,.743,.432,.463,paint,.062);
  panel(1,0,-.339,.339,.570,.657,levinTrim,.020);
  slots(C(99,101,99),1,-.329,.329,.581,.645,4);
  panel(1,0,-.644,.644,.222,.344,TRIM,.040);
  panel(1,0,-.288,.288,.237,.334,JET,.047);
  lamps(1,[[.347,.726,.555,.671,TRIM,.050],[.362,.659,.573,.655,lens,.055],
   [.664,.727,.561,.658,AMBER,.059],[.371,.652,.638,.648,WHITE,.061]]);
  panel(1,0,-.165,.165,.385,.428,JET,.069);
  panel(-1,0,-.739,.739,.258,.532,JET,.056);
  panel(-1,0,-.732,.732,.431,.479,paint,.062);
  lamps(-1,[[.256,.718,.530,.757,TRIM,.049],[.279,.617,.545,.738,RED_DARK,.054],
   [.308,.602,.640,.727,RED,.061],[.346,.550,.553,.602,lens,.064],[.621,.713,.554,.743,AMBER,.065]]);
  panel(-1,0,-.175,.175,.554,.624,lens,.026);
  shapedBand(JET,-1.916,-2.080,.831,.843,.695,.738);
  rings(-1,-.52,.210,.061,ALLOY,N-.035,.046);
  rings(-1,-.52,.210,.045,JET,N-.033);

 }
 return {name,group:'JDM Icons',note,style:'heritage',meterShell:true,drawScale:1,dimensions:dims,
  shell:facets,wheelX:track[0]/2,rearWheelX:track[1]/2,wheelZ:F,rearWheelZ:R,wheelRadius:rad,wheelWidth:tireHalf,noseZ:N};
}
export const JDM_REFERENCE=Object.freeze(Object.fromEntries(Object.entries(P).map(([id,def])=>[id==='aw11'?'mr2-aw11':id,mesh(def,id)])));
