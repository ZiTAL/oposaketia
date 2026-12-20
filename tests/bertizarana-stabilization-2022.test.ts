import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseBertizaranaStabilization2022} from '../scripts/scrapers/bertizarana-stabilization-2022';

const now='2026-12-20T00:00:00Z';
const rows=[
  ['ENCARGADO/A SERVICIOS MÚLTIPLES','E','F','23,83%','Limpieza','Certificado de escolaridad o equivalente','No','Euskera Máximo 10 puntos','Méritos',''],
  ['ENCARGADO/A SERVICIOS MÚLTIPLES','D','F','100%','Servicios Múltiples','Graduado escolar, E.S.O., formación profesional de primer grado o equivalente','Euskera B2 oral y B1 escrito','NO','Méritos','Permiso de conducir clase B'],
];
const article=(posts=rows)=>`<h2>BOLETÍN Nº 247 - 12 de diciembre de 2022 - EXTRAORDINARIO</h2>
<p class="a-denominacion">BERTIZARANA</p>
<p class="a-titulo">Resolución 01-12/2022 de 1 de diciembre de la alcaldía del Ayuntamiento de Bertizarana</p>
<p class="foral-normal">El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra.</p>
<table><tr><th>ENTIDAD LOCAL CONVOCANTE</th><td>AYUNTAMIENTO DE BERTIZARANA</td></tr>
${posts.map(row=>`<tr>${row.map(cell=>`<td>${cell}</td>`).join('')}</tr>`).join('')}</table>`;

test('Bertizarana 2022 records the two distinct historical posts',()=>{
  const calls=parseBertizaranaStabilization2022(article(),now);
  assert.equal(calls.length,2);
  assert.deepEqual(calls.map(call=>call.group),['E','D']);
  assert.deepEqual(calls.map(call=>call.status),['Cerrada','Cerrada']);
  assert.deepEqual(calls.map(call=>call.deadline),[null,null]);
  assert.deepEqual(calls.map(call=>call.places),[1,1]);
  assert.deepEqual(calls.map(call=>call.topics),[[],[]]);
  assert.deepEqual(calls[1].acceptedQualifications,['eso','fp-medio']);
  assert.ok(calls[1].requirements.includes('Permiso de conducir clase B'));
  assert.equal(calls[0].documents[0].kind,'bases');
  assert.notEqual(calls[0].id,calls[1].id);
});

test('Bertizarana 2022 rejects a changed issuer or annex post',()=>{
  assert.throws(()=>parseBertizaranaStabilization2022(article().replace('>BERTIZARANA<','>OTRA ENTIDAD<'),now));
  assert.throws(()=>parseBertizaranaStabilization2022(article().replace('Permiso de conducir clase B','Permiso de conducir clase C'),now));
  assert.throws(()=>parseBertizaranaStabilization2022(article(rows.slice(0,1)),now));
});
