import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BASES_SHA256,parseBerangoPolice2026} from '../scripts/scrapers/berango-police-2026';

const html=`<body>593. (430 Ertzaintza y 163 Policía Local) 26 de noviembre de 2026 <a href="${BASES}">Bases convocatoria</a></body>`;
const bases='2026/4557 jueves 29 de octubre de 2026 Basauri 1 Clase Policía Municipal. 1 plaza con perfil lingüístico 2 de la administración (euskera), con fecha de preceptividad vencida. Berango 1 La plaza pertenece al Grupo de Administración Especial, Subgrupo de Servicios Especiales, Clase Policía Municipal, integradas en el Grupo de Clasificación Profesional C, Subgrupo C1. Bermeo 1 Permiso de clase B al último día del plazo de presentación de solicitudes. Permiso A con anterioridad al nombramiento como funcionario de carrera. – Berango. – Vitoria-Gasteiz. ANEXO 2 TEMARIO';
const now='2026-12-16T13:25:02Z';

test('Berango records only its one place and the mandatory PL2 from joint bases',()=>{
  const call=parseBerangoPolice2026(html,bases,BASES_SHA256,now);
  assert.equal(call.organization,'Ayuntamiento de Berango');
  assert.equal(call.places,1);assert.equal(call.deadline,'2026-11-26');
  assert.equal(call.status,'Cerrada');assert.match(call.requirements[0],/perfil lingüístico 2 preceptivo/);
  assert.match(call.requirements[0],/permiso A antes del nombramiento/);
  assert.equal(call.syllabusUrl,BASES);
  assert.equal(call.documents[0].sha256,BASES_SHA256);
});

test('Berango rejects changed official evidence or municipality row',()=>{
  assert.throws(()=>parseBerangoPolice2026(html.replace(BASES,'/other.pdf'),bases,BASES_SHA256,now));
  assert.throws(()=>parseBerangoPolice2026(html,bases,'0'.repeat(64),now));
  assert.throws(()=>parseBerangoPolice2026(html,bases.replace('Berango 1','Berango 2'),BASES_SHA256,now));
  assert.throws(()=>parseBerangoPolice2026(html,bases.replace('con fecha de preceptividad vencida','sin fecha de preceptividad vencida'),BASES_SHA256,now));
  assert.throws(()=>parseBerangoPolice2026(html,bases.replace('– Berango. – Vitoria-Gasteiz.',''),BASES_SHA256,now));
});
