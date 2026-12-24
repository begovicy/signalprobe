#!/usr/bin/env node
import {readFileSync} from 'node:fs';
import {probeAll} from '../src/probe.mjs';
const args=process.argv.slice(2);
if(!args.length||args.includes('--help')){console.log('Usage: signalprobe targets.json [--timeout 3000] [--retries 1] [--concurrency 4] [--json]');process.exit(args.length?0:2);}
try{
  const targets=JSON.parse(readFileSync(args[0],'utf8'));
  const opts={};let json=false;
  for(let i=1;i<args.length;i++){
    if(args[i]==='--json')json=true;
    else if(['--timeout','--retries','--concurrency'].includes(args[i])&&args[i+1]!==undefined)opts[args[i].slice(2)]=Number(args[++i]);
    else throw new Error('Invalid args');
  }
  const result=await probeAll(targets,opts);
  if(json)console.log(JSON.stringify(result,null,2));
  else for(const r of result.results)console.log(JSON.stringify(r.name)+' '+(r.ok?'OK':'FAIL')+' '+(r.status??r.error)+' '+r.ms+'ms');
  process.exitCode=result.ok?0:1;
}catch{console.error('signalprobe: invalid config or arguments');process.exitCode=2;}
