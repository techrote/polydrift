import assert from 'node:assert/strict';
import {DEFAULT_ROAD_KEYS,ROAD_KEY_STORAGE,loadRoadKeys,saveRoadKeys,resolveRoadKeys,assignRoadKey,roadSlotEvent} from '../src/game/road-keys.js';

assert.deepEqual(loadRoadKeys(null,[]),DEFAULT_ROAD_KEYS);
assert.deepEqual(resolveRoadKeys(['Digit2','Digit2','Invalid'],['Digit1']),['Digit2','Digit3','Digit4','Digit5']);
const storage=new Map(),store={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
assert.deepEqual(assignRoadKey(DEFAULT_ROAD_KEYS,0,'Digit2'),['Digit2','Digit1','Digit3','Digit4']);
const keys=assignRoadKey(DEFAULT_ROAD_KEYS,1,'KeyT');
assert.deepEqual(keys,['Digit1','KeyT','Digit3','Digit4']);
assert.equal(assignRoadKey(keys,1,'KeyX'),null);
assert.equal(assignRoadKey(keys,0,'KeyW',['KeyW']),null);
assert.equal(assignRoadKey(keys,8,'Digit6'),null);
saveRoadKeys(store,keys);
assert.deepEqual(loadRoadKeys(store,[]),keys);
assert.notEqual(loadRoadKeys(store,['KeyT'])[1],'KeyT');
storage.set(ROAD_KEY_STORAGE,'{broken');
assert.deepEqual(loadRoadKeys(store,[]),DEFAULT_ROAD_KEYS);
const e={code:'KeyT',target:{tagName:'CANVAS'}};
assert.equal(roadSlotEvent(e,keys),1);
assert.equal(roadSlotEvent({...e,shiftKey:true},keys),1,'Shift drift does not block a slot');
for(const bad of [{altKey:true},{ctrlKey:true},{metaKey:true},{defaultPrevented:true},{repeat:true},{target:{tagName:'SELECT'}},{target:{isContentEditable:true}}])
 assert.equal(roadSlotEvent({...e,...bad},keys),-1);
assert.deepEqual(resolveRoadKeys(['KeyT','Digit4','Digit3'],[]),['KeyT','Digit4','Digit3','Digit1']);
assert.deepEqual(resolveRoadKeys(['KeyT','Digit4','Digit3'],['Digit1']),['KeyT','Digit4','Digit3','Digit2']);
assert.deepEqual(assignRoadKey(DEFAULT_ROAD_KEYS,3,'Digit2'),['Digit1','Digit4','Digit3','Digit2']);
assert.equal(roadSlotEvent({code:'Digit4'},DEFAULT_ROAD_KEYS),3);
console.log('Road key checks pass: defaults, swaps, driving priority, persistence, corrupt settings, Shift drift, reserved input.');

const {basinXKey}=await import('../src/game/road-keys.js');
assert.equal(basinXKey(['Digit1','Digit2','Digit3','Digit4'],[]),'Digit5');
assert.equal(basinXKey(['Digit1','Digit2','Digit5','Digit4'],['Digit6']),'Digit7');
assert.equal(basinXKey(['Digit1','Digit2','Digit3','Digit4'],['Digit5','Digit6','Digit7','Digit8','Digit9','Numpad1']),'Numpad2');
