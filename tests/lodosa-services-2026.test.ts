import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,NOTICE,parseLodosaServices2026,scrapeLodosaServices2026} from '../scripts/scrapers/lodosa-services-2026';
import {OfficialClient} from '../scripts/scrapers/http';

const notice=`<h1>FINALIZADO / Convocatoria para la constitución de una relación de aspirantes al puesto de Peón Servicios Múltiples (Nivel D) al servicio del Ayuntamiento de Lodosa</h1><p>El PLAZO es de 7 días naturales, hasta el 7 de septiembre inclusive.</p><a href="${BASES}">BASES</a>`;
const bases='Peón Servicios Múltiples (Nivel D) al servicio del Ayuntamiento de Lodosa. mediante el sistema de oposición. Título de graduado en E.S.O., graduado escolar, formación profesional básica o formación profesional de primer grado o título equivalente. carnet de conducir B1. plazo de siete días hábiles. Anexo II. TEMARIO';
const digest='f908435773387717b96617e2b40b21f47040e36fd6010edbe8e47ee226dd6783';
const now='2026-12-21T00:00:00Z';

test('Lodosa imports only the closed temporary services list with pinned bases',()=>{
  const call=parseLodosaServices2026(notice,bases,digest,now);
  assert.equal(call.organization,'Ayuntamiento de Lodosa');
  assert.equal(call.places,null);
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.acceptedQualifications,['eso','fp-medio']);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.syllabusUrl,BASES);
  assert.equal(call.documents[0].sha256,digest);
});

test('Lodosa rejects a changed municipal link, employer, requirement or bases',()=>{
  const parse=(n=notice,b=bases,h=digest)=>parseLodosaServices2026(n,b,h,now);
  assert.throws(()=>parse(notice.replace(BASES,'https://example.org/other.pdf')));
  assert.throws(()=>parse(notice.replace('Ayuntamiento de Lodosa','Otra entidad')));
  assert.throws(()=>parse(notice.replace('7 días naturales','7 días hábiles')));
  assert.throws(()=>parse(notice,bases.replace('carnet de conducir B1','carnet de conducir B')));
  assert.throws(()=>parse(notice,bases,'0'.repeat(64)));
});

test('Lodosa live municipal notice and PDF still match the pinned evidence',{skip:!process.env.LIVE_OFFICIAL_TEST},async()=>{
  const client=new OfficialClient('/tmp/oposaketia-lodosa-services-test-cache');
  try {const calls=await scrapeLodosaServices2026(client,now);assert.equal(calls.length,1);}
  finally {await client.close();}
});
