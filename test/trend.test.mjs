import test from 'node:test';
import assert from 'node:assert/strict';
import {windowTrend} from '../src/slo.mjs';
test('rolling windows retain observed failure and latency information',()=>{
 const samples=[{ok:true,ms:10},{ok:false,ms:20},{ok:true,ms:30},{ok:true,ms:40}];
 const r=windowTrend(samples,2,{availability:.75,p95Ms:35});
 assert.deepEqual(r.map(x=>[x.firstSample,x.lastSample,x.availability,x.p95Ms,x.passed]),[[1,2,.5,10,false],[2,3,.5,30,false],[3,4,1,40,false]]);
});
test('bounded full windows, no partial or invented observations',()=>{
 assert.throws(()=>windowTrend([{ok:true,ms:1}],2));
 assert.throws(()=>windowTrend([{ok:true,ms:1}],0));
 assert.throws(()=>windowTrend([{ok:true,ms:NaN}],1));
 assert.throws(()=>windowTrend(Array.from({length:1001},()=>({ok:true,ms:1})),1));
 const r=windowTrend([{ok:false,ms:9}],1);
 assert.equal(r[0].p95Ms,null);
});
