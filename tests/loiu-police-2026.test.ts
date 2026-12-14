import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseLoiuPolice2026} from '../scripts/scrapers/loiu-police-2026';

const digest='6b7ef7b3492b29fdc98f0e123802a758cbaff21bf598cf06d9c58d18eb92c67a';
const html=`<body>593. (430 Ertzaintza y 163 Policía Local) 26 de noviembre de 2026 <a href="${BASES}">Bases convocatoria</a></body>`;
const bases='2026/4557 jueves 29 de octubre de 2026 Leioa 2 Clase Policía Municipal Loiu 2 Especiales, Clase Policía Municipal, integradas en el Grupo de Clasificación Profesional C, Subgrupo C1. Perfil lingüístico 2 de la administración (euskera), con fecha de preceptividad vencida. Mungia 2';
const now='2026-12-14T00:00:00Z';

test('Loiu records only its two places from the official joint bases',()=>{
  const call=parseLoiuPolice2026(html,bases,digest,now);
  assert.equal(call.organization,'Ayuntamiento de Loiu');
  assert.equal(call.places,2);assert.equal(call.deadline,'2026-11-26');
  assert.equal(call.status,'Cerrada');assert.equal(call.documents[0].sha256,digest);
});

test('Loiu rejects changed official evidence or a different municipality row',()=>{
  assert.throws(()=>parseLoiuPolice2026(html.replace(BASES,'/other.pdf'),bases,digest,now));
  assert.throws(()=>parseLoiuPolice2026(html,bases,'0'.repeat(64),now));
  assert.throws(()=>parseLoiuPolice2026(html,bases.replace('Loiu 2','Loiu 3'),digest,now));
});
