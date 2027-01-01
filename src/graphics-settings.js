// One settings model for the menu, presets and in-race shortcuts. Visual only.
export const GRAPHICS_KEY='polydrift.graphics.v2';
export const DEFAULT_LOOK='kinetic:VOID HALO';
export const GRAPHICS_FIELDS=Object.freeze({
  atmosphere:['Atmosphere','master',true], waves:['Track surface waves','master',true], carEffects:['Car plasma, distortion & colour effects','effects',false],
  backdrop:['Backdrop','master','plasma',['plasma','event-horizon']],
  fog:['Distance haze','near',true], fogAmount:['Haze strength','near',.9,0,1,.05],
  fogReach:['Haze reach','near',1,.6,2,.05],
  volume:['Trackside plasma volume','near',true], volumeAmount:['Plasma opacity','near',.85,0,1,.05],
  volumeDensity:['Plasma density','near',.34,0,1,.01],
  volumeSteps:['Plasma ray steps','quality','16',['8','12','16','24','32']],
  volumeDivider:['Plasma render divider','quality','3',['2','3','4']],
  volumeGrain:['Plasma grain','quality',0,0,.5,.025],
  clouds:['Sky cloud banks','sky',true], cloudAmount:['Cloud opacity','sky',.9,0,1,.05],
  cloudDensity:['Cloud density','sky',.65,0,1,.05], cloudWind:['Cloud drift speed','sky',.13,0,.45,.01],
  cloudSteps:['Cloud ray steps','quality','28',['16','22','28','36','48']],
  cloudDivider:['Cloud render divider','quality','3',['2','3','4']],
  cloudGrain:['Cloud sampling grain','quality',0,0,.5,.025],
  tendrils:['Plasma tendrils','effects',true], wakes:['Drift and jet wakes','effects',true],
  distortion:['Optical distortion','effects',true], distortionAmount:['Distortion strength','effects',1.65,0,3,.05],
  bloom:['Bloom','effects',true], bloomAmount:['Bloom strength','effects',.69,0,1.3,.01],
  depthGlow:['Depth outline','effects',true], depthAmount:['Depth outline strength','effects',.13,0,.5,.01],
  darkBloom:['Dark bloom','effects',true], darkAmount:['Dark bloom strength','effects',.27,0,.65,.01],
  darkRadius:['Dark bloom spread','effects',8,2,12,.5], feedback:['Visual trails','effects',true],
  feedbackAmount:['Trail strength','effects',.18,0,.45,.01],
  exposure:['Exposure','output',0,-1.5,1.5,.05], contrast:['Contrast','output',1,.7,1.5,.02],
  saturation:['Saturation','output',1.08,0,1.8,.02], hue:['Hue rotation','output',0,-180,180,5],
  output:['Render resolution','output',1,.5,1,.05],
});
const defaults=Object.fromEntries(Object.entries(GRAPHICS_FIELDS).map(([k,v])=>[k,v[2]]));
export const GRAPHICS_PRESETS=Object.freeze({
 'Clear line':Object.freeze({...defaults,volume:false,cloudAmount:.45,fogAmount:.4,tendrils:false,
  distortion:false,depthGlow:false,darkBloom:false,feedback:false,bloomAmount:.32,volumeDivider:'4',cloudDivider:'4',cloudSteps:'22'}),
 'Charged':Object.freeze({...defaults}),
 'Fever dream':Object.freeze({...defaults,volumeAmount:.92,volumeDensity:.55,cloudAmount:.96,cloudDensity:.72,
  bloomAmount:1.02,darkAmount:.42,feedbackAmount:.28,distortionAmount:2.4,depthAmount:.21,volumeSteps:'24'}),
});
export function cleanGraphics(input={}) {
 const out={};
 for(const [key,[,,fallback,min,max]] of Object.entries(GRAPHICS_FIELDS)){
   const v=input?.[key];
   if(typeof fallback==='boolean')out[key]=typeof v==='boolean'?v:fallback;
   else if(Array.isArray(min))out[key]=min.includes(v)?v:fallback;
   else out[key]=typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback;
 }
 return out;
}
// A portable look is plain data, never a URL, script or drive tune.
export function exportGraphicsLook(values,look){
 return JSON.stringify({format:'polydrift.graphics',version:1,look,values:cleanGraphics(values)},null,2);
}
export function importGraphicsLook(source,looks){
 let data;
 try{data=JSON.parse(source);}catch{return null;}
 if(data?.format!=='polydrift.graphics'||data.version!==1||
    !looks.some(x=>x.id===data.look)||!data.values||Array.isArray(data.values))return null;
 const values=cleanGraphics(data.values);
 if(Object.keys(data.values).length!==Object.keys(values).length||
    !Object.keys(values).every(key=>Object.hasOwn(data.values,key)&&data.values[key]===values[key]))return null;
 return {look:data.look,values};
}
export function readGraphics(storage){
 try{return JSON.parse(storage?.getItem(GRAPHICS_KEY)||'null')||{};}catch{return {};}
}
export function saveGraphics(storage,state){
 try{storage?.setItem(GRAPHICS_KEY,JSON.stringify(state));}catch{}
}
export function looksFor(bank){return (bank?.entries||[]).filter(x=>x.id!=='kinetic:ABSURD AA');}
export function wireGraphics({graphics,onChange,query,root=document}){
 const get=(id)=>root.getElementById(id);
 const modal=get('graphicsDialog'), fields=get('graphicsFields');
 const groupLabels={master:'Scene',near:'Distance haze & track plasma',sky:'Sky banks',effects:'Tendrils, wakes & post effects',quality:'Sampling & performance',output:'Display'};
 const bank=typeof MimirPrettyPlasma==="undefined"?null:MimirPrettyPlasma, looks=looksFor(bank);
 let storage;try{storage=globalThis.localStorage;}catch{}
 const saved=readGraphics(storage);
 let oldSky;try{oldSky=storage?.getItem('polydrift.sky.v1');}catch{}
 let state=cleanGraphics({...saved.values,backdrop:query.get('sky')??saved.values?.backdrop??oldSky});
 let preset=Object.hasOwn(GRAPHICS_PRESETS,saved.preset)?saved.preset:'Charged';
 let look=looks.some(x=>x.id===saved.look)?saved.look:DEFAULT_LOOK;
 const make=(tag)=>root.createElement(tag);
 const selects={};const groups={};
 const controls={};
 const describe=()=>{get('graphicsSummary').textContent=graphics?
   (preset===null?'Custom':preset)+' · '+(state.backdrop==='event-horizon'?'Kerr backdrop':'Plasma sky'):
   'Compatibility renderer';};
 const apply=(persist=true)=>{
   if(graphics)graphics.setVisualSettings(state,look);
   for(const [key,c] of Object.entries(controls)){
     if(c.input.type==='checkbox')c.input.checked=state[key];
     else c.input.value=String(state[key]);
     if(c.output)c.output.textContent=Number(state[key].toFixed(3)).toString();
   }
   get('plasmaLook').value=look;
   for(const b of root.querySelectorAll('[data-visual-preset]'))b.setAttribute('aria-pressed',String(b.dataset.visualPreset===preset));
   if(persist)saveGraphics(storage,{values:state,preset,look});
   describe();if(persist)onChange();
 };
 for(const [group,title] of Object.entries(groupLabels)){
   const wrap=make(group==='quality'?'details':'fieldset');
   const legend=make(group==='quality'?'summary':'legend');
   legend.textContent=title;wrap.append(legend);
   const body=make('div');body.className='fx-grid';wrap.append(body);groups[group]=body;fields.append(wrap);
 }
 for(const [key,[title,group,value,min,max,step]] of Object.entries(GRAPHICS_FIELDS)){
   const row=make('label'), name=make('span');name.textContent=title;row.append(name);
   const input=make(Array.isArray(min)?'select':'input');input.id=key==='backdrop'?'skyBackdrop':'fx-'+key;
   let output;
   if(Array.isArray(min)){
     for(const v of min){const opt=make('option');opt.value=v;opt.textContent=({plasma:'Plasma Ocean','event-horizon':'ASTRA XI · Kerr'})[v]??v;input.append(opt);}
   }else if(typeof value==='boolean'){input.type='checkbox';}
   else{input.type='range';Object.assign(input,{min,max,step});output=make('output');output.htmlFor=input.id;}
   row.append(input);if(output)row.append(output);groups[group].append(row);controls[key]={input,output};
   input.addEventListener(input.type==='range'?'input':'change',()=>{
     state=cleanGraphics({...state,[key]:input.type==='checkbox'?input.checked:input.type==='range'?Number(input.value):input.value});preset=null;apply();
   });
 }
 const lookSelect=get('plasmaLook');
 for(const entry of looks){
   if(!selects[entry.group]){const group=make('optgroup');group.label=entry.group;selects[entry.group]=group;lookSelect.append(group);}
   const option=make('option');option.value=entry.id;option.textContent=entry.name;selects[entry.group].append(option);
 }
 lookSelect.addEventListener('change',()=>{look=lookSelect.value;apply();});
 function choosePreset(id){state=cleanGraphics({...GRAPHICS_PRESETS[id],backdrop:state.backdrop,carEffects:state.carEffects});preset=id;apply();}
 for(const b of root.querySelectorAll('[data-visual-preset]'))b.addEventListener('click',()=>choosePreset(b.dataset.visualPreset));
 const shareText=get('graphicsShareText'),shareStatus=get('graphicsShareStatus');
 get('exportGraphicsLook').addEventListener('click',()=>{
   shareText.value=exportGraphicsLook(state,look);
   shareText.focus();shareText.select();
   shareStatus.textContent='Graphics code selected. Copy it to share this look.';
 });
 get('importGraphicsLook').addEventListener('click',()=>{
   const imported=importGraphicsLook(shareText.value,looks);
   if(!imported){shareStatus.textContent='This is not a supported Polydrift graphics code. Current settings are unchanged.';return;}
   state=imported.values;look=imported.look;preset=null;apply();
   shareStatus.textContent='Imported graphics look. Driving settings are unchanged.';
 });
 get('resetGraphics').addEventListener('click',()=>{look=DEFAULT_LOOK;state=cleanGraphics(GRAPHICS_PRESETS.Charged);preset='Charged';apply();});
 for(const b of root.querySelectorAll('[data-open-graphics]'))b.addEventListener('click',()=>{modal.showModal();});
 if(!graphics){get('graphicsUnavailable').hidden=false;get('graphicsControlBody').disabled=true;}
 apply(false);
 return {modal, toggle(key){if(!graphics)return;state=cleanGraphics({...state,[key]:key==='backdrop'?(state.backdrop==='plasma'?'event-horizon':'plasma'):!state[key]});preset=null;apply();}};
}
