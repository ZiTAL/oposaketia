import assert from 'node:assert/strict';
import {test} from 'node:test';
import {catalogueSchema} from '../src/lib/catalogue';
import {ApiError} from '../src/lib/api/client';
import {loadCataloguePages,loadedCalls,type CatalogueSnapshot} from '../src/lib/catalogue-loading';
import demo from '../data/demo.json';

const calls=catalogueSchema.parse(demo).slice(0,3);
const page=(number:number)=>({calls:[calls[number-1]],pagination:{page:number,limit:200,total:3,pages:3}});

test('catalogue publishes its first page before later requests finish',async()=>{
 const snapshot:CatalogueSnapshot={pages:new Map(),total:null,pageCount:null};
 const progress:number[]=[];
 let releaseSecond!:()=>void;
 const second=new Promise<void>(resolve=>{releaseSecond=resolve;});
 const task=loadCataloguePages(snapshot,async number=>{
  if(number===2)await second;
  return page(number);
 },()=>progress.push(loadedCalls(snapshot).length),new AbortController().signal);
 await new Promise(resolve=>setTimeout(resolve,0));
 assert.deepEqual(progress.slice(0,1),[1]);
 releaseSecond();
 assert.deepEqual(await task,[]);
 assert.equal(loadedCalls(snapshot).length,3);
});

test('failed pages keep the visible calls and a retry fetches only missing pages',async()=>{
 const snapshot:CatalogueSnapshot={pages:new Map(),total:null,pageCount:null};
 const requested:number[]=[];
 let fail=true;
 const fetchPage=async(number:number)=>{
  requested.push(number);
  if(number===2&&fail)throw new ApiError(404,'missing page');
  return page(number);
 };
 const signal=new AbortController().signal;
 assert.deepEqual(await loadCataloguePages(snapshot,fetchPage,()=>{},signal),[2]);
 assert.deepEqual(loadedCalls(snapshot).map(call=>call.id),[calls[0].id,calls[2].id]);
 requested.length=0;fail=false;
 assert.deepEqual(await loadCataloguePages(snapshot,fetchPage,()=>{},signal),[]);
 assert.deepEqual(requested,[2]);
 assert.equal(loadedCalls(snapshot).length,3);
});

test('rate limited pages are retried without losing catalogue progress',async()=>{
 const snapshot:CatalogueSnapshot={pages:new Map(),total:null,pageCount:null};
 let attempts=0;
 const fetchPage=async(number:number)=>{
  if(number===2&&attempts++===0)throw new ApiError(429,'rate limited');
  return page(number);
 };
 assert.deepEqual(await loadCataloguePages(snapshot,fetchPage,()=>{},new AbortController().signal),[]);
 assert.equal(attempts,2);
 assert.equal(loadedCalls(snapshot).length,3);
});

test('expired catalogue snapshot restarts pagination without mixing pages',async()=>{
 const snapshot:CatalogueSnapshot={pages:new Map(),total:null,pageCount:null};
 const requested:string[]=[];
 let stale=true;
 const fetchPage=async(number:number,token?:string)=>{
  requested.push(`${number}:${token??'new'}`);
  if(number===2&&stale){stale=false;throw new ApiError(409,'expired');}
  const currentToken=stale?'a'.repeat(32):'b'.repeat(32);
  return {...page(number),pagination:{...page(number).pagination,snapshot:currentToken}};
 };
 assert.deepEqual(await loadCataloguePages(snapshot,fetchPage,()=>{},new AbortController().signal),[]);
 assert.equal(snapshot.token,'b'.repeat(32));
 assert.deepEqual(loadedCalls(snapshot).map(call=>call.id),calls.map(call=>call.id));
 assert.deepEqual(requested,['1:new',`2:${'a'.repeat(32)}`,`3:${'a'.repeat(32)}`,'1:new',`2:${'b'.repeat(32)}`,`3:${'b'.repeat(32)}`]);
});
