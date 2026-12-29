// Support older system WebViews that already have ES modules and Web Crypto.
if (!Array.prototype.at) Array.prototype.at = function(i) {return this[i < 0 ? this.length+i : i];};
if (!Array.prototype.findLast) Array.prototype.findLast = function(fn) {
  for (let i=this.length-1; i>=0; i--) if (fn(this[i],i,this)) return this[i];
};
if (!Object.hasOwn) Object.hasOwn = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
if (!AbortSignal.timeout) AbortSignal.timeout = ms => {
  const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal;
};
if (!AbortSignal.any) AbortSignal.any = signals => {
  const c = new AbortController();
  for (const signal of signals) {
    if (signal.aborted) c.abort();
    else signal.addEventListener("abort", () => c.abort(), {once:true});
  }
  return c.signal;
};
if (!crypto.randomUUID) crypto.randomUUID = () => {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]&15)|64; b[8] = (b[8]&63)|128;
  return Array.from(b, (n,i) => ([4,6,8,10].includes(i) ? "-" : "") + n.toString(16).padStart(2,"0")).join("");
};
