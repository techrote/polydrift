
import { viewProjection } from '../gl.js';
import { MIMIR_ATMOSPHERE_VIEW, MIMIR_ATMOSPHERE, MIMIR_SHOW } from './mimir-source.js';

const STRIDE = 44;
const mesh = MIMIR_ATMOSPHERE_VIEW + /* wgsl */`
@group(0) @binding(0) var<uniform> o:OpticalView;
struct FFTCell {a:vec4f,b:vec4f};
@group(0) @binding(1) var<storage,read> waveFFT:array<FFTCell>;
fn fftChassis(p:vec2f)->f32{
 let c=fract(p*.067+.5)*128.;
 let lo=vec2u(floor(c)); let hi=(lo+vec2u(1))%128u; let f=fract(c);
 return mix(mix(waveFFT[lo.y*128u+lo.x].a.y,waveFFT[lo.y*128u+hi.x].a.y,f.x),
   mix(waveFFT[hi.y*128u+lo.x].a.y,waveFFT[hi.y*128u+hi.x].a.y,f.x),f.y);
}
struct LaneV { @builtin(position) pos:vec4f, @location(0) world:vec3f,
 @location(1) n:vec3f,@location(2) c:vec4f,@location(3) panel:vec4f };
fn panelHeight(p:vec2f,t:f32)->f32 {
 // Mímir waterHeight's three authored harmonics, now in body coordinates.
 return .115*sin(dot(p,vec2f(1.08,.58))-t*1.03)
      +.065*sin(dot(p,vec2f(-.55,1.92))+t*1.42)
      +.049*cos(length(p)*3.68-t*1.61)+.057*clamp(fftChassis(p),-1.,1.);
}
@vertex fn vertex(@location(0) p:vec3f,@location(1) n:vec3f,
 @location(2) color:vec4f,@location(3) panel:vec4f)->LaneV {
 var q=p;
 var normal=n;
 if(panel.w>0.){
   let k=panel.w*o.motion.x;
   let t=o.eye.w*2.4;
   let x=panel.xy*2.45;
   let d=.036;
   let dx=(panelHeight(x+vec2f(d,0.),t)-panelHeight(x-vec2f(d,0.),t))/(2.*d);
   let dz=(panelHeight(x+vec2f(0.,d),t)-panelHeight(x-vec2f(0.,d),t))/(2.*d);
   let a=panel.z;
   q.y+=panelHeight(x,t)*k;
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
 let coat=pow(max(0.,dot(n,normalize(ray+sun))),24.);
 let rim=pow(1.-max(0.,dot(n,ray)),3.);
 let local=p.panel.xy;
 // Mímir ripple term used for bands in the refractive surface; here it drives
 // the interference finish on the already displaced, opaque painted shell.
 let t=o.eye.w;
 let ripple=(sin(dot(local,vec2f(2.7,.8))+t*1.5)+.44*sin(local.y*5.1-t*1.8))*.072;
 let interference=smoothstep(.21,.98,abs(sin(11.*local.y+12.*ripple+t*.75)));
 let raw=pow(max(p.c.rgb,vec3f(.0)),vec3f(2.0));
 let cool=vec3f(.10,.43,.78);
 var base=raw*diffuse*(.72+.28*o.artistic.x);
 if(body){base=base*(.88+.23*interference*o.motion.x)+cool*(rim*.33+coat*.53+interference*.06*o.motion.x)*(.45+p.panel.w);}
 else if(mat==245.||mat==225.){base=raw*1.5;}
 else if(mat==240.){base*=.94+.025*sin(p.world.x*4.3+p.world.z*5.2);}
 // Mímir's scene-wide FogExp2, extended to road-distance units. Height and
 // the tunnel visibility limit leave the near road and UI clear.
 let d=max(0.,dist-24.)*o.boundary.x;
 let fog=(1.-exp(-(d*d)))*o.boundary.y;
 let col=mix(base,o.veil.xyz,fog);
 let alpha=select(1.,.23,mat==150.);
 return Surface(vec4f(col,alpha),vec4f(fog,select(0.,1.,body),select(.0,coat+rim*.3,body),1.));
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
  static async open(canvas){
    if(!navigator.gpu)throw Error('No WebGPU API in this browser');
    const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
    if(!adapter)throw Error('No WebGPU adapter');
    const g=new DriftGPU(canvas);
    await g.init(adapter);
    return g;
  }

  constructor(canvas){
    this.canvas=canvas;this.cam={};this.camera={orbit:22};this.uniforms=new Float32Array(176);
    this.solid=sink();this.clear=sink(4096);this.focal=350;this.w=1;this.h=1;
    this.worldSky=true;this.waves=true;this.atmosphereEnabled=true;this.sampleCount=1;
    this.warnings=new Set();this.owned=new Map();this.pending=new Set();this.frames=0;
    this.frameJitter=[0,0];this.presentGroups=new WeakMap();
  }

  async check(label,code) {
    const shader=this.device.createShaderModule({label,code});
    const errors=(await shader.getCompilationInfo()).messages.filter(m=>m.type==='error');
    if(errors.length)throw Error(label+': '+errors.map(e=>e.lineNum+' '+e.message).join('; '));
    return shader;
  }

  async init(adapter){
    this.adapterInfo=adapter.info; const d=this.device=await adapter.requestDevice();
    const XenoField=globalThis.XenoField;
    PlasmaProfile.attach(d,adapter.info);PlasmaProfile.setMode(false,false);
    d.addEventListener('uncapturederror',e=>this.onError(e.error.message));
    d.lost.then(e=>this.onError('WebGPU device lost: '+e.message));
    this.format=navigator.gpu.getPreferredCanvasFormat();
    this.cameraBuffer=this.buffer('Mimir camera',this.uniforms.byteLength,GPUBufferUsage.UNIFORM);
    this.grade=this.buffer('Mimir filmic grade',16,GPUBufferUsage.UNIFORM);
    d.queue.writeBuffer(this.grade,0,new Float32Array([0,1.08,1,1]));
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
    this.camLayout=d.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{}},{binding:1,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}}]});
    this.camGroup=d.createBindGroup({layout:this.camLayout,entries:[{binding:0,resource:{buffer:this.cameraBuffer}},{binding:1,resource:{buffer:this.ocean.cascades[0].state}}]});
    const layout=d.createPipelineLayout({bindGroupLayouts:[this.camLayout]});
    const [m,s,display]=await Promise.all([this.check('Polydrift road and displaced car bodies',mesh),this.check('Mimir sky',MIMIR_ATMOSPHERE),this.check('Mimir HDR output',MIMIR_SHOW)]);
    const buffers=[{arrayStride:STRIDE,attributes:[{shaderLocation:0,offset:0,format:'float32x3'},{shaderLocation:1,offset:12,format:'float32x3'},
      {shaderLocation:2,offset:24,format:'unorm8x4'},{shaderLocation:3,offset:28,format:'float32x4'}]}];
    const pipeline=(entry,targets,write)=>d.createRenderPipelineAsync({layout,vertex:{module:m,entryPoint:'vertex',buffers},
      fragment:{module:m,entryPoint:entry,targets},depthStencil:{format:'depth24plus',depthWriteEnabled:write,depthCompare:'less-equal'}});
    [this.scene,this.aux,this.smoke,this.sky,this.display]=await Promise.all([
      pipeline('solid',[{format:'rgba16float'},{format:'rgba8unorm'}],true),
      pipeline('aux',[{format:'r32float'},{format:'rgba16float'}],true),
      pipeline('transparent',[{format:'rgba16float',blend}],false),
      d.createRenderPipelineAsync({layout,vertex:{module:s,entryPoint:'skyVertex'},fragment:{module:s,entryPoint:'skyFragment',targets:[{format:'rgba16float'}]}}),
      d.createRenderPipelineAsync({layout:'auto',vertex:{module:display,entryPoint:'full'},fragment:{module:display,entryPoint:'display',targets:[{format:this.format}]}})
    ]);
    this.sampler=d.createSampler({minFilter:'linear',magFilter:'linear'});
    this.graph=new XenoField.KineticCompositorGPU(this);
    await this.graph.init({ get aborted(){return false;} });
    if(!this.graph.aux?.ready||!this.graph.cloud?.ready||!this.graph.volume?.ready)throw Error('XenoField depth/cloud/volume did not initialize');
    // Claim the canvas only after every pipeline has initialized, so the
    // original renderer can still be used when the adapter is unsuitable.
    this.context=this.canvas.getContext('webgpu');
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
    const scale=Math.min(1,Math.sqrt(1.35e6/(this.w*this.h)));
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
  beginCar(x,y,z,yaw,load){this.body={x,y,z,yaw,cy:Math.cos(yaw),sy:Math.sin(yaw),load};}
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
    const a=this.stipple?150:this.emissive?245:this.nightlight?225:this.glass?220:this.ground===1?240:255;
    const put=(i,j)=>{
      const k=b.count++, base=k*11, color=k*STRIDE+24;
      const u=i/subdivision,v=j/subdivision;
      const x=ax+u*ux+v*vx,y=ay+u*uy+v*vy,z=az+u*uz+v*vz;
      b.f[base]=x;b.f[base+1]=y;b.f[base+2]=z;b.f[base+3]=nx*inv;b.f[base+4]=ny*inv;b.f[base+5]=nz*inv;
      b.u[color]=col&255;b.u[color+1]=(col>>8)&255;b.u[color+2]=(col>>16)&255;b.u[color+3]=a;
      b.f[base+7]=body?(x-body.x)*body.cy-(z-body.z)*body.sy:0;
      b.f[base+8]=body?(x-body.x)*body.sy+(z-body.z)*body.cy:0;
      b.f[base+9]=body?body.yaw:0;b.f[base+10]=body ? .12 + .47*body.load : 0;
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
  settings(){
    const on=this.atmosphereEnabled, c=this.cam;
    return {...globalThis.XenoField.DEFAULTS,sceneMode:'field',msaa:'1',ssaaArea:'1',aaResolve:'bilinear',kineticDebug:'final',
      temporalEnabled:false,temporalSamples:'off',feedbackEnabled:false,colourEnabled:false,depthEnabled:false,
      depthPyramidEnabled:false,maskEnabled:false,distortionEnabled:false,positiveEnabled:on,positiveThreshold:.60,
      positiveAmount:.31,bloomResolution:'3',drawDistance:6000,volumeEnabled:on,volumeTemporal:false,
      volumeSpace:'world-box',volumeSource:'perlin',volumeSourceB:'billow',volumeSourceMix:.55,volumeOffsetX:c.x,
      volumeOffsetY:13,volumeOffsetZ:c.z,volumeSize:270,volumeRange:230,volumeOpacity:.6,
      volumeDepthClip:true,volumeDepthSoftness:2.8,volumeScale:4.2,volumeDensity:.16,volumeAmount:.40,
      volumeBlend:'screen',volumeColor:'6286C7',volumeLightColor:'A7B8FE',volumeEmission:.38,
      volumeResolution:'24',volumeRenderScale:'4',volumeSteps:'12',volumeLightFPS:6,volumeDensityFPS:8,
      procCloudEnabled:on,procCloudCenterX:0,procCloudCenterY:173,procCloudCenterZ:0,
      procCloudSizeX:4700,procCloudSizeY:244,procCloudSizeZ:4700,procCloudCacheRes:20,procCloudCacheUpdate:8,
      procCloudCacheSmooth:.36,procCloudRenderScale:4,procCloudRaySteps:20,procCloudLightSteps:2,
      procCloudDensity:.58,procCloudCoverage:.63,procCloudScale:4.35,procCloudDetail:.45,procCloudAltitude:.52,
      procCloudWindSpeed:.08,procCloudSunIntensity:1.75,procCloudDepthClip:true,procCloudDepthSoftness:8,
      procCloudOpacity:.83};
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
    const sun=this.sun||[.4,.7,.2],fog=this.fogColour||[.3,.35,.55];
    o.set([c.x,c.y,c.z,t,...unpack(0),aspect,...unpack(1),tan,...unpack(3),1,this.width,this.height,0,0,
      this.dim??1,0,0,1,Number(this.waves),0,0,0,
      .038,.079,.160,1,.93,.40,.22,1,...sun,1,
      .095+fog[0]*.10,.165+fog[1]*.12,.325+fog[2]*.09,10.5,.065,1.08,1.17,0,
      1/Math.max(235,(this.fogFar??1100)*.69),.84,0,0],16);
    d.queue.writeBuffer(this.cameraBuffer,0,o);
    this.uploadBuffer('solidGPU',this.solid);this.uploadBuffer('clearGPU',this.clear);
    const s=this.settings(),now=performance.now();
    this.graph.prepare(s,this.lastTime?Math.min((now-this.lastTime)/1000,.05):1/60);this.lastTime=now;
    const e=PP.encoder(d,{label:'Polydrift / XenoField + Mimir'},'frame');
    if(this.waves&&(!this.lastWave||now-this.lastWave>=42)){this.ocean.encode(e,Math.min(.05,(now-(this.lastWave||now-42))/1000),s);this.lastWave=now;}
    this.graph.beforeScene(e,s);
    const att=(tex,loadOp='clear')=>({view:tex.createView(),loadOp,storeOp:'store',...(loadOp==='clear'?{clearValue:{r:0,g:0,b:0,a:0}}:{})});
    let p=PP.beginPass(e,'render',{label:'Mimir exterior sky',colorAttachments:[att(this.hdr)]});
    p.setPipeline(this.sky);p.setBindGroup(0,this.camGroup);p.draw(3);p.end();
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
        {binding:0,resource:out.createView()},{binding:1,resource:this.sampler},{binding:2,resource:{buffer:this.grade}}]});
      this.presentGroups.set(out,bindings);
    }
    p=PP.beginPass(e,'render',{label:'Mimir filmic present',colorAttachments:[att(this.context.getCurrentTexture())]});
    p.setPipeline(this.display);p.setBindGroup(0,bindings);p.draw(3);p.end();
    PP.submit(d,e);this.flush();this.frames++;
  }
}



