import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseUrdiainStabilization2022,URDIAIN_BASES} from '../scripts/scrapers/urdiain-stabilization-2022';

const html=`<h2>BOLETÍN Nº 247 - 12 de diciembre de 2022 - EXTRAORDINARIO</h2><p class="a-denominacion">URDIAIN</p>
<p>concurso de méritos. El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra.</p>
<p>ENTIDAD LOCAL CONVOCANTEAYUNTAMIENTO URDIAIN</p>
<table><tr><th>PUESTO DE TRABAJO</th></tr>
<tr><td>Empleado servicios múltiples</td><td>D</td><td>Laboral fijo</td><td>50%</td><td>Ayuntamiento Urdiain</td><td>Graduado Escolar, FPI o equivalente</td><td>Euskera B1</td><td>Carnet conducir B</td></tr>
<tr><td>Empleado biblioteca</td><td>C</td><td>Laboral fijo</td><td>40%</td><td>Biblioteca Urdiain</td><td>Bachillerato, FPII o equivalente</td><td>Euskera C1</td><td></td></tr>
<tr><td>Empleado limpieza</td><td>E</td><td>Laboral fijo</td><td>56%</td><td>Ayuntamiento Urdiain</td><td>Certificado escolaridad o equivalente</td><td>Euskera B1</td><td></td></tr></table>`;

test('Urdiain preserves each post’s distinct education and language requirements',()=>{
  const calls=parseUrdiainStabilization2022(html,'2026-12-01T00:00:00.000Z');
  assert.equal(calls.length,3);
  assert.deepEqual(calls.map(call=>call.group),['D','C','E']);
  assert.deepEqual(calls.map(call=>call.language?.level),['B1','C1','B1']);
  assert.deepEqual(calls.map(call=>call.acceptedQualifications),[['eso','fp-medio'],['bachiller','fp-superior'],[]]);
  assert.equal(calls[0].requirements.includes('Permiso de conducir B.'),true);
  assert.equal(calls[1].requirements.includes('Permiso de conducir B.'),false);
  assert.equal(calls[2].requirements.includes('Permiso de conducir B.'),false);
  for(const call of calls){
    assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
    assert.equal(call.places,1);assert.deepEqual(call.topics,[]);
    assert.equal(call.organization,'Ayuntamiento de Urdiain');
    assert.equal(call.documents[0].url,URDIAIN_BASES);
  }
  assert.throws(()=>parseUrdiainStabilization2022(html.replace('Euskera C1','Euskera B1'),'2026-12-01T00:00:00.000Z'));
  assert.throws(()=>parseUrdiainStabilization2022(html.replace('ENTIDAD LOCAL CONVOCANTEAYUNTAMIENTO URDIAIN','ENTIDAD LOCAL CONVOCANTEAYUNTAMIENTO ZIORDIA'),'2026-12-01T00:00:00.000Z'));
  assert.throws(()=>parseUrdiainStabilization2022(html.replace('15 días naturales','20 días naturales'),'2026-12-01T00:00:00.000Z'));
});
