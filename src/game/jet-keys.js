export const isShiftJet = code => code === 'ShiftLeft' || code === 'ShiftRight';
// Keep the stock arrows SWITCH and IJKL FIRE shortcuts in practice, but a
// Shift explicitly assigned to a driving direction is not a jet shortcut.
export const isPracticeShiftJet = (code, action) =>
 isShiftJet(code) && (!action || action === 'fire' || action === 'switch');
export class JetKeys {
 constructor(){this.held=new Set();}
 press(event, allowX=true, allowShift=true){
  if(!((allowShift&&isShiftJet(event.code))||(allowX&&event.code==='KeyX')) || event.ctrlKey||event.metaKey||event.altKey)return false;
  if(!event.repeat)this.held.add(event.code);
  return true;
 }
 release(code){this.held.delete(code);}
 clear(){this.held.clear();}
 get active(){return this.held.size>0;}
}
