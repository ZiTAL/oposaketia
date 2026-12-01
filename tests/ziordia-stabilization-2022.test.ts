import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseZiordiaStabilization2022,ZIORDIA_BASES} from '../scripts/scrapers/ziordia-stabilization-2022';

const html=`<h2>BOLETÍN Nº 247 - 12 de diciembre de 2022 - EXTRAORDINARIO</h2><p class="a-denominacion">ZIORDIA</p>
<p>concurso de méritos. El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra.</p>
<p>ENTIDAD LOCAL CONVOCANTEAYUNTAMIENTO ZIORDIA</p>
<table><tr><th>PUESTO DE TRABAJO</th></tr>
<tr><td>Empleado servicios múltiples</td><td>D</td><td>Laboral fijo</td><td>50%</td><td>Ayuntamiento ziordia</td><td>Graduado Escolar, FPI o equivalente</td><td>EuskeraB1</td><td>Carnetconducir B</td></tr>
<tr><td>Empleado biblioteca</td><td>C</td><td>Laboral fijo</td><td>54,55%</td><td>Biblioteca ziordia</td><td>Bachillerato, FPII o equivalente</td><td>EuskeraC1</td><td></td></tr></table>`;

test('Ziordia preserves each post’s distinct education and language requirements',()=>{
  const calls=parseZiordiaStabilization2022(html,'2026-12-01T00:00:00.000Z');
  assert.equal(calls.length,2);
  assert.deepEqual(calls.map(call=>call.group),['D','C']);
  assert.deepEqual(calls.map(call=>call.language?.level),['B1','C1']);
  assert.deepEqual(calls.map(call=>call.acceptedQualifications),[['eso','fp-medio'],['bachiller','fp-superior']]);
  assert.equal(calls[0].requirements.includes('Permiso de conducir B.'),true);
  assert.equal(calls[1].requirements.includes('Permiso de conducir B.'),false);
  for(const call of calls){
    assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
    assert.equal(call.places,1);assert.deepEqual(call.topics,[]);
    assert.equal(call.organization,'Ayuntamiento de Ziordia');
    assert.equal(call.documents[0].url,ZIORDIA_BASES);
  }
  assert.throws(()=>parseZiordiaStabilization2022(html.replace('EuskeraC1','EuskeraB1'),'2026-12-01T00:00:00.000Z'));
  assert.throws(()=>parseZiordiaStabilization2022(html.replace('ENTIDAD LOCAL CONVOCANTEAYUNTAMIENTO ZIORDIA','ENTIDAD LOCAL CONVOCANTEAYUNTAMIENTO URDIAIN'),'2026-12-01T00:00:00.000Z'));
  assert.throws(()=>parseZiordiaStabilization2022(html.replace('15 días naturales','20 días naturales'),'2026-12-01T00:00:00.000Z'));
});
