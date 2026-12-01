import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseBurladaTreasury2025,BURLADA_BASES} from '../scripts/scrapers/burlada-treasury-2025';

const html=`<h2>BOLETÍN Nº 246 - 11 de diciembre de 2025</h2><p class="a-denominacion">BURLADA</p>
<p>una plaza de técnico/a de administración pública-rama económica-tesorería del Ayuntamiento de Burlada</p>
<p>plaza número 3.9, de plantilla orgánica, nivel A, por concurso-oposición</p>
<p>Licenciatura en Derecho. Licenciatura en Administración y Dirección de Empresas. Licenciatura en Economía. Licenciatura en Ciencias Actuariales y Financieras o Licenciatura en Ciencias Económicas y Empresariales.</p>
<p>20 días naturales, contados a partir del siguiente al de la publicación de esta convocatoria en el Boletín Oficial de Navarra</p>
<p>ANEXO II.–TEMARIO</p>
${Array.from({length:42},(_,index)=>`<p>${index+1}.–${index===0?'Ley Foral 2/1995':index===41?'Ley Foral 17/2019':'Materia '+(index+1)}.</p>`).join('')}
<p>ANEXO III.–FASE DE CONCURSO</p>`;

test('Burlada retains only the verified treasury call and its published syllabus',()=>{
  const call=parseBurladaTreasury2025(html,'2026-12-01T00:00:00.000Z');
  assert.equal(call.organization,'Ayuntamiento de Burlada');
  assert.equal(call.places,1);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.deepEqual(call.acceptedQualifications,['derecho','ade','economia']);
  assert.equal(call.topics.length,42);
  assert.equal(call.syllabusUrl,BURLADA_BASES);
  assert.equal(call.documents[0].url,BURLADA_BASES);
  assert.throws(()=>parseBurladaTreasury2025(html.replace('BURLADA','BERRIOZAR'),'2026-12-01T00:00:00.000Z'));
  assert.throws(()=>parseBurladaTreasury2025(html.replace('20 días naturales','15 días naturales'),'2026-12-01T00:00:00.000Z'));
  assert.throws(()=>parseBurladaTreasury2025(html.replace('42.–Ley Foral','43.–Ley Foral'),'2026-12-01T00:00:00.000Z'));
});
