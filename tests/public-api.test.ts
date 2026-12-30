import {test} from 'node:test';import assert from 'node:assert/strict';
import type {OpenAPI} from 'openapi-types';
import SwaggerParser from '@apidevtools/swagger-parser';
import {catalogueSchema,effectiveStatus} from '../src/lib/catalogue';
import {parseListQuery,selectCalls,InvalidQuery} from '../src/lib/api/query';
import {openapi} from '../src/lib/api/openapi';
import {GET as list} from '../src/app/api/v1/calls/route';
import {GET as detail} from '../src/app/api/v1/calls/[id]/route';
import {GET as sourceList} from '../src/app/api/v1/sources/route';
import {GET as options} from '../src/app/api/v1/options/route';
import {GET as health} from '../src/app/api/v1/health/route';
import {GET as specification} from '../src/app/api/v1/openapi.json/route';
import {OPTIONS} from '../src/lib/api/http';
import {callListSchema,callSummaryListSchema,callDetailSchema,sourceListSchema,sourceSummaryListSchema,optionsSchema} from '../src/lib/api/contracts';
import {sortCalls} from '../src/lib/explorer-sort';
import data from '../data/demo.json';
const calls=catalogueSchema.parse(data);
test('public queries combine multi-select filters, normalize accents, paginate and retain stable ordering',()=>{
 const query=parseListQuery(new URLSearchParams('province=Bizkaia&province=Gipuzkoa&category=Administraci%C3%B3n&limit=1'));
 const expected=calls.filter(c=>['Bizkaia','Gipuzkoa'].includes(c.province??'')&&c.category==='Administración');
 const result=selectCalls(calls,query);assert.equal(result.pagination.total,expected.length);assert.ok(result.calls.length<=1);
 const empty=selectCalls(calls,parseListQuery(new URLSearchParams('page=100000')));assert.deepEqual(empty.calls,[]);
 const nursing=selectCalls(calls,parseListQuery(new URLSearchParams('qualification=enfermeria')));assert.ok(nursing.calls.some(c=>c.id==='enfermeria'));
 const sorted=selectCalls(calls,parseListQuery(new URLSearchParams('limit=200')));assert.deepEqual(sorted.calls.map(c=>c.id),selectCalls(calls.toReversed(),parseListQuery(new URLSearchParams('limit=200'))).calls.map(c=>c.id));
 assert.ok(sorted.calls.every(c=>c.status===effectiveStatus(c)));
});
test('status order matches the explorer so progressive pages never move visible cards',()=>{
 const base={...calls[0],isDemo:false,verifiedAt:'2026-01-01T00:00:00.000Z'};
 const mixed=([['a','Cerrada','2020-01-01'],['b','Abierta','2999-02-01'],['c','Abierta','2999-01-01'],['d','Abierta','2020-01-01'],['e','Próximamente',null],['f','Cerrada',null],['g','Abierta','2999-01-01']] as const).map(([id,status,deadline])=>({...base,id,title:`Título ${id==='g'?'0':id}`,status,deadline}));
 const pages=[1,2,3,4].flatMap(page=>selectCalls(mixed,parseListQuery(new URLSearchParams(`sort=status&limit=2&page=${page}`))).calls);
 assert.deepEqual(pages.map(call=>call.id).slice(0,3),['g','c','b']);
 for(let loaded=2;loaded<=mixed.length;loaded++)assert.deepEqual(sortCalls(pages.slice(0,loaded),'status','es').map(call=>call.id),pages.slice(0,loaded).map(call=>call.id));
});
test('invalid, excessive and ambiguous queries return validation errors',()=>{
 for(const query of ['limit=0','limit=201','limit=1.5','limit=abc','page=-1','page=100001','sort=nope','province=Atlantis','secret=x','page=1&page=2','q='+ 'a'.repeat(201),'status=Abierta,Cerrada','snapshot=bad','view=compact'])assert.throws(()=>parseListQuery(new URLSearchParams(query)),InvalidQuery);
});
test('public routes return documented schemas, CORS, 400/404/503 and no credentials',async()=>{
 const oldDemo=process.env.DEMO_MODE,oldDb=process.env.DATABASE_URL;delete process.env.DATABASE_URL;process.env.DEMO_MODE='true';
 try{
  const response=await list(new Request('http://localhost/api/v1/calls?limit=2'));assert.equal(response.status,200);assert.equal(response.headers.get('Access-Control-Allow-Origin'),'*');assert.equal(response.headers.has('Access-Control-Allow-Credentials'),false);const firstPage=callListSchema.parse(await response.json());
  assert.match(firstPage.pagination.snapshot??'',/^[a-f0-9]{32}$/);
  const nextPage=callListSchema.parse(await(await list(new Request(`http://localhost/api/v1/calls?limit=2&page=2&snapshot=${firstPage.pagination.snapshot}`))).json());
  assert.equal(nextPage.pagination.snapshot,firstPage.pagination.snapshot);
  const summary=callSummaryListSchema.parse(await(await list(new Request('http://localhost/api/v1/calls?limit=2&view=summary'))).json());
  assert.equal(summary.calls.length,2);assert.equal('description' in summary.calls[0],false);
  assert.ok(JSON.stringify(summary.calls).length<JSON.stringify(firstPage.calls).length);
  const expired=await list(new Request(`http://localhost/api/v1/calls?limit=2&page=2&snapshot=${'0'.repeat(32)}`));
  assert.equal(expired.status,409);assert.equal((await expired.json()).error.code,'SNAPSHOT_EXPIRED');
  const invalid=await list(new Request('http://localhost/api/v1/calls?limit=999'));assert.equal(invalid.status,400);assert.equal((await invalid.json()).error.message,'limit must be an integer between 1 and 200');
  const call=calls[0];const item=await detail(new Request('http://localhost'),{params:Promise.resolve({id:call.id})});callDetailSchema.parse(await item.json());
  assert.equal((await detail(new Request('http://localhost'),{params:Promise.resolve({id:'does-not-exist'})})).status,404);
  const publicSources=sourceListSchema.parse(await(await sourceList(new Request('http://localhost/api/v1/sources'))).json()).sources;
  const sourceSummary=sourceSummaryListSchema.parse(await(await sourceList(new Request('http://localhost/api/v1/sources?view=summary'))).json()).sources;
  assert.deepEqual(sourceSummary.map(source=>source.id),publicSources.map(source=>source.id));assert.equal('coverage' in sourceSummary[0],false);
  const selectedSources=sourceListSchema.parse(await(await sourceList(new Request('http://localhost/api/v1/sources?id=bos&id=beaz'))).json()).sources;
  assert.deepEqual(selectedSources.map(source=>source.id).sort(),['beaz','bos']);assert.ok(selectedSources[0].coverage);
  for(const query of ['id=does-not-exist','view=compact','view=full&view=summary'])assert.equal((await sourceList(new Request(`http://localhost/api/v1/sources?${query}`))).status,400);
  assert.equal(publicSources.find(source=>source.id==='navarra')?.refreshMode,'recurring');
  assert.equal(publicSources.find(source=>source.id==='bos')?.refreshMode,'recurring');
  assert.equal(publicSources.find(source=>source.id==='tvcp')?.refreshMode,'recurring');
  assert.equal(publicSources.find(source=>source.id==='beaz')?.refreshMode,'manual');
  optionsSchema.parse(await options().json());assert.equal((await health()).status,200);assert.equal(OPTIONS().status,204);
  assert.equal((await specification().json()).openapi,'3.1.0');
  process.env.DEMO_MODE='false';const unavailable=await list(new Request('http://localhost/api/v1/calls'));assert.equal(unavailable.status,503);assert.equal((await unavailable.json()).error.code,'UNAVAILABLE');
 }finally{if(oldDemo===undefined)delete process.env.DEMO_MODE;else process.env.DEMO_MODE=oldDemo;if(oldDb===undefined)delete process.env.DATABASE_URL;else process.env.DATABASE_URL=oldDb;}
});
test('OpenAPI validates with the Swagger parser and describes every versioned read endpoint',async()=>{
 const doc=await SwaggerParser.validate(structuredClone(openapi) as unknown as OpenAPI.Document);assert.equal(doc.info.version,'1.0.0');
 assert.deepEqual(Object.keys(openapi.paths).sort(),['/calls','/calls/{id}','/sources','/health','/options','/openapi.json'].sort());
});
