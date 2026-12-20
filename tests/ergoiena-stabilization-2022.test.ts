import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseErgoienaStabilization2022} from '../scripts/scrapers/ergoiena-stabilization-2022';

const now='2026-12-20T00:00:00Z';
const article=`<h2>BOLETÍN Nº 225 - 14 de noviembre de 2022 - EXTRAORDINARIO</h2>
<p class="a-denominacion">ERGOIENA</p>
<p class="a-titulo">Convocatoria para la provisión, mediante concurso de méritos, de vacantes de puestos correspondientes al proceso extraordinario de estabilización</p>
<p>El plazo de presentación de solicitudes será en 2024, y se señalará en la ficha web de la convocatoria del portal de la entidad local, y será de 15 días naturales contados a partir del día siguiente al de su publicación en la ficha web del Ayuntamiento de Ergoiena.</p>
<table><tr><th>ENTIDAD LOCAL CONVOCANTE</th><td>AYUNTAMIENTO DE ERGOIENA</td></tr>
<tr><td>4</td><td>EMPLEADO DE SERVICIOS MÚLTIPLES</td><td>E</td><td>LF</td><td>100%</td><td>EGB / ESO / FORMACIÓN PROFESIONAL 1.º GRADO</td><td>EUSKERA B2</td><td>NO</td></tr></table>`;

test('Ergoiena 2022 exports only the verified historical merit call',()=>{
  const [call]=parseErgoienaStabilization2022(article,now);
  assert.equal(call.organization,'Ayuntamiento de Ergoiena');
  assert.equal(call.group,'E');
  assert.equal(call.places,1);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.language?.level,'B2');
  assert.equal(call.documents[0].kind,'bases');
});

test('Ergoiena 2022 rejects changes to the issuer, post or application rule',()=>{
  assert.throws(()=>parseErgoienaStabilization2022(article.replace('>ERGOIENA<','>OTRA ENTIDAD<'),now));
  assert.throws(()=>parseErgoienaStabilization2022(article.replace('>EUSKERA B2<','>EUSKERA C1<'),now));
  assert.throws(()=>parseErgoienaStabilization2022(article.replace('15 días naturales','20 días naturales'),now));
});
