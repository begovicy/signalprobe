import {probeAll} from './probe.mjs';
import {setTimeout as sleep} from 'node:timers/promises';
import {performance} from 'node:perf_hooks';

function percentile(values,q){
  if(!values.length)return null;
  const sorted=[...values].sort((a,b)=>a-b);
  return sorted[Math.max(0,Math.ceil(q*sorted.length)-1)];
}
function bounded(value,min,max,label){
  if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max)throw new TypeError('Invalid '+label);
}
export function summarizeWindow(samples,{availability=0.99,p95Ms=null}={}){
  bounded(availability,0,1,'availability');
  if(p95Ms!==null)bounded(p95Ms,0,120000,'p95Ms');
  if(!Array.isArray(samples)||samples.length===0||samples.some(s=>typeof s?.ok!=='boolean'||typeof s.ms!=='number'||!Number.isFinite(s.ms)||s.ms<0))throw new TypeError('Invalid samples');
  const success=samples.filter(s=>s.ok);
  const fraction=success.length/samples.length;
  const allowed=Math.floor((1-availability)*samples.length+1e-10);
  const failures=samples.length-success.length;
  const p95=percentile(success.map(s=>s.ms),.95);
  const availabilityPassed=failures<=allowed;
  const latencyPassed=p95Ms===null?null:p95!==null&&p95<=p95Ms;
  let longestFailureRun=0,run=0,failureEpisodes=0,recoveredEpisodes=0,worstFailureEpisode=null;
  const finish=(lastSample,recovered)=>{
    const episode={firstSample:lastSample-run+1,lastSample,count:run,recovered};
    if(!worstFailureEpisode||run>worstFailureEpisode.count)worstFailureEpisode=episode;
  };
  for(let i=0;i<samples.length;i++){
    if(samples[i].ok){if(run){finish(i,true);recoveredEpisodes++;run=0;}}
    else {if(!run)failureEpisodes++;run++;longestFailureRun=Math.max(run,longestFailureRun);}
  }
  if(run)finish(samples.length,false);
  return {samples:samples.length,successes:success.length,failures,availability:fraction,
    successfulLatencyMs:{p50:percentile(success.map(s=>s.ms),.5),p95,p99:percentile(success.map(s=>s.ms),.99)},
    longestFailureRun,failureEpisodes,recoveredEpisodes,trailingFailures:run,worstFailureEpisode,errorBudget:{allowedFailures:allowed,remainingFailures:allowed-failures},
    objectives:{availability,p95Ms,availabilityPassed,latencyPassed},
    passed:availabilityPassed&&(latencyPassed!==false)};
}
export function windowTrend(samples,size,options={}){
  if(!Array.isArray(samples)||samples.length>1000||!Number.isSafeInteger(size)||size<1||size>samples.length)throw new TypeError('Invalid trend size or sample count');
  summarizeWindow(samples,options);
  const results=[];
  for(let i=0;i+size<=samples.length;i++){
    const r=summarizeWindow(samples.slice(i,i+size),options);
    results.push({firstSample:i+1,lastSample:i+size,availability:r.availability,p95Ms:r.successfulLatencyMs.p95,passed:r.passed});
  }
  return results;
}
export async function observe(targets,{rounds=10,intervalMs=1000,availability=.99,p95Ms=null,trendSize=null,...options}={}){
  if(!Number.isInteger(rounds)||rounds<1||rounds>1000)throw new TypeError('Invalid rounds');
  if(!Number.isInteger(intervalMs)||intervalMs<100||intervalMs>60000)throw new TypeError('Invalid interval');
  if(!Array.isArray(targets)||!targets.length||targets.length*rounds>10000)throw new TypeError('Maximum 10000 target-rounds');
  bounded(availability,0,1,'availability');
  if(p95Ms!==null)bounded(p95Ms,0,120000,'p95Ms');
  if(trendSize!==null&&(!Number.isSafeInteger(trendSize)||trendSize<1||trendSize>rounds||targets.length*(rounds-trendSize+1)*trendSize>1000000))throw new TypeError('Invalid trend size or total trend work');
  const names=new Set();
  for(const t of targets){if(typeof t?.name!=='string'||!t.name.trim()||names.has(t.name))throw new TypeError('Target names must be unique');names.add(t.name);}
  const started=new Date().toISOString(),clock=performance.now();
  const histories=targets.map(()=>[]);
  for(let i=0;i<rounds;i++){
    if(i>0){const wait=intervalMs*i-(performance.now()-clock);if(wait>0)await sleep(wait);}
    const offsetMs=Math.round(performance.now()-clock);
    const batch=await probeAll(targets,options);
    batch.results.forEach((r,j)=>histories[j].push({round:i+1,offsetMs,...r}));
  }
  const results=targets.map((t,i)=>({name:t.name,...summarizeWindow(histories[i],{availability,p95Ms}),observations:histories[i],...(trendSize===null?{}:{trend:windowTrend(histories[i],trendSize,{availability,p95Ms})})}));
  return {schema:1,started,finished:new Date().toISOString(),rounds,intervalMs,
    elapsedMs:Math.round(performance.now()-clock),results,ok:results.every(r=>r.passed)};
}
