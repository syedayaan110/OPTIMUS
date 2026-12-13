const assert=require('node:assert/strict');
const R=require('../web/replica.js'),B=require('../web/engine.js');
const one='1'.repeat(24),two='2'.repeat(24);
const db=B.blank();
db.items.push({id:one,type:'task',text:'Revise Python',at:1});
db.audit.push({event:'private',at:1});
db.training.push({id:one,text:'Revise Python',type:'task',at:1});
R.stamp(B.blank(),db);
const diverged=structuredClone(db);
diverged.items[0].tie='a'.repeat(16);diverged.items[0].rev=2;
const branch=structuredClone(diverged);
branch.items[0].done=true;branch.items[0].tie='f'.repeat(16);
for(const [x,y] of [[branch,diverged],[diverged,branch]]){
  assert.equal(R.merge(x,R.snapshot(y),B).items[0].done,true);
}
assert.throws(()=>R.merge(db,{v:1,items:[],removed:['oops']},B));
assert.equal(JSON.stringify(R.snapshot(db)).includes('private'),false);
(async()=>{
  const key=await R.importKey(new Uint8Array(16).fill(0x33));
  let turn=0, current=db, last;
  for await(const line of require('node:readline').createInterface({input:process.stdin})) {
    const [nonce,packet]=line.split(' ');turn++;
    if(turn===1){await assert.rejects(R.receive(key,nonce,packet));console.log('');continue;}
    await assert.rejects(R.receive(key,'bad',packet));
    if(last)await assert.rejects(R.receive(key,nonce,last));
    last=packet;
    const {payload,request}=await R.receive(key,nonce,packet);
    assert.deepEqual(Object.keys(payload).sort(),['items','removed','v']);
    if(turn===3)current=B.edit(current,one,'toggle'),R.stamp(db,current);
    current=R.merge(current,payload,B);
    assert.equal(current.items.length,turn>=5?1:2);
    if(turn>=3)assert.ok(current.items.find(e=>e.id===one).done);
    if(turn>=5)assert.ok(current.removed.includes(two));
    let reply=await R.respond(key,nonce,request,current);
    if(turn===6)reply=(reply[0]==='X'?'Y':'X')+reply.slice(1);
    console.log(reply);
  }
  assert.equal(turn,7);
})().catch(e=>{console.error(e);process.exit(1);});
