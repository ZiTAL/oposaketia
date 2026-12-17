import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseElduainStabilization2022} from '../scripts/scrapers/elduain-stabilization-2022';

const boe='<body>BOE-A-2023-12689 Ayuntamiento de Elduain Una plaza de Auxiliar Administrativo Una plaza de Trabajadora Social Una plaza de Oficial de Operario de Servicios veinte días hábiles</body>';
const bases='AYUNTAMIENTO DE ELDUAIN AUXILIAR ADMINISTRATIVO DE SECRETARIA/INTERVENCIÓN OFICIAL OPERARIO DE SERVICIOS TRABAJADORA SOCIAL DIPLOMATURA EN TRABAJO SOCIAL O GRADO EN TRABAJO SOCIAL';
const correction='AYUNTAMIENTO DE ELDUAIN Agrupada con el Ayuntamiento de Berastegi 40 %';
const basesHash='27134fe9aa5484d01ff913ed0fbd1ecf4a3dd194568c5db654308457bf999ed6';
const correctionHash='258210879129d52de2b811728556fbd4397434ecb9dbc9ace0f30e1d95109e71';
const now='2026-12-17T00:00:00Z';

test('Elduain extracts only the three historical stabilization calls with the social-work correction',()=>{
  const calls=parseElduainStabilization2022(boe,bases,basesHash,correction,correctionHash,now);
  assert.deepEqual(calls.map(call=>call.group),['C2','E','A2']);
  assert.deepEqual(calls.map(call=>call.places),[1,1,1]);
  assert.deepEqual(calls.map(call=>call.language?.level),['C1','B2','C1']);
  assert.deepEqual(calls[2].acceptedQualifications,['trabajo-social']);
  assert.ok(calls[2].description.includes('14,28 %'));
  for(const call of calls){assert.equal(call.deadline,null);assert.equal(call.status,'Cerrada');assert.deepEqual(call.topics,[]);assert.equal(call.documents.length,3);}
});

test('Elduain rejects changed documents or missing call evidence',()=>{
  assert.throws(()=>parseElduainStabilization2022(boe,bases,'0'.repeat(64),correction,correctionHash,now));
  assert.throws(()=>parseElduainStabilization2022(boe,bases,basesHash,correction,'0'.repeat(64),now));
  assert.throws(()=>parseElduainStabilization2022(boe.replace('Una plaza de Trabajadora Social',''),bases,basesHash,correction,correctionHash,now));
});
