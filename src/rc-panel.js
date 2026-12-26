import {RC_DEFAULTS,RC_FIELDS,RC_KEY,sanitizeRc} from './game/rc-tuning.js';
export function wireRcPanel(onChange) {
 const panel=document.getElementById('rcDialog'), grid=document.getElementById('rcFields');
 const json=document.getElementById('rcPreset'), status=document.getElementById('rcStatus');
 const previousButton=document.getElementById('rcPrevious');
 let current=sanitizeRc({}), previous=null;
 try{current=sanitizeRc(JSON.parse(globalThis.localStorage?.getItem(RC_KEY)||'{}'));}catch{}
 const controls=new Map();
 function reflect(){for(const [key,node] of controls)node.value=current[key];}
 function apply(data,message) {
  const next=sanitizeRc(data);
  if(Object.keys(next).some(key=>next[key]!==current[key]))previous=current;
  current=next;reflect();
  previousButton.disabled=previous===null;
  try{globalThis.localStorage?.setItem(RC_KEY,JSON.stringify(current));}catch{}
  status.textContent=message;onChange(get());
 }
 function get(){return {...current};}
 function commitFields(message){
  const next={...current};
  for(const [key,node] of controls)if(Number.isFinite(node.valueAsNumber))next[key]=node.valueAsNumber;
  apply(next,message);
 }
 for(const [group,fields] of Object.entries(RC_FIELDS)){
  const section=document.createElement('fieldset'),title=document.createElement('legend');
  title.textContent=group;section.appendChild(title);
  for(const [key,name,_fallback,min,max,step] of fields){
   const row=document.createElement('label'),number=document.createElement('input');
   number.type='number';number.min=min;number.max=max;number.step=step;number.id='rc-'+key;
   row.append(document.createTextNode(name),number);section.appendChild(row);controls.set(key,number);
   number.addEventListener('change',()=>commitFields('Applied to RC'));
  }
  grid.appendChild(section);
 }
 reflect();
 function open(){status.textContent='';if(!panel.open)panel.showModal();}
 for(const button of document.querySelectorAll('[data-open-rc]'))button.addEventListener('click',open);
 document.getElementById('rcClose').addEventListener('click',()=>{commitFields('Applied to RC');panel.close();});
 document.getElementById('rcApply').addEventListener('click',()=>commitFields('Applied to RC'));
 panel.addEventListener('cancel',()=>commitFields('Applied to RC'));
 document.getElementById('rcReset').addEventListener('click',()=>apply(RC_DEFAULTS,'Classic preset restored'));
 previousButton.addEventListener('click',()=>{
  if(previous!==null)apply(previous,'Swapped active and previous RC tunes');
 });
 document.getElementById('rcExport').addEventListener('click',()=>{json.value=JSON.stringify(current,null,2);json.select();status.textContent='Preset ready to copy';});
 document.getElementById('rcImport').addEventListener('click',()=>{
  try{const p=JSON.parse(json.value);if(!p||typeof p!=='object'||Array.isArray(p))throw Error();
   const entries=Object.entries(p).filter(([k])=>controls.has(k));
   if(!entries.length || entries.some(([,v])=>!(typeof v==='number'||(typeof v==='string'&&v.trim())) || !Number.isFinite(Number(v))))throw Error();
   apply({...current,...Object.fromEntries(entries.map(([key,v])=>[key,Number(v)]))},'Preset applied to RC');
  }catch{status.textContent='Invalid preset JSON';}
 });
 return {get,panel,open};
}
