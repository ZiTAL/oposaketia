import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseOlloStabilization2022,OLLO_BASES} from '../scripts/scrapers/ollo-stabilization-2022';

const notice=`<h2>BOLETÍN Nº 215 - 31 de octubre de 2022</h2>
<p class="a-denominacion">VALLE DE OLLO / OLLARAN</p>
<p>concurso de méritos, de vacantes de puestos correspondientes al proceso extraordinario de estabilización</p>
<p>15 días naturales contados a partir del día siguiente</p>
<p>2 Administrativa C Contratada laboral fija 100% AYUNTAMIENTO DEL VALLE DE OLLO Título de Bachillerato, Formación Profesional de segundo grado o equivalente</p>
<p>3 Asistente domiciliaria D Contratada laboral fija 20 horas semanales AYUNTAMIENTO DEL VALLE DE OLLO Grado Medio Atención a la Dependencia</p>`;

test('imports the two distinct posts in the verified BON annex',()=>{
  const calls=parseOlloStabilization2022(notice,'2026-12-21T00:00:00Z');
  assert.deepEqual(calls.map(call=>[call.title,call.group,call.places]),[['Administrativa','C',1],['Asistente domiciliaria','D',1]]);
  assert.ok(calls.every(call=>call.status==='Cerrada'&&call.deadline===null&&call.topics.length===0&&call.documents[0].url===OLLO_BASES));
  assert.notEqual(calls[0].id,calls[1].id);
  assert.throws(()=>parseOlloStabilization2022(notice.replace('VALLE DE OLLO / OLLARAN','OTRO MUNICIPIO'),'2026-12-21T00:00:00Z'));
  assert.throws(()=>parseOlloStabilization2022(notice.replace('3 Asistente domiciliaria','4 Asistente domiciliaria'),'2026-12-21T00:00:00Z'));
});
