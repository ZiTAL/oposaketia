import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BON,NOTICE,parseUztarrozServices2026} from '../scripts/scrapers/uztarroz-services-2026';

const notice=`<article>CONCURSO-OPOSICIÓN PARA CREACIÓN DE LISTAS DE CONTRATACIÓN PUESTO DE SERVICIOS MÚLTIPLES
  <a href="${BASES}">AQUÍ</a><a href="${BON}">ANUNCIO BON</a></article>`;
const bon='<h2>BOLETÍN Nº 73 - 16 de abril de 2026</h2><p class="a-denominacion">UZTÁRROZ</p><p>listas de contratación del puesto de trabajo de servicios múltiples</p><p>Código del anuncio: L2605351</p>';
const bases=`El Pleno del Ayuntamiento de Uztárroz/Uztarroze
Graduado Escolar, Graduado en ESO, Formación Profesional de primer grado o equivalente
Disponer del permiso de conducir de la clase B
7 días naturales, contados a partir del día siguiente
ANEXO II.–TEMARIO
Tema 1.–Conocimientos de soldadura y manejo básico de maquinaria de ajuste.
${Array.from({length:10},(_,i)=>`Tema ${i+2}.–Materia ${i+2} con texto\ncontinuado.`).join('\n')}
Tema 12.–Uztárroz / Uztarroze: ubicación, geografía y población.`;
const checkedAt='2026-12-02T00:00:00Z';

test('Uztárroz call retains the twelve complete topics and a closed relative deadline',()=>{
  const call=parseUztarrozServices2026(notice,bon,bases,'a'.repeat(64),checkedAt);
  assert.equal(call.organization,'Ayuntamiento de Uztárroz / Uztarroze');
  assert.equal(call.places,null);
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.acceptedQualifications,['eso','fp-medio']);
  assert.equal(call.topics.length,12);
  assert.equal(call.topics[1],'Materia 2 con texto continuado.');
  assert.deepEqual(call.documents.map(document=>document.url),[BASES]);
  assert.equal(call.sourceUrl,NOTICE);
});

test('Uztárroz call rejects changed municipal links, bulletin identity or syllabus',()=>{
  assert.throws(()=>parseUztarrozServices2026(notice.replace(BASES,'https://uztarroz.es/other.pdf'),bon,bases,'a'.repeat(64),checkedAt));
  assert.throws(()=>parseUztarrozServices2026(notice,bon.replace('UZTÁRROZ','OTRO'),bases,'a'.repeat(64),checkedAt));
  assert.throws(()=>parseUztarrozServices2026(notice,bon,bases.replace('Tema 12.','Tema 13.'),'a'.repeat(64),checkedAt));
});
