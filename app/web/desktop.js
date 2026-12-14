'use strict';
// The installed host reports its model. Browsers retain the standalone notebook.
if(bridge){
  let current=null, previousTurn='', lastAnswer='';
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
    previousTurn=lastAnswer='';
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
  $('chatForm').onsubmit=e=>{
    e.preventDefault();
    if(current)return;
    const q=$('chatInput').value.trim();
    try{Assistant.check(q);}catch(err){status(err.message);return;}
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
    status('Generating on this laptop…');
    start('bundled',{text:previousTurn?previousTurn+' User '+q:q,deep:true},output,q);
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
    if(output){
      const list=$('turns'),nearEnd=list.scrollTop+list.clientHeight>=list.scrollHeight-60;
      const answer=m.op==='partial'?m.text:m.text.slice(m.text.indexOf('\n')+1);
      output.textContent=answer;
      if(nearEnd)list.scrollTop=list.scrollHeight;
      if(m.op==='partial')return;
      lastAnswer=answer;
      previousTurn=('User '+question.slice(0,220)+' Assistant '+answer.slice(0,380));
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
