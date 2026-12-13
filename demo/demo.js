'use strict';
const $=id=>document.getElementById(id);
let db,previous,plan=[],mode='command',filter='All';
const input=$('input');
const captions={task:'Task',note:'Note',memory:'Memory',habit:'Habit',expense:'Expense',draft:'Draft',card:'Flashcard',
  week:'Plan week',brief:'Briefing',review:'Review',tasks:'Open tasks',budget:'Spending',find:'Search'};
const examples=[
  ['Plan my week','command','task Revise Python && expense 45 tea && prepare my week'],
  ['How much have I spent?','ask','How much have I spent?'],
  ['Find my library note','ask','What do I know about the library?'],
  ['Add a flashcard','command','card How many bits are in a byte? | Eight'],
  ['Try Hinglish','command','kaam Revise loops && kharcha 25 chai']
];
const icon=id=>{
  const s=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const u=document.createElementNS(s.namespaceURI,'use');
  u.setAttribute('href','#'+id);s.append(u);s.setAttribute('aria-hidden','true');return s;
};
function add(tag,parent,text,cls){
  const el=document.createElement(tag);el.textContent=text;
  if(cls)el.className=cls;
  parent.append(el);return el;
}
function button(parent,title,fn,cls='text'){
  const el=add('button',parent,title,cls);
  el.type='button';el.onclick=fn;return el;
}
function fit(){
  input.style.height='auto';
  input.style.height=Math.min(142,input.scrollHeight)+'px';
}
function hide(){
  plan=[];
  $('preview').hidden=true;$('steps').replaceChildren();$('learn').checked=false;
  $('message').hidden=true;$('message').replaceChildren();
}
function setMode(next,value){
  hide();
  if(mode!==next)input.value='';
  mode=next;
  if(value!==undefined)input.value=value;
  const ask=next==='ask';
  $('askTab').setAttribute('aria-pressed',ask);
  $('commandTab').setAttribute('aria-pressed',!ask);
  $('sendLabel').textContent=ask?'Ask locally':'Review plan';
  $('hint').textContent=ask?'Ask about tasks, spending or saved notes in this tab.':'Use && to combine up to eight steps. Review before saving.';
  input.placeholder=ask?'What should I do today?':'Try task Finish my assignment';
  input.setAttribute('aria-label',ask?'Your question':'Your command');
  input.maxLength=ask?500:2000;
  fit();
}
function reveal(id){
  $(id).hidden=false;
  $(id).focus({preventScroll:true});
  $(id).scrollIntoView({block:'nearest'});
}
function report(title,text,error=false){
  hide();
  const out=$('message');out.className=error?'error':'';
  const row=add('div',out,'','row');add('h2',row,title);
  button(row,'Dismiss',()=>{hide();input.focus();});
  const p=add('p',out,text);p.dir='auto';reveal('message');
}
function start(){
  const base=Brain.blank();
  const seed='task Outline the project demo && note Library study group meets at 4 pm && task Review linear algebra && card What is a tuple? | An ordered, immutable sequence.';
  db=Brain.run(base,Brain.plan(seed,base)).db;
  filter='All';previous=null;
  setMode('command',examples[0][2]);draw();
}
function preview(){
  hide();
  try{
    if(!input.value.trim())throw Error(mode==='ask'?'Type a question about your entries.':'Enter a command or pick an example below.');
    if(mode==='ask'){
      let answer=Assistant.answer(db,input.value.trim(),true);
      if(answer.includes('Use Research for sources'))answer='I couldn’t find that in this notebook. Try asking about the library, open tasks or spending.';
      report('From this notebook',answer);return;
    }
    plan=Brain.plan(input.value,db);
    const writing=plan.some(s=>Brain.labels.includes(s.type));
    $('learnLabel').hidden=!writing;
    $('count').textContent=plan.length+(plan.length===1?' step':' steps');
    for(const step of plan){
      const li=add('li',$('steps'),'');
      if(step.suggested){
        const sel=add('select',li,'');
        sel.setAttribute('aria-label','Suggested category');
        for(const k of Brain.labels)add('option',sel,captions[k]).value=k;
        sel.value=step.type;sel.onchange=()=>{step.type=sel.value;};
      }else add('strong',li,captions[step.type]);
      const detail=(step.cost?Brain.money(step.cost)+' · ':'')+(step.text||({week:'Arrange open tasks over the next seven days',tasks:'Show outstanding tasks',review:'Show due flashcards',brief:'Summarise today',budget:'Total this month’s expenses'}[step.type]||''))+(step.answer?' → '+step.answer:'');
      add('span',li,detail).dir='auto';
    }
    reveal('preview');
  }catch(err){report(mode==='ask'?'Question unavailable':'Nothing saved',err.message,true);}
}
function apply(){
  if(!plan.length)return;
  try{
    const result=Brain.run(db,plan,$('learn').checked);
    const write=plan.some(s=>Brain.labels.includes(s.type)||s.type==='expense'||s.type==='card');
    if(write)previous=db;
    db=result.db;filter='All';input.value='';fit();draw();
    report(write?'Plan complete':'Notebook summary',result.report);
  }catch(e){report('Nothing saved',e.message,true);}
}
function edit(e,op){
  try{
    const next=Brain.edit(db,e.id,op);
    previous=db;db=next;hide();draw();
  }catch(err){report('Could not update',err.message,true);}
}
function draw(){
  $('date').textContent=new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'Asia/Kolkata'}).format(new Date());
  const all=db.items;
  $('todo').textContent=all.filter(e=>e.type==='task'&&!e.done).length;
  $('due').textContent=all.filter(e=>e.type==='card'&&e.due<=Date.now()).length;
  const cents=all.filter(e=>e.type==='expense'&&Brain.day(e.at).slice(0,7)===Brain.day().slice(0,7)).reduce((s,e)=>s+e.cost,0);
  $('spent').textContent=Brain.money(cents).replace(/\.00$/,'');
  $('undo').disabled=!previous;
  const types={All:null,Tasks:['task'],Notes:['note','draft','memory','habit'],Cards:['card'],Expenses:['expense']};
  $('filters').replaceChildren();
  for(const name of Object.keys(types)){
    button($('filters'),name,()=>{filter=name;draw();},'').setAttribute('aria-pressed',filter===name);
  }
  const list=$('items');list.replaceChildren();
  const subset=all.filter(e=>!types[filter]||types[filter].includes(e.type));
  if(!subset.length)add('p',list,'Nothing here yet. Try a command above.','empty');
  for(const e of subset){
    const row=add('div',list,'','item');
    const pic=e.type==='task'?button(row,'',()=>edit(e,'toggle'),'pic task'+(e.done?' done':'')):add('div',row,'','pic '+e.type);
    if(e.type==='task'){
      pic.setAttribute('aria-label',(e.done?'Reopen ':'Complete ')+e.text);pic.setAttribute('aria-pressed',!!e.done);
      if(e.done)pic.append(icon('tick'));
    }else if(e.type==='expense')pic.textContent='₹';
    else pic.append(icon(({habit:'calendar',card:'stack'})[e.type]||'note'));
    const info=add('div',row,'','info');
    add('div',info,e.text,'name').dir='auto';
    const sub=add('small',info,captions[e.type]+(e.done?' · Done':'')+(e.type==='card'?(e.due<=Date.now()?' · Due':' · '+Brain.day(e.due)):''));
    if(e.type==='expense')add('strong',info,Brain.money(e.cost));
    if(e.type==='habit')button(info,e.last===Brain.day()?'Checked today ✓':'Check in',()=>edit(e,'check'));
    if(e.type==='card'){
      const revealButton=button(row,'Reveal',()=>{
        revealButton.remove();sub.textContent=e.answer;
        const group=add('div',info,'','group');
        button(group,'Again',()=>edit(e,'again'));button(group,'Got it',()=>edit(e,'good'));
      });
    }
    const forget=button(row,'×',()=>{if(confirm('Remove this entry and any associated example?'))edit(e,'forget');},'forget');
    forget.setAttribute('aria-label','Remove '+e.text);
  }
}
$('askTab').onclick=()=>{setMode('ask');input.focus();};
$('commandTab').onclick=()=>{setMode('command');input.focus();};
$('entryform').onsubmit=e=>{e.preventDefault();preview();};
input.oninput=()=>{hide();fit();};
input.onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'&&!e.shiftKey){e.preventDefault();preview();}};
$('cancel').onclick=()=>{hide();input.focus();};
$('run').onclick=apply;
$('undo').onclick=()=>{
  if(!previous)return;
  db=previous;previous=null;filter='All';draw();
  report('Change undone','Your notebook has been restored to the previous state.');
};
$('reset').onclick=()=>{if(confirm('Discard changes and reload the sample notebook?')){start();window.scrollTo(0,0);}};
for(const [title,which,example] of examples){
  const b=button($('examples'),title,()=>{
    setMode(which,example);
    $('entryform').scrollIntoView({block:'center'});preview();
  },'example');
  b.append(icon('arrow'));
}
window.addEventListener('resize',fit);
start();
document.fonts.ready.then(fit);

// Project a twisted ring into a layered wireframe. No animation or remote assets.
function ring(){
  const c=$('orbit'),ctx=c.getContext('2d');
  if(!ctx)return;
  ctx.translate(454,381);ctx.rotate(-0.59);
  const tau=2*Math.PI;
  for(let r=285;r<575;r+=71){
    ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.strokeStyle='rgba(169,223,177,.11)';ctx.lineWidth=1.25;ctx.stroke();
  }
  for(let a=0;a<tau;a+=tau/80){
    ctx.fillStyle='rgba(176,229,192,.33)';
    ctx.beginPath();ctx.arc(365*Math.cos(a),365*Math.sin(a),1.8,0,tau);ctx.fill();
  }
  const waves=[];
  for(let i=0;i<108;i++){
    const a=i*tau/108;
    waves.push({a,z:Math.sin(a)*0.63+0.35*Math.cos(3*a)});
  }
  for(const {a,z} of waves.sort((a,b)=>a.z-b.z)){
    const bright=(z+1)/2;
    ctx.beginPath();
    for(let u=0;u<=100;u++){
      const b=tau*u/100;
      const radius=213+(86+22*Math.sin(a*3))*Math.cos(b);
      const h=85*Math.sin(b)+48*Math.sin(a*3+.2);
      const x=radius*Math.cos(a);
      const y=radius*Math.sin(a)*.74+h*.68;
      if(!u)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
    ctx.fillStyle='rgba(14,55,45,.31)';ctx.fill();
    ctx.strokeStyle='rgba('+Math.round(86+129*bright)+','+Math.round(190+65*bright)+','+Math.round(156-16*bright)+',.92)';
    ctx.lineWidth=2.1;ctx.stroke();
  }
  for(const a of [.8,2.5,4.2]){
    ctx.fillStyle='#dafcaa';ctx.beginPath();ctx.arc(356*Math.cos(a),356*Math.sin(a),5.5,0,tau);ctx.fill();
  }
}
ring();
