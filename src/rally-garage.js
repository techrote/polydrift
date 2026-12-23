
import {RALLY_BODIES,BODY_KEY,bodyChoice} from './render/rally-bodies.js';
import {drawRacer} from './render/models.js';
const css=c=>'rgb('+(c&255)+','+((c>>>8)&255)+','+((c>>>16)&255)+')';
export function garageFaces(id,yaw=.78){
 const faces=[];
 drawRacer({poly(v,c){faces.push({p:Array.from(v),c});}}, {team:0,wheel:0,roll:0},0,0,0,yaw,v=>v,0,0,1,id);
 return faces;
}
export function paintPreview(canvas,id,yaw=.78){
 const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return;
 const W=canvas.width,H=canvas.height;
 const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#211a31');g.addColorStop(1,'#3b2b50');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 ctx.fillStyle='#191322';ctx.beginPath();ctx.ellipse(W*.5,H*.73,W*.31,H*.14,0,0,Math.PI*2);ctx.fill();
 const im=ctx.getImageData(0,0,W,H),depth=new Float32Array(W*H).fill(Infinity),zoom=Math.min(W/6,H/3.12);
 const s=.28,c=Math.sqrt(1-s*s);
 function edge(a,b,x,y){return (b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]);}
 for(const {p,c:rgb} of garageFaces(id,yaw)){
  const poly=[];
  for(let i=0;i<p.length;i+=3)poly.push([W*.5+p[i]*zoom,H*.72-(p[i+1]*c+p[i+2]*s)*zoom,p[i+2]*c-p[i+1]*s]);
  for(let j=1;j<poly.length-1;j++){
   const a=poly[0],b=poly[j],c=poly[j+1],A=edge(a,b,c[0],c[1]);
   if(Math.abs(A)<1e-5)continue;
   const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(W-1,Math.ceil(Math.max(a[0],b[0],c[0])));
   const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(H-1,Math.ceil(Math.max(a[1],b[1],c[1])));
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const u=edge(b,c,x+.5,y+.5)/A,v=edge(c,a,x+.5,y+.5)/A,w=1-u-v;
    if(u<0||v<0||w<-1e-7)continue;
    const z=u*a[2]+v*b[2]+w*c[2],i=y*W+x;
    if(z>depth[i])continue;
    depth[i]=z;im.data[i*4]=rgb&255;im.data[i*4+1]=(rgb>>>8)&255;im.data[i*4+2]=(rgb>>>16)&255;
   }
  }
 }
 ctx.putImageData(im,0,0);
}

export function wireRallyGarage(){
 const select=document.getElementById('rallyBody'),note=document.getElementById('rallyBodyNote'),canvas=document.getElementById('rallyBodyPreview');
 const angle=document.getElementById('rallyBodyAngle');
 let choice='original',listener=()=>{},view=0;
 const views=[['rear three-quarter',.78,'Show front'],['front three-quarter',2.40,'Show side'],['side profile',Math.PI/2,'Show rear']];
 try{choice=bodyChoice(localStorage.getItem(BODY_KEY));}catch{}
 const requested=new URLSearchParams(location.search).get('body');
 if(requested && bodyChoice(requested)!=='original')choice=bodyChoice(requested);
 for(const style of ['heritage','chibi'])for(const group of ['Group B','Pikes Peak','JDM Icons']){
  const opts=document.createElement('optgroup');opts.label=group+(style==='heritage'?' · Real proportions':' · Chibi');
  for(const [id,body] of Object.entries(RALLY_BODIES)){
   if(body.group!==group||body.style!==style)continue;
   const option=document.createElement('option');option.value=id;option.textContent=body.name+(style==='chibi'?' (Chibi)':'');opts.append(option);
  }
  select.append(opts);
 }
 function render(){
  canvas.hidden=choice==='original';
  note.textContent=(RALLY_BODIES[choice]?.note?RALLY_BODIES[choice].note+' ':'')+ (RALLY_BODIES[choice]?.dimensions ? (RALLY_BODIES[choice].dimensions[3].toFixed(3)+' m reference wheelbase. ') : '') + 'Visual only; no change to handling or collision.';
  angle.hidden=canvas.hidden;
  const [label,yaw,next]=views[view];
  canvas.setAttribute('aria-label','Selected body, '+label);
  angle.textContent=next;
  if(!canvas.hidden)paintPreview(canvas,choice,yaw);
 }
 select.value=choice;render();
 angle.addEventListener('click',()=>{view=(view+1)%views.length;render();});
 select.addEventListener('change',()=>{
  choice=bodyChoice(select.value);
  try{localStorage.setItem(BODY_KEY,choice);}catch{}
  render();listener(choice);
 });
 return {get:()=>choice,onChange(fn){listener=fn;}};
}
