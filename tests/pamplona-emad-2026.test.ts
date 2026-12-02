import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PAMPLONA_EMAD_BON,parsePamplonaEmad2026} from '../scripts/scrapers/pamplona-emad-2026';

const topics=Array.from({length:53},(_,index)=>`<p>Tema ${index+1}.–Tema oficial ${index+1}.</p>`).join('');
const bon=`<h2>BOLETÍN Nº 236 - 26 de noviembre de 2026</h2>
<p class="a-denominacion">PAMPLONA</p>
<p>provisión, mediante concurso-oposición, de una plaza de responsable del EMAD, de régimen funcionarial y nivel A, al servicio del Ayuntamiento de Pamplona</p>
<p>título grado universitario, ingeniería, arquitectura o título declarado equivalente</p>
<p>veinte días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra</p>
<p>ANEXO I.–TEMARIO</p>${topics}`;
const municipal='<p>responsable equipo municipal atención domicilio (EMAD)</p><p>27/11/2026 - 16/12/2026</p><p>16/12/2026 - 12:00</p>';

test('imports the verified Pamplona EMAD call with its municipal deadline and 53 BON topics',()=>{
  const call=parsePamplonaEmad2026(bon,municipal,'2026-12-02T00:00:00Z');
  assert.equal(call.status,'Abierta');
  assert.equal(call.deadline,'2026-12-16');
  assert.equal(call.places,1);
  assert.equal(call.topics.length,53);
  assert.equal(call.documents[0].url,PAMPLONA_EMAD_BON);
  assert.equal(parsePamplonaEmad2026(bon,municipal,'2026-12-17T00:00:00Z').status,'Cerrada');
  assert.throws(()=>parsePamplonaEmad2026(bon.replace('PAMPLONA','TUDELA'),municipal,'2026-12-02T00:00:00Z'));
  assert.throws(()=>parsePamplonaEmad2026(bon.replace('Tema 53.','Tema 54.'),municipal,'2026-12-02T00:00:00Z'));
  assert.throws(()=>parsePamplonaEmad2026(bon,municipal.replace('16/12/2026','17/12/2026'),'2026-12-02T00:00:00Z'));
});
