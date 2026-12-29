'use strict';
// Device-specific training and audit data never go onto the wire.
const Replica = (() => {
  const id=/^[0-9a-f]{24}$/, nonce=/^[0-9a-f]{16}$/;
  const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
  const rand=n=>crypto.getRandomValues(new Uint8Array(n));
  const check=ok=>{if(!ok)throw Error('Invalid sync data');};
  function stamp(before,next) {
    const old=new Map(before.items.map(e=>[e.id,e]));
    const removed=new Set(before.removed||[]);
    for(const e of next.items) {
      const p=old.get(e.id);
      if(!p||JSON.stringify(e)!==JSON.stringify(p)) {
        e.rev=(p?.rev||0)+1;
        e.tie=hex(rand(8));
      }
      old.delete(e.id);
    }
    for(const key of old.keys())removed.add(key);
    next.removed=Array.from(removed).sort();
  }
  function snapshot(db){return {v:1,items:db.items,removed:db.removed||[]};}
  function merge(db,incoming,brain) {
    check(incoming.v===1&&Array.isArray(incoming.items)&&Array.isArray(incoming.removed));
    brain.validate({...brain.blank(),items:incoming.items});
    const removed=new Set(db.removed||[]);
    let changes=0;
    for(const key of incoming.removed) {
      check(typeof key==='string'&&id.test(key));
      if(!removed.has(key)){removed.add(key);changes++;}
    }
    const items=new Map(db.items.map(e=>[e.id,e]));
    for(const e of incoming.items){
      check(typeof e.id==='string'&&id.test(e.id));
      if(e.rev!==undefined)check(Number.isSafeInteger(e.rev)&&e.rev>0&&e.rev<=1e9&&nonce.test(e.tie));
      else check(e.tie===undefined);
      if(removed.has(e.id))continue;
      const p=items.get(e.id);
      if(!p||(e.rev||0)>(p.rev||0)||((e.rev||0)===(p.rev||0)&&(e.tie||'')>(p.tie||''))){
        items.set(e.id,e);changes++;
      }
    }
    for(const key of removed)if(items.delete(key))changes++;
    if(!changes)return db;
    const result={...db,items:[...items.values()].sort((a,b)=>b.at-a.at||a.id.localeCompare(b.id)),
      training:db.training.filter(e=>!removed.has(e.id)),removed:[...removed].sort(),audit:db.audit.slice()};
    brain.audit(result,'Device sync');
    return brain.validate(result);
  }
  function encode(data){
    let s='';
    for(let i=0;i<data.length;i+=8192)s+=String.fromCharCode(...data.subarray(i,i+8192));
    return btoa(s);
  }
  const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const importKey=b=>crypto.subtle.importKey('raw',b,'AES-GCM',false,['encrypt','decrypt']);
  const aad=s=>new TextEncoder().encode(s);
  async function receive(key,challenge,packet){
    check(/^[0-9a-f]{32}$/.test(challenge)&&packet.length<=3100000);
    const body=decode(packet),iv=body.slice(0,12);
    const data=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad('OPT4-Q-'+challenge)},key,body.slice(12));
    return {payload:JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data)),request:hex(iv)};
  }
  async function respond(key,challenge,request,db){
    const iv=rand(12),data=aad(JSON.stringify(snapshot(db)));
    check(data.length<=2250000);
    const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad('OPT4-R-'+challenge+request)},key,data);
    const body=new Uint8Array(12+encrypted.byteLength);
    body.set(iv);body.set(new Uint8Array(encrypted),12);
    return encode(body);
  }
  return {rand,hex,stamp,snapshot,merge,importKey,receive,respond};
})();
if(typeof module!=='undefined')module.exports=Replica;
