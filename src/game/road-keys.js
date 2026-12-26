// Keyboard bindings for the four live mode slots stay separate from driving,
// browser shortcuts, and other games on the same origin.
export const ROAD_KEY_STORAGE='polydrift.road-keys.v1';
export const DEFAULT_ROAD_KEYS=Object.freeze(['Digit1','Digit2','Digit3','Digit4']);
export const ROAD_KEY_OPTIONS=Object.freeze([
 ...'1234567890'.split('').map(c=>'Digit'+c),
 ...'ACEGHIJKLMNOPQSTUWYZ'.split('').map(c=>'Key'+c),
 ...'1234567890'.split('').map(c=>'Numpad'+c)
]);
const supported=new Set(ROAD_KEY_OPTIONS);
export const roadKeyLabel=code=>code.startsWith('Numpad')?'Num '+code.slice(6):code.replace(/^(Digit|Key)/,'');
export function resolveRoadKeys(requested,driveCodes=[]){
 const occupied=new Set(driveCodes),out=DEFAULT_ROAD_KEYS.map(()=>null);
 for(let i=0;i<out.length;i++){
  const key=requested?.[i];
  if(supported.has(key)&&!occupied.has(key)){out[i]=key;occupied.add(key);}
 }
 for(let i=0;i<out.length;i++)if(!out[i]){
  const key=[DEFAULT_ROAD_KEYS[i],...ROAD_KEY_OPTIONS].find(k=>supported.has(k)&&!occupied.has(k));
  if(!key)throw Error('No free road slot key');
  out[i]=key;occupied.add(key);
 }
 return out;
}
export function loadRoadKeys(storage,driveCodes){
 let requested=DEFAULT_ROAD_KEYS;
 try{const raw=JSON.parse(storage?.getItem(ROAD_KEY_STORAGE)??'null');if(Array.isArray(raw))requested=raw;}catch{}
 return resolveRoadKeys(requested,driveCodes);
}
export function saveRoadKeys(storage,keys){
 try{storage?.setItem(ROAD_KEY_STORAGE,JSON.stringify(keys));}catch{}
}
export function assignRoadKey(keys,slot,code,driveCodes=[]){
 if(!Number.isInteger(slot)||slot<0||slot>=keys.length||!supported.has(code)||driveCodes.includes(code))return null;
 const next=keys.slice();
 const occupied=next.indexOf(code);
 if(occupied>=0)next[occupied]=next[slot];
 next[slot]=code;
 return next;
}
// One extra shortcut for an opt-in lab only: never displace a saved slot or driving key.
export function basinXKey(roadKeys,driveCodes=[]){
 const used=new Set([...roadKeys,...driveCodes]);
 return ROAD_KEY_OPTIONS.find(k=>k.startsWith('Digit')&&Number(k.slice(-1))>=5&&!used.has(k))
   ?? ROAD_KEY_OPTIONS.find(k=>k.startsWith('Numpad')&&!used.has(k))
   ?? null;
}
export function roadSlotEvent(event,keys){
 if(event.defaultPrevented||event.repeat||event.ctrlKey||event.metaKey||event.altKey||
    ['INPUT','SELECT','TEXTAREA','BUTTON'].includes(event.target?.tagName)||event.target?.isContentEditable)return -1;
 return keys.indexOf(event.code);
}
