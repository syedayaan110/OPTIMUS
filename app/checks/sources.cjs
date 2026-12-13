// Feed JSON returned by the two public endpoints to the desktop formatter.
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const ctx=vm.createContext({atob,Brain:require('../web/engine.js')});
for(const name of ['weights','assistant'])vm.runInContext(fs.readFileSync('web/'+name+'.js','utf8'),ctx);
const a=vm.runInContext('Assistant',ctx);
const wiki=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const cross=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
const output=a.sources(wiki,cross,true);
assert.ok(output.includes('https://en.wikipedia.org/?curid='));
assert.ok(output.includes('https://doi.org/'));
assert.ok(!a.sources(wiki,cross,false).includes('https://doi.org/'));
assert.ok(a.sources({},{},true).startsWith('No sources'));
assert.throws(()=>a.check('password: test'));
console.log('Source formatting, links, missing data, and private input checks passed.');
