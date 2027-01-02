import {relayUsesTide,relayObstacleHit,recordFoundryRunoutBurn} from './basin-relay.js';
import {basinBank} from './basin-bank.js';
import { BTN, CAR_HALF, SEG, RUMBLE } from '../constants.js';
import { nodeAt, worldOf } from './state.js';
import { DRIFT, automaticHandbrake } from './drift.js';
import { ocean } from './plasma-ocean.js';
import { currentAt, tidalAt, floodWashAt, FOUNDRY_COLLECTOR, foundryCollectorAt, foundryVentAt, riftDeckAt, riftCatchAt } from './basin-current.js';
import { capRcSpeed, courseTune, rcMotor } from './rc-tuning.js';
import { blendRoadMode } from './road-modes.js';
export const NITRO = 128;
export const ICE_SPEED_LIMITS=Object.freeze({drive:130,jet:600/3.6});
const {drive:maxBase,jet:maxJet}=ICE_SPEED_LIMITS;
const driveAcceleration=42, jetDrainPerSecond=.34/.68;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
export const wrapAngle=(x)=>Math.atan2(Math.sin(x),Math.cos(x));

// The entire basin is one handling surface. On very tight geometry, narrow
// only the outer wall to avoid a folded offset polygon. Same function in draw.
export function rocketBasin(route){
  if(route.basinScale)return route;
  const scale=3.4;
  // Real world metres, not a multiplied HUD. Enlarge the racing line while
  // retaining its turn order and existing route landmarks.
  const origin=route.nodes[0];
  const nodes=route.nodes.map(n=>({...n,x:origin.x+(n.x-origin.x)*scale,
    z:origin.z+(n.z-origin.z)*scale,slope:n.slope/scale,dish:n.dish/scale}));
  return {...route,nodes,metres:route.metres*scale,seg:SEG*scale,basinScale:scale};
}

export function driftCourse(route,venue='auto',surveyed=false){
  const classic=venue==='classic'||(venue==='auto'&&surveyed);
  return classic?route:rocketBasin(route);
}

export function classicWall(node, halfWidth=CAR_HALF){
  return node.wall+(node.half+.75-node.wall)*(node.g?.bay||0)-halfWidth;
}
const solidRoad=Object.freeze({dx:0,dz:0});

export function basinHalf(node,route){
  const scale=route?.basinScale??1;
  const bend=Math.max(Math.abs(node.curve||0),Math.abs(node.felt||0))/SEG;
  const open=clamp(.70/Math.max(.023,bend),13,29)*(1+(scale-1)*.82);
  const cut=node.basinRift;
  return cut?open+(Math.min(open,cut.half)-open)*cut.tight:open;
}

export function runoffGrip(route,s,x){
  if(route.basinScale)return 1;
  const {i,t}=nodeAt(route,s),a=route.nodes[i],b=route.nodes[(i+1)%route.nodes.length];
  const x0=a.half,x1=b.half;
  const u=clamp((Math.abs(x)-(x0+(x1-x0)*t)-.35)/2.05,0,1);
  return 1+.10*u*u*(3-2*u);
}

export function freshIceKart(heading,speed=0){
  return {vx:Math.sin(heading)*speed,vz:Math.cos(heading)*speed,
    heading,omega:0,wheel:0,brake:0,boost:0,charge:1,jetSpent:false};
}

export function iceStep(state,car,mask,dt){
  const road=worldOf(state.route,car.s,car.x);
  const rc=courseTune(state);
  const halfWidth=CAR_HALF*(rc?.collisionScale??1);
  const k=car.ice??=freshIceKart(road.a,car.speed);
  const target=Number(!!(mask&BTN.RIGHT))-Number(!!(mask&BTN.LEFT));
  const hand=automaticHandbrake(state.drift)||!!(mask&DRIFT), brake=!!(mask&(BTN.DOWN|BTN.SWITCH));
  const power=!!(mask&(BTN.UP|BTN.FIRE));
  const profile=blendRoadMode(state.drift,k,dt);
  const lift=Number(!power||brake)*clamp(Math.hypot(k.vx,k.vz)/12,0,1);
  const jetHeld=!!(mask&NITRO);
  k.wheel+=(target-k.wheel)*(1-Math.exp(-15*dt));
  k.brake+=(Number(hand)-k.brake)*(1-Math.exp(-(hand?17:8)*dt));
  const basin=Boolean(state.route.basinScale);
  const surface=basin?ocean(road.x,road.z,state.tick*dt):solidRoad;
  k.vx-=surface.dx*2.0*dt;
  k.vz-=surface.dz*2.0*dt;
  if(basin&&state.slalom?.crosscurrent){
    // Lateral acceleration into actual velocity, not a camera deflection or gate assist.
    const current=currentAt(car.s)*dt;
    k.vx+=Math.cos(road.a)*current;
    k.vz-=Math.sin(road.a)*current;
  }
  if(basin&&relayUsesTide(state.basinRelay?.variant)){
    const thrust=tidalAt(car.s,car.x)*dt;
    k.vx+=(Math.sin(road.a)*24+Math.cos(road.a)*2.8)*thrust;
    k.vz+=(Math.cos(road.a)*24-Math.sin(road.a)*2.8)*thrust;
  }
  const vent=basin&&state.basinRelay?.variant==='foundry'?foundryVentAt(car.s,car.x,state.tick/60):0;
  if(vent>0){
    // A normal impulse applied against the same wheel and momentum model.
    const cross=14*vent*dt;
    k.vx+=Math.cos(road.a)*cross;
    k.vz-=Math.sin(road.a)*cross;
  }
  // The bank trades pace on the way up for better purchase on the high deck.
  // Resolve the same authored grade as the draw path into planar acceleration.
  const shelf=basinBank(state.route,car.s,car.x);
  if(shelf?.deck>0){
    const tangent=16*shelf.along*dt, normal=16*shelf.across*dt;
    k.vx-=Math.sin(road.a)*tangent+Math.cos(road.a)*normal;
    k.vz-=Math.cos(road.a)*tangent-Math.sin(road.a)*normal;
  }
  const vx0=k.vx,vz0=k.vz;
  const v=Math.hypot(vx0,vz0);
  const fx0=Math.sin(k.heading),fz0=Math.cos(k.heading);
  const oldSlip=Math.atan2(vx0*fz0-vz0*fx0,Math.max(.1,vx0*fx0+vz0*fz0));
  if(!jetHeld)k.jetSpent=false;
  const lit=jetHeld&&!k.jetSpent&&(k.boost>0||k.charge>=.08)&&k.charge>0;
  const chargeBeforeJet=k.charge;
  if(lit){
    if(!k.boost)state.events.push({t:'nitro',mine:true});
    k.charge=Math.max(0,k.charge-jetDrainPerSecond*dt/(rc?.jetFuel??1));
    if(k.charge<1e-9){k.charge=0;k.jetSpent=true;}
  }
  k.boost=Number(lit);

  // Body yaw and momentum are independent. Steering moment is stronger at
  // low/mid speeds, rises with handbrake, and keeps meaningful countersteer.
  const steering=clamp(v/4,.19,1)*(1-.40*clamp(v/33,0,1));
  const moment=k.wheel*steering*(profile.yaw+profile.handYaw*k.brake+profile.liftYaw*lift)*(rc?.steer??1);
  // A weak aligning moment lets the nose catch up on exit, not snap to lane.
  const selfAlign=clamp(oldSlip,-.9,.9)*(1-k.brake)*clamp(v/10,0,1)*profile.align;
  k.omega+=(moment+selfAlign-k.omega)*(1-Math.exp(-(hand?11:13)*dt));
  k.heading=wrapAngle(k.heading+k.omega*dt);

  const fx=Math.sin(k.heading),fz=Math.cos(k.heading),rx=fz,rz=-fx;
  let forward=k.vx*fx+k.vz*fz;
  let lateral=k.vx*rx+k.vz*rz;
  const fast=clamp((forward-21)/49,0,1);
  const wash=basin&&state.basinRelay?.variant==='floodgate'?floodWashAt(car.s,car.x):0;
  const deck=basin&&state.basinRelay?.variant==='rift-tide'?riftDeckAt(car.s,car.x):0;
  const deckGrip=1-(deck<0?.14:.19)*deck;
  // Catch only on deliberate braking with the jet off. Lifting, jetting
  // through or crossing the plain side leaves the previous handling intact.
  const catching=brake&&!lit&&basin&&state.basinRelay?.variant==='rift-tide'?riftCatchAt(car.s,car.x):0;
  const available=power ? (rc?rcMotor(rc,forward):(driveAcceleration+66*fast)*Math.max(.12,1-Math.max(0,forward)/maxBase)) : 0;
  const slow=brake ? Math.sign(forward)*Math.min((21+54*fast)*(rc?.brake??1)*(1-.26*wash)*(1+.24*catching),Math.abs(forward)/dt) : 0;
  const handDrag=Math.sign(forward)*k.brake*4.7;
  forward+=(available+(lit?(28+82*fast)*(rc?.jetThrust??1):0)-slow-handDrag)*dt;
  forward*=Math.exp(-(power?.082:.34)*dt);
  // Finite tyre impulse leaves a full, readable sideways slide at large slip.
  const slopeGrip=1-.12*clamp(Math.hypot(surface.dx,surface.dz)/.27,0,1);
  const sidewaysRate=Math.max(.24,profile.side-profile.handSide*k.brake+profile.brakeGrip*Number(brake)-profile.liftSlip*lift)*(1-.37*clamp(Math.abs(lateral)/14,0,1))*slopeGrip*(1-.15*wash)*deckGrip*(1+.22*(shelf?.deck??0))*(1+.32*catching);
  lateral*=Math.exp(-sidewaysRate*dt*(rc?.grip??1)*runoffGrip(state.route,car.s,car.x));
  k.vx=fx*forward+rx*lateral;
  k.vz=fz*forward+rz*lateral;
  const nextV=Math.hypot(k.vx,k.vz), limit=rc?capRcSpeed(rc,lit,v,dt):lit?maxJet:Math.max(maxBase,v-(10+.09*v)*dt);
  if(nextV>limit){k.vx*=limit/nextV;k.vz*=limit/nextV;}

  const along=k.vx*Math.sin(road.a)+k.vz*Math.cos(road.a);
  const across=k.vx*Math.cos(road.a)-k.vz*Math.sin(road.a);
  const metric=clamp(1-(road.curve/(state.route.seg??SEG))*car.x,.47,1.65);
  const oldS=car.s, oldX=car.x;
  car.s+=along*dt/metric;
  car.x+=across*dt;
  const block=basin&&state.basinRelay&&relayObstacleHit(state.basinRelay.variant,oldS,oldX,car.s,car.x,halfWidth);
  if(block){
    car.s=block.s;
    car.x=block.x;
    const ns=block.ns??(block.axis===0?block.side:0), lateralNormal=block.nx??(block.axis===1?block.side:0);
    const nx=ns*Math.sin(road.a)+lateralNormal*Math.cos(road.a);
    const nz=ns*Math.cos(road.a)-lateralNormal*Math.sin(road.a);
    const impact=-(k.vx*nx+k.vz*nz);
    if(impact>0){
      k.vx=(k.vx+nx*impact*1.26)*.81;
      k.vz=(k.vz+nz*impact*1.26)*.81;
      if(impact>1.4){
        if(block.foundry)state.basinRelay.foundryContact=true;
        if(block.floodgate)state.basinRelay.floodContact=block.floodgate;
        if(block.brakeCaisson)state.basinRelay.brakeCaissonContact=true;
        if(block.shuntDivider)state.basinRelay.shuntDividerContact=true;
        state.events.push({t:'wall',mine:true});state.shake=Math.min(.8,impact*.055);
      }
    }
  }
  const next=worldOf(state.route,car.s,car.x);
  const {i}=nodeAt(state.route,car.s);
  const end=state.route.nodes[(i+1)%state.route.nodes.length];
  const f=nodeAt(state.route,car.s).t;
  const wall=n=>basin?basinHalf(n,state.route)-.95:classicWall(n,halfWidth);
  const bound=wall(next.node)*(1-f)+wall(end)*f;
  if(Math.abs(car.x)>bound){
    const sign=Math.sign(car.x);
    car.x=sign*bound;
    const nx=Math.cos(next.a),nz=-Math.sin(next.a);
    const impact=(k.vx*nx+k.vz*nz)*sign;
    if(impact>.1){
      k.vx=(k.vx-nx*sign*impact*1.30)*.82;k.vz=(k.vz-nz*sign*impact*1.30)*.82;
      k.omega-=sign*Math.min(1.6,impact*.12);
      if(impact>1.4){state.events.push({t:'wall',mine:true});state.shake=Math.min(.8,impact*.055);}
    }
  }
  const alongNew=k.vx*Math.sin(next.a)+k.vz*Math.cos(next.a);
  car.speed=Math.hypot(k.vx,k.vz);car.along=alongNew;car.vx=k.vx*Math.cos(next.a)-k.vz*Math.sin(next.a);
  car.wheel=k.wheel;car.yaw=wrapAngle(k.heading-next.a);
  if(basin){
    const front=ocean(next.x+fx*1.25,next.z+fz*1.25,state.tick*dt).y;
    const rear=ocean(next.x-fx*1.25,next.z-fz*1.25,state.tick*dt).y;
    const right=ocean(next.x+rx*.78,next.z+rz*.78,state.tick*dt).y;
    const left=ocean(next.x-rx*.78,next.z-rz*.78,state.tick*dt).y;
    const lean=1-Math.exp(-8*dt);
    k.wavePitch=(k.wavePitch??0)+(-.48*Math.atan2(front-rear,2.5)-(k.wavePitch??0))*lean;
    k.waveRoll=(k.waveRoll??0)+(.48*Math.atan2(right-left,1.56)-(k.waveRoll??0))*lean;
    car.icePitch=k.wavePitch;
    car.roll=-k.wheel*.052+k.waveRoll;
  } else {
    car.icePitch=0;car.roll=-k.wheel*.052+Math.atan(next.dish+.12*next.bank);
  }
  const bodyAlong=k.vx*Math.sin(k.heading)+k.vz*Math.cos(k.heading);
  const bodyCross=k.vx*Math.cos(k.heading)-k.vz*Math.sin(k.heading);
  car.slipAngle=Math.abs(Math.atan2(bodyCross,bodyAlong));
  car.driftCharge=clamp(Math.abs(bodyCross)/10 + k.brake*.38,0,1);
  const shoulder=basin?0:Math.max(0,Math.abs(car.x)-next.node.half);
  car.slide=Math.abs(bodyCross)*.67+k.brake;
  car.outside=clamp(shoulder-halfWidth,0,1);
  car.surf=shoulder>RUMBLE?'dirt':shoulder>0?'kerb':'road';
  car.dirt=shoulder>RUMBLE?1:0;
  car.jet=lit ? 1 : 0;
  if(!lit)k.charge=Math.min(1,k.charge+dt*(.07+(car.slipAngle>.24&&car.speed>9&&bodyAlong>0?.19:0)));
  const relay=state.basinRelay, collector=FOUNDRY_COLLECTOR;
  if(basin&&relay?.variant==='foundry')
    recordFoundryRunoutBurn(relay,oldS,car.s,alongNew,lit?chargeBeforeJet-k.charge:0,Boolean(block));
  if(basin&&relay?.variant==='foundry'&&car.s>collector.from&&oldS<collector.to){
    const front=Math.max(collector.from,oldS,relay.collectorFront??collector.from);
    const nextFront=Math.min(collector.to,car.s);
    // Distance, not elapsed time: standing, reversing and repeating the
    // same strip cannot mint charge. Reserve the ground even while boosting.
    if(alongNew>0&&nextFront>front){
      relay.collectorFront=nextFront;
      if(!jetHeld&&!block&&car.slipAngle<.47){
        const middle=(nextFront+front)/2, x=(oldX+car.x)/2;
        const actual=Math.min(1-k.charge,.0058*(nextFront-front)*foundryCollectorAt(middle,x));
        if(actual>0){
          k.charge+=actual;
          relay.collectorCharge=(relay.collectorCharge??0)+actual;
        }
      }
    }
  }
}
