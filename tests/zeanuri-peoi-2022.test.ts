import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseZeanuriPeoi2022} from '../scripts/scrapers/zeanuri-peoi-2022';

const html=`<body>Zeanuriko Udala 2023/12/04 - 2024/01/04 <a href="${BASES}">OINARRIAK</a></body>`;
const text='BOB-2022k248-(II-6266) Ayuntamiento de Zeanuri Nº de plazas:1 exige la titulación de certificado de escolaridad Carnet de conducir: Tipo B ANEXO I. TEMARIO';
const sha='f9201bd7bd7e739cc645b518a1737e3f74fdf1e65e38a0e2d85e77adee256454';

test('Zeanuri historical call uses IVAP dates and official bases',()=>{
  const call=parseZeanuriPeoi2022(html,text,sha,'2026-12-08T00:00:00Z');
  assert.equal(call.deadline,'2024-01-04');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.equal(call.documents[0].url,BASES);
  assert.equal(call.syllabusUrl,BASES);
});

test('Zeanuri source refuses unlinked or changed bases',()=>{
  assert.throws(()=>parseZeanuriPeoi2022(html.replace(BASES,'/unrelated'),text,sha,'2026-12-08T00:00:00Z'));
  assert.throws(()=>parseZeanuriPeoi2022(html,text,'0'.repeat(64),'2026-12-08T00:00:00Z'));
});
