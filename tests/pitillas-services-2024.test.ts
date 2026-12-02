import assert from 'node:assert/strict';
import {test} from 'node:test';
import {BASES,parsePitillasServices2024} from '../scripts/scrapers/pitillas-services-2024';

const html=`<article class="hentry"><p>Bases reguladoras de la convocatoria para la constitución de una relación de aspirantes para la contratación temporal al servicio del ayuntamiento de Pitillas.</p><a href="${new URL(BASES).pathname}">Bases firmadas</a></article>`;
const bases='Bases aprobadas por Resolución de Alcaldia 31/2024 del 25/4/2024. AL SERVICIO DEL AYUNTAMIENTO DE PITILLAS. contratación temporal de una plaza de operario de servicios múltiples. Graduado en E.S.O., Graduado escolar, Formación Profesional de primer grado o equivalente. documento de alta y renovación de demanda de empleo o documento de mejora de empleo (DARDE). Hallarse en posesión del permiso de conducir B. 17/5/2024 a las 23:59 horas. ANEXO II TEMARIO';
const digest='5642cba06b3e81a317b9d80387f8d433aa39e0b2be156f3582c91af62ce2918d';

test('Pitillas: signed municipal bases establish the employer, requirements and closed deadline',()=>{
  const call=parsePitillasServices2024(html,bases,digest,'2026-12-02T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Pitillas');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2024-05-17');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.syllabusUrl,BASES);
  assert.equal(call.documents[0]?.sha256,digest);
});

test('Pitillas: missing municipal link or changed signed bases stop extraction',()=>{
  assert.throws(()=>parsePitillasServices2024(html.replace(new URL(BASES).pathname,'/other.pdf'),bases,digest,'2026-12-02T00:00:00Z'));
  assert.throws(()=>parsePitillasServices2024(html,bases,'0'.repeat(64),'2026-12-02T00:00:00Z'));
});
