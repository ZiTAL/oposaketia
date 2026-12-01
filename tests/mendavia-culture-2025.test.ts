import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseMendaviaCulture2025} from '../scripts/scrapers/mendavia-culture-2025';

const checkedHash='110fa6c25bae85e0c625755be0f33465234589c05002a9c5fe4132b810338416';
const html=(link:string)=>`<p><strong>CONVOCATORIAS PÚBLICAS DE EMPLEO</strong></p><ol>
<li>Convocatoria para la provisión de una plaza de técnico de cultura con funciones de técnico/a de deporte
<a href="${link}">CONVOCATORIA PLAZA TÉCNICO cultura</a> Acta Tribunal calificador méritos fase concurso técnico cultura</li>
<li>Convocatoria de la mancomunidad <a href="https://example.org/bases.pdf">Bases</a></li></ol>`;
const bases=`BASES.–CONVOCATORIA PARA LA PROVISIÓN DE UNA PLAZA DE TÉCNICO/A DE CULTURA, CON FUNCIONES DE TÉCNICO/A DE DEPORTE, al servicio del Ayuntamiento de Mendavia. Se exige un título de Diplomatura o Grado Universitario, Ingeniería Técnica, Arquitectura Técnica o equivalente, y permiso de conducir de clase B1.\nANEXO II.–TEMARIO\n${Array.from({length:24},(_,i)=>`Tema ${i+1}.–Materia oficial ${i+1} del programa.`).join('\n')}`;

test('Mendavia keeps the municipal call tied to its checked PDF and 24 topics',()=>{
  const call=parseMendaviaCulture2025(html(BASES.replace('https:','http:')),bases,checkedHash,'2026-12-01T12:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Mendavia');
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
  assert.equal(call.places,1);assert.equal(call.topics.length,24);
  assert.equal(call.documents[0].url,BASES);
  assert.match(call.educationText,/Ingeniería Técnica/);
  assert.throws(()=>parseMendaviaCulture2025(html('https://example.org/bases.pdf'),bases,checkedHash,'2026-12-01T12:00:00Z'));
  assert.throws(()=>parseMendaviaCulture2025(html(BASES),bases,'0'.repeat(64),'2026-12-01T12:00:00Z'));
  assert.throws(()=>parseMendaviaCulture2025(html(BASES),bases.replace('Ayuntamiento de Mendavia','otra entidad'),checkedHash,'2026-12-01T12:00:00Z'));
});
