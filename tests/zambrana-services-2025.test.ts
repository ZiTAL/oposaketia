import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseZambranaServices2025} from '../scripts/scrapers/zambrana-services-2025';

const bases=`2025-02120 AYUNTAMIENTO DE ZAMBRANA
una plaza de personal laboral fijo de oficial/a de servicios múltiples
subgrupo C2. Graduado en Educación Secundaria Obligatoria o equivalente
Perfil Lingüístico: PL1 (B1) Sin fecha de preceptividad
Requisitos específicos: Permiso de conducir “B”
se conformará una bolsa de empleo
Tema 23. Conceptos generales de ortografía`;
const boe='<p>BOE-A-2025-17967 Una plaza de Oficial de Servicios Múltiples; veinte días hábiles</p>';
const sha='3fdeb43acf09e4a59b49ff6ad56c62b5d06d7b83d5b8c633bd62a67f701016dc';

test('Zambrana call keeps the verified historical scope and non-mandatory PL1',()=>{
  const call=parseZambranaServices2025(bases,sha,boe,'2026-12-07T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Zambrana');
  assert.equal(call.places,1);
  assert.equal(call.group,'C2');
  assert.equal(call.deadline,'2025-10-08');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.language,null);
  assert.equal(call.syllabusUrl,BASES);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents.length,2);
});

test('Zambrana call rejects a changed or unrelated official document',()=>{
  assert.throws(()=>parseZambranaServices2025(bases,'0'.repeat(64),boe,'2026-12-07T00:00:00Z'));
  assert.throws(()=>parseZambranaServices2025(bases.replace('AYUNTAMIENTO DE ZAMBRANA','OTRO'),sha,boe,'2026-12-07T00:00:00Z'));
  assert.throws(()=>parseZambranaServices2025(bases,sha,boe.replace('BOE-A-2025-17967','OTRO'),'2026-12-07T00:00:00Z'));
});
