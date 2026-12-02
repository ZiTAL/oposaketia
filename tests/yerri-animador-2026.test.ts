import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseYerriAnimador2026,YERRI_BASES} from '../scripts/scrapers/yerri-animador-2026';

const topics=Array.from({length:16},(_,i)=>`<p>Tema ${i+1}.–Materia publicada.</p>`).join('');
const html=`<h2>BOLETÍN Nº 128 - 2 de julio de 2026</h2><p class="a-denominacion">VALLE DE YERRI</p>
<p>una plaza del puesto de trabajo de animador/a socio-cultural, de régimen funcionario y nivel C, al servicio del Ayuntamiento del Valle de Yerri / Deierri</p>
<p>La plaza vacante se distribuirá en el turno libre</p>
<p>título de Bachiller Superior, formación profesional de segundo grado, o título declarado equivalente</p>
<p>permiso de conducir vehículos de la clase B</p>
<p>veinte días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra</p>
<p>Euskera, hasta un máximo de 2,1 puntos</p><p>ANEXO II.–TEMARIO</p>${topics}
<p>Código del anuncio: L2608936</p>`;

test('imports the municipal call, requirements, and sixteen published topics',()=>{
  const call=parseYerriAnimador2026(html,'2026-12-02T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento del Valle de Yerri / Deierri');
  assert.equal(call.places,1);assert.equal(call.group,'C');
  assert.deepEqual(call.acceptedQualifications,['bachiller','fp-superior']);
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
  assert.equal(call.language,null);
  assert.equal(call.topics.length,16);
  assert.equal(call.documents[0].url,YERRI_BASES);
  assert.throws(()=>parseYerriAnimador2026(html.replace('VALLE DE YERRI','MONTEJURRA'),'2026-12-02T00:00:00Z'));
  assert.throws(()=>parseYerriAnimador2026(html.replace('permiso de conducir vehículos de la clase B','permiso de conducir vehículos de la clase C'),'2026-12-02T00:00:00Z'));
  assert.throws(()=>parseYerriAnimador2026(html.replace('Tema 16.','Tema 17.'),'2026-12-02T00:00:00Z'));
});
