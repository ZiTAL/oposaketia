import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,GENERAL,PAGE,SEAT,parseOnatiEuskaltegi2024} from '../scripts/scrapers/onati-euskaltegi-2024';

const page=`2024AOPE0002 <a href="${SEAT}">DEIALDIRA SARBIDEA</a>`;
const seat=`Expediente 2024AOPE0002 Periodo de inscripción 27/10/2025 - 21/11/2025 ${BASES} ${GENERAL}`;
const bases='dos plazas de profesor/a del Euskaltegi concurso-oposición libre Subgrupo: A2. titulación de grado universitario o Perfil lingüístico 4, con carácter preceptivo. TEMARIO GENERAL DE LA CONVOCATORIA TEMARIO ESPECÍFICO DE LA CONVOCATORIA';
const basesHash='06c5336b3b6b0810eaafc8238c60114659da472979553eb198941bbb894f4d5c';
const generalHash='7fb500f91d825b6816e2ad20395f80ac3e8ed18ca7d58aa56ec3baa9e5879ddf';
const now='2026-12-17T00:00:00.000Z';

test('Oñati records only the two closed Euskaltegi teacher posts',()=>{
  const call=parseOnatiEuskaltegi2024(page,seat,bases,basesHash,generalHash,now);
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.places,2);
  assert.equal(call.group,'A2');
  assert.equal(call.deadline,'2025-11-21');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.syllabusUrl,BASES);
  assert.deepEqual(call.topics,[]);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,GENERAL]);
});

test('Oñati rejects a different process, date or changed bases',()=>{
  assert.throws(()=>parseOnatiEuskaltegi2024(page.replace('2024AOPE0002','2024AOPE0003'),seat,bases,basesHash,generalHash,now));
  assert.throws(()=>parseOnatiEuskaltegi2024(page,seat.replace('21/11/2025','22/11/2025'),bases,basesHash,generalHash,now));
  assert.throws(()=>parseOnatiEuskaltegi2024(page,seat,bases,'0'.repeat(64),generalHash,now));
});
