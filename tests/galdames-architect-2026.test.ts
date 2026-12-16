import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,NOTICE,parseGaldamesArchitect2026} from '../scripts/scrapers/galdames-architect-2026';

const page=`<div id="CenterZone">Concurso-oposición - 1 plaza de Arquitecto/a Superior <a href="${BASES}">Bases</a><a href="${NOTICE}">Lista definitiva</a></div>`;
const ivap='<body>Ayuntamiento de Galdames 24/04/2026 22/05/2026</body>';
const bases='BOB-2026a063-(II-1574) Arquitecto Superior a media jornada, reservada a personal funcionario grado o licenciatura en arquitectura y el título habilitante perfil lingüístico 4 (actual nivel C2), con carácter no preceptivo ANEXO I TEMARIO';
const notice='BOB-2026a226-(II-6076) 21 de enero de 2027';
const basesHash='712f532c0f6fbc8e8df84692d7a4ec4f1dec4904e417e20088f2f00ca9613ee6';
const noticeHash='869e1d6cf1d25576d56e986449ea883a193b09e64d51afbb57ada534425eb44b';
const now='2026-12-16T00:00:00Z';

test('Galdames records the historical architect call without treating optional PL4 as a requirement',()=>{
  const call=parseGaldamesArchitect2026(page,ivap,bases,basesHash,notice,noticeHash,now);
  assert.equal(call.organization,'Ayuntamiento de Galdames');
  assert.equal(call.places,1);assert.equal(call.group,'A1');
  assert.equal(call.deadline,'2026-05-22');assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.acceptedQualifications,['arquitectura']);
  assert.equal(call.language,null);assert.equal(call.syllabusUrl,BASES);
  assert.equal(call.documents.length,2);
});

test('Galdames rejects missing municipal links or changed official PDFs',()=>{
  assert.throws(()=>parseGaldamesArchitect2026(page.replace(BASES,'/wrong.pdf'),ivap,bases,basesHash,notice,noticeHash,now));
  assert.throws(()=>parseGaldamesArchitect2026(page,ivap,bases,'0'.repeat(64),notice,noticeHash,now));
  assert.throws(()=>parseGaldamesArchitect2026(page,ivap,bases,basesHash,notice,'0'.repeat(64),now));
});
