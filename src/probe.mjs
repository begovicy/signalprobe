import {performance} from 'node:perf_hooks';
export async function probe(url,{timeout=3000,retries=0}={}){
  const target=new URL(url);
  if (!['http:','https:'].includes(target.protocol)||target.username||target.password) throw new TypeError('Only HTTP(S) URLs without credentials are supported');
  if(!Number.isInteger(timeout)||timeout<1||timeout>120000||!Number.isInteger(retries)||retries<0||retries>5) throw new TypeError('Invalid timeout or retry count');
  let result;
  for(let attempt=1;attempt<=retries+1;attempt++){
    const start=performance.now();
    try{
      const r=await fetch(target,{method:'GET',redirect:'manual',signal:AbortSignal.timeout(timeout)});
      const ms=Math.round(performance.now()-start);
      if(r.body) await r.body.cancel();
      result={ok:r.ok,status:r.status,ms,attempt};
    }catch(e){ result={ok:false,status:null,ms:Math.round(performance.now()-start),attempt,error:e.name==='TimeoutError'||e.name==='AbortError'?'timeout':'network'}; }
    if(result.ok) break;
  }
  return result;
}
export async function probeAll(targets, options={}){
  const {concurrency=4,...rest}=options;
  if(!Array.isArray(targets)||targets.length===0||!Number.isInteger(concurrency)||concurrency<1||concurrency>32) throw new TypeError('Invalid targets or concurrency');
  for(const t of targets){ if(typeof t?.name!=='string'||typeof t.url!=='string') throw new TypeError('Each target needs name and URL'); const u=new URL(t.url); if(!['http:','https:'].includes(u.protocol)||u.username||u.password) throw new TypeError('Invalid URL'); }
  const results=new Array(targets.length); let next=0;
  await Promise.all(Array.from({length:Math.min(concurrency,targets.length)},async()=>{for(;;){const i=next++;if(i>=targets.length)return;const t=targets[i];results[i]={name:t.name,...await probe(t.url,rest)};}}));
  return {ok:results.every(r=>r.ok),results};
}
