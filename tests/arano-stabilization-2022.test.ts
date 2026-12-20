import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ARANO_BASES,parseAranoStabilization2022} from '../scripts/scrapers/arano-stabilization-2022';

const fixture=`<h2>BOLETÍN Nº 247 - 12 de diciembre de 2022 - EXTRAORDINARIO</h2>
<p class="a-denominacion">ARANO</p>
<p>Convocatoria mediante concurso de méritos.</p>
<p>El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra.</p>
<p>Nacionalidad española requerida (indicar el número de la/s plaza/s): una.</p>
<p>No haber sido condenado/a por sentencia firme por algún delito contra la libertad e indemnidad sexual, así como por trata de seres humanos.</p>
<table><tr><td>ENTIDAD LOCAL CONVOCANTE</td><td>AYUNTAMIENTO DE ARANO</td></tr></table>
<table><tr><td></td><td>Auxiliar administrativo</td><td>D</td><td>Laboral</td><td>41%</td><td>Título de Graduado en ESO, Graduado Escolar, Formación Profesional de primer grado o equivalente</td><td>Euskera C1-EGA</td><td></td><td></td></tr></table>`;

test('Arano BON notice yields only its historical administrative assistant call',()=>{
  const [call,...others]=parseAranoStabilization2022(fixture,'2026-12-20T00:00:00Z');
  assert.equal(others.length,0);
  assert.equal(call.organization,'Ayuntamiento de Arano');
  assert.equal(call.places,1);
  assert.equal(call.group,'D');
  assert.deepEqual(call.acceptedQualifications,['eso','fp-medio']);
  assert.deepEqual(call.language,{name:'euskera',level:'C1'});
  assert.ok(call.requirements.some(requirement=>requirement.includes('Nacionalidad española')));
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].url,ARANO_BASES);
});

test('Arano scraper rejects another employer or changed post conditions',()=>{
  assert.throws(()=>parseAranoStabilization2022(fixture.replace('AYUNTAMIENTO DE ARANO','AYUNTAMIENTO DE OTRO'),'2026-12-20T00:00:00Z'));
  assert.throws(()=>parseAranoStabilization2022(fixture.replace('Euskera C1-EGA','Euskera B1'),'2026-12-20T00:00:00Z'));
});
