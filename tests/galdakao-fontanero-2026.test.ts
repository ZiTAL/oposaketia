import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BOE,parseGaldakaoFontanero2026} from '../scripts/scrapers/galdakao-fontanero-2026';

const municipal='<body>1 PLAZA DE OFICIAL FONTANERA/O Desde el 30/04/2026 hasta el 28/05/2026 <a href="/Documentos/Convocatorias/2000088/II-687_cas.pdf">Bases</a><a href="/Documentos/Convocatorias/2000088/BOE-A-2026-9331.pdf">BOE</a></body>';
const euskadi=`<body>Ayuntamiento de Galdakao 30/04/2026 - 28/05/2026 Graduado en Educación Secundaria Obligatoria Perfil lingüístico 1 (B1-B1) de euskera de carácter no preceptivo <a href="${BASES}">BASES</a></body>`;
const boe='BOE-A-2026-9331 Una plaza de Oficial de Fontanería de la plantilla de personal laboral fijo, por el sistema de concurso-oposición, en turno libre.';
const boeHash='85e5db0103ccae36e014bd04a730337a1ae4ee4181829db9749f9ece806a13c6';
const now='2026-12-16T14:00:00Z';

test('Galdakao records only the closed open-turn plumbing call',()=>{
  const call=parseGaldakaoFontanero2026(municipal,euskadi,boe,boeHash,now);
  assert.equal(call.organization,'Ayuntamiento de Galdakao');
  assert.equal(call.places,1);assert.equal(call.group,'C2');
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,'2026-05-28');
  assert.deepEqual(call.acceptedQualifications,['eso','fp-medio']);
  assert.equal(call.language,null);assert.equal(call.syllabusUrl,BASES);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,BOE]);
});

test('Galdakao rejects changed official references and missing municipal bases',()=>{
  assert.throws(()=>parseGaldakaoFontanero2026(municipal.replace('II-687_cas.pdf','wrong.pdf'),euskadi,boe,boeHash,now));
  assert.throws(()=>parseGaldakaoFontanero2026(municipal,euskadi.replace(BASES,'https://example.com/other.pdf'),boe,boeHash,now));
  assert.throws(()=>parseGaldakaoFontanero2026(municipal,euskadi,boe,'0'.repeat(64),now));
});
