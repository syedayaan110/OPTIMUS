'use strict';
const $=id=>document.getElementById(id);
let lastReceipt='',token='',mode='research',planned='',editing=null,busy=false,stopped=false,sequence=0;
const modes={
 research:['Deep Research','Find sources','Ask about a saved note or a source…','Offline by default. Web access requires approval for each query.',400],
 fast:['Fast','Ask OPTIMUS','Ask a quick question…','Short local answer. No tools or web access.',1800],
 standard:['Standard','Ask OPTIMUS','Explain a concept or draft a message…','Local answer with recent conversation context.',1800],
 thinking:['Deep Thinking','Think','Work through a difficult question…','The first answer may take several minutes. Stop at any time.',1800],
 command:['Commands','Review plan','task Revise Python && expense 45 tea && prepare my week','Try list tasks, total expenses, note My revision is on Friday, or undo.',2000]
};
function add(parent,tag,text,cls=''){
 const node=document.createElement(tag);node.textContent=text;node.className=cls;parent.append(node);return node;
}
function show(text,title='Results'){
 $('output').textContent=text;$('title').textContent=title;
}
function invalidate(){
 planned='';$('apply').hidden=true;$('reviewBox').hidden=true;$('steps').replaceChildren();
}
function endSession(message){
 if(!$('desk'))return;
 ++sequence;invalidate();token='';lastReceipt='';endCapture();window.speechSynthesis?.cancel();
 document.body.replaceChildren();const box=add(document.body,'main','');
 add(box,'h1','Workspace locked');add(box,'p',message);
}
for(const key of ['light','compact'])handle(key,()=>{
 const enabled=document.body.classList.toggle(key);
 $(key).setAttribute('aria-pressed',String(enabled));
});

function update(){
 if(!$('desk'))return;
 $('stop').textContent=stopped?'Resume':'■  Stop';$('submit').disabled=busy||stopped;
 $('apply').disabled=busy||stopped;
 for(const b of $('modes').children)b.disabled=busy;
}
function handle(id,action,event='onclick'){
 $(id)[event]=async e=>{e.preventDefault();try{await action(e);}catch(err){if($('output'))show(err.message,'Check this');}};
}
async function api(path,data,stream=false){
 const opts={method:data?'POST':'GET',cache:'no-store',redirect:'error',headers:{Authorization:'Bearer '+token}};
 if(data){opts.body=JSON.stringify(data);opts.headers['Content-Type']='application/json';}
 const r=await fetch('/'+path,opts);
 if(r.status===401&&$('desk')&&!$('desk').hidden){
   endSession('Start the local service again and reload to unlock.');
   throw Error('Session has ended.');
 }
 if(!r.ok)throw Error((await r.json()).detail||'Local request failed.');
 return stream?r:r.json();
}
function choose(key){
 const [title,send,placeholder,hint,max]=modes[key];mode=key;invalidate();
 $('prompt').maxLength=max;$('prompt').placeholder=placeholder;$('prompt').value='';
 $('submit').textContent=send;$('help').textContent=hint;
 $('web').checked=false;$('researchOptions').hidden=key!=='research';
 for(const b of $('modes').children)b.setAttribute('aria-pressed',b.textContent===title);
}
for(const [key,labels] of Object.entries(modes))add($('modes'),'button',labels[0]).onclick=()=>choose(key);
choose('research');
async function machine(){
 const m=await api('machine'),h=m.hardware,box=$('hardware');
 box.replaceChildren();stopped=m.stopped;update();
 for(const line of [m.installed?(m.loaded?'Qwen3-4B · active':'Qwen3-4B · installed'):'Qwen3-4B · setup needed',
  h.cpu,h.available_mib+' MiB available of '+h.ram_mib+' MiB',m.context+' tokens · '+h.threads+' threads',
  m.cuda_requested?'CUDA requested':'CPU inference'])add(box,'div',line);
 if(m.last_generation.first_answer_s)add(box,'div',m.last_generation.first_answer_s+' s to first answer');
}
async function activity(){
 const a=await api('activity'),box=$('events');box.replaceChildren();
 for(const e of a.events.slice(0,6)) add(box,'div',e.time.slice(11,16)+' IST · '+e.route+' · '+e.status);
 if(!a.events.length)add(box,'div','No activity yet.');
}
function clearForm(){editing=null;$('name').readOnly=false;$('store').reset();$('index').textContent='Save encrypted source';}
async function list(){
 const docs=await api('sources'),box=$('sources');box.replaceChildren();
 for(const d of docs){
   const row=add(box,'div','');add(row,'div',d.name+' · v'+d.version);
   add(row,'button','Replace').onclick=()=>{
     clearForm();editing=d;$('name').value=d.name;$('name').readOnly=true;
     $('store').parentElement.open=true;$('index').textContent='Replace version '+d.version;$('body').focus();
   };
   add(row,'button','Remove').onclick=async()=>{
     if(!confirm('Remove '+d.name+' from the current vault? This cannot be undone.'))return;
     try{await api('forget',{version:d.version,digest:d.digest,confirm:true});clearForm();show('Source removed.');await list();}
     catch(e){show(e.message);}
   };
 }
 if(!docs.length)add(box,'div','No documents indexed yet.');
}
function render(result){
 show(result.sources.length?'':'No matching evidence.','Research notes');
 const out=$('output');
 for(const q of result.selection||[])add(out,'p',q.text+' ['+q.id+']');
 for(const warning of result.warnings)add(out,'p',warning);
 result.sources.forEach((item,i)=>{
   const row=add(out,'div','','citation'),label='['+(i+1)+'] '+item.title;
   if(item.url&&/^https:\/\/(doi\.org|en\.wikipedia\.org)\//.test(item.url)){
     const a=add(row,'a',label);a.href=item.url;a.rel='noreferrer noopener';a.target='_blank';
   }else add(row,'strong',label);
   add(row,'div',item.quote);add(row,'small',item.locator);
 });
}
async function run(apply=false){
 if(busy||stopped)return;
 const text=$('prompt').value.trim();if(!text)return;
 if(apply&&(!planned||text!==planned.text))return;
 const plan=planned;
 invalidate();
 const id=++sequence;busy=true;update();show('Working locally…');
 try{
  if(mode==='command'){
   if(apply){lastReceipt=plan.id;$('receipt').hidden=false;}
   const r=apply?await api('approve',{plan_id:plan.id}):await api('command',{text});
   if(id!==sequence)return;
   show(r.result,r.ok?(r.plan_id?'Plan preview':'Result'):'No change');
   if(r.receipt)add($('output'),'p','Receipt · '+r.receipt.status+' · '+r.receipt.time);
   if(r.plan_id&&$('prompt').value.trim()===text){
    planned={text,id:r.plan_id};
    for(const step of r.steps){
     const detail=Object.values(step.args).join(' · ');
     add($('steps'),'li',step.tool+' · '+(step.writes?'private write':'read')+(detail?' · '+detail:''));
    }
    $('reviewBox').hidden=false;$('apply').hidden=false;
   }
  }else if(mode==='research'){
   let online=$('web').checked;$('web').checked=false;
   if(online&&!confirm('Send this query to Wikipedia and Crossref?\n\n'+text)){show('Cancelled. No web request sent.');return;}
   const r=await api('research',{text,online,consent:online?text:'',synthesize:$('select').checked});
   if(id===sequence)render(r);
  }else{
   const r=await api('answer',{text,mode},true);
   const reader=r.body.pipeThrough(new TextDecoderStream()).getReader();
   let part='',answer='',complete=false;
   while(true){
    const {value,done}=await reader.read();if(done)break;
    if(id!==sequence){await reader.cancel();return;}
    part+=value;const lines=part.split('\n');part=lines.pop();
    for(const line of lines){
     if(!line)continue;const data=JSON.parse(line);if(data.error)throw Error(data.error);
     if(data.text){answer+=data.text;show(answer,'OPTIMUS');}if(data.done)complete=true;
    }
   }
   if(!complete)throw Error('Response interrupted.');
  }
 }catch(e){if(id===sequence)show(e.message,'Check this');}
 finally{busy=false;update();if(id===sequence)await Promise.all([activity(),machine()]);}
}
$('prompt').oninput=invalidate;
handle('unlock',async()=>{
 token=$('secret').value.trim();$('secret').value='';
 try{
  const scope=await api('workspace');
  $('space').textContent=scope.name+' · encrypted workspace';
  $('privacy').textContent=(scope.web?'Web requires approval':'Web disabled')+' · '+(scope.capture?'Media by request':'Media disabled');
  $('web').disabled=!scope.web;$('capture').hidden=!scope.capture;
  await machine();await activity();if(!stopped)await list();
 }
 catch(e){token='';$('error').textContent='Unlock failed. Check the service and its current token.';return;}
 $('gate').hidden=true;$('logout').hidden=false;$('desk').hidden=false;$('stop').disabled=false;$('prompt').focus();
},'onsubmit');
handle('request',()=>run(),'onsubmit');handle('apply',()=>run(true));
handle('discard',async()=>{
 const plan=planned;invalidate();if(!plan)return;
 const r=await api('cancel',{plan_id:plan.id});
 show(r.result,'Cancelled');await activity();
});
handle('receipt',async()=>{
 if(!lastReceipt||busy)return;
 const r=await api('receipt',{plan_id:lastReceipt});
 invalidate();show(r.tools.join(' → ')+' · '+r.status+' · '+r.time+'\n'+r.trace,'Last receipt');
});
handle('logout',async()=>{
 if(!confirm('Stop local work and revoke this token for all tabs? Restart the service to unlock.'))return;
 endCapture();window.speechSynthesis?.cancel();++sequence;
 let message='Revocation could not be verified. Close the service in its terminal with Ctrl+C.';
 try{if((await api('revoke',{})).revoked)message='Session revoked. Restart the local service, then reload to unlock.';}
 finally{endSession(message);}
});
handle('refresh',machine);handle('reload',list);handle('print',()=>window.print());
handle('stop',async()=>{
 endCapture();window.speechSynthesis?.cancel();
 const resume=stopped;
 if(resume&&!confirm('Resume local actions?'))return;
 ++sequence;invalidate();const r=await api(resume?'resume':'stop',{});stopped=r.stopped;update();
 show(stopped?'Stopped. The local model has been unloaded.':'Resumed.');
 if(!stopped)await list();await machine();await activity();
});
handle('unload',async()=>{++sequence;await api('unload',{});show('Model unloaded. Chat context cleared.');await machine();});
handle('clear',clearForm);
handle('chosen',async()=>{
 const file=$('chosen').files[0];if(!file)return;
 if(file.size>480000||!/(\.txt|\.md|\.csv)$/i.test(file.name))throw Error('Choose a short text, Markdown or CSV file.');
 const content=await file.text();if(content.length>120000)throw Error('File exceeds 120,000 characters.');
 if(!editing)$('name').value=file.name;$('body').value=content;
},'onchange');
handle('store',async()=>{
 if(editing&&!confirm('Replace this document? The previous text will be removed.'))return;
 await api('sources',{name:$('name').value,body:$('body').value,version:editing?.version||0});clearForm();
 show('Source saved to the encrypted vault.');await list();await activity();
},'onsubmit');
handle('word',async()=>{
 const links=Array.from($('output').querySelectorAll('a'),a=>a.textContent+' '+a.href);
 const report=[$('output').innerText,...links].join('\n\n');
 const response=await api('report.docx',{name:'OPTIMUS · '+$('title').textContent,body:report},true);
 const href=URL.createObjectURL(await response.blob());
 const anchor=document.createElement('a');anchor.href=href;anchor.download='optimus-report.docx';anchor.click();
 setTimeout(()=>URL.revokeObjectURL(href),30000);
});
let media=null,recorder=null,micTimer=null,epoch=0;
function endCapture(){
 if(!$('video'))return;
 epoch++;clearTimeout(micTimer);
 if(recorder?.state==='recording')recorder.stop();
 recorder=null;media?.getTracks().forEach(t=>t.stop());media=null;
 $('video').srcObject=null;$('video').hidden=true;$('frame').hidden=true;
 $('end').disabled=true;$('recording').className='';
 $('recording').textContent='Microphone and camera off';
}
function active(message){$('recording').className='active';$('recording').textContent=message;$('end').disabled=false;}
async function acquire(source){
 endCapture();if(stopped||busy)throw Error('Finish the current request or resume first.');
 const id=epoch;
 const s=source==='screen'?await navigator.mediaDevices.getDisplayMedia({video:true,audio:false}):
    await navigator.mediaDevices.getUserMedia({audio:source==='voice',video:source==='camera'});
 if(id!==epoch||document.hidden){s.getTracks().forEach(t=>t.stop());return false;}
 media=s;for(const t of s.getTracks())t.onended=()=>{if(media===s)endCapture();};
 return true;
}
async function inspectSample(kind,bytes,id){
 if(id!==epoch||stopped)return;
 let raw='';
 for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
 $('recording').textContent='Capture off · recognising locally…';
 try{
  const response=await api('perceive',{kind,payload:btoa(raw)});
  if(id===epoch&&!stopped){$('review').value=response.text;$('recording').textContent='Ready to review. No action taken.';}
 }catch(e){if(id===epoch)$('recording').textContent=e.message;}
}
handle('dictate',async()=>{
 if(!window.MediaRecorder)throw Error('Audio recording unavailable in this browser.');
 if(!await acquire('voice'))return;
 const id=epoch,data=[];
 try{
  const r=new MediaRecorder(media);recorder=r;
  r.ondataavailable=e=>data.push(e.data);
  r.onstop=async()=>{
   if(id!==epoch)return;
   endCapture();const current=epoch;
   try{
    const audio=new OfflineAudioContext(1,16000*12,16000);
    const wav=await audio.decodeAudioData(await new Blob(data).arrayBuffer());
    const samples=wav.getChannelData(0).slice(0,16000*12);
    const pcm=Int16Array.from(samples,x=>Math.max(-1,Math.min(1,x))*32767);
    await inspectSample('voice',new Uint8Array(pcm.buffer),current);
   }catch{$('recording').textContent='Audio unavailable. Try another browser.';}
  };
  r.start();active('● Listening for up to 12 seconds. Stop capture discards the recording.');
  micTimer=setTimeout(()=>{if(r.state==='recording')r.stop();},12000);
 }catch(e){endCapture();throw e;}
});
for(const name of ['screen','camera'])handle(name,async()=>{
 if(!await acquire(name))return;
 active(name==='screen'?'● Screen preview on · choose a frame or stop':'● Camera on · choose a frame or stop');
 $('video').srcObject=media;$('video').hidden=false;$('frame').hidden=false;
 micTimer=setTimeout(endCapture,30000);
});
async function picture(el,width,height){
 if(!width||!height)throw Error('Wait for the preview to appear.');
 const scale=Math.min(1,1720/width,1500/height),canvas=document.createElement('canvas');
 canvas.width=width*scale;canvas.height=height*scale;
 canvas.getContext('2d').drawImage(el,0,0,canvas.width,canvas.height);
 endCapture();const id=epoch;
 const file=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.86));
 if(!file||file.size>1000000)throw Error('Choose a smaller image.');
 await inspectSample('image',new Uint8Array(await file.arrayBuffer()),id);
}
handle('frame',()=>picture($('video'),$('video').videoWidth,$('video').videoHeight));
handle('photo',async()=>{
 const file=$('photo').files[0];if(!file)return;
 if(file.size>8000000||!['image/jpeg','image/png'].includes(file.type))throw Error('Choose a PNG or JPEG under 8 MB.');
 const bitmap=await createImageBitmap(file);try{await picture(bitmap,bitmap.width,bitmap.height);}finally{bitmap.close();}
},'onchange');
handle('end',endCapture);
handle('speak',()=>{
 if(stopped)return;
 const synth=window.speechSynthesis,voice=synth?.getVoices().find(v=>v.localService&&v.lang.startsWith('en'));
 if(!voice)throw Error('No offline English voice is installed in this browser.');
 const message=new SpeechSynthesisUtterance($('output').innerText.slice(0,1000));message.voice=voice;
 synth.cancel();synth.speak(message);
});
handle('use',()=>{
 if(mode==='command')choose('standard');
 $('prompt').value=$('review').value.slice(0,$('prompt').maxLength);invalidate();$('prompt').focus();
});
$('capture').ontoggle=()=>{if(!$('capture').open)endCapture();};
document.addEventListener('visibilitychange',()=>{if(document.hidden){endCapture();window.speechSynthesis?.cancel();}});
window.addEventListener('pagehide',endCapture);
