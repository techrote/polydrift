
import assert from 'node:assert/strict';
import {BTN} from '../src/constants.js';
import {InputDevices,PRESETS,rebindAction,saveBindings,loadBindings} from '../src/input.js';
import {wireRcPanel} from '../src/rc-panel.js';
const stores=new Map();
globalThis.localStorage={getItem:key=>stores.get(key),setItem:(key,value)=>stores.set(key,value)};
const stock=PRESETS[1].bindings;
const custom=rebindAction(stock,'up','ArrowDown');
assert.equal(custom.down,'ArrowUp');
const input=new InputDevices([stock,stock],{drivingAliases:true});
input.down.add('KeyW');assert.equal(input.mask(0),BTN.UP);
input.setBindings([custom,stock]);assert.equal(input.mask(0),0);
input.down.add('ArrowDown');assert.equal(input.mask(0),BTN.UP);
input.down=new Set(['ArrowUp']);assert.equal(input.mask(0),BTN.DOWN);
input.down=new Set(['KeyW']);assert.equal(input.mask(0),0);
const shift=rebindAction(custom,'right','KeyX');
saveBindings([shift,stock]);input.setBindings(loadBindings());input.down.add('KeyX');
assert.equal(input.mask(0),BTN.RIGHT);

class Element extends EventTarget {
 children=[];value='';open=false;textContent='';
 appendChild(x){this.children.push(x)} append(...x){this.children.push(...x)}
 showModal(){this.open=true} close(){this.open=false} select(){}
 get valueAsNumber(){return this.value===''?NaN:Number(this.value)}
 click(){this.dispatchEvent(new Event('click'))}
}
const elements=new Map();
const byId=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id)};
globalThis.document={getElementById:byId,createElement:()=>new Element(),createTextNode:x=>x,querySelectorAll:()=>[]};
const live={rc:null};
const panel=wireRcPanel(x=>{live.rc=x});
const field=id=>byId('rcFields').children.flatMap(a=>a.children).flatMap(e=>e.children||[]).find(e=>e.id==='rc-'+id);
panel.open();field('steer').value='2.1';field('driveTop').value='345';byId('rcClose').click();
assert.equal(live.rc.steer,2.1);assert.equal(live.rc.driveTop,345);assert.equal(panel.panel.open,false);
byId('rcPreset').value='{"grip":"1.45","cameraFov":40}';byId('rcImport').click();
assert.equal(live.rc.grip,1.45);assert.equal(live.rc.cameraFov,40);assert.equal(live.rc.driveTop,345);
byId('rcPreset').value='{"grip":"not a number"}';byId('rcImport').click();
assert.equal(byId('rcStatus').textContent,'Invalid preset JSON');assert.equal(live.rc.grip,1.45);
assert.equal(wireRcPanel(()=>{}).get().steer,2.1);
console.log('Custom controls replace fallback, swap conflicts, and survive reload; RC form and JSON apply and persist without restart.');
