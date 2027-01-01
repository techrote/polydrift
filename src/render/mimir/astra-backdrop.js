'use strict';
// Optional local-only bridge to the unchanged ASTRA XI Kerr renderer.
// No GLSL is embedded here. The source snapshot must match the pinned commit.
globalThis.AstraBackdrop=class AstraBackdrop{
 static revision='754314962ac563b6a3add7f8e91087e54759ac2c';
 static digest='4846f63507f6d159ac48a4ffb110e40369a659a10e6b3b593ebd9b066e2157f4';
 static shader=`
@group(1) @binding(0) var astraImage:texture_2d<f32>;
@group(1) @binding(1) var astraSampler:sampler;
@group(1) @binding(2) var<uniform> astraPose:vec4f;
fn astraSceneColour(src:vec3f)->vec3f{
 // Undo the host's display curve for an already tone-mapped upstream frame.
 let y=pow(clamp(src,vec3f(0.),vec3f(.995)),vec3f(2.2));
 let a=2.51-2.43*y;let b=.03-.59*y;
 return (-b+sqrt(b*b+4.*a*.14*y))/(2.*a*1.26);
}
fn astraExterior(ray:vec3f,sky:vec3f)->vec3f{
 if(astraPose.w<.5||(astraPose.w>1.5&&astraPose.w<2.5)){return sky;}
 let n=normalize(astraPose.xyz);
 let side=normalize(cross(vec3f(0.,1.,0.),n));
 let up=cross(n,side);
 let z=dot(ray,n);
 if(z<.01){return sky;}
 let d=vec2f(dot(ray,side),dot(ray,up))/z;
 let uv=vec2f(.5+d.x/.96,.5-d.y/.54);
 if(any(abs(uv-.5)>vec2f(.5))){return sky;}
 let fade=1.-smoothstep(.38,.50,max(abs(uv.x-.5),abs(uv.y-.5)));
 let src=textureSampleLevel(astraImage,astraSampler,uv,0.).rgb;
 return mix(sky,astraSceneColour(src),fade);
}`;
 constructor(device,cfg){
  this.d=device;this.cfg=cfg;this.phase='idle';this.frames=0;this.pending=false;
  this.texture=device.createTexture({label:'Exact ASTRA upstream WebGL frame',size:[cfg.width,cfg.height],format:'rgba8unorm',
   usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT});
  this.pose=device.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
  this.layout=device.createBindGroupLayout({entries:[
   {binding:0,visibility:GPUShaderStage.FRAGMENT,texture:{}},
   {binding:1,visibility:GPUShaderStage.FRAGMENT,sampler:{}},
   {binding:2,visibility:GPUShaderStage.FRAGMENT,buffer:{}}]});
  this.group=device.createBindGroup({layout:this.layout,entries:[
   {binding:0,resource:this.texture.createView()},
   {binding:1,resource:device.createSampler({minFilter:'linear',magFilter:'linear'})},
   {binding:2,resource:{buffer:this.pose}}]});
 }
 status(phase,message=''){this.phase=phase;this.message=message;this.cfg.status?.(phase,message);}
 async load(){
  this.status('loading');
  try{
   const r=await fetch(this.cfg.source,{cache:'no-store'});
   if(!r.ok)throw Error('Local ASTRA source is not installed');
   const bytes=await r.arrayBuffer();
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
   if(hash!==AstraBackdrop.digest)throw Error('Local ASTRA source does not match the pinned revision');
   const raw=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
   const start="fit();statsAt=performance.now();tick(statsAt);$('loading').remove();";
   if(raw.split(start).length!==2)throw Error('ASTRA startup hook not found');
   this.token=crypto.randomUUID();
   // No network, no same-origin access, no input, and no continuously running donor loop.
   const startBridge=`
 const token=${JSON.stringify(this.token)};
 const viewport=[${this.cfg.width},${this.cfg.height}];
 preset(11,true);
 resize(...viewport);
 $('loading').remove();
 addEventListener('message',async ev=>{
  if(ev.source!==parent||ev.data?.token!==token||ev.data?.kind!=='draw')return;
  const age=performance.now();
  try{
   s.time=Math.min(10000,Math.max(2,ev.data.time));
   draw(0,false,false);
   const bitmap=await createImageBitmap(canvas);
   parent.postMessage({kind:'astra-frame',token,bitmap,cost:performance.now()-age,model:s.kerr?'Kerr':'Schwarzschild'},'*',[bitmap]);
  }catch(e){parent.postMessage({kind:'astra-error',token,message:String(e.message||e)},'*');}
 });
 parent.postMessage({kind:'astra-ready',token},'*');`;
   const f=this.frame=document.createElement('iframe');
   f.setAttribute('sandbox','allow-scripts');
   f.setAttribute('aria-hidden','true');f.tabIndex=-1;
   f.style.cssText='position:fixed;left:0;top:0;opacity:0;pointer-events:none;border:0;width:512px;height:288px;z-index:-1';
   const csp='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; connect-src \'none\'; form-action \'none\'; base-uri \'none\'">';
   const prelude=`<script>
    addEventListener('error',e=>parent.postMessage({kind:'astra-error',token:${JSON.stringify(this.token)},message:e.message},'*'));
    parent.postMessage({kind:'astra-boot',token:${JSON.stringify(this.token)}},'*');
    </scr`+'ipt>';
   f.srcdoc=raw.replace('<head>','<head>'+csp+prelude).replace(start,()=>startBridge)
      .replace('requestAnimationFrame(startup);','setTimeout(startup,0);')
      .replace('requestAnimationFrame(poll);return;','setTimeout(poll,16);return;');

   this.listener=e=>this.receive(e);window.addEventListener('message',this.listener);
   document.body.appendChild(f);
   this.timer=setTimeout(()=>{if(!this.frames)this.fail('ASTRA renderer did not produce a frame ('+this.stage+')');},75000);
  }catch(e){this.fail(e.message);}
 }
 receive(e){
  const data=e.data;
  if(e.source!==this.frame?.contentWindow||e.origin!=='null'||data?.token!==this.token)return;
  if(data.kind==='astra-boot'){this.stage='compiling';return;}
  if(data.kind==='astra-ready'){this.stage='rendering';this.canDraw=true;this.pump();return;}
  if(data.kind==='astra-error'){this.fail(data.message);return;}
  if(data.kind!=='astra-frame'||!(data.bitmap instanceof ImageBitmap))return;
  const bitmap=data.bitmap;this.pending=false;
  try{
   if(bitmap.width!==this.cfg.width||bitmap.height!==this.cfg.height||data.model!=='Kerr')
    throw Error('Upstream did not return the pinned Kerr view');
   if(!this.active&&this.frames)return;
   this.d.queue.copyExternalImageToTexture({source:bitmap},{texture:this.texture},[bitmap.width,bitmap.height]);
   this.frames++;this.cost=data.cost;
   this.nextDraw=performance.now()+Math.max(this.cfg.interval,(this.cost||0)*this.cfg.budget);
   if(this.frames===1){clearTimeout(this.timer);this.status('live');}
  }catch(err){this.fail(err.message);}
  finally{bitmap.close();}
 }
 fail(message){
  clearTimeout(this.timer);window.removeEventListener('message',this.listener);
  this.frame?.remove();this.frame=null;this.canDraw=false;this.pending=false;this.status('error',message);
 }
 pump(){
  const now=performance.now();
  if(this.active&&this.canDraw&&!this.pending&&now>=(this.nextDraw||0)&&(!this.freeze||!this.frames)){
   this.pending=true;
   this.frame.contentWindow.postMessage({kind:'draw',token:this.token,time:2+this.time*.48},'*');
  }
 }
 update(active,axis,t,freeze=false,flags=1){
  this.active=active;this.time=t;this.freeze=freeze;
  if(active&&!freeze&&this.phase==='idle')this.load();
  this.pump();
  this.d.queue.writeBuffer(this.pose,0,new Float32Array([...axis,active&&this.phase==='live'?flags:0]));
 }
};
