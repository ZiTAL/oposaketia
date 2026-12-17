import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseZegamaPeon2023} from '../scripts/scrapers/zegama-peon-2023';

const boe='<body>BOE-A-2023-13256 Ayuntamiento de Zegama. Una plaza de Peón/a Polivalente, de la plantilla de personal laboral, mediante el sistema de concurso, en turno libre. El plazo será de veinte días hábiles. Correcciones de 13 de febrero de 2023 y 19 de mayo de 2023.</body>';
const bases='AYUNTAMIENTO DE ZEGAMA Se convoca una (1) plaza de la categoría laboral de peón/a polivalente, por el turno libre';
const hash='3b5c48cac9b64d69da1d1455dc8c1e1cab7fdd868bd1ea39231411113d3a4907';
const now='2026-12-17T00:00:00.000Z';

test('Zegama records only the closed peón call and does not infer requirements or a deadline',()=>{
  const call=parseZegamaPeon2023(boe,bases,hash,now);
  assert.equal(call.organization,'Ayuntamiento de Zegama');
  assert.equal(call.places,1);
  assert.equal(call.group,'Sin clasificar');
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents.length,2);
});

test('Zegama rejects changed bases or a BOE notice lacking the verified open call',()=>{
  assert.throws(()=>parseZegamaPeon2023(boe,bases,'0'.repeat(64),now));
  assert.throws(()=>parseZegamaPeon2023(boe.replace('en turno libre','en promoción interna'),bases,hash,now));
  assert.throws(()=>parseZegamaPeon2023(boe.replace('Una plaza de Peón/a Polivalente','Dos plazas de Peón/a Polivalente'),bases,hash,now));
});
