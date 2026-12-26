import assert from 'node:assert/strict';
import {GRAPHICS_FIELDS,GRAPHICS_PRESETS,cleanGraphics,readGraphics,saveGraphics,looksFor} from '../src/graphics-settings.js';
assert.deepEqual(cleanGraphics(),GRAPHICS_PRESETS.Charged);
assert.equal(cleanGraphics({waves:true}).carEffects,false);
assert.equal(cleanGraphics({carEffects:true,waves:false}).carEffects,true);
assert.equal(cleanGraphics({carEffects:true,waves:false}).waves,false);
assert.deepEqual(Object.keys(cleanGraphics()).sort(),Object.keys(GRAPHICS_FIELDS).sort());
assert.equal(cleanGraphics({cloudGrain:8}).cloudGrain,.5);
assert.equal(cleanGraphics({cloudSteps:'42'}).cloudSteps,'28');
assert.equal(cleanGraphics({volume:'false'}).volume,true);
assert.equal(cleanGraphics({output:NaN}).output,1);
assert.equal(cleanGraphics({fogAmount:-1}).fogAmount,0);
assert.equal(cleanGraphics({backdrop:'not-a-route'}).backdrop,'plasma');
const storage=new Map(), mimic={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
for(const [preset,values] of Object.entries(GRAPHICS_PRESETS)){
 assert.deepEqual(cleanGraphics(values),values);
 const s={preset,values,look:'plasma:Ion storm'};saveGraphics(mimic,s);assert.deepEqual(readGraphics(mimic),s);
}
assert.deepEqual(readGraphics({getItem:()=>'{broken'}),{});
assert.deepEqual(looksFor({entries:[{id:'kinetic:ABSURD AA'},{id:'plasma:Ion storm'}]}),[{id:'plasma:Ion storm'}]);
console.log('Graphics profiles: schema, sanitization and persistence passed.');
