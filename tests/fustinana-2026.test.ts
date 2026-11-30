import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FUSTINANA_ADMIN,FUSTINANA_BRIGADE,parseFustinana2026} from '../scripts/scrapers/fustinana-2026';

const page=`<body><h1>FUSTIÑANA CONVOCA UNA PLAZA DE OFICIAL ADMINISTRATIVO/A Y OTRA DE JEFE DE BRIGADA</h1><p>El plazo finaliza el 9 de diciembre de 2026</p><a href="${FUSTINANA_ADMIN}?utm_source=test">Bases</a><a href="${FUSTINANA_BRIGADE}">Bases</a></body>`;
const bon=(items:string[])=>`<h2>BOLETÍN Nº 231 - 19 de noviembre de 2026</h2><p class="a-denominacion">FUSTIÑANA</p>${items.map(item=>`<p class="foral-f-parrafo-c">${item}</p>`).join('')}`;
const admin=bon(['una plaza del puesto de oficial administrativo de nivel C','concurso-oposición','título de Bachillerato, de Formación Profesional de segundo grado','veinte días naturales contados a partir del día siguiente','ANEXO I.–TEMARIO',...Array.from({length:16},(_,i)=>`Tema ${i+1}.–Materia ${i+1}`)]);
const brigade=bon(['una plaza de jefe de brigada','concurso-oposición','título de Bachiller, Formación Profesional de segundo grado','20 días naturales contados a partir del día siguiente','Estar en posesión del carnet de conducir, clase B1.','ANEXO II.–TEMARIO',...Array.from({length:17},(_,i)=>`${i+1}. Materia ${i+1}`)]);

test('Fustiñana keeps both official calls, their distinct syllabi, and the published municipal deadline',()=>{
  const calls=parseFustinana2026(page,admin,brigade,'2026-11-30T00:00:00.000Z');
  assert.deepEqual(calls.map(call=>call.topics.length),[16,17]);
  assert.deepEqual(calls.map(call=>call.deadline),['2026-12-09','2026-12-09']);
  assert.deepEqual(calls.map(call=>call.acceptedQualifications),[['bachiller','fp-superior'],['bachiller','fp-superior']]);
  assert.match(calls[1].requirements.join(' '),/B1.*B/);
  assert.deepEqual(parseFustinana2026(page,admin,brigade,'2026-12-10T00:00:00.000Z').map(call=>call.status),['Cerrada','Cerrada']);
  assert.throws(()=>parseFustinana2026(page.replace(FUSTINANA_BRIGADE,'https://example.com/other'),admin,brigade,'2026-11-30T00:00:00.000Z'));
  assert.throws(()=>parseFustinana2026(page,admin,brigade.replace('clase B1','clase C'),'2026-11-30T00:00:00.000Z'));
});
