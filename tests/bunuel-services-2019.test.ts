import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseBunuelServices2019} from '../scripts/scrapers/bunuel-services-2019';

const hash='60bfc7b99c62679b6faa808b37094aab2284cd4e4a9644d8ca42b91e835c089a';
const text=`Resolución nº 16/2019, de 22 de febrero
una plaza de empleado de servicios múltiples del Ayuntamiento de Buñuel
retribuciones correspondientes al nivel C
El régimen de jornada de trabajo será completa
título de Bachillerato, Formación Profesional de 2º grado o equivalente
carné de conducir, al menos de categoría B
plazo de 30 días naturales a contar desde el día siguiente al de la publicación de esta convocatoria en el Boletín Oficial de Navarra
TEMARIO
${Array.from({length:26},(_,i)=>`${i+1}.- ${i===0?'Municipio de Buñuel: calles':i===25?'Nociones Básicas de Gestión Forestal Integral':'Tema verificado'}.`).join('\n')}`;

test('Buñuel records only the historical municipal post and its syllabus',()=>{
  const call=parseBunuelServices2019(text,hash,'2026-12-20T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Buñuel');
  assert.equal(call.places,1);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.topics.length,26);
  assert.equal(call.documents[0].sha256,hash);
});

test('Buñuel rejects a changed document or incomplete syllabus',()=>{
  assert.throws(()=>parseBunuelServices2019(text,'0'.repeat(64),'2026-12-20T00:00:00Z'));
  assert.throws(()=>parseBunuelServices2019(text.replace('26.-','27.-'),hash,'2026-12-20T00:00:00Z'));
});
