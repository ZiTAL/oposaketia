import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CASTEJON_BASES,parseCastejonArchitect2026} from '../scripts/scrapers/castejon-architect-2026';

const now='2026-11-30T12:00:00Z';
const notice=`<a href="${CASTEJON_BASES}">BON nº 52</a>`;
const paragraph=(value:string)=>`<p class="foral-f-parrafo-c">${value}</p>`;
const topics=(count:number)=>Array.from({length:count},(_,index)=>paragraph(`${index+1}. ${index===count-1?(count===35?'Planeamiento Municipal de Castejón. Normativa.':'Mediciones y presupuestos.'):"Tema publicado"}`)).join('');
const bases=`<h2>BOLETÍN Nº 52 - 12 de marzo de 2026</h2><p class="a-denominacion">CASTEJÓN</p><p class="a-titulo">Oposición de una plaza de arquitecto/a técnico/a</p>${paragraph('La vacante que se convoca es la plaza número 997.')}${paragraph('Una plaza de arquitecto/a técnico/a, media jornada en régimen laboral fijo.')}${paragraph('El personal será encuadrado en el nivel B.')}${paragraph('Estar en posesión del título universitario de grado que habilite para el ejercicio de la profesión regulada de arquitecto/a técnico/a.')}${paragraph('veinte días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra')}${paragraph('ANEXO II.–TEMARIO')}${paragraph('Parte 1.–Normativa.')}${topics(35)}${paragraph('Parte 2.–Temas técnicos.')}${topics(16)}`;

test('Castejón keeps the municipal architect call and both published syllabus sections',()=>{
  const call=parseCastejonArchitect2026(notice,bases,now);
  assert.equal(call.organization,'Ayuntamiento de Castejón');
  assert.equal(call.places,1);
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.topics.length,51);
  assert.match(call.topics[34],/^Normativa: 35\./);
  assert.match(call.topics[35],/^Técnicos: 1\./);
  assert.equal(call.documents[0].url,CASTEJON_BASES);
});

test('Castejón rejects a missing official link, different issuer or incomplete syllabus',()=>{
  assert.throws(()=>parseCastejonArchitect2026(notice.replace(CASTEJON_BASES,'/other'),bases,now));
  assert.throws(()=>parseCastejonArchitect2026(notice,bases.replace('>CASTEJÓN<','>OTRO<'),now));
  assert.throws(()=>parseCastejonArchitect2026(notice,bases.replace('35. Planeamiento','36. Planeamiento'),now));
});
