'use strict';
const fs=require('node:fs'),vm=require('node:vm');
const ctx=vm.createContext({atob,Brain:require('../web/engine.js')});
for(const k of ['weights','assistant'])vm.runInContext(fs.readFileSync('web/'+k+'.js','utf8'),ctx);
const model=vm.runInContext('Assistant',ctx);
const questions=fs.readFileSync(0,'utf8').trimEnd().split('\n');
console.log(questions.map(q=>model.classify(q)).join('\n'));
