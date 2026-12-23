export const isShiftJet = code => code === 'ShiftLeft' || code === 'ShiftRight';
export class JetKeys {
 constructor(){this.held=new Set();}
 press(event, allowX=true){
  if(!(isShiftJet(event.code)||(allowX&&event.code==='KeyX')) || event.ctrlKey||event.metaKey||event.altKey)return false;
  if(!event.repeat)this.held.add(event.code);
  return true;
 }
 release(code){this.held.delete(code);}
 clear(){this.held.clear();}
 get active(){return this.held.size>0;}
}
