'use strict';
let link=0,pairKey=null,pairText='';
function control(op,fields={}){
  if(bridge)bridge.postMessage(JSON.stringify({op,id:link,...fields}));
}
function endPairing(){
  link++;pairKey=null;pairText='';
  control('peerStop');
  clear($('key'));clear($('addresses'));
  show('chooseNetwork',false);show('endPair',false);show('beginPair');
  $('pairState').textContent='Disconnected';
}
$('beginPair').onclick=()=>{
  if(!bridge){warn('Open the installed Windows app for live sync.');return;}
  endPairing();control('peerList');
};
$('endPair').onclick=endPairing;
$('startPair').onclick=async()=>{
  if(!session||!$('addresses').value)return;
  const ticket=++link;
  const raw=Replica.rand(16);
  const key=await Replica.importKey(raw);
  if(ticket!==link||!session)return;
  pairKey=key;
  pairText=Replica.hex(raw).match(/.{4}/g).join(' ');
  raw.fill(0);
  show('chooseNetwork',false);show('beginPair',false);show('endPair');
  control('peerStart',{host:$('addresses').value});
};
if(bridge)bridge.addEventListener('message',async event=>{
  const m=event.data;
  if(!session||m.id!==link||!String(m.op).startsWith('peer'))return;
  if(m.op==='peerList'){
    if(!m.addresses.length){warn('Join a trusted private IPv4 network first.');return;}
    for(const address of m.addresses)element('option',$('addresses'),address);
    show('chooseNetwork');return;
  }
  if(m.op==='peerError'){endPairing();warn('Could not open the private address. Check the selected adapter or port.');return;}
  if(m.op==='peerReady'){
    $('key').textContent=pairText;
    $('pairState').textContent='Waiting for phone · '+$('addresses').value;
    return;
  }
  if(m.op!=='peerData'||!pairKey)return;
  const target=session,key=pairKey;
  try{
    const decoded=await Replica.receive(key,m.nonce,m.packet);
    if(link!==m.id||session!==target||busy||steps.length)throw Error();
    const next=Replica.merge(target.db,decoded.payload,Brain);
    if(next!==target.db){
      busy=true;
      try{
        await Vault.save(target,next);
        if(target!==session)return;
        target.db=next;previous=null;render();
      }finally{busy=false;}
    }
    if(link!==m.id||session!==target)return;
    const text=await Replica.respond(key,m.nonce,decoded.request,target.db);
    if(link!==m.id||session!==target)return;
    control('peerReply',{text,token:m.nonce});
    pairText='';clear($('key'));
    $('pairState').textContent='Last encrypted exchange · '+new Date().toLocaleTimeString();
  }catch(_){
    if(link===m.id){
      control('peerReply',{token:m.nonce,text:''});
      $('pairState').textContent='Exchange skipped. Check pairing, open previews or storage.';
    }
  }
});
