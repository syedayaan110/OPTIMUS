'use strict';
const bridge=window.chrome&&window.chrome.webview;
let activeRequest=0,priorQuestion='',localTurn='',lastLocal='';
function stopTalking(){
  activeRequest++;
  if(bridge)bridge.postMessage(JSON.stringify({op:'stop',id:activeRequest}));
  $('serverToken').value='';
  show('onlineReview',false);
}
function clearTalk(){
  stopTalking();priorQuestion='';localTurn=lastLocal='';
  $('askInput').value=$('serverUrl').value='';
  clear($('reply'));clear($('outgoing'));
}
function sendNative(op,data={}){
  if(!bridge){warn('This needs the installed Windows host.');return;}
  activeRequest++;
  bridge.postMessage(JSON.stringify({op,id:activeRequest,...data}));
}
if(bridge)bridge.addEventListener('message',e=>{
  const msg=e.data;
  if(!session||msg.id!==activeRequest||String(msg.op).startsWith('peer'))return;
  if(msg.op==='spoken')return;
  if(msg.error){$('reply').textContent=msg.error;return;}
  if(msg.text && msg.text.startsWith('Offline Qwen ·'))localTurn=('User '+lastLocal+' Assistant '+msg.text.split('\n').slice(1).join(' ')).slice(-640);
  if(msg.op==='dictate'){$('askInput').value=msg.text;$('reply').textContent='Review the transcript before using it.';return;}
  if(msg.op==='research'){
    try{$('reply').textContent=Assistant.sources(JSON.parse(msg.wiki),JSON.parse(msg.cross),msg.deep);}
    catch(_){$('reply').textContent='The sources returned an unreadable response.';}
  } else if(msg.text)$('reply').textContent=msg.text;
});
$('askTab').onclick=()=>tab('askTab');
$('askInput').oninput=stopTalking;
$('askLocal').onclick=()=>{
  stopTalking();
  try{
    let text=$('askInput').value.trim();
    if(priorQuestion&&/^(more|tell me more|aur batao|مزید)$/i.test(text))text=priorQuestion;
    $('reply').textContent=Assistant.answer(session.db,text,$('deep').checked);
    priorQuestion=text;
  }catch(err){warn(err.message);}
};
$('wake').onclick=()=>{
  if($('askInput').value.trim()){warn('Clear the input before starting hands-free mode.');return;}
  stopTalking();sendNative('wake',{language:$('language').value});
};
$('dictate').onclick=()=>{stopTalking();sendNative('dictate',{language:$('language').value});};
$('speak').onclick=()=>{if($('reply').textContent)sendNative('speak',{text:$('reply').textContent.slice(0,3000),language:$('language').value});};
$('silence').onclick=()=>{stopTalking();$('reply').textContent='Stopped listening and discarded pending results.';};
$('abort').onclick=stopTalking;
function reviewOnline(op){
  stopTalking();
  const text=$('askInput').value.trim();
  try{Assistant.check(text);}catch(e){warn(e.message);return;}
  const deep=$('deep').checked,web=$('web').checked;
  if(op==='research'&&!web){warn('Enable web sources to run public research.');return;}
  const target=op==='research'?(deep?'Wikipedia and Crossref':'Wikipedia'):op==='ollama'?'Ollama on this computer':'your private server, which may use a paid provider';
  $('outgoing').textContent='Send to '+target+'?\n\n'+text;
  show('serverFields',op==='gateway');
  show('onlineReview');
  $('approve').onclick=()=>{
    const host=$('serverUrl').value.trim(),token=$('serverToken').value.trim();
    if(op==='gateway'&&(!/^https:\/\/[a-z0-9.-]+(:\d{1,5})?$/i.test(host)||!/^[\w-]{32,128}$/.test(token)||token.startsWith('sk-'))){
      warn('Enter an HTTPS server and its client token, never a provider API key.');return;
    }
    $('serverToken').value='';
    show('onlineReview',false);
    $('reply').textContent='Waiting for the selected source…';
    sendNative(op,{text,deep,web,host:op==='gateway'?host:'',token:op==='gateway'?token:''});
  };
}
for(const op of ['research','gateway','ollama'])$(op).onclick=()=>reviewOnline(op);

$('bundled').onclick=()=>{
  const text=$('askInput').value.trim();
  try{Assistant.check(text);}catch(e){warn(e.message);return;}
  stopTalking();
  lastLocal=text;
  $('reply').textContent='Generating on this computer…';
  sendNative('bundled',{text:localTurn?localTurn+' User '+text:text,deep:$('deep').checked});
};
