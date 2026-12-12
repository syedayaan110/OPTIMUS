// A tiny, fixed vocabulary-transfer exercise. No user records or network access.
'use strict';
const assert=require('node:assert/strict');
const B=require('../web/engine.js');
const fixtures=[
  ['habit','evening walk','evening walk after dinner'],
  ['task','submit assignment','submit lab assignment'],
  ['note','lecture notes','notes from calculus lecture'],
  ['memory','my favourite book','my favourite place'],
  ['draft','dear sir','dear professor please review'],
  ['habit','stretching before sunrise','morning stretching'],
  ['task','clear the backlog','backlog today'],
  ['memory','hostel room number','hostel room address'],
  ['draft','sincerely A','sincerely from the class'],
  ['note','matrices and eigenvalues','eigenvalues examples'],
  ['habit','roz cycling','cycling at dawn'],
  ['task','revision karna hai','revision kal karna'],
  ['memory','chai pasand hai','mujhe chai pasand'],
  ['draft','محترم استاد','محترم جناب'],
  ['note','کتاب کا خلاصہ','خلاصہ پڑھیں']
];
const original=B.blank();
const taught=fixtures.reduce((db,[kind,example])=>
  B.run(db,[{type:kind,text:example}],true).db,original);
const evaluate=(db)=>fixtures.map(([kind,example,test])=>{
  assert.notEqual(test,example);
  const inferred=B.predict(test,db.training);
  return {test,kind,inferred,correct:kind===inferred};
});
const plain=evaluate(original),adapted=evaluate(taught);
const successes=rows=>rows.filter(row=>row.correct).length;
console.log('Synthetic category fixtures:',fixtures.length);
console.log('Seed only:',successes(plain),'After 15 approved examples:',successes(adapted));
console.log('Regressions:',plain.filter((x,i)=>x.correct&&!adapted[i].correct).length);
console.log('Remaining errors:',adapted.filter(x=>!x.correct));
const reset=taught.items.reduce((db,item)=>B.edit(db,item.id,'forget'),taught);
assert.deepEqual(evaluate(reset),plain);
assert.ok(successes(adapted)>=successes(plain),'Review this change before promotion');
