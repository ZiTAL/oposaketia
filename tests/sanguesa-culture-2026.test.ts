import assert from 'node:assert/strict';
import {test} from 'node:test';
import {ANNOUNCEMENT,PAGE,PROCESS,parseSanguesaCulture2026} from '../scripts/scrapers/sanguesa-culture-2026';

const processHash='59548512123ea6f8d4040773ad61f75c6b9e95cbae758090371f78937956c6df';
const announcementHash='a7e78b55efffecb368a029081e0d7b2551058da3ac5d67313761704e03a1d2a7';
const html=`<div class="noticia_fecha">08 de mayo de 2026</div><h2 class="noticia_titulo">Oferta de empleo temporal para apoyo de la actividad Cultural, Turística y de Festejos en Sangüesa-Zangoza</h2><div class="noticia_text"><p>El Ayuntamiento de Sangüesa-Zangoza oferta el puesto de trabajo de auxiliar técnico de apoyo a la actividad Cultural, Turística y de Festejos. Las personas deben estar inscritas en el SNE-NL antes del 21 de mayo de 2026. Plazo de presentación de currículum documentado: del 25 de mayo al 2 de junio.</p><a href="${PROCESS}">Proceso y baremo</a><a href="${ANNOUNCEMENT}">Anuncio</a></div>`;

test('Sangüesa: keeps the SNE registration date separate from the closed application deadline',()=>{
  const call=parseSanguesaCulture2026(html,processHash,announcementHash,'2026-12-02T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Sangüesa / Zangoza');
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.deadline,'2026-06-02');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,null);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.topics,[]);
  assert.deepEqual(call.documents.map(document=>document.url),[PROCESS,ANNOUNCEMENT]);
});

test('Sangüesa: changed employer, document or date stops extraction',()=>{
  assert.throws(()=>parseSanguesaCulture2026(html.replace('El Ayuntamiento de Sangüesa-Zangoza','Otra entidad'),processHash,announcementHash,'2026-12-02T00:00:00Z'));
  assert.throws(()=>parseSanguesaCulture2026(html,processHash,'0'.repeat(64),'2026-12-02T00:00:00Z'));
  assert.throws(()=>parseSanguesaCulture2026(html.replace('2 de junio','3 de junio'),processHash,announcementHash,'2026-12-02T00:00:00Z'));
});
