import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BASES,BOE,parseAzpeitiaServicesCoordinator2026} from '../scripts/scrapers/azpeitia-services-coordinator-2026';

const now='2026-12-16T21:19:23Z';
const bases=`AYUNTAMIENTO DE AZPEITIA 2026HPLO0003 una plaza de Coordinador/a de Servicios
Subgrupo de clasificación profesional: C1. título de Bachiller, del título de
permisos de conducción de las clases B y C perfil lingüístico C1C1
TEMARIO GENERAL TEMARIO ESPECÍFICO DE COORDINADOR/A DE SERVICIOS Tema 40.`;
const boe='BOE-A-2026-20496 Una plaza de Coordinador/a de Servicios veinte días naturales';
const basesHash='eb92044940992b9b8ac56a61d7dbe05c31df869097c20148298b6c07a321d605';
const boeHash='b1388b2e29c91efe5a86cb30b6fa6f00a4179e302ab60e400264ce4841ac75f3';

test('Azpeitia imports only the closed coordinator process with its official syllabus',()=>{
  const call=parseAzpeitiaServicesCoordinator2026(bases,basesHash,boe,boeHash,now);
  assert.equal(call.places,1);
  assert.equal(call.group,'C1');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.deepEqual(call.language,{name:'euskera',level:'C1'});
  assert.equal(call.syllabusUrl,BASES);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,BOE]);
  assert.match(call.description,/2026HPLO0003/);
});

test('Azpeitia rejects changed documents and unrelated processes',()=>{
  assert.throws(()=>parseAzpeitiaServicesCoordinator2026(bases,'0'.repeat(64),boe,boeHash,now));
  assert.throws(()=>parseAzpeitiaServicesCoordinator2026(bases,basesHash,boe,'0'.repeat(64),now));
  assert.throws(()=>parseAzpeitiaServicesCoordinator2026(bases.replace('2026HPLO0003','2026HPLO0002'),basesHash,boe,boeHash,now));
});

test('Azpeitia inventory connects only the verified process',()=>{
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[]}>;
  const entry=entries.find(item=>item.id==='municipality-azpeitia');
  assert.equal(entry?.status,'connected-partial');
  assert.deepEqual(entry?.sourceIds,['azpeitia-services-coordinator-2026']);
});
