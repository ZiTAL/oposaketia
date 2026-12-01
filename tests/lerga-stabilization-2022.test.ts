import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseLergaStabilization,LERGA_BASES,LERGA_BASES_SHA256} from '../scripts/scrapers/lerga-stabilization-2022';

const page='<body>Ayuntamiento de Lerga<a class="sede-item" href="imagenes/BASES_CONVOCATORIA_ESTABILIZACION.docx">Bases Convocatoria Estabilización</a></body>';
const bases=`Lerga, 9 de diciembre de 2022
ENTIDAD LOCAL CONVOCANTE
AYUNTAMIENTO DE LERGA
a través del procedimiento de concurso de méritos
El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra
Empleado servicios múltiples
D
L
20 %
Administración General
Graduado Escolar, Formación Profesional de primer grado o equivalente.
Técnico contable
B
L
20 %
Administración General
Titulación universitaria de grado medio o equivalente`;
const now='2026-12-01T00:00:00.000Z';

test('Lerga imports two distinct closed posts and rejects changed official evidence',()=>{
  const calls=parseLergaStabilization(page,bases,LERGA_BASES_SHA256,now);
  assert.equal(calls.length,2);
  assert.equal(new Set(calls.map(call=>call.id)).size,2);
  assert.deepEqual(calls.map(call=>call.places),[1,1]);
  assert.deepEqual(calls.map(call=>call.group),['D','B']);
  assert.ok(calls.every(call=>call.status==='Cerrada'&&call.deadline===null&&call.topics.length===0));
  assert.ok(calls.every(call=>call.documents[0].url===LERGA_BASES&&call.documents[0].sha256===LERGA_BASES_SHA256));
  assert.throws(()=>parseLergaStabilization(page,bases,'changed',now));
  assert.throws(()=>parseLergaStabilization(page,bases.replace('20 %','50 %'),LERGA_BASES_SHA256,now));
  assert.throws(()=>parseLergaStabilization(page.replace('BASES_CONVOCATORIA_ESTABILIZACION.docx','different.docx'),bases,LERGA_BASES_SHA256,now));
});
