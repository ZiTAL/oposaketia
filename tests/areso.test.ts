import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ARESO_CALL,parseAresoPage,parseAresoBases} from '../scripts/scrapers/areso';

const pdf='https://areso.eus/wp-content/uploads/2023/03/Bases-convocatoria-Secretaría-intervención.pdf';

test('Areso accepts only the linked municipal bases',()=>{
  const html=(url:string)=>`<h1>Idazkari-kontuhartzaile lanpostua</h1><p>Aresoko Udalak idazkari-kontuhartzaile lanpostua betetzeko deialdia egin du.</p><a href="${url}">OINARRIAK</a>`;
  assert.equal(parseAresoPage(html(pdf)),pdf);
  assert.throws(()=>parseAresoPage(html('https://example.com/bases.pdf')));
  assert.throws(()=>parseAresoPage(html(pdf).replace('Aresoko Udalak','Beste erakunde batek')));
});

test('Areso preserves the closed application deadline and qualification alternatives',()=>{
  const body='PUESTO DE TRABAJO SECRETARIO-A/INTERVENTOR-A, AYUNTAMIENTO DE ARESO. Grado o Licenciatura en Derecho, o de Grado o Licenciatura en Ciencias Políticas y de la Administración, o Licenciatura en Sociología, o Licenciatura en Ciencias Políticas y Sociología o equivalente. Conocimiento de euskera, acreditado a través de la presentación del título C1 (EGA o equivalente). Instancias entre los días 17 de marzo y las 14 horas del 24 de marzo de 2023. Desarrollo y valoración del proceso de selección: concurso-oposición.';
  const call=parseAresoBases(body,pdf,'a'.repeat(64),'2026-11-29T05:19:27Z');
  assert.equal(call.sourceUrl,ARESO_CALL);assert.equal(call.deadline,'2023-03-24');
  assert.equal(call.status,'Cerrada');assert.equal(call.places,null);
  assert.equal(call.language?.level,'C1');assert.deepEqual(call.topics,[]);
  assert.match(call.educationText,/Soziologiako/);
  assert.throws(()=>parseAresoBases(body.replace('título C1','título B2'),pdf,'a'.repeat(64),'2026-11-29T05:19:27Z'));
});
