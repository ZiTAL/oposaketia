import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseVillabuenaAdmin2025,BASES,BOE,ADMITTED} from '../scripts/scrapers/villabuena-admin-2025';

const bases=`AYUNTAMIENTO DE VILLABUENA DE ÁLAVA 2025-02564
una (1) plaza de auxiliar administrativo/a
Grupo: C2
Titulación: educación secundaria obligatoria o titulaciones equivalentes
Perfil lingüístico: 2, sin fecha de preceptividad
d) Estar en posesión del permiso de conducir tipo B
TEMA 30 Procesador de textos`;
const boe='<html><body>BOE-A-2025-18403 Una plaza de Auxiliar administrativo/a. El plazo será de veinte días hábiles.</body></html>';
const admitted='AYUNTAMIENTO DE VILLABUENA DE ÁLAVA 2026-00149 Aprobar las relaciones definitivas de personas admitidas y excluidas';
const hash='921d9f4f3e79c7504ff1f607b05a1257f17eb36b43353f2e387b14f36b394d28';

test('Villabuena imports one documented closed C2 post and fails on changed evidence',()=>{
  const call=parseVillabuenaAdmin2025(bases,hash,boe,admitted,'a'.repeat(64),'2026-12-07T12:00:00.000Z');
  assert.equal(call.places,1);
  assert.equal(call.group,'C2');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.deepEqual(call.requirements,['Educación Secundaria Obligatoria o titulación equivalente.','Permiso de conducir tipo B.']);
  assert.equal(call.language,null);
  assert.equal(call.languageStatus,'known');
  assert.equal(call.syllabusUrl,BASES);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,BOE,ADMITTED]);
  assert.throws(()=>parseVillabuenaAdmin2025(bases,'b'.repeat(64),boe,admitted,'a'.repeat(64),'2026-12-07T12:00:00.000Z'));
  assert.throws(()=>parseVillabuenaAdmin2025(bases.replace('permiso de conducir tipo B','permiso de conducir tipo C'),hash,boe,admitted,'a'.repeat(64),'2026-12-07T12:00:00.000Z'));
  assert.throws(()=>parseVillabuenaAdmin2025(bases,hash,boe,admitted.replace('definitivas','provisionales'),'a'.repeat(64),'2026-12-07T12:00:00.000Z'));
});
