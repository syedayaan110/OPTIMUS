'use strict';
const assert=require('node:assert/strict');
const Brain=require('../web/engine.js');
let db=Brain.blank();
const measurements=[];
for(let i=0;i<125;i++){
  const steps=Array.from({length:8},(_,n)=>'task Revise unit '+(8*i+n)).join(' && ');
  const start=performance.now();
  db=Brain.run(db,Brain.plan(steps,db),true).db;
  measurements.push(performance.now()-start);
}
assert.equal(db.items.length,1000);
assert.equal(db.audit.length,500);
assert.equal(db.training.length,500);
assert.equal(Brain.search(db.items,'Revise 341')[0].text,'Revise unit 341');
assert.equal(new Set(db.items.map(i=>i.id)).size,1000);
for(let i=0;i<100;i++){
  assert.throws(()=>Brain.plan('note first && expense invalid',db));
  assert.throws(()=>Brain.plan('task one && send unsafe',db));
}
assert.equal(db.items.length,1000);
measurements.sort((a,b)=>a-b);
console.log('1,000 entries, 125 batches, 200 invalid plans rejected. Core-only median',measurements[62].toFixed(2),'ms. p95',measurements[118].toFixed(2),'ms. Excludes encryption, storage and UI.');
