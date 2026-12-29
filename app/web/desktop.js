'use strict';
// The installed host reports its model. Browsers retain the standalone notebook.
if(bridge){
  let current=null, previousTurn='', older='', lastQuestion='', lastAnswer='';
  const status=text=>{$('chatStatus').textContent=text;};
  const ready=()=>{
    current=null;
    $('chatSend').disabled=$('chatMic').disabled=false;
    $('chatStop').disabled=true;
    $('chatRead').disabled=!lastAnswer;
  };
  const stop=()=>{
    if(current && current.output)current.output.textContent='Stopped.';
    if(current)stopTalking();
    ready();
  };
  window.resetDesktopChat=()=>{
    stop();
    older=previousTurn=lastQuestion=lastAnswer='';
    clear($('turns'));
    $('chatInput').value='';
    show('welcome');
    status('Ready for offline chat');
    ready();
  };
  const view=chat=>{
    if(session)lock();
    window.resetDesktopChat();
    show('conversation',chat);
    show('gate',!chat);
    show('goChat',!chat);
    $('deviceText').textContent=chat?'Offline chat':'On device';
    if(chat){
      $('file').value=$('password').value=$('confirm').value='';
      gate();
      $('chatInput').focus();
    }
    window.scrollTo(0,0);
  };
  const start=(op,data,output,question)=>{
    $('chatSend').disabled=$('chatMic').disabled=$('chatRead').disabled=true;
    $('chatStop').disabled=false;
    current={id:activeRequest+1,output,question};
    sendNative(op,data);
  };
  const move=$('moveChat');
  $('transferChat').onclick=()=>{
    if(current)return;
    $('moveSave').disabled=!lastQuestion||!lastAnswer;
    $('moveStatus').textContent='';
    move.showModal();
  };
  move.onclose=()=>{$('moveFile').value=$('movePassword').value='';};
  $('moveClose').onclick=()=>move.close();
  $('moveSave').onclick=async()=>{
    try{
      const {pack}=await import('./handoff.js');
      const blob=await pack([{role:'user',content:lastQuestion},{role:'assistant',content:lastAnswer}],$('movePassword').value);
      if(!move.open||blob.size>110000)return;
      let encoded='';
      for(const byte of new Uint8Array(await blob.arrayBuffer()))encoded+=String.fromCharCode(byte);
      if(!move.open)return;
      bridge.postMessage('OPT1:'+btoa(encoded));
      move.close();
    }catch{$('moveStatus').textContent='Use a passphrase of 12–180 characters.';}
  };
  $('moveLoad').onclick=()=>$('moveFile').click();
  $('moveFile').onchange=async()=>{
    try{
      const {unpack}=await import('./handoff.js');
      const file=$('moveFile').files[0];
      if(!file||file.size>1500032)throw Error();
      const messages=await unpack(await file.arrayBuffer(),$('movePassword').value);
      const index=messages.findLastIndex((m,i)=>m.role==='assistant'&&messages[i-1]?.role==='user');
      if(index<1)throw Error();
      if(!move.open)return;
      move.close();view(true);
      lastQuestion=messages[index-1].content;
      lastAnswer=messages[index].content;
      previousTurn='User '+lastQuestion.slice(0,120)+' Assistant '+lastAnswer.slice(0,180);
      show('welcome',false);
      const card=element('article',$('turns'),'','turn');
      element('div',card,lastQuestion,'question');
      element('small',card,'IMPORTED · last exchange');
      element('div',card,lastAnswer,'answer');
      ready();status('Imported into this temporary chat.');
    }catch{$('moveFile').value='';$('moveStatus').textContent='Check the passphrase and chat file.';}
  };
  $('workspace').onclick=()=>{
    if(current)return status('Stop the current reply first.');
    if(confirm('Workspace saves history on this device outside the encrypted notebook. It checks for Shared AI online. Check the model before sending. Choose On device for local answers.'))sendNative('workspace');
  };
  $('goNotebook').onclick=()=>view(false);
  $('goChat').onclick=()=>{if(!busy)view(true);};
  $('resetChat').onclick=()=>view(true);
  $('chatStop').onclick=()=>{stop();status('Stopped.');};
  $('chatMic').onclick=()=>{
    if(current)return;
    status('Starting Windows dictation…');
    start('dictate',{language:$('chatLang').value});
  };
  $('chatRead').onclick=()=>{
    if(current||!lastAnswer)return;
    status('Reading aloud…');
    start('speak',{language:$('chatLang').value,text:lastAnswer.slice(0,3000)});
  };
  for(const b of document.querySelectorAll('[data-example]'))b.onclick=()=>{
    $('chatInput').value=b.dataset.example;
    $('chatInput').focus();
  };
  $('chatInput').onkeydown=e=>{
    if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){
      e.preventDefault();
      $('chatForm').requestSubmit();
    }
  };
  const online=q=>/\b(latest|currently|recent|current|live news|today|right now|aaj|abhi|fact[- ]?check|verify|research|web search|search online|sources|official docs|price|weather|who won)\b|تازہ|آج/i.test(q)&&!/\b(offline|no web|do not search|don't search|draft|write)\b/i.test(q);
  const request=force=>{
    if(current)return;
    const q=$('chatInput').value.trim();
    try{Assistant.check(q);}catch(err){status(err.message);return;}
    if(!force&&!online(q))return ask(q,false);
    $('topic').textContent=q;
    $('reviewSearch').showModal();
    $('cancelSearch').onclick=()=>$('reviewSearch').close();
    for(const id of ['localSearch','runSearch'])$(id).onclick=()=>{
      $('reviewSearch').close();ask(q,id==='runSearch');
    };
  };
  $('chatResearch').onclick=()=>request(true);
  $('chatForm').onsubmit=e=>{e.preventDefault();request(false);};
  const ask=(q,lookup)=>{
    if(current)return;
    show('welcome',false);
    const list=$('turns');
    const turn=element('article',list,'','turn');
    element('div',turn,q,'question').dir='auto';
    element('small',turn,'OPTIMUS');
    const output=element('div',turn,'Preparing the local model…','answer');
    output.dir='auto';
    if(list.children.length>6)list.firstElementChild.remove();
    $('chatInput').value='';
    lastAnswer='';
    if(lookup){
      status('Checking public sources…');
      output.textContent='Reading sources…';
      start('lookup',{text:q},output,q);
    }else{
      status('Generating on this laptop…');
      start('bundled',{text:previousTurn?older+previousTurn+' User '+q:q,deep:true},output,q);
    }
    $('chatInput').focus();
    list.scrollTop=list.scrollHeight;
  };
  bridge.addEventListener('message',e=>{
    const m=e.data;
    if(m.op==='desktopInfo' && m.id===activeRequest && !session && !busy){
      $('modelName').textContent=m.model;
      view(true);
      return;
    }
    if($('conversation').hidden||!current||m.id!==current.id||m.id!==activeRequest)return;
    const {output,question}=current;
    if(m.error){
      if(output)output.textContent=m.error;
      status(output?'No complete answer.':m.error);
      ready();return;
    }
    if(m.op==='lookup'&&output){
      try{
        const data=JSON.parse(m.payload);
        if(!Array.isArray(data.sources)||!data.reply)throw Error();
        lastQuestion=question;output.textContent=lastAnswer=data.reply;
        for(const [i,item] of data.sources.slice(0,6).entries()){
          const url=new URL(item.url);
          if(url.protocol!=='https:'||url.username||url.password||url.port)continue;
          const link=element('a',output.parentNode,'['+(i+1)+'] '+item.title+' · '+url.hostname,'source');
          link.href=url.href; link.target='_blank'; link.rel='noopener noreferrer';
        }
        status(data.sources.length?'Evidence excerpts · verify the linked sources':'No relevant evidence found.');
      }catch{status('No verified response.');output.textContent='Could not read the sources.';}
      ready();return;
    }
    if(output){
      const list=$('turns'),nearEnd=list.scrollTop+list.clientHeight>=list.scrollHeight-60;
      const answer=m.op==='partial'?m.text:m.text.slice(m.text.indexOf('\n')+1);
      output.textContent=answer;
      if(nearEnd)list.scrollTop=list.scrollHeight;
      if(m.op==='partial')return;
      lastQuestion=question;lastAnswer=answer;
      older=previousTurn?previousTurn+' ':'';
      previousTurn=('User '+question.slice(0,120)+' Assistant '+answer.slice(0,180));
      status('Ready for a follow-up');
    }else if(m.op==='dictate'){
      $('chatInput').value=m.text.slice(0,500);
      status('Review the transcript before sending.');
    }else if(m.op==='spoken'){
      status('Read aloud finished.');
    }else{
      status(m.text);return;
    }
    ready();
  });
  sendNative('desktopInfo');
}
