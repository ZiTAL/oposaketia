import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BASES_SHA256,parseMungiaPolice2026} from '../scripts/scrapers/mungia-police-2026';

const html=`<body>593. (430 Ertzaintza y 163 Policía Local) 26 de noviembre de 2026 <a href="${BASES}">Bases convocatoria</a></body>`;
const bases='2026/4557 jueves 29 de octubre de 2026 Loiu 2 Perfil lingüístico 2, con fecha de preceptividad vencida. Mungia 2 Especiales, Clase Policía Municipal, integradas en el Grupo de Clasificación Profesional C, Subgrupo C1. Perfil lingüístico 2 de la administración (euskera), sin fecha de preceptividad vencida. Muskiz 1 ANEXO 2 TEMARIO';
const now='2026-12-16T00:00:00Z';

test('Mungia records only its two places and the non-mandatory PL2 from joint bases',()=>{
  const call=parseMungiaPolice2026(html,bases,BASES_SHA256,now);
  assert.equal(call.organization,'Ayuntamiento de Mungia');
  assert.equal(call.places,2);assert.equal(call.deadline,'2026-11-26');
  assert.equal(call.status,'Cerrada');assert.match(call.requirements[0],/sin fecha de preceptividad vencida/);
  assert.equal(call.syllabusUrl,BASES);
});

test('Mungia rejects changed official evidence or municipality row',()=>{
  assert.throws(()=>parseMungiaPolice2026(html.replace(BASES,'/other.pdf'),bases,BASES_SHA256,now));
  assert.throws(()=>parseMungiaPolice2026(html,bases,'0'.repeat(64),now));
  assert.throws(()=>parseMungiaPolice2026(html,bases.replace('Mungia 2','Mungia 3'),BASES_SHA256,now));
  assert.throws(()=>parseMungiaPolice2026(html,bases.replace('sin fecha de preceptividad vencida','con fecha de preceptividad vencida'),BASES_SHA256,now));
});
