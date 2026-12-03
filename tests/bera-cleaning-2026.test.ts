import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseBeraCleaning2026} from '../scripts/scrapers/bera-cleaning-2026';

const page=`<div id="LIMPIEZA2">Plazo para presentación de solicitudes: hasta el 16-12-2026. <a href="${BASES}">Convocatoria y bases</a></div>`;
const topics=['Conceptos generales de limpieza','Sistemas de limpieza','Limpieza de edificios administrativos','Limpieza del cuarto de baño','Herramientas y útiles básicos','Productos químicos en la limpieza','Aspectos ecológicos en la limpieza','Prevención de riesgos laborales','Geografía de Bera'];
const bases=`<h2>BOLETÍN Nº 236 - 26 de noviembre de 2026</h2><p class="a-denominacion">BERA</p>
<p>Resolución de Alcaldía número 311, de 6 de noviembre de 2026</p>
<p>dos plazas de personal de limpieza con conocimientos de euskera, al servicio del Ayuntamiento de Bera</p>
<p>carácter de personal laboral fijo del Ayuntamiento de Bera</p><p>retribuciones del nivel E</p>
<p>Certificado de Escolaridad o equivalente</p><p>B2 en capacidades orales y B1 en capacidades escritas</p>
<p>Dicho nivel de conocimiento del idioma también se podrá acreditar mediante la prueba</p>
<p>veinte días naturales contados a partir del siguiente al de la publicación</p>
<p>ANEXO II.–TEMARIO</p>${topics.map((topic,index)=>`<p>${index+1}.–${topic}</p>`).join('')}`;

test('Bera cleaning keeps the verified posts, deadline, language split and nine topics',()=>{
  const call=parseBeraCleaning2026(page,bases,'2026-12-03T14:00:00Z');
  assert.equal(call.status,'Abierta');assert.equal(call.deadline,'2026-12-16');
  assert.equal(call.places,2);assert.equal(call.group,'E');
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.equal(call.language,null);assert.equal(call.topics.length,9);
  assert.equal(call.documents[0].url,BASES);
  assert.equal(parseBeraCleaning2026(page,bases,'2026-12-17T00:00:00Z').status,'Cerrada');
  assert.throws(()=>parseBeraCleaning2026(page.replace(BASES,'https://example.org/bases'),bases,'2026-12-03T14:00:00Z'));
  assert.throws(()=>parseBeraCleaning2026(page,bases.replace('B2 en capacidades orales','B1 en capacidades orales'),'2026-12-03T14:00:00Z'));
  assert.throws(()=>parseBeraCleaning2026(page,bases.replace('Geografía de Bera','Geografía de Navarra'),'2026-12-03T14:00:00Z'));
});
