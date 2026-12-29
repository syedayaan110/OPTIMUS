'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const storage=new Map();
const context={
  TextDecoder,TextEncoder,crypto,atob,btoa,
  localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}
};
vm.createContext(context);
for(const name of ['engine','vault'])
  vm.runInContext(fs.readFileSync('web/'+name+'.js','utf8'),context);
const {Brain,Vault}=vm.runInContext('({Brain,Vault})',context);
(async()=>{
  const dir=process.argv[2];
  const pass='test only chai چائے 123';
  const data=fs.readFileSync(dir+'/native.json','utf8');
  const session=await Vault.open(pass,data);
  assert.equal(session.db.items.length,5);
  assert.equal(Brain.search(session.db.items,'چائے').length,1);
  assert.equal(Brain.search(session.db.items,'tea')[0].cost,4525);
  const updated=Brain.run(session.db,Brain.plan('task Check laptop',session.db)).db;
  await Vault.save(session,updated);
  fs.writeFileSync(dir+'/web.json',Vault.raw());
  console.log('Imported Android backup and exported desktop changes.');
})().catch(err=>{console.error(err);process.exitCode=1;});
