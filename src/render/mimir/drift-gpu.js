
import { viewProjection } from '../gl.js';
import { DEFAULT_LOOK, GRAPHICS_PRESETS } from '../../graphics-settings.js';
import { OCEAN_WGSL } from '../../game/plasma-ocean.js';
import { MIMIR_ATMOSPHERE_VIEW, MIMIR_ATMOSPHERE, MIMIR_SHOW } from './mimir-source.js';

const STRIDE = 44;
const mesh = MIMIR_ATMOSPHERE_VIEW + OCEAN_WGSL + /* wgsl */`
@group(0) @binding(0) var<uniform> o:OpticalView;
struct FFTCell {a:vec4f,b:vec4f};
@group(0) @binding(1) var<storage,read> waveFFT:array<FFTCell>;
fn fftWave(p:vec2f,scale:f32)->f32{
 let c=fract(p*scale+.5)*128.;
 let lo=vec2u(floor(c)); let hi=(lo+vec2u(1))%128u; let f=fract(c);
 return mix(mix(waveFFT[lo.y*128u+lo.x].a.y,waveFFT[lo.y*128u+hi.x].a.y,f.x),
   mix(waveFFT[hi.y*128u+lo.x].a.y,waveFFT[hi.y*128u+hi.x].a.y,f.x),f.y);
}
struct LaneV { @builtin(position) pos:vec4f, @location(0) world:vec3f,
 @location(1) n:vec3f,@location(2) c:vec4f,@location(3) panel:vec4f };
fn panelHeight(p:vec2f,t:f32)->f32 {
 // Mímir waterHeight's three authored harmonics, now in body coordinates.
 return .185*sin(dot(p,vec2f(1.08,.58))-t*1.43)
      +.108*sin(dot(p,vec2f(-.55,1.92))+t*1.82)
      +.049*cos(length(p)*3.68-t*1.61)+.057*clamp(fftWave(p,.067),-1.,1.);
}
@vertex fn vertex(@location(0) p:vec3f,@location(1) n:vec3f,
 @location(2) color:vec4f,@location(3) panel:vec4f)->LaneV {
 var q=p;
 var normal=n;
 let mat=round(color.a*255.);
 if(mat==239.||mat==238.){
   let ocean=plasmaOcean(p.xz,o.eye.w);
   q.y+=ocean.x;
   if(mat==239.){normal=normalize(vec3f(-ocean.y,1.,-ocean.z)+vec3f(n.x,0.,n.z)*.5);}
 }
 if(panel.w>0.){
   let k=panel.w*o.motion.y;
   let t=o.eye.w*2.4;
   let x=panel.xy*2.45;
   let d=.036;
   let dx=(panelHeight(x+vec2f(d,0.),t)-panelHeight(x-vec2f(d,0.),t))/(2.*d);
   let dz=(panelHeight(x+vec2f(0.,d),t)-panelHeight(x-vec2f(0.,d),t))/(2.*d);
   let a=panel.z;
   let w=panelHeight(x,t)*k;
   q.y+=w;
   q.x+=cos(a)*w*.54;
   q.z-=sin(a)*w*.54;
   normal=normalize(n-vec3f(dx*cos(a)+dz*sin(a),0.,-dx*sin(a)+dz*cos(a))*k*1.45);
 }
 var clip=o.vp*vec4f(q,1);
 clip.z=.5*(clip.z+clip.w);
 return LaneV(clip,q,normal,color,panel);
}
struct Surface { @location(0) hdr:vec4f,@location(1) channels:vec4f };
fn shade(p:LaneV,side:bool)->Surface {
 let mat=round(p.c.a*255.);
 let n=normalize(select(-p.n,p.n,side));
 let ray=normalize(o.eye.xyz-p.world);
 let sun=normalize(o.lightDirection.xyz);
 let dist=length(o.eye.xyz-p.world);
 let diffuse=.61+.39*max(0.,dot(n,sun));
 let body=p.panel.w>0.;
 let cleanCar=mat==246.;
 let coat=pow(max(0.,dot(n,normalize(ray+sun))),24.);
 let rim=pow(1.-max(0.,dot(n,ray)),3.);
 let local=p.panel.xy;
 // Mímir ripple term used for bands in the refractive surface; here it drives
 // the interference finish on the already displaced, opaque painted shell.
 let t=o.eye.w;
 let ripple=(sin(dot(local,vec2f(2.7,.8))+t*1.5)+.44*sin(local.y*5.1-t*1.8))*.072;
 let interference=smoothstep(.21,.98,abs(sin(11.*local.y+12.*ripple+t*.75)));
 let raw=pow(max(p.c.rgb,vec3f(.0)),vec3f(2.0));
 let aqua=vec3f(.045,.91,1.75);
 let pink=vec3f(1.76,.047,.65);
 let pulse=.65+.35*sin(t*5.2+local.y*4.9+sin(t*2.+local.x*7.));
 let fil=abs(sin(local.y*12.4+t*5.5+2.1*sin(local.x*9.4-t*2.0)+ripple*15.));
 let fork=abs(sin(local.y*8.1-local.x*17.1-t*3.45+1.6*sin(local.y*7.5+t*.72)));
 let channel=pow(1.-fil,7.) + pow(1.-fork,10.)*.72;
 let warm=.5+.5*sin(t*3.3+local.y*7.+ripple*11.);
 let plasma=mix(aqua,pink,warm);
 let luma=dot(raw,vec3f(.2126,.7152,.0722));
 let violet=mix(vec3f(.053,.025,.10),vec3f(.23,.13,.30),luma);
 var base=(mix(raw,violet,.48)*.50+vec3f(.010,.014,.030))*diffuse;
 if(body){
   let dark=vec3f(.017,.010,.047)+raw*.26;
   base=dark*(.88+.23*interference)+plasma*((rim*.38+coat*.31)*(.65+p.panel.w)
      +o.motion.y*(channel*.87*pulse + .11*interference + .14*p.panel.w));
 }
 else if(cleanCar){base=raw*(.74+.24*max(0.,dot(n,sun)))+vec3f(.006+coat*.025);}
 else if(mat==249.){base=raw*2.1;}
 else if(mat==248.){base=raw*1.14;}
 else if(mat==245.||mat==225.){base=raw*.71+vec3f(.009,.028,.052);}
 else if(mat==239.){
   let x=p.world.xz;
   let w=plasmaOcean(x,t);
   let vein=abs(sin(x.x*.29+x.y*.22+t*.55+2.7*w.x)*sin(x.x*.13-x.y*.37-t*.25+1.4*w.x));
   let tracer=pow(1.-vein,6.);
   let seam=.5+.5*sin(x.x*.10+x.y*.095+w.x*3.0-t*.36);
   let rain=.5+.5*sin(x.x*.76-x.y*.22+w.x*2.7);
   let sky=clamp(reflect(-ray,n).y,0.,1.);
   let pool=pow(1.-max(0.,dot(n,ray)),3.);
   let current=mix(vec3f(.013,.31,.53),vec3f(.52,.025,.29),seam);
   base=vec3f(.023,.022,.054)+current*(.16+tracer*(.42+.20*rain))
       +mix(vec3f(.10,.022,.21),vec3f(.10,.21,.40),sky)*pool*.8;
   base+=vec3f(.10,.25,.36)*smoothstep(.069,.220,w.x)*.16;
   // The live XenoField FFT adds moving reflective ridges, not extra
   // collision height. Fade distance before thin bands become noisy.
   if(o.motion.x>.5){
     let coord=x+vec2f(.44*w.y,.44*w.z);
     let fft=clamp(fftWave(coord,.019),-1.4,1.4);
     let detail=clamp(fftWave(coord+vec2f(.71,-.37),.033),-1.4,1.4);
     let crest=smoothstep(.17,.87,.74*fft+.35*detail+1.55*w.x);
     let thread=pow(1.-abs(sin(fft*3.7+detail*1.8+7.*w.x)),5.);
     let nearField=1.-smoothstep(44.,128.,dist);
     base+=mix(vec3f(.025,.17,.28),vec3f(.24,.032,.19),seam)
           *(crest*.92+thread*.23)*nearField*(.45+.55*pool);
   }
 }
 else if(mat==241.){
   let facet=.47+.54*max(0.,dot(n,normalize(vec3f(-.42,.55,.72))));
   let lip=pow(1.-abs(dot(n,ray)),3.);
   let fractures=.7+.3*sin(p.world.y*3.7+sin(p.world.x*.25)+sin(p.world.z*.29));
   let ember=max(0.,p.c.r-p.c.b-.045);
   base=(vec3f(.024,.018,.032)+raw*2.0)*facet*fractures
      +vec3f(.095,.035,.13)*lip+vec3f(.66,.14,.058)*ember;
 }
 else if(mat==240.){
   let m=.5+.5*sin(p.world.x*.24+p.world.z*.14+t*.19);
   let r=.5+.5*sin(p.world.x*.57-p.world.z*.68+sin(p.world.z*.16));
   base=vec3f(.014,.017,.036) + mix(vec3f(.027,.010,.067),vec3f(.009,.054,.063),m)*(.48+.35*r);
   let scatter=pow(max(0.,dot(n,normalize(ray+sun))),7.);
   base+=vec3f(.14,.038,.24)*scatter*.65;
 }
 // Mímir's scene-wide FogExp2, extended to road-distance units. Height and
 // the tunnel visibility limit leave the near road and UI clear.
 let d=max(0.,dist-24.)*o.boundary.x;
 let ionLayer=exp(-abs(p.world.y-o.eye.y)*.035);
 let billow=.54+.46*sin(p.world.z*.057+p.world.x*.035+t*.28+sin(p.world.x*.031-t*.14));
 let fog=(1.-exp(-(d*d)))*o.boundary.y*(.64+ionLayer*.34);
 let haze=mix(o.veil.xyz,vec3f(.087,.028,.126),billow*.78);
 let col=mix(base,haze,fog);
 let alpha=select(select(1.,.18,mat==150.),select(.45,.21,mat==248.),mat>=248.&&mat<=249.&&p.panel.w<0.);
 return Surface(vec4f(col,alpha),vec4f(fog,select(select(0.,.5,cleanCar),1.,body),select(.0,coat+rim*.3+channel,body),1.));
}
@fragment fn solid(p:LaneV,@builtin(front_facing) front:bool)->Surface{return shade(p,front);}
@fragment fn transparent(p:LaneV,@builtin(front_facing) front:bool)->@location(0) vec4f{return shade(p,front).hdr;}
struct Aux { @location(0) depth:f32,@location(1) data:vec4f };
@fragment fn aux(p:LaneV)->Aux {
 let body=p.panel.w>0.;
 return Aux(length(p.world-o.eye.xyz),vec4f(normalize(p.n),select(0.,.82,body)));
}
`;

function sink(cap=16384){
  const data=new ArrayBuffer(cap*STRIDE);
  return {data, f:new Float32Array(data), u:new Uint8Array(data), count:0};
}
function grow(b,need) {
  if(need*STRIDE<=b.data.byteLength)return;
  const next=new ArrayBuffer(Math.max(need*STRIDE,b.data.byteLength*2));
  new Uint8Array(next).set(b.u);b.data=next;b.f=new Float32Array(next);b.u=new Uint8Array(next);
}
const blend={color:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha',operation:'add'},alpha:{srcFactor:'one',dstFactor:'one-minus-src-alpha',operation:'add'}};

export class DriftGPU {
  static async open(canvas,onCanvasClaimed){
    if(!navigator.gpu)throw Error('No WebGPU API in this browser');
    const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
    if(!adapter)throw Error('No WebGPU adapter');
    const g=new DriftGPU(canvas);
    try {
      await g.init(adapter,onCanvasClaimed);
      return g;
    } catch (error) {
      // A failed startup must not retain the partially allocated GPU device.
      // Cleanup is best-effort so it never obscures the startup error.
      try { g.context?.unconfigure(); } catch {}
      if (g.device) {
        try { PlasmaProfile.detach(g.device); } catch {}
        try { g.device.destroy(); } catch {}
      }
      throw error;
    }
  }

  constructor(canvas){
    this.canvas=canvas;this.cam={};this.camera={orbit:22};this.uniforms=new Float32Array(176);
    this.solid=sink();this.clear=sink(4096);this.focal=350;this.w=1;this.h=1;
    this.visual=GRAPHICS_PRESETS.Charged;this.worldSky=true;this.basinFloorWaves=true;this.waves=true;this.atmosphereEnabled=true;this.sampleCount=1;this.backdrop="plasma";
    this.warnings=new Set();this.owned=new Map();this.pending=new Set();this.frames=0;
    this.frameJitter=[0,0];this.presentGroups=new WeakMap();
  }

  async check(label,code) {
    const shader=this.device.createShaderModule({label,code});
    const errors=(await shader.getCompilationInfo()).messages.filter(m=>m.type==='error');
    if(errors.length)throw Error(label+': '+errors.map(e=>e.lineNum+' '+e.message).join('; '));
    return shader;
  }

  async init(adapter,onCanvasClaimed){
    this.adapterInfo=adapter.info; const d=this.device=await adapter.requestDevice();
    const XenoField=globalThis.XenoField;
    PlasmaProfile.attach(d,adapter.info);PlasmaProfile.setMode(false,false);
    d.addEventListener('uncapturederror',e=>this.onError(e.error.message));
    d.lost.then(e=>{if(e.reason!=='destroyed')this.onError('WebGPU device lost: '+e.message);});
    this.format=navigator.gpu.getPreferredCanvasFormat();
    this.cameraBuffer=this.buffer('Mimir camera',this.uniforms.byteLength,GPUBufferUsage.UNIFORM);
    this.grade=this.buffer('Mimir filmic grade',16,GPUBufferUsage.UNIFORM);
    d.queue.writeBuffer(this.grade,0,new Float32Array([0,1.08,0,1]));
    const usage=GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST;
    this.plasmaEnvironment=this.texture('Cloudline environment','rgba16float',1,1,usage);
    d.queue.writeTexture({texture:this.plasmaEnvironment},new Uint16Array([0x3340,0x35a0,0x3930,0x3c00]),{bytesPerRow:8},[1,1]);
    const levels=XenoField.detailAtlas(64);
    this.detail=PlasmaProfile.allocate(d,'texture',{label:'XenoField cloud density atlas',format:'rgba16float',size:[64,64],mipLevelCount:levels.length,usage},this);
    levels.forEach(({width,height,data},i)=>d.queue.writeTexture({texture:this.detail,mipLevel:i},data,{bytesPerRow:width*8},[width,height]));
    this.lutTexture=this.texture('Linear LUT','rgba8unorm',256,1,usage);
    const lut=new Uint8Array(1024);
    for(let i=0;i<256;i++)lut.set([i,i,i,255],i*4);
    d.queue.writeTexture({texture:this.lutTexture},lut,{bytesPerRow:1024},[256,1]);
    this.ocean=new XenoField.OceanSimulation(d);
    await this.ocean.init({get aborted(){return false;}});
    this.camLayout=d.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{}},{binding:1,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}}]});
    this.camGroup=d.createBindGroup({layout:this.camLayout,entries:[{binding:0,resource:{buffer:this.cameraBuffer}},{binding:1,resource:{buffer:this.ocean.cascades[0].state}}]});
    const layout=d.createPipelineLayout({bindGroupLayouts:[this.camLayout]});
    this.astra=new globalThis.AstraBackdrop(d,{source:new URL('./astra-local/index.html',import.meta.url),
      width:512,height:288,interval:440,budget:5,status:(phase,message)=>{
        const el=document.getElementById('astraStatus');
        if(el)el.textContent=phase==='loading'?'Loading the upstream Kerr renderer…':phase==='error'?message:'Live upstream Kerr renderer';
      }});
    const skyLayout=d.createPipelineLayout({bindGroupLayouts:[this.camLayout,this.astra.layout]});
    const [m,s,display]=await Promise.all([this.check('Polydrift road and displaced car bodies',mesh),this.check('Mimir sky',MIMIR_ATMOSPHERE),this.check('Mimir HDR output',MIMIR_SHOW)]);
    const buffers=[{arrayStride:STRIDE,attributes:[{shaderLocation:0,offset:0,format:'float32x3'},{shaderLocation:1,offset:12,format:'float32x3'},
      {shaderLocation:2,offset:24,format:'unorm8x4'},{shaderLocation:3,offset:28,format:'float32x4'}]}];
    const pipeline=(entry,targets,write)=>d.createRenderPipelineAsync({layout,vertex:{module:m,entryPoint:'vertex',buffers},
      fragment:{module:m,entryPoint:entry,targets},depthStencil:{format:'depth24plus',depthWriteEnabled:write,depthCompare:'less-equal'}});
    [this.scene,this.aux,this.smoke,this.sky,this.display]=await Promise.all([
      pipeline('solid',[{format:'rgba16float'},{format:'rgba8unorm'}],true),
      pipeline('aux',[{format:'r32float'},{format:'rgba16float'}],true),
      pipeline('transparent',[{format:'rgba16float',blend}],false),
      d.createRenderPipelineAsync({layout:skyLayout,vertex:{module:s,entryPoint:'skyVertex'},fragment:{module:s,entryPoint:'skyFragment',targets:[{format:'rgba16float'}]}}),
      d.createRenderPipelineAsync({layout:'auto',vertex:{module:display,entryPoint:'full'},fragment:{module:display,entryPoint:'display',targets:[{format:this.format}]}})
    ]);
    this.sampler=d.createSampler({minFilter:'linear',magFilter:'linear'});
    this.setVisualSettings(this.visual,DEFAULT_LOOK);
    this.skyRadiance=this.texture('Actual Pretty Plasma SkySynth HDR','rgba16float',128,64,usage|GPUTextureUsage.RENDER_ATTACHMENT);
    this.skyControls=this.buffer('Pretty Plasma generator parameters',48,GPUBufferUsage.UNIFORM);
    const generator=await this.check('Pretty Plasma SkySynth generator',XenoField.SKYSYNTH_GPU);
    this.skySynth=await d.createRenderPipelineAsync({layout:'auto',vertex:{module:generator,entryPoint:'synthVertex'},
      fragment:{module:generator,entryPoint:'synthFragment',targets:[{format:'rgba16float'}]}});
    this.neutralMask=this.texture('SkySynth mask','rgba8unorm',1,1,usage);
    d.queue.writeTexture({texture:this.neutralMask},new Uint8Array([255,255,255,255]),{bytesPerRow:4},[1,1]);
    this.skySynthGroup=d.createBindGroup({layout:this.skySynth.getBindGroupLayout(0),entries:[
      {binding:0,resource:{buffer:this.skyControls}},{binding:1,resource:this.sampler},
      {binding:2,resource:this.lutTexture.createView()},{binding:3,resource:this.neutralMask.createView()}]});
    this.plasmaEnvironment=this.skyRadiance;
    this.graph=new XenoField.KineticCompositorGPU(this);
    await this.graph.init({ get aborted(){return false;} });
    if(!this.graph.aux?.ready||!this.graph.cloud?.ready||!this.graph.volume?.ready)throw Error('XenoField depth/cloud/volume did not initialize');
    // Claim the canvas only after every pipeline has initialized, so the
    // original renderer can still be used when the adapter is unsuitable.
    this.context=this.canvas.getContext('webgpu');
    if(!this.context)throw Error('Could not acquire a WebGPU canvas context');
    onCanvasClaimed?.();
    this.context.configure({device:d,format:this.format,alphaMode:'opaque'});
  }

  onError(e){this.warnings.add(String(e));console.warn(e);}
  own(r,t=null){this.owned.set(r,t);}
  retire(list){for(const r of list)if(r&&!this.pending.has(r)){this.owned.get(r)?.invalidateBindings?.();PlasmaProfile.retire(r);this.pending.add(r);}}
  releaseOwner(t){this.retire([...this.owned].filter(([,v])=>v===t).map(([r])=>r));}
  flush(){for(const r of this.pending){this.owned.delete(r);PlasmaProfile.destroy(r);}this.pending.clear();}
  rebuildSceneGroup(){}
  gpuTimestampWrites(){return undefined;}
  buffer(label,size,usage){return PlasmaProfile.allocate(this.device,'buffer',{label,size:Math.max(4,size),usage:usage|GPUBufferUsage.COPY_DST},this);}
  texture(label,format,w,h,usage){return PlasmaProfile.allocate(this.device,'texture',{label,format,size:[w,h],usage},this);}
  resize(w,h){this.w=w;this.h=h;}
  fit(){
    const scale=Math.min(1,Math.sqrt(1.35e6/(this.w*this.h)))*this.visual.output;
    const w=Math.round(this.w*scale),h=Math.round(this.h*scale);
    if(w===this.width&&h===this.height)return;
    this.retire([this.hdr,this.chamberLayers,this.z]);
    this.width=this.outputWidth=w;this.height=this.outputHeight=h;
    const uses=GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_SRC|GPUTextureUsage.COPY_DST;
    this.hdr=this.texture('Cloudline road HDR','rgba16float',w,h,uses);
    this.chamberLayers=this.texture('Road / shell / emission signal','rgba8unorm',w,h,uses);
    this.z=this.texture('Road depth','depth24plus',w,h,GPUTextureUsage.RENDER_ATTACHMENT);
    this.presentGroups=new WeakMap();
  }
  setCamera(x,y,z,yaw,pitch,roll){
    const c=this.cam;Object.assign(c,{x,y,z,sy:Math.sin(yaw),cy:Math.cos(yaw),sp:Math.sin(pitch),cp:Math.cos(pitch),sr:Math.sin(roll),cr:Math.cos(roll)});
  }
  begin(){this.tris=0;this.solid.count=this.clear.count=0;}
  disc(){} // The Mimir directional sky owns the sun glow.
  light({sun,ambient,fogColour,fogFar}){Object.assign(this,{sun,ambient,fogColour,fogFar});}
  beginVehicle(){this.vehicle=true;}
  endVehicle(){this.vehicle=false;}
  beginCar(x,y,z,yaw,load){if(this.visual.carEffects)this.body={x,y,z,yaw,cy:Math.cos(yaw),sy:Math.sin(yaw),load};}
  endCar(){this.body=null;}
  record(){this.kept=sink(65536);this.kept.marks=[];this.recording=true;}
  mark(){this.kept.marks.push(this.kept.count);}
  keep(){const {count,marks,data}=this.kept;this.recording=false;this.kept=null;
    const buffer=this.buffer('Retained WebTrack circuit',count*STRIDE,GPUBufferUsage.VERTEX);
    if(count)this.device.queue.writeBuffer(buffer,0,data,0,count*STRIDE);
    return {buffer,count,marks,tris:count/3,bytes:count*STRIDE};
  }
  forget(world){if(world)this.retire([world.buffer]);this.world=null;}
  show(world,ranges){this.world=world;this.ranges=ranges;}
  poly(pts,c){for(let i=3;i+5<pts.length;i+=3)this.push(pts[0],pts[1],pts[2],pts[i],pts[i+1],pts[i+2],pts[i+3],pts[i+4],pts[i+5],c);}
  quad(ax,ay,az,bx,by,bz,cx,cy,cz,dx,dy,dz,c){
    this.push(ax,ay,az,bx,by,bz,cx,cy,cz,c);this.push(ax,ay,az,cx,cy,cz,dx,dy,dz,c);
  }
  tri(...args){this.push(...args);}
  push(ax,ay,az,bx,by,bz,cx,cy,cz,col) {
    const b=this.recording?this.kept:this.stipple?this.clear:this.solid;
    const body=!this.recording && !this.stipple && this.body;
    const subdivision=body?3:1;
    grow(b,b.count+subdivision*subdivision*3);
    const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az;
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    const inv=1/(Math.hypot(nx,ny,nz)||1);
    const a=this.emissive===2?249:this.emissive===3?248:this.stipple?150:
      this.vehicle&&!this.visual.carEffects?246:this.emissive?245:this.nightlight?225:this.glass?220:this.ground===4?239:this.ground===5?238:this.ground===1?240:this.ground===6?241:255;
    const put=(i,j)=>{
      const k=b.count++, base=k*11, color=k*STRIDE+24;
      const u=i/subdivision,v=j/subdivision;
      const x=ax+u*ux+v*vx,y=ay+u*uy+v*vy,z=az+u*uz+v*vz;
      b.f[base]=x;b.f[base+1]=y;b.f[base+2]=z;b.f[base+3]=nx*inv;b.f[base+4]=ny*inv;b.f[base+5]=nz*inv;
      b.u[color]=col&255;b.u[color+1]=(col>>8)&255;b.u[color+2]=(col>>16)&255;b.u[color+3]=a;
      b.f[base+7]=body?(x-body.x)*body.cy-(z-body.z)*body.sy:0;
      b.f[base+8]=body?(x-body.x)*body.sy+(z-body.z)*body.cy:0;
      b.f[base+9]=body?body.yaw:0;b.f[base+10]=body ? .29 + .77*body.load : this.stipple===2 ? -1 : 0;
    };
    for(let i=0;i<subdivision;i++)for(let j=0;i+j<subdivision;j++){
      put(i,j);put(i+1,j);put(i,j+1);
      if(i+j+1<subdivision){put(i+1,j);put(i+1,j+1);put(i,j+1);}
    }
  }
  uploadBuffer(tag,s) {
    const size=s.count*STRIDE;
    if(!size)return;
    if(!this[tag]||this[tag].size<size){
      this.retire([this[tag]]);this[tag]=this.buffer(tag,Math.max(size,Math.ceil(size/65536)*65536),GPUBufferUsage.VERTEX);
    }
    this.device.queue.writeBuffer(this[tag],0,s.data,0,size);
  }
  drawOpaque(pass,aux){
    pass.setPipeline(aux?this.aux:this.scene);pass.setBindGroup(0,this.camGroup);
    if(this.world&&this.ranges){
      pass.setVertexBuffer(0,this.world.buffer);
      for(const [first,n] of this.ranges)if(n>0){pass.draw(n,1,first);if(!aux)this.tris+=n/3;}
    }
    if(this.solid.count){pass.setVertexBuffer(0,this.solidGPU);pass.draw(this.solid.count);if(!aux)this.tris+=this.solid.count/3;}
  }
  setVisualSettings(v,look) {
    this.visual=v;
    this.waves=v.waves;this.atmosphereEnabled=v.atmosphere;
    if(this.backdrop!==v.backdrop)this.skyAxis=null;
    this.backdrop=v.backdrop;
    if(look!==this.lookId){
      this.lookId=look;
      this.look=typeof MimirPrettyPlasma==="undefined"?null:MimirPrettyPlasma.compile(look,{power:1.24,glow:1,mist:.85});
      this.lastSynth=0;
    }
    this.device?.queue.writeBuffer(this.grade,0,new Float32Array([v.hue*Math.PI/180,v.saturation,v.exposure,v.contrast]));
  }
  settings(){
    const on=this.atmosphereEnabled,c=this.cam,v=this.visual,horizon=this.backdrop==="event-horizon";
    const look=this.look?.s, signature=this.lookId===DEFAULT_LOOK;
    return {...globalThis.XenoField.DEFAULTS,...look,sceneMode:'field',msaa:'1',ssaaArea:'1',aaResolve:'bilinear',kineticDebug:'final',
      temporalEnabled:false,temporalSamples:'off',feedbackEnabled:on&&v.feedback,feedbackMask:'positive-bloom',
      feedbackAmount:v.feedbackAmount,feedbackPersistence:.89,feedbackDecay:.91,feedbackDepthReject:true,feedbackZoom:1.004,
      colourEnabled:false,depthEnabled:on&&v.depthGlow,depthOperator:'edge-glow',depthAmount:v.depthAmount,
      depthNear:9,depthFar:140,depthColor:signature?'8B60E1':look?.depthColor,depthPyramidEnabled:false,maskEnabled:false,
      distortionEnabled:on&&v.distortion,distortionMask:'volume-gradient',distortionStrength:v.distortionAmount,distortionChromatic:.16,
      darkEnabled:on&&v.darkBloom,darkMask:'depth-edge',darkThreshold:.25,darkAmount:v.darkAmount,darkRadius:v.darkRadius,positiveEnabled:on&&v.bloom,positiveMask:'full',positiveThreshold:.41,
      positiveAmount:v.bloomAmount,bloomResolution:'3',drawDistance:6000,volumeEnabled:on&&v.volume,volumeTemporal:false,
      volumeSpace:'world-box',volumeSource:signature?'ridge':look?.volumeSource??'ridge',
      volumeSourceB:signature?'billow':look?.volumeSourceB??'billow',volumeSourceMix:signature?.64:look?.volumeSourceMix??.64,volumeOffsetX:c.x,
      volumeOffsetY:c.y+16,volumeOffsetZ:c.z,volumeSize:235,volumeRange:195,volumeOpacity:v.volumeAmount*(horizon?.73:1),
      volumeDepthClip:true,volumeDepthSoftness:5,volumeScale:signature?5.8:Math.min(10,look?.volumeScale??5.8),volumeDensity:v.volumeDensity,volumeAmount:.67,
      volumeBlend:'screen',volumeColor:signature?'7439B8':look?.volumeColor??'7439B8',
      volumeLightColor:signature?'40E0E9':look?.volumeLightColor??'40E0E9',volumeEmission:signature?.62:Math.max(.25,Math.min(1.2,look?.volumeEmission??.62)),
      volumeResolution:'24',volumeRenderScale:v.volumeDivider,volumeSteps:v.volumeSteps,volumeLightFPS:6,volumeDensityFPS:8,
      volumeDitherType:v.volumeGrain?'ign':'none',volumeDither:v.volumeGrain,volumeDropout:0,
      volumeInterpolate:true,volumeInterpolation:'trilinear',volumeQuantize:0,volumeSlices:0,
      procCloudEnabled:on&&v.clouds,procCloudCenterX:0,procCloudCenterY:112,procCloudCenterZ:0,
      procCloudSizeX:4800,procCloudSizeY:206,procCloudSizeZ:4800,procCloudCacheRes:24,procCloudCacheUpdate:8,
      procCloudCacheSmooth:.36,procCloudRenderScale:Number(v.cloudDivider),procCloudRaySteps:Number(v.cloudSteps),procCloudLightSteps:2,
      procCloudDensity:v.cloudDensity,procCloudCoverage:.67,procCloudScale:6.1,procCloudDetail:.49,procCloudAltitude:.50,
      polydriftCloudGrain:v.cloudGrain,procCloudWindSpeed:v.cloudWind,procCloudSunIntensity:1.20,procCloudDepthClip:true,procCloudDepthSoftness:12,
      procCloudOpacity:v.cloudAmount*(horizon?.52:1)};
  }
  blit(){
    if(!this.cam.cy&&!this.cam.sy)return;
    const PP=PlasmaProfile;
    if((PP.session()?.pendingFrames??0)>=2)return;
    this.fit();
    const d=this.device,o=this.uniforms,c=this.cam,t=this.sceneTime??0;
    viewProjection(o,c,this.focal,this.w,this.h);
    const aspect=this.w/this.h,tan=this.h/(2*this.focal);
    const unpack=(i)=>{const q=[o[i],o[i+4],o[i+8]],v=Math.hypot(...q)||1;return q.map(x=>x/v);};
    const sun=this.sun||[.4,.7,.2],v=this.visual;
    const theme=this.lookId===DEFAULT_LOOK ? null : this.look?.environment;
    const ambient=theme?theme.base.map(x=>.018+x*.6):[.019,.014,.057];
    const accent=theme?theme.band.map(x=>.035+x*.46):[.059,.11,.235];
    o.set([c.x,c.y,c.z,t,...unpack(0),aspect,...unpack(1),tan,...unpack(3),1,this.width,this.height,0,0,
      this.dim??1,0,0,1,Number(this.waves),Number(v.carEffects),0,0,
      ...ambient,1,.65,.19,.72,1,...sun,1,
      ...accent,13.5,.079,1.19,1.31,0,
      1/(Math.max(79,(this.fogFar??1100)*.078)*v.fogReach), v.fog?v.fogAmount*(this.atmosphereEnabled?1:.38):0,0,0],16);
    if(this.skyRouteKey!==this.skyAnchoredFor || !this.skyAxis){
      const f=unpack(3), h=Math.hypot(f[0],f[2])||1;
      const offset=.32;
      this.skyAxis=[f[0]/h+f[2]*offset/h,Math.max(-.03,Math.min(.22,f[1]+.21)),f[2]/h-f[0]*offset/h];
      this.skyAnchoredFor=this.skyRouteKey;
    }
    this.astra.update(this.backdrop==="event-horizon",this.skyAxis,t,this.astraRace);
    d.queue.writeBuffer(this.cameraBuffer,0,o);
    this.uploadBuffer('solidGPU',this.solid);this.uploadBuffer('clearGPU',this.clear);
    const s=this.settings(),now=performance.now();
    this.graph.prepare(s,this.lastTime?Math.min((now-this.lastTime)/1000,.05):1/60);this.lastTime=now;
    const e=PP.encoder(d,{label:'Polydrift / XenoField + Mimir'},'frame');
    if(this.waves&&(!this.lastWave||now-this.lastWave>=42)){this.ocean.encode(e,Math.min(.05,(now-(this.lastWave||now-42))/1000),s);this.lastWave=now;}
    if(!this.lastSynth || now-this.lastSynth>=66){
      const g=this.look?.sky;
      d.queue.writeBuffer(this.skyControls,0,new Float32Array([g?.freqY??.16,g?.freqX??.27,g?.radius??.18,
        g?.diagonal??.11,g?.warp??.8,2.1,1.7,t*.27,(t*.021)%1,1,1,0]));
      const sky=PP.beginPass(e,'render',{label:'Ignited Pretty Plasma SkySynth field',colorAttachments:[{
        view:this.skyRadiance.createView(),loadOp:'clear',storeOp:'store',clearValue:{r:.01,g:0,b:.04,a:1}}]});
      sky.setPipeline(this.skySynth);sky.setBindGroup(0,this.skySynthGroup);sky.draw(3);sky.end();this.lastSynth=now;
    }
    this.graph.beforeScene(e,s);
    const att=(tex,loadOp='clear')=>({view:tex.createView(),loadOp,storeOp:'store',...(loadOp==='clear'?{clearValue:{r:0,g:0,b:0,a:0}}:{})});
    let p=PP.beginPass(e,'render',{label:'Mimir exterior sky',colorAttachments:[att(this.hdr)]});
    p.setPipeline(this.sky);p.setBindGroup(0,this.camGroup);p.setBindGroup(1,this.astra.group);p.draw(3);p.end();
    const depth=(load)=>({view:this.z.createView(),depthLoadOp:load,depthStoreOp:'store',...(load==='clear'?{depthClearValue:1}:{})});
    p=PP.beginPass(e,'render',{label:'Road and wave-displaced chassis',colorAttachments:[att(this.hdr,'load'),att(this.chamberLayers)],depthStencilAttachment:depth('clear')});
    this.drawOpaque(p,false);p.end();
    if(this.clear.count){
      p=PP.beginPass(e,'render',{label:'Tyre smoke',colorAttachments:[att(this.hdr,'load')],depthStencilAttachment:depth('load')});
      p.setPipeline(this.smoke);p.setBindGroup(0,this.camGroup);p.setVertexBuffer(0,this.clearGPU);p.draw(this.clear.count);p.end();
    }
    const out=this.graph.afterScene(e,s);
    let bindings=this.presentGroups.get(out);
    if(!bindings){
      bindings=d.createBindGroup({layout:this.display.getBindGroupLayout(0),entries:[
        {binding:0,resource:out.createView()},{binding:1,resource:this.sampler},{binding:2,resource:{buffer:this.grade}},
        {binding:3,resource:this.hdr.createView()},{binding:4,resource:this.chamberLayers.createView()}]});
      this.presentGroups.set(out,bindings);
    }
    p=PP.beginPass(e,'render',{label:'Mimir filmic present',colorAttachments:[att(this.context.getCurrentTexture())]});
    p.setPipeline(this.display);p.setBindGroup(0,bindings);p.draw(3);p.end();
    PP.submit(d,e);this.flush();this.frames++;
  }
}
