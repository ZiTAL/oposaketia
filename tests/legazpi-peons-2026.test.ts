import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BOE,PAGE,parseLegazpiPeons2026} from '../scripts/scrapers/legazpi-peons-2026';

const index=`<a href="${PAGE}">Tres plazas de peón</a>`;
const page=`<h1>3 plazas de peón o peona de cometidos múltiples - Concurso-Oposición (turno libre)</h1><p>Último día para la presentación de las solicitudes: 23/12/2026</p><a href="${BASES}">Bases</a><a href="${BOE}">BOE</a>`;
const bases='AYUNTAMIENTO DE LEGAZPI Bases para la selección de tres plazas de peón o peona de cometidos múltiples mediante concurso-oposición libre';
const boe='Ayuntamiento de Legazpi. Tres plazas de Peón/a de Cometidos Múltiples. El plazo de presentación será de veinte días hábiles.';
const sha='c4cf117e922076cd87714076471a83cd7198b2835a7bdf0fb121fbb154a9bbec';
const now='2026-12-17T00:00:00.000Z';

test('Legazpi emits only the documented three-peon call with the municipal deadline',()=>{
  const call=parseLegazpiPeons2026(index,page,bases,sha,boe,'b'.repeat(64),now);
  assert.equal(call.places,3);
  assert.equal(call.deadline,'2026-12-23');
  assert.equal(call.status,'Abierta');
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents.length,2);
});

test('Legazpi rejects a missing official document or changed bases',()=>{
  assert.throws(()=>parseLegazpiPeons2026(index,page.replace(BASES,'/missing'),bases,sha,boe,'b'.repeat(64),now));
  assert.throws(()=>parseLegazpiPeons2026(index,page,bases,'0'.repeat(64),boe,'b'.repeat(64),now));
  assert.throws(()=>parseLegazpiPeons2026(index,page,bases,sha,boe.replace('Tres plazas','Dos plazas'),'b'.repeat(64),now));
});
