#!/usr/bin/env node
import {readFileSync} from 'node:fs';
import {probeAll} from '../src/probe.mjs';
import {observe} from '../src/slo.mjs';
const args=process.argv.slice(2);
if(!args.length||args.includes('--help')){
  console.log('Usage: signalprobe targets.json [--timeout 3000] [--retries 0] [--concurrency 4] [--json] [--rounds 10 --interval-ms 1000 --availability 0.99 --p95-ms 250 --trend-size 5]');
  process.exit(args.length?0:2);
}
try{
  const targets=JSON.parse(readFileSync(args[0],'utf8'));
  const opts={};let json=false;
  const flags={'--timeout':'timeout','--retries':'retries','--concurrency':'concurrency','--rounds':'rounds','--interval-ms':'intervalMs','--availability':'availability','--p95-ms':'p95Ms','--trend-size':'trendSize'};
  for(let i=1;i<args.length;i++){
    if(args[i]==='--json')json=true;
    else if(Object.hasOwn(flags,args[i])&&args[i+1]!==undefined&&args[i+1].trim()!=='')opts[flags[args[i]]]=Number(args[++i]);
    else throw new Error('Invalid args');
  }
  const windowMode=['rounds','intervalMs','availability','p95Ms','trendSize'].some(k=>Object.hasOwn(opts,k));
  const result=windowMode?await observe(targets,opts):await probeAll(targets,opts);
  if(json||windowMode)console.log(JSON.stringify(result,null,2));
  else for(const r of result.results)console.log(JSON.stringify(r.name)+' '+(r.ok?'OK':'FAIL')+' '+(r.status??r.error)+' '+r.ms+'ms');
  process.exitCode=result.ok?0:1;
}catch{console.error('signalprobe: invalid config or arguments');process.exitCode=2;}
