'use strict';
const Assistant=(()=>{
  const labels=['other','time','agenda','task','draft','research','weather'];
  const width=32768;
  const weights=Int8Array.from(atob(MASSIVE_WEIGHTS),c=>c.charCodeAt(0));
  if(weights.length!==labels.length*(width+1))throw Error('Invalid intent model.');
  const norm=q=>q.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
  const tokens=q=>norm(q).match(/[\p{L}\p{M}\p{N}]+/gu)||[];
  function hash(w){
    let h=0;
    for(let i=0;i<w.length;i++)h=(h*31+w.charCodeAt(i))&(width-1);
    return h;
  }
  function classify(q){
    const keys=new Set();
    for(const t of tokens(q)){
      keys.add(hash('='+t));
      const w='^'+t+'$';
      for(let i=0;i+2<w.length;i++)keys.add(hash(w.substring(i,i+3)));
    }
    let best=-Infinity,chosen='other';
    labels.forEach((label,i)=>{
      const offset=i*(width+1);
      let sum=0;
      for(const key of keys)sum+=weights[offset+key];
      const score=sum/Math.sqrt(Math.max(1,keys.size))+weights[offset+width];
      if(score>best){best=score;chosen=label;}
    });
    return chosen;
  }
  function terms(text){
    const list=tokens(text).filter(w=>w.length>1&&!/^(what|my|the|for|is|do|you|about|have|tell|me|are|and|from|show|did|say|remember|please|hai|ka|ki|mera|meri|kya|when|where|your|find)$/.test(w));
    return new Set(list.map(w=>w.replace(/aa/g,'a').replace(/ee/g,'i').replace(/oo/g,'u').replace(/ph/g,'f')
      .replace(/kh/g,'k').replace(/gh/g,'g').replace(/w/g,'v').replace(/z/g,'j').replace(/ck/g,'k')));
  }
  function recall(db,question){
    const q=terms(question);
    return db.items.map(e=>({e,score:[...terms(e.text)].filter(w=>q.has(w)).length}))
      .filter(hit=>hit.score).sort((a,b)=>b.score-a.score).slice(0,4)
      .map(({e})=>Brain.day(e.at)+' · '+e.type+' · '+e.text).join('\n');
  }
  function check(q){
    if(!q.trim()||q.length>500)throw Error('Use 1–500 characters.');
    if(/\b(?:otp|password|passcode|passphrase|pin|cvv|secret|token|api[ _-]?key|one[ -]?time code|captcha|biometric)\b|(?:sk-|ghp_)[\w-]{8,}|-----BEGIN [A-Z ]*PRIVATE KEY|(?:\d[ -]?){13,19}|پاس ورڈ/i.test(q))throw Error('Keep credentials and codes outside questions.');
  }
  function answer(db,question,deep){
    check(question);
    const q=norm(question).replace(/[?!.؟]+$/,'');
    const route=classify(q);
    const read=kind=>Brain.summary(db.items,kind);
    if(/^(hi|hello|hey|hi optimus|hello optimus|hey optimus|how are you|namaste|salam|salaam|السلام علیکم)$/.test(q))
      return 'Hi. I can plan your day, check spending or look through your notes. What should we start with?';
    if(/^(thanks|thank you|shukriya|شکریہ)$/.test(q))return 'Any time.';
    if(/prepare my week|plan my week|weekly plan|this week/.test(q))return read('week');
    if(/spend|budget|spent|kharch|خرچ/.test(q))return read('budget');
    if(/pending tasks|my tasks|mere kaam|kaam dikhao|کام دکھاؤ|to-do list/.test(q))return read('tasks');
    if(/morning brief|brief me|plan my day|my day|what should i do|what.s next|^brief$/.test(q))
      return read('brief')+(deep?'\n\nNext steps\n'+read('tasks')+'\n\nStudy review\n'+read('review'):'');
    const now=()=>new Date().toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+' IST';
    if(/^(what time is it|time|date|today.s date|abhi kitne baje hain|وقت|samay|waqt kya hai)$/.test(q))return now();
    const hits=recall(db,q);
    if(hits)return 'From your notebook\n'+hits+'\n\nCheck the dates before relying on these entries.';
    if(route==='time')return 'Your local clock in India · '+now();
    if(route==='agenda')return read('tasks')+'\nNo external calendar is connected.';
    if(route==='task')return 'That sounds like a task. Use Today to review and save it. No change made.';
    if(route==='draft')return 'Use draft followed by your message in Today. I can keep a private draft.';
    if(route==='weather')return 'I don’t have a live forecast. Check a current local weather source.';
    return 'I couldn’t substantiate that from your notebook. Use Research for sources or connect an AI model.';
  }
  function sources(wiki,cross,deep){
    const items=((wiki.query||{}).pages||[]).filter(p=>p.extract&&Number.isInteger(p.pageid)).slice(0,deep?3:1);
    const leads=deep?((cross.message||{}).items||[]).filter(p=>Array.isArray(p.title)&&/^10\.\d{4,9}\/[A-Za-z0-9._;()/:+-]+$/.test(p.DOI)).slice(0,3):[];
    if(!items.length&&!leads.length)return 'No sources returned. Check your connection or try a narrower topic.';
    return (items.length?'Wikipedia contributors · excerpts (CC BY-SA)\n'+items.map(p=>
      p.title+'\n'+p.extract.slice(0,500)+'\nhttps://en.wikipedia.org/?curid='+p.pageid).join('\n\n'):'No encyclopedia results.')+
      (leads.length?'\n\nCrossref · publication leads, full papers unread\n'+leads.map(p=>p.title[0]+'\nhttps://doi.org/'+p.DOI).join('\n\n'):deep?'\nNo Crossref results.':'')+
      '\n\nCheck the original sources. Search results may concern different topics.';
  }
  return {check,answer,classify,sources};
})();
