import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BASES,BOE,PAGE,parseAstigarragaSocialWorker2026} from '../scripts/scrapers/astigarraga-social-worker-2026';

const now='2026-12-17T19:00:00Z';
const basesHash='eef57e341e1e64c67e5d9c752ea4bca2fe51b77c4326df02c0be15a820f37917';
const boeHash='08f1843ec3cf4088e08ed5681c83d6ca5a4c2b8a618adb37ee09230be1927370';
const html='<body>Haur eta nerabeentzako gizarte langilearen lanpostua betetzeko txanda irekiko lehiaketa-oposizioa. Eskaerak aurkezteko epea 2027ko urtarrilaren 14an amaituko da <a href="/documents/120801/43779090/GAO+2026-12-03.pdf/file">GAO oinarriak</a><a href="/documents/120801/43779090/BOE-A-2026-26197.pdf/file">BOEko iragarkia</a></body>';
const bases='AYUNTAMIENTO DE ASTIGARRAGA GAO-I-2026-07742 N.º de plazas: 1 Grupo de clasificación: A, subgrupo A2 título de grado en trabajo social o equivalente Perfil lingüístico: C1 (PL3), con carácter preceptivo TEMARIO GENERAL TEMARIO ESPECIFICO';
const boe='BOE-A-2026-26197 Una plaza de Trabajador/a social para la infancia y adolescencia veinte días hábiles';

test('Astigarraga imports only the verified Social Work call',()=>{
  const call=parseAstigarragaSocialWorker2026(html,bases,basesHash,boe,boeHash,now);
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.deadline,'2027-01-14');
  assert.equal(call.status,'Abierta');
  assert.equal(call.places,1);
  assert.deepEqual(call.acceptedQualifications,['trabajo-social']);
  assert.deepEqual(call.language,{name:'euskera',level:'C1'});
  assert.equal(call.syllabusUrl,BASES);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,BOE]);
  assert.equal(parseAstigarragaSocialWorker2026(html,bases,basesHash,boe,boeHash,'2027-01-15T00:00:00Z').status,'Cerrada');
});

test('Astigarraga rejects changed documents, links and deadline',()=>{
  assert.throws(()=>parseAstigarragaSocialWorker2026(html,bases,'0'.repeat(64),boe,boeHash,now));
  assert.throws(()=>parseAstigarragaSocialWorker2026(html,bases,basesHash,boe,'0'.repeat(64),now));
  assert.throws(()=>parseAstigarragaSocialWorker2026(html.replace('BOE-A-2026-26197.pdf','other.pdf'),bases,basesHash,boe,boeHash,now));
  assert.throws(()=>parseAstigarragaSocialWorker2026(html.replace('/documents/120801/43779090/BOE-A-2026-26197.pdf','https://other.example/documents/120801/43779090/BOE-A-2026-26197.pdf'),bases,basesHash,boe,boeHash,now));
  assert.throws(()=>parseAstigarragaSocialWorker2026(html.replace('14an','15ean'),bases,basesHash,boe,boeHash,now));
});

test('Astigarraga inventory limits coverage to one call',()=>{
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[]}>;
  const entry=entries.find(item=>item.id==='municipality-astigarraga');
  assert.equal(entry?.status,'connected-partial');
  assert.deepEqual(entry?.sourceIds,['astigarraga-social-worker-2026']);
});
