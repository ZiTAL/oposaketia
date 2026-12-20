import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseArangurenStabilization2022} from '../scripts/scrapers/aranguren-stabilization-2022';

const education='Licenciatura o Grado de Bellas Artes, Filosofía, Historia, Historia del Arte, Humanidades, Historia y Ciencias de la Música, Teoría de la Literatura y Literatura Comparada, Comunicación Audiovisual, Derecho, Economía, Pedagogía, Periodismo, Psicología y Relaciones Públicas y Sociología.';
const row=(values:string[])=>`<tr>${values.map(value=>`<td>${value}</td>`).join('')}</tr>`;
const html=`<h2>BOLETÍN Nº 247 - 12 de diciembre de 2022 - EXTRAORDINARIO</h2><p class="a-denominacion">ARANGUREN</p>
<p>Convocatoria de concurso-oposición. El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra.</p>
<table>
${row(['3.1','Coordinador/a cultural','B','Laboral Fijo','Completa','Servicios deportivos culturales',education,'C1Euskera'])}
${row(['6.2','Oficial servicios múltiples','C','Laboral Fijo','Completa','Servicios múltiples y limpieza viaria','Bachillerato, formación profesional de Segundo Grado o equivalente',''])}
${row(['6.3','Oficial servicios múltiples','C','Laboral Fijo','Completa','Servicios múltiples y limpieza viaria','Bachillerato, formación profesional de Segundo Grado o equivalente',''])}
${row(['8.6','Empleado/a limpieza','E','Laboral Fijo','Completa','Limpieza edificios municipales','Certificado de escolaridad o equivalente',''])}
</table>`;
const now='2026-12-20T00:00:00.000Z';

test('Aranguren keeps the four historical posts and merit language distinct',()=>{
  const calls=parseArangurenStabilization2022(html,now);
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.group]),[
    ['Coordinador/a cultural',1,'B'],['Oficial de servicios múltiples',2,'C'],['Empleado/a de limpieza',1,'E'],
  ]);
  for(const call of calls){
    assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
    assert.equal(call.organization,'Ayuntamiento del Valle de Aranguren');
    assert.equal(call.sourceUrl,BASES);assert.equal(call.syllabusUrl,BASES);
    assert.equal(call.language,null);assert.equal(call.languageStatus,'known');
    assert.equal(call.documents[0].url,BASES);
  }
  assert.match(calls[0].description,/C1 figura como mérito/);
  assert.deepEqual(calls[1].acceptedQualifications,['bachiller','fp-superior']);
  assert.deepEqual(calls[2].acceptedQualifications,[]);
});

test('Aranguren rejects changed posts or application period',()=>{
  assert.throws(()=>parseArangurenStabilization2022(html.replace('6.3','6.4'),now));
  assert.throws(()=>parseArangurenStabilization2022(html.replace('C1Euskera','B2Euskera'),now));
  assert.throws(()=>parseArangurenStabilization2022(html.replace('15 días naturales','20 días naturales'),now));
});
