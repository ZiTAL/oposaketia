import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseBurguiServices2025,BURGUI_ACT,BURGUI_BASES} from '../scripts/scrapers/burgui-services-2025';

const page=`<h2>Puesto de alguacil, media jornada</h2><p>empleado de Servicios Múltiples</p><a href="${BURGUI_ACT}">Acta del Tribunal</a>`;
const topics=Array.from({length:12},(_,i)=>`<p class="foral-f-parrafo-c">Tema ${i+1}.–Tema verificado ${i+1}.</p>${i===7?'<p class="foral-f-parrafo-c">Continuación del tema octavo.</p>':''}`).join('');
const bases=`<h2>BOLETÍN Nº 62 - 27 de marzo de 2025</h2><p class="a-denominacion">BURGUI</p><p class="foral-f-parrafo-c">Ayuntamiento de Burgui / Burgi: un puesto de trabajo a jornada parcial de empleado/a de servicios múltiples, en régimen laboral fijo. Graduado Escolar, Graduado en ESO, Formación Profesional de primer grado o equivalente. permiso de conducir de la clase B1. 15 días naturales, contados a partir del día siguiente de la publicación.</p><p class="foral-f-titulo2-t2-bis-c">ANEXO II.–TEMARIO</p>${topics}`;
const list='<p class="a-denominacion">BURGUI</p><p>una vez finalizado el plazo para la presentación de solicitudes. 16 de junio de 2025.</p>';

test('Burgui imports the closed municipal call and its complete official syllabus',()=>{
  const now='2026-12-01T00:00:00.000Z';
  const call=parseBurguiServices2025(page,bases,list,now);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.places,1);
  assert.equal(call.topics.length,12);
  assert.match(call.topics[7],/Continuación del tema octavo/);
  assert.equal(call.documents[0].url,BURGUI_BASES);
  assert.throws(()=>parseBurguiServices2025(page,bases.replace('BURGUI','BURLADA'),list,now));
  assert.throws(()=>parseBurguiServices2025(page,bases.replace('clase B1','clase C'),list,now));
  assert.throws(()=>parseBurguiServices2025(page,bases.replace('Tema 12.','Tema 13.'),list,now));
  assert.throws(()=>parseBurguiServices2025(page,bases,list.replace('finalizado','abierto'),now));
});
