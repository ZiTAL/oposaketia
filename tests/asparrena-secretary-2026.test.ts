import {test} from 'node:test';
import assert from 'node:assert/strict';
import {APPOINTMENT,NOTICE,parseAsparrenaSecretary2026} from '../scripts/scrapers/asparrena-secretary-2026';

const notice=`lunes, 20 de julio de 2026 • Núm. 82
AYUNTAMIENTO DE ASPARRENA
Abrir un plazo de 5 días hábiles
El nombramiento recaerá en funcionario/a de administración local con habilitación de ca- rácter nacional
Perfil lingüístico: 3, con fecha de preceptividad vencida`;
const appointment=`miércoles, 12 de agosto de 2026 • Núm. 91
no habiéndose recibido ninguna solicitud de personal funcionario de carrera
bolsa de trabajo vigente`;
const noticeHash='a01ed8d26f21fb197ce8dca8f128d468b3401cc736ff970133c7c139434aeea7';
const appointmentHash='968c49f746c4d9f7cc27ae05f84eba71db5c6fce96ae6c4ce0976937e90d9713';

test('Asparrena 2026 restricted provision is closed and cites its official outcome',()=>{
  const call=parseAsparrenaSecretary2026(notice,noticeHash,appointment,appointmentHash,'2026-12-04T00:00:00Z');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.places,1);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.documents.map(document=>document.url),[NOTICE,APPOINTMENT]);
  assert.deepEqual(call.topics,[]);
});

test('Asparrena 2026 source rejects changed notice or appointment',()=>{
  assert.throws(()=>parseAsparrenaSecretary2026(notice,'0'.repeat(64),appointment,appointmentHash,'2026-12-04T00:00:00Z'));
  assert.throws(()=>parseAsparrenaSecretary2026(notice,noticeHash,appointment,'0'.repeat(64),'2026-12-04T00:00:00Z'));
});
