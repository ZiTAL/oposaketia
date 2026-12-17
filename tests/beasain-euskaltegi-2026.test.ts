import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BASES,BOE,parseBeasainEuskaltegi2026} from '../scripts/scrapers/beasain-euskaltegi-2026';

const now='2026-12-17T01:01:16Z';
const page='BOE-A-2026-25609 Eskabideak aurkezteko epea: 2026/12/09tik 2027/01/08ra';
const bases='AYUNTAMIENTO DE BEASAIN dos (2) plazas fijas de profesor/a de Euskaltegi Grupo de clasificación: A2 Titulación requerida: Título universitario de grado Perfil lingüístico: C2/C2 TEMARIO GENERAL TEMAS ESPECÍFICOS';
const boe='BOE-A-2026-25609 Dos plazas de Profesor/a de Euskaltegi veinte días hábiles';
const basesHash='4f7f20e78352e2c5af4c48801f99221852707e117b2f7f43b9b0e56afb019c39';
const boeHash='d839ee43542c4e4a4fc53f219a6ae31c880b67afad0f650e0d69a2cd30d30b86';

test('Beasain imports only the documented two-post competition and municipal deadline',()=>{
  const call=parseBeasainEuskaltegi2026(page,bases,basesHash,boe,boeHash,now);
  assert.equal(call.places,2);
  assert.equal(call.group,'A2');
  assert.equal(call.deadline,'2027-01-08');
  assert.equal(call.status,'Abierta');
  assert.deepEqual(call.language,{name:'euskera',level:'C2'});
  assert.equal(call.syllabusUrl,BASES);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,BOE]);
});

test('Beasain rejects changed documents and an unverified application window',()=>{
  assert.throws(()=>parseBeasainEuskaltegi2026(page,bases,'0'.repeat(64),boe,boeHash,now));
  assert.throws(()=>parseBeasainEuskaltegi2026(page,bases,basesHash,boe,'0'.repeat(64),now));
  assert.throws(()=>parseBeasainEuskaltegi2026(page.replace('2027/01/08ra','2027/01/09ra'),bases,basesHash,boe,boeHash,now));
});

test('Beasain inventory connects only the verified process',()=>{
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[]}>;
  const entry=entries.find(item=>item.id==='municipality-beasain');
  assert.equal(entry?.status,'connected-partial');
  assert.deepEqual(entry?.sourceIds,['beasain-euskaltegi-2026']);
});
