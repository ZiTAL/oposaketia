import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseUrdazubiStabilization2022,BASES} from '../scripts/scrapers/urdazubi-stabilization-2022';

const topics=[
  'Municipio de Urdazubi/Urdax: Situación geográfica, lugares, barrios, parajes, regatas, caseríos.',
  'Aptitud verbal, ortográfica y numérica. Informática básica, herramientas de Office.',
  'Conocimiento de las infraestructuras de Urdazubi/Urdax.',
  'Mantenimiento de edificios.',
  'Circuitos de alumbrado básico.',
  'Mantenimiento de instalaciones de fontanería y calefacción.',
  'Instalaciones de agua.',
  'Operaciones básicas de carpintería.',
  'Albañilería.',
  'Conocimiento, manejo y mantenimiento de productos y herramientas de jardinería.',
];
const html=`<h2>BOLETÍN Nº 247 - 12 de diciembre de 2022 - EXTRAORDINARIO</h2>
<p class="a-denominacion">URDAZUBI / URDAX</p>
<p class="foral-f-parrafo-c">Resolución 57/2022 de 29 de noviembre de 2022. Proceso por concurso-oposición de estabilización.</p>
<p class="foral-f-parrafo-c">El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra.</p>
<table><tr><td>2</td><td>Coordinador mantenimiento urbano</td><td>D</td><td>Laboral fijo</td><td>Completa</td><td>Ayuntamiento de Urdazubi / Urdax</td><td>Título de graduado escolar, o formación profesional de primer grado o equivalente</td><td>Euskera A2 hablado y escrito</td><td>Carnet de conducir B</td></tr>
<tr><td>Coordinador mantenimiento urbano</td><td>1</td><td>0</td><td>0</td></tr></table>
<p class="foral-f-parrafo-c">6.–Temario.</p>
${topics.map((topic,i)=>`<p class="foral-f-parrafo-c">${i+1}.–${topic}</p>`).join('')}
<p class="foral-f-parrafo-c">7.–Ficha web de la convocatoria del portal de la entidad local (dirección electrónica):</p>`;

test('Urdazubi imports the verified historic post and ten published topics',()=>{
  const call=parseUrdazubiStabilization2022(html,'2026-12-02T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Urdazubi / Urdax');
  assert.equal(call.places,1);assert.equal(call.group,'D');
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
  assert.deepEqual(call.acceptedQualifications,['eso','fp-medio']);
  assert.equal(call.language?.level,'A2');
  assert.equal(call.topics.length,10);assert.equal(call.syllabusUrl,BASES);
  assert.equal(call.documents[0].url,BASES);
  assert.throws(()=>parseUrdazubiStabilization2022(html.replace('Euskera A2','Euskera B1'),'2026-12-02T00:00:00Z'));
  assert.throws(()=>parseUrdazubiStabilization2022(html.replace('15 días naturales','20 días naturales'),'2026-12-02T00:00:00Z'));
  assert.throws(()=>parseUrdazubiStabilization2022(html.replace('10.–Conocimiento','10.–Otro'),'2026-12-02T00:00:00Z'));
});
