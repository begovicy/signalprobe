import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {probe,probeAll} from '../src/probe.mjs';
async function withServer(fn){let count=0;const server=createServer((req,res)=>{if(req.url==='/slow'){setTimeout(()=>res.end('late'),200);return;}if(req.url==='/retry'&&count++===0){res.writeHead(503);res.end();return;}res.writeHead(req.url==='/bad'?503:200);res.end('ok');});await new Promise(r=>server.listen(0,'127.0.0.1',r));try{await fn('http://127.0.0.1:'+server.address().port);}finally{server.closeAllConnections();await new Promise(r=>server.close(r));}}
test('HTTP success and failure',()=>withServer(async base=>{assert.equal((await probe(base)).ok,true);assert.equal((await probe(base+'/bad')).status,503);}));
test('bounded timeout',()=>withServer(async base=>{assert.equal((await probe(base+'/slow',{timeout:20})).error,'timeout');}));
test('retry recovery',()=>withServer(async base=>{const r=await probe(base+'/retry',{retries:1});assert.equal(r.ok,true);assert.equal(r.attempt,2);}));
test('preserves result order',()=>withServer(async base=>{const r=await probeAll([{name:'one',url:base},{name:'two',url:base+'/bad'}],{concurrency:2});assert.deepEqual(r.results.map(x=>x.name),['one','two']);assert.equal(r.ok,false);}));
test('rejects invalid URL or concurrency',async()=>{await assert.rejects(probe('file:///tmp/test'));await assert.rejects(probeAll([],{concurrency:0}));});
