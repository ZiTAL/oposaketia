import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ETXALAR_BASES,parseEtxalarCleaner} from '../scripts/scrapers/etxalar-cleaner-2025';

const notice='<article>Udalak garbitzailearen lanpostua betetzeko deialdiaren iragarkia argitaratu du. Eskabideak aurkezteko epea: 2025-9-29a. https://bon.navarra.es/eu/iragarkia/-/texto/2025/171/17</article>';
const paragraph=(text:string)=>`<p class="foral-f-parrafo-c">${text}</p>`;
const topics=[
  ...Array.from({length:4},(_,i)=>`${i+1}.–Administrazio gaia ${i+1}`),
  ...Array.from({length:7},(_,i)=>`${i+1}.–Garbiketa gaia ${i+1}`),
  '8.–Aspectos ecológicos en la limpieza. Retirada y recogida selectiva de residuos'
];
const bases=`<h2>BOLETÍN Nº 171 - 28 de agosto de 2025</h2><p class="a-denominacion">ETXALAR</p>${[
  'Convocatoria para la provisión, mediante concurso-oposición, de una plaza de empleado/a de limpieza al servicio del Ayuntamiento de Etxalar, en régimen laboral fijo y a jornada completa',
  'Hallarse en posesión del título de Graduado Escolar, Formación Profesional de primer grado o equivalente',
  'El perfil lingüístico exigido será el de B1 (oral y escrito)',
  'Hallarse en posesión de carnet de conducir clase B',
  'Las instancias se presentarán en el plazo de 30 días naturales contados desde el día siguiente a la publicación',
  'ANEXO II.–TEMARIO','Temario administrativo.',...topics.slice(0,4),'Temario profesional.',...topics.slice(4)
].map(paragraph).join('')}`;

test('Etxalar imports the verified historical cleaner call and both syllabus sections',()=>{
  const call=parseEtxalarCleaner(notice,bases,'2026-11-30T17:25:00Z');
  assert.equal(call.deadline,'2025-09-29');assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);assert.equal(call.language?.level,'B1');
  assert.equal(call.topics.length,12);assert.match(call.topics[4],/Temario profesional/);
  assert.equal(call.documents[0].url,ETXALAR_BASES);
});

test('Etxalar rejects a changed issuer, requirement, or syllabus',()=>{
  assert.throws(()=>parseEtxalarCleaner(notice,bases.replace('ETXALAR','BERA'),'2026-11-30T17:25:00Z'));
  assert.throws(()=>parseEtxalarCleaner(notice,bases.replace('B1 (oral y escrito)','B2 (oral y escrito)'),'2026-11-30T17:25:00Z'));
  assert.throws(()=>parseEtxalarCleaner(notice,bases.replace('8.–Aspectos ecológicos','8.–Otra materia'),'2026-11-30T17:25:00Z'));
});
