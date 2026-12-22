
import { worldOf } from '../../game/state.js';
import { md } from '../colour.js';
import { basinHalf } from '../../game/ice-kart.js';
const CYAN=md(32,240,251), MULBERRY=md(245,44,180), LAVENDER=md(153,92,255),
  ACID=md(185,233,90), WHITE=md(174,249,255), BASALT=md(24,19,42), STRUT=md(41,27,64);
function prism(g,a,w,h,d,c){
  const l=a.x-w,r=a.x+w,b=a.y,t=a.y+h,n=a.z-d,f=a.z+d;
  g.quad(l,b,n,r,b,n,r,t,n,l,t,n,c);g.quad(r,b,f,l,b,f,l,t,f,r,t,f,c);
  g.quad(l,b,f,l,b,n,l,t,n,l,t,f,c);g.quad(r,b,n,r,b,f,r,t,f,r,t,n,c);
  g.quad(l,t,n,r,t,n,r,t,f,l,t,f,c);
}
function ribbon(g,a,b,w0,w1,c,axis=0) {
  const y=axis ? 0 : 1,x=axis ? 1 : 0;
  g.quad(a.x+x*w0,a.y+y*w0,a.z,b.x+x*w1,b.y+y*w1,b.z,
    b.x-x*w1,b.y-y*w1,b.z,a.x-x*w0,a.y-y*w0,a.z,c);
}
const hue=(i)=>[CYAN,MULBERRY,LAVENDER,ACID][((i%4)+4)%4];
function tape(g,route,a,b,x,w,lift,color){
  const p=worldOf(route,a,x-w,lift),q=worldOf(route,a,x+w,lift);
  const r=worldOf(route,b,x+w,lift),s=worldOf(route,b,x-w,lift);
  g.quad(p.x,p.y,p.z,q.x,q.y,q.z,r.x,r.y,r.z,s.x,s.y,s.z,color);
}
function arc(route,s,u,t,id,branch,span){
  const taper=Math.sin(Math.PI*u);
  const knot=Math.sin(u*16.5-id*.7+t*.72)+.29*Math.sin(u*36.8+t*1.49-id);
  const lateral=(u*2-1)*span+taper*(4.1*Math.sin(u*7+t*.28+id)+(branch-1.0)*4.8);
  const y=3+taper*((18+4*Math.sin(id*1.1))+(branch-1)*5.0+3.2*knot);
  return worldOf(route,s+taper*(12*Math.cos(u*7.5+t*.40+id)+(branch-1)*12.5),lateral,Math.max(4.3,y));
}
export function electroZone(g,state,car){
  if(!g.atmosphereEnabled||g.visual?.tendrils===false)return;
  const route=state.route,t=(state.tick+(state.alpha||0))/60, origin=car.s;
  // Guide rails stay on the shoulders. The road centre is deliberately dark.
  g.emissive=2;
  for(let i=-1;!state.drift&&i<34;i++){
    const s=(Math.floor(origin/8)+i)*8;
    const half=worldOf(route,s,0).node.half;
    for(const side of [-1,1]){
      const phase=(Math.floor(s/8)+side*2)%5;
      const x=side*(half+1.25);
      tape(g,route,s,s+(phase===0?7.3:4.7),x,.105,.09,side<0?CYAN:MULBERRY);
      if(phase===0)tape(g,route,s,s+1.2,x+side*.38,.24,.07,WHITE);
    }
  }
  g.emissive=0;

  // Three-dimensional spines, gauze folds and filaments. They are spaced over the course,
  // use track coordinates, and are naturally occluded by mesh depth, never HUD overlays.
  const stride=state.drift?170:82,cell=Math.floor(origin/stride);
  for(let j=-1;j<6;j++){
    const id=cell+j,s=id*stride+47,node=worldOf(route,s,0).node,span=state.drift?basinHalf(node,route)+7:node.half+16;
    for(const side of [-1,1]){
      const foot=worldOf(route,s,side*span);
      const tower=7+4*Math.sin(id*2.4+side);
      g.canyonSolid=true;
      prism(g,foot,1.65,tower,1.9,BASALT);
      prism(g,{...foot,y:foot.y+tower-.9},2.05,1.2,2.2,STRUT);
      g.canyonSolid=false;
      g.emissive=2;
      prism(g,{...foot,y:foot.y+tower+.26},1.11,.46,1.4,hue(id+side));
      g.emissive=0;
    }
    for(let branch=0;branch<3;branch++){
      const c=hue(id+branch), n=36;
      let a=arc(route,s,0,t,id,branch,span);
      for(let k=1;k<=n;k++){
        const u=k/n,b=arc(route,s,u,t,id,branch,span);
        const gate=Math.sin(Math.PI*u);
        const fold=.22+.68*gate*(.57+.43*Math.sin(u*23-t*1.03+branch));
        // Very thin translucent membranes plus a discontinuous electrical core.
        g.stipple=2;g.emissive=3;
        ribbon(g,a,b,fold,fold,c,branch&1);
        if(branch===1&&k%2===0)ribbon(g,a,b,fold*.65,fold*.58,c,0);
        g.emissive=2;
        const spark=.048+.11*gate*(.48+.52*Math.sin(u*43-t*3.1+id));
        ribbon(g,a,b,spark,spark, (k+id)%7===0?WHITE:c,branch&1);
        g.emissive=0;g.stipple=0;
        a=b;
      }
    }
  }
}
export function plasmaWake(g,state,car,pose,yaw){
  if(g.visual?.wakes===false)return;
  const plane=state.drift?Math.min(1,Math.max(0,(car.speed-35)/76)):0;
  const charge=Math.max(plane*.38,car.driftCharge||0,Math.min(.4,car.slide*.052));
  if((!g.waves||charge<.07||car.speed<9)&&!car.jet)return;
  const t=(state.tick+(state.alpha||0))/60,n=16;
  const fx=Math.sin(yaw),fz=Math.cos(yaw),rx=Math.cos(yaw),rz=-Math.sin(yaw);
  const point=(u,side)=>{
    const span=(2+Math.min(32,car.speed*.29)+(car.jet||0)*18)*u;
    const twist=side*(.68+(.72+3.5*plane)*u)+Math.sin(u*9.7-t*6.7+side)*(.28+.8*u)
       -car.vx*.045*u*u;
    return {x:pose.x-fx*(2.3+span)+rx*twist,z:pose.z-fz*(2.3+span)+rz*twist,
      y:pose.y+.24+u*.62+Math.sin(Math.PI*u)*(.58*plane+.75*(car.jet||0))+Math.sin(u*12-t*6.1+side)*.21};
  };
  for(const side of [-1,1]){
    let a=point(0,side);
    for(let i=1;i<=n;i++){
      const u=i/n,b=point(u,side),f=(1-u)*charge;
      g.stipple=2;g.emissive=3;
      ribbon(g,a,b,.22+f*.38,.25+f*.40,side<0?CYAN:MULBERRY,0);
      g.emissive=2;
      ribbon(g,a,b,.025+f*.08+(car.jet||0)*.09,.018+f*.081,car.jet?md(255,226,125):side<0?WHITE:LAVENDER,0);
      g.stipple=0;g.emissive=0;a=b;
    }
  }
}
