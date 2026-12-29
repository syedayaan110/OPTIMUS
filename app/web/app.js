'use strict';
const $=id=>document.getElementById(id);
const clear=el=>{el.textContent='';};
const show=(id,visible=true)=>{$(id).hidden=!visible;};
function element(tag,parent,text,css) {
  const el=document.createElement(tag);
  el.textContent=text;
  if(css) el.className=css;
  parent.appendChild(el);
  return el;
}
function action(parent,name,fn,css) {
  const b=element('button',parent,name,css);
  b.type='button';
  b.onclick=fn;
  return b;
}
let session=null,previous=null,steps=[],busy=false,filter='',count=25,lastActive=Date.now(),timeout;
function warn(message) {
  clearTimeout(timeout);
  $('error').textContent=message;
  show('error',!!message);
  timeout=setTimeout(()=>show('error',false),6500);
}
function gate() {
  const fresh=Vault.raw()===null, restoring=fresh && $('file').files.length>0;
  $('title').textContent=restoring?'Restore notebook':fresh?'Your private notebook':'Welcome back';
  $('subtitle').textContent=restoring?'Enter the original passphrase to check and restore your backup.':
    fresh?'Tasks, notes and study cards on this device. Choose a strong, unique passphrase. There is no recovery if you lose it.':
    'Unlock your saved entries on this device.';
  $('go').textContent=restoring?'Restore':fresh?'Create notebook':'Unlock';
  show('repeat',fresh&&!restoring);
  $('confirm').required=fresh&&!restoring;
  show('restore',fresh);
  show('clearFile',restoring);
}
function lock() {
  if(!$('conversation').hidden){window.resetDesktopChat();return;}
  endPairing();
  clearTalk();
  session=previous=null;
  steps=[];
  ['command','password','confirm','query','file'].forEach(id=>$(id).value='');
  ['result','overview','all','history','steps','stats','accuracy','recent'].forEach(id=>clear($(id)));
  ['proposal','desk','lock','result','error'].forEach(id=>show(id,false));
  $('learn').checked=false;
  show('gate');
  gate();
  window.scrollTo(0,0);
}
$('lock').onclick=lock;
['keydown','pointerdown','input'].forEach(event=>document.addEventListener(event,()=>{lastActive=Date.now();}));
setInterval(()=>{if(session && Date.now()-lastActive>300000) lock();},5000);
document.addEventListener('visibilitychange',()=>{if(document.hidden) lock();});
$('file').onchange=gate;
$('clearFile').onclick=()=>{$('file').value='';gate();};
$('unlock').onsubmit=async e=>{
  e.preventDefault();
  if(busy) return;
  busy=true;
  $('go').disabled=true;
  warn('');
  try {
    const password=$('password').value;
    if(!$('repeat').hidden && password!==$('confirm').value) throw Error('Passphrases do not match.');
    let backup=null;
    if($('file').files.length) {
      const f=$('file').files[0];
      if(f.size>Vault.limit) throw Error('Backup is too large.');
      backup=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result);
        reader.onerror=()=>reject(Error('Cannot read backup.'));
        reader.readAsText(f);
      });
    }
    const unlocked=await Vault.open(password,backup);
    if(document.hidden) return;
    session=unlocked;
    $('file').value='';
    show('gate',false);
    show('lock');show('desk');
    tab('home');
  } catch(err) {warn(err.message);}
  finally {
    $('password').value=$('confirm').value='';
    $('go').disabled=busy=false;
  }
};
function cancel() {
  show('proposal',false);clear($('steps'));steps=[];
  $('learn').checked=false;
}
function tab(name) {
  clearTalk();show('ask',name==='askTab');$('askTab').className=name==='askTab'?'active':'';
  ['home','library','settings'].forEach((id,i)=>{
    $(id).className=id===name?'active':'';
    show(['today','entries','activity'][i],id===name);
  });
  cancel();
  render();
  window.scrollTo(0,0);
}
['home','library','settings'].forEach(id=>$(id).onclick=()=>tab(id));
function choose(value) {
  cancel();
  $('command').value=value;
  $('command').focus();
  $('command').scrollIntoView({block:'center'});
}
['task ','remember ','expense ','card ','brief','prepare my week'].forEach(t=>action($('shortcuts'),t.trim(),()=>choose(t)));
['task Revise loops && expense 45 tea && prepare my week','remember My preferred study time is 8 pm','find study','draft Dear Professor, I have attached my report.','note Exam dates are provisional','habit Walk','card What is a tuple? | An ordered, immutable sequence','kaam Kal revision','yaad rakho chai','یاد رکھو مجھے چائے پسند ہے','خرچ 35 چائے','brief','review','tasks','budget'].forEach(t=>action($('guide'),t,()=>choose(t)));
$('command').oninput=cancel;
$('cancel').onclick=cancel;
$('compose').onsubmit=e=>{
  e.preventDefault();
  cancel();warn('');show('result',false);
  try {
    steps=Brain.plan($('command').value,session.db);
    steps.forEach((s,i)=>{
      const row=element('div',$('steps'),(i+1)+'. ','step');
      if(s.suggested) {
        const select=element('select',row,'');
        select.setAttribute('aria-label','Suggested category');
        Brain.labels.forEach(k=>element('option',select,k).value=k);
        select.value=s.type;
        select.onchange=()=>{s.type=select.value;};
        element('small',row,' · suggestion');
      } else element('small',row,s.type);
      const body=element('div',row,(s.cost?Brain.money(s.cost)+' ':'')+s.text+(s.answer?' → '+s.answer:''));
      body.dir='auto';
    });
    show('learning',steps.some(s=>Brain.labels.includes(s.type)));
    show('proposal');$('proposal').scrollIntoView({block:'nearest'});
  } catch(err){warn(err.message);}
};
async function commit(db,report,allowUndo=true) {
  if(busy||!session) return;
  busy=true;
  const current=session;
  try {
    Replica.stamp(current.db,db);
    await Vault.save(current,db);
    if(session!==current) return;
    previous=allowUndo?current.db:null;
    current.db=db;
    if(!allowUndo) $('query').value='';
    $('command').value='';
    cancel();
    $('result').textContent=report;
    show('result');
    render();
    if(!$('today').hidden) $('result').scrollIntoView({block:'nearest'});
  } catch(err){warn('Could not save. '+err.message);}
  finally {busy=false;}
}
$('apply').onclick=()=>{
  try {
    const {db,report}=Brain.run(session.db,steps,$('learn').checked);
    commit(db,report);
  } catch(err) {warn(err.message);}
};
$('undo').onclick=()=>{
  if(!previous||busy) return;
  const db=JSON.parse(JSON.stringify(previous));
  db.audit=session.db.audit.slice();
  Brain.audit(db,'undo');
  commit(db,'Last change undone.',false);
};
function entry(parent,e) {
  const card=element('div',parent,'','entry');
  element('small',card,e.type.toUpperCase()+' · '+Brain.day(e.at)+(e.done?' · Done':'')+
    (e.type==='card'?' · '+(e.due<=Date.now()?'Due now':'Due '+Brain.day(e.due)):''));
  element('strong',card,(e.cost?Brain.money(e.cost)+' · ':'')+e.text).dir='auto';
  const buttons=element('div',card,'','buttons');
  const edit=kind=>{
    if(busy) return;
    const next=Brain.edit(session.db,e.id,kind);
    commit(next,kind==='forget'?'Entry and linked training example removed.':'Updated '+e.type+'.',kind!=='forget');
  };
  if(e.type==='task') action(buttons,e.done?'Reopen':'Done',()=>edit('toggle'));
  if(e.type==='habit') action(buttons,e.last===Brain.day()?'Checked today':'Check in',()=>edit('check'));
  if(e.type==='card') action(buttons,'Reveal',event=>{
    event.target.remove();
    element('p',card,e.answer).dir='auto';
    action(buttons,'Again',()=>edit('again'));
    action(buttons,'Got it',()=>edit('good'));
  });
  action(buttons,'Forget',event=>{
    const b=event.currentTarget;
    b.textContent='Remove here and on paired devices?';
    b.onclick=()=>edit('forget');
    action(buttons,'Keep',render);
  },'forget');
}
function list() {
  clear($('all'));clear($('filters'));
  const db=session.db;
  [''].concat(Brain.labels,['expense','card']).forEach(k=>action($('filters'),k||'All',()=>{
    filter=k;count=25;list();
  },filter===k?'active':''));
  let items=db.items.filter(e=>!filter||filter===e.type);
  if($('query').value.trim()) items=Brain.search(items,$('query').value);
  items.slice(0,count).forEach(e=>entry($('all'),e));
  if(!items.length) element('p',$('all'),'No entries here.');
  show('more',items.length>count);
}
$('query').oninput=()=>{count=25;list();};
$('more').onclick=()=>{count+=25;list();};
function render() {
  const db=session.db;
  $('undo').disabled=!previous;
  $('date').textContent=Brain.day()+' · IST';
  $('overview').textContent=Brain.summary(db.items,'brief');
  clear($('recent'));clear($('all'));clear($('history'));
  if(!$('today').hidden) {
    db.items.slice(0,5).forEach(e=>entry($('recent'),e));
    if(!db.items.length) element('p',$('recent'),'Your first saved entry will appear here.');
  } else if(!$('entries').hidden) list();
  else {
    $('accuracy').textContent=Brain.progress(db);
    $('stats').textContent=db.items.length+' entries · '+db.training.length+' training examples · ₹0 API spend\n'+
      Math.ceil(Vault.raw().length/1000)+' / 3,000 kB used';
    db.audit.forEach(a=>element('div',$('history'),Brain.day(a.at)+' · '+a.event,'log'));
  }
}
$('export').onclick=()=>{
  if(!session||busy) return;
  const encrypted=Vault.raw();
  if(window.Backup) window.Backup.save(encrypted);
  else if(window.chrome && window.chrome.webview) window.chrome.webview.postMessage(encrypted);
  else {
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([encrypted],{type:'application/json'}));
    link.download='optimus-'+Brain.day()+'.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1500);
  }
};
try{gate();}catch(err){warn('Local storage is unavailable.');}
