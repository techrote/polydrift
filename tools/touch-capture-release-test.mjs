import assert from 'node:assert/strict';
import { BTN } from '../src/constants.js';
import { TouchControls } from '../src/touch.js';
const fixture=()=>{const f=new Map(),classes=new Set();return {
 f,classes,style:{},classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),toggle:(x,on)=>on?classes.add(x):classes.delete(x)},addEventListener:(k,v)=>f.set(k,v),setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0,width:100,height:100}),fire(k,pointerId,clientX=50,clientY=0){f.get(k)?.({pointerId,clientX,clientY,preventDefault(){}})}
}};
const elements=Object.fromEntries(['root','stick','knob','kick','swap'].map(x=>[x,fixture()]));
const t=new TouchControls();t.attach(elements);t.show(true);
const {stick,knob,kick,swap}=elements;
stick.fire('pointerdown',1);kick.fire('pointerdown',2);assert.equal(t.mask,BTN.UP|BTN.FIRE);
stick.fire('lostpointercapture',7);assert.equal(t.mask,BTN.UP|BTN.FIRE);
stick.fire('lostpointercapture',1);assert.equal(t.mask,BTN.FIRE,'capture loss releases only steering');
assert.equal(knob.style.transform,'translate(-50%, -50%)');
kick.fire('pointerdown',7);kick.fire('pointerup',7);assert.equal(t.mask,BTN.FIRE,'other pointers cannot cancel held gas');
kick.fire('lostpointercapture',2);assert.equal(t.mask,0);
swap.fire('pointerdown',3);stick.fire('pointerdown',4,100,50);assert.equal(t.mask,BTN.SWITCH|BTN.RIGHT);
t.show(false);assert.equal(t.mask,0);assert.equal(t.stickPointer,null);assert.equal(swap.classes.has('pressed'),false);
t.show(true);stick.fire('pointermove',4,0,50);assert.equal(t.mask,0,'stale contact does not steer after reopening');
stick.fire('pointerdown',5,0,50);assert.equal(t.mask,BTN.LEFT);stick.fire('pointercancel',5);assert.equal(t.mask,0);
console.log('touch release: capture loss, independent fingers, hide/reopen, cancellation PASS');
