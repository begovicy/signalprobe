import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {summarizeWindow,observe} from '../src/slo.mjs';
const ok=ms=>({ok:true,ms});
const fail=ms=>({ok:false,ms});
test('error budget at boundary',()=>{
  const r=summarizeWindow([ok(10),ok(20),ok(30),fail(500)],{availability:.75,p95Ms:30});
  assert.equal(r.passed,true);assert.equal(r.errorBudget.allowedFailures,1);assert.equal(r.errorBudget.remainingFailures,0);assert.equal(r.successfulLatencyMs.p95,30);
});
test('failed requests do not enter successful latency',()=>{
  const r=summarizeWindow([ok(2),fail(1000),fail(2000)],{availability:.9,p95Ms:10});
  assert.equal(r.successfulLatencyMs.p95,2);assert.equal(r.longestFailureRun,2);assert.equal(r.passed,false);
});
test('no successful observations cannot satisfy latency objective',()=>{
  const r=summarizeWindow([fail(10)],{availability:0,p95Ms:10});
  assert.equal(r.successfulLatencyMs.p95,null);assert.equal(r.passed,false);
});
test('p95 nearest rank and regression',()=>{
  const r=summarizeWindow(Array.from({length:20},(_,i)=>ok(i+1)),{availability:1,p95Ms:18});
  assert.equal(r.successfulLatencyMs.p95,19);assert.equal(r.passed,false);
});
test('availability precision',()=>{
  assert.equal(summarizeWindow([...Array.from({length:99},()=>ok(1)),fail(1)]).passed,true);
});
test('invalid objective and sample',()=>{
  for(const v of [NaN,-1,1.1])assert.throws(()=>summarizeWindow([ok(1)],{availability:v}));
  assert.throws(()=>summarizeWindow([]));assert.throws(()=>summarizeWindow([ok(Infinity)]));
});
test('bounded observations on local server',async()=>{
  let count=0;
  const server=createServer((req,res)=>{res.writeHead(++count===2?503:200);res.end();});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  try{
    const r=await observe([{name:'service',url:'http://127.0.0.1:'+server.address().port}],{rounds:3,intervalMs:100,availability:2/3});
    assert.equal(count,3);assert.equal(r.ok,true);
    assert.deepEqual(r.results[0].observations.map(v=>v.status),[200,503,200]);
    assert.equal(r.results[0].failures,1);
  }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
test('invalid observation bounds rejected before network',async()=>{
  await assert.rejects(observe([{name:'x',url:'http://127.0.0.1:1'}],{rounds:1001}));
  await assert.rejects(observe([{name:'x',url:'http://127.0.0.1:1'},{name:'x',url:'http://127.0.0.1:1'}],{rounds:1}));
});


test('failure episodes report recovery without inventing observations',()=>{
 const samples=[true,false,false,true,false,false,false].map((ok,i)=>({ok,ms:10+i}));
 const r=summarizeWindow(samples,{availability:.5});
 assert.equal(r.failureEpisodes,2);
 assert.equal(r.recoveredEpisodes,1);
 assert.equal(r.trailingFailures,3);
 assert.equal(r.longestFailureRun,3);
 assert.deepEqual(r.worstFailureEpisode,{firstSample:5,lastSample:7,count:3,recovered:false});
 const clean=summarizeWindow([{ok:true,ms:2}]);
 assert.equal(clean.failureEpisodes,0);assert.equal(clean.worstFailureEpisode,null);
});
