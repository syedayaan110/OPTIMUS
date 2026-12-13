'use strict';
const Vault = (() => {
  const slot='optimus.v1', limit=3000000, subtle=crypto.subtle;
  function encode(bytes) {
    let s='';
    for(let n=0;n<bytes.length;n+=8192) s+=String.fromCharCode(...bytes.subarray(n,n+8192));
    return btoa(s);
  }
  function decode(s) { return Uint8Array.from(atob(s),c=>c.charCodeAt(0)); }
  async function derive(password,salt) {
    const secret=await subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);
    return subtle.deriveKey({name:'PBKDF2',salt,hash:'SHA-256',iterations:600000},secret,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  function raw() { return localStorage.getItem(slot); }
  function write(text) {
    if(text.length>limit) throw Error('Notebook full. Back up and remove old entries.');
    localStorage.setItem(slot,text);
  }
  async function save(session,db) {
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const bytes=new TextEncoder().encode(JSON.stringify(Brain.validate(db)));
    const data=await subtle.encrypt({name:'AES-GCM',iv},session.key,bytes);
    write(JSON.stringify({v:1,salt:encode(session.salt),iv:encode(iv),data:encode(new Uint8Array(data))}));
  }
  async function open(password,backup) {
    if(!subtle) throw Error('Web Crypto unavailable. Update your system WebView.');
    if(password.length<12) throw Error('Use at least 12 characters.');
    const existing=raw();
    if(backup!==null && existing!==null) throw Error('Restore requires an empty installation.');
    const text=backup===null?existing:backup;
    if(text===null) {
      const salt=crypto.getRandomValues(new Uint8Array(16));
      const session={salt,key:await derive(password,salt),db:Brain.blank()};
      await save(session,session.db);
      return session;
    }
    let session;
    try {
      if(text.length>limit) throw Error();
      const envelope=JSON.parse(text),salt=decode(envelope.salt),iv=decode(envelope.iv);
      if(envelope.v!==1||salt.length!==16||iv.length!==12) throw Error();
      const key=await derive(password,salt);
      const clear=await subtle.decrypt({name:'AES-GCM',iv},key,decode(envelope.data));
      session={key,salt,db:Brain.validate(JSON.parse(new TextDecoder().decode(clear)))};
    } catch(_) { throw Error('Incorrect passphrase or damaged backup.'); }
    if(backup!==null) write(text);
    return session;
  }
  return {raw,save,open,limit};
})();
