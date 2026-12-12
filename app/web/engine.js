'use strict';
const Brain = (() => {
  const seeds = {
    task: ['finish my lab', 'submit the report', 'revise maths', 'need to call', 'buy groceries', 'assignment karna hai', 'کام مکمل کرو'],
    note: ['lecture notes', 'project idea', 'write this down', 'quick note', 'aaj ka lecture', 'نوٹ لکھو'],
    memory: ['my favourite colour', 'I prefer tea', 'my name is', 'remember that', 'mujhe pasand hai', 'میرا نام'],
    draft: ['dear professor', 'please accept my application', 'hi team', 'thank you', 'sir kal', 'جناب محترم'],
    habit: ['daily workout', 'daily reading', 'gym streak', 'walk every morning', 'roz padhna', 'روزانہ']
  };
  const labels = Object.keys(seeds);
  const aliases = {
    task:'task',todo:'task',kaam:'task','کام':'task',note:'note','نوٹ':'note',
    remember:'memory',memory:'memory','yaad rakho':'memory','یاد رکھو':'memory',
    expense:'expense',spent:'expense',kharcha:'expense','خرچ':'expense',
    habit:'habit',draft:'draft','مسودہ':'draft',card:'card',find:'find',recall:'find',
    'تلاش':'find',dhundo:'find',brief:'brief','morning brief':'brief',
    'prepare my week':'week',week:'week',tasks:'tasks',budget:'budget',review:'review'
  };
  const norm = x => x.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
  const words = x => norm(x).match(/[\p{L}\p{N}\p{M}]+/gu) || [];
  const id = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2,'0')).join('');
  function day(time = Date.now()) {
    return new Date(time + 330*60000).toISOString().slice(0,10);
  }
  const money = cents => '₹' + (cents/100).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
  const blank = () => ({version:1,items:[],audit:[],training:[]});
  function validate(db) {
    if (!db || db.version!==1 || !['items','audit','training'].every(k=>Array.isArray(db[k]))) throw Error('Unsupported notebook.');
    const ids = new Set();
    for (const e of db.items) {
      if (!e || !/^[0-9a-f]{24}$/.test(e.id) || ids.has(e.id) || !labels.concat('expense','card').includes(e.type) ||
          typeof e.text!=='string' || e.text.length>1000 || !Number.isSafeInteger(e.at) || e.at<0 || e.at>8e15 ||
          (e.type==='expense' && (!Number.isSafeInteger(e.cost) || e.cost<1 || e.cost>1e10)) ||
          (e.type==='card' && (typeof e.answer!=='string'|| !Number.isInteger(e.level)||e.level<0||e.level>6||!Number.isFinite(e.due)))) throw Error('Damaged entry.');
      ids.add(e.id);
    }
    if (db.training.length>500 || db.training.some(t=>!ids.has(t.id)||!labels.includes(t.type)||typeof t.text!=='string') ||
        db.audit.some(a=>typeof a.event!=='string' || !Number.isSafeInteger(a.at) || a.at<0 || a.at>8e15)) throw Error('Damaged history.');
    return db;
  }
  // Multinomial naive Bayes. Scores only influence the visible suggestion.
  function predict(text, examples) {
    const vocab = new Set(), query = words(text);
    const classes = labels.map(type=>{
      const counts = new Map();
      let total=0;
      const rows=seeds[type].concat(examples.filter(e=>e.type===type).map(e=>e.text));
      for (const row of rows) for (const w of words(row)) {
        vocab.add(w);
        counts.set(w,(counts.get(w)||0)+1);
        total++;
      }
      return {type,counts,total};
    });
    const known=query.filter(w=>vocab.has(w));
    if (!known.length) return 'note';
    return classes.map(c=>({
      type:c.type,score:known.reduce((sum,w)=>sum+Math.log(((c.counts.get(w)||0)+1)/(c.total+vocab.size)),0)
    })).sort((a,b)=>b.score-a.score)[0].type;
  }
  function plan(input, db) {
    const parts=input.split('&&').map(x=>x.trim());
    if (parts.length>8 || parts.some(x=>!x||x.length>1000)) throw Error('Enter 1–8 commands of up to 1,000 characters each.');
    return parts.map(raw=>{
      if (/\b(?:otp|password|passcode|passphrase|pin|cvv|secret|token|api[ _-]?key|one[ -]?time code|captcha|biometric)\b|(?:sk-|ghp_)[\w-]{8,}|-----BEGIN [A-Z ]*PRIVATE KEY|(?:\d[ -]?){13,19}|پاس ورڈ/i.test(raw))
        throw Error('Keep passwords, codes and credentials outside OPTIMUS.');
      if (/^(?:send|delete|pay|install|execute|run|transfer|open|call|post|submit form|push|email|sms|بھیجو)\b/i.test(raw))
        throw Error('Complete that action in the relevant app. Use “draft” to compose text here.');
      const key=Object.keys(aliases).find(k=>norm(raw)===k || norm(raw).startsWith(k+' '));
      if (!key) {
        const predicted=predict(raw,db.training);
        return {type:predicted,text:raw,suggested:predicted};
      }
      const type=aliases[key], text=raw.split(/\s+/).slice(key.split(' ').length).join(' ');
      if (['tasks','brief','budget','week','review'].includes(type)) {
        if (text) throw Error('Use “'+key+'” on its own.');
      } else if (!text) throw Error('Add a message after “'+key+'”.');
      if (type==='expense') {
        const m=text.match(/^₹?(\d{1,9}(?:\.\d{1,2})?)\s+(.+)$/u);
        if (!m || +m[1]<=0 || +m[1]>1e8) throw Error('Use “expense 45.50 tea”.');
        return {type,cost:Math.round(+m[1]*100),text:m[2]};
      }
      if (type==='card') {
        const pair=text.split('|').map(x=>x.trim());
        if (pair.length!==2 || pair.some(x=>!x)) throw Error('Use “card question | answer”.');
        return {type,text:pair[0],answer:pair[1]};
      }
      return {type,text};
    });
  }
  function search(items,query) {
    const q=[...new Set(words(query))];
    const docs=items.map(e=>({e,t:new Set(words(e.text+' '+(e.answer||'')))}));
    const weights=q.map(w=>Math.log(1+(docs.length+1)/(1+docs.filter(d=>d.t.has(w)).length)));
    return docs.map(({e,t})=>({e,score:q.reduce((s,w,i)=>s+(t.has(w)?weights[i]:0),0)}))
      .filter(d=>d.score>0).sort((a,b)=>b.score-a.score||b.e.at-a.e.at).map(d=>d.e);
  }
  function summary(items,kind,now=Date.now()) {
    const tasks=items.filter(e=>e.type==='task'&&!e.done);
    const due=items.filter(e=>e.type==='card'&&e.due<=now);
    const spend=items.filter(e=>e.type==='expense' && day(e.at).slice(0,7)===day(now).slice(0,7)).reduce((s,e)=>s+e.cost,0);
    const fmt=e=>day(e.at)+' · '+e.type+' · '+(e.cost?money(e.cost)+' ':'')+e.text+(e.answer?' — '+e.answer:'');
    if (kind==='budget') return day(now).slice(0,7)+' · '+money(spend)+' spent';
    if (kind==='week') return tasks.length ? 'Next seven days\n'+tasks.slice().reverse().map((e,i)=>day(now+(i%7)*86400000)+'  '+e.text).join('\n') : 'Add a task to plan your week.';
    if (kind==='tasks') return tasks.map(fmt).join('\n')||'No open tasks.';
    if (kind==='review') return due.map(e=>e.text).join('\n')||'No cards due.';
    return tasks.length+(tasks.length===1?' open task':' open tasks')+' · '+due.length+(due.length===1?' card':' cards')+' due\n'+money(spend)+' spent this month\n'+tasks.slice(-3).reverse().map(e=>'• '+e.text).join('\n');
  }
  function audit(db,event) {
    db.audit.unshift({at:Date.now(),event});
    db.audit.length=Math.min(500,db.audit.length);
  }
  function run(original,steps,learn=false,now=Date.now()) {
    const db=JSON.parse(JSON.stringify(original)), lines=[];
    for (const s of steps) {
      if (s.type==='find') {
        lines.push(search(db.items,s.text).slice(0,8).map(e=>day(e.at)+' · '+e.type+' · '+e.text+(e.answer?' — '+e.answer:'')).join('\n')||'No matching entries.');
      } else if (['week','budget','tasks','brief','review'].includes(s.type)) {
        lines.push(summary(db.items,s.type,now));
      } else {
        const e={id:id(),type:s.type,text:s.text,at:now};
        if (s.type==='expense') e.cost=s.cost;
        if (s.type==='card') Object.assign(e,{due:now,level:0,answer:s.answer});
        db.items.unshift(e);
        if (learn && labels.includes(s.type)) {
          db.training.unshift({id:e.id,type:e.type,text:e.text,at:now,proposed:s.suggested||null});
          db.training.length=Math.min(500,db.training.length);
        }
        lines.push('Saved '+s.type+' · '+(e.cost?money(e.cost)+' ':'')+e.text);
      }
      audit(db,s.type);
    }
    return {db:validate(db),report:lines.join('\n\n')};
  }
  function edit(original,key,action,now=Date.now()) {
    const db=JSON.parse(JSON.stringify(original)), e=db.items.find(x=>x.id===key);
    if (!e) throw Error('Entry no longer exists.');
    if (action==='forget') {
      db.items=db.items.filter(x=>x.id!==key);
      db.training=db.training.filter(x=>x.id!==key);
    } else if (action==='toggle' && e.type==='task') e.done=!e.done;
    else if (action==='check' && e.type==='habit') e.last=e.last===day(now)?'':day(now);
    else if (e.type==='card' && ['again','good'].includes(action)) {
      e.level=action==='again'?0:Math.min(6,e.level+1);
      e.due=now+[0,1,3,7,14,30,60][e.level]*86400000;
    } else throw Error('Invalid action.');
    audit(db,action+' '+e.type);
    return validate(db);
  }
  function progress(db, now=Date.now()) {
    // Test each prediction before its own label becomes part of the model.
    const labelDay = Math.floor((now+330*60000)/86400000);
    const recent = db.training.filter(t=>t.proposed && t.at<=now);
    const scores=[0,7].map(start=>{
      const set=recent.filter(t=>{
        const age=labelDay-Math.floor((t.at+330*60000)/86400000);
        return age>=start && age<start+7;
      });
      if(!set.length) return 'No reviewed suggestions';
      const correct=set.filter(t=>t.proposed===t.type).length;
      return correct+' / '+set.length+' accepted ('+Math.round(correct/set.length*100)+'%)';
    });
    return 'Last 7 days · '+scores[0]+'\nPrevious 7 days · '+scores[1];
  }
  return {day,money,blank,labels,validate,predict,plan,run,edit,audit,summary,search,progress};
})();
if (typeof module!=='undefined') module.exports=Brain;
