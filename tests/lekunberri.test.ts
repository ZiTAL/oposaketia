import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {LEKUNBERRI_LIST,parseLekunberriDetail,parseLekunberriList} from '../scripts/scrapers/lekunberri';

const title='El Ayuntamiento de Lekunberri abre la convocatoria para cubrir temporalmente la plaza de Secretaría/Intervención';
const url='https://www.lekunberri.eus/es/convocatoria-secretaria/';
const card=(name:string,slug:string)=>`<article class="category-empleo-publico"><h2 class="entry-title"><a href="https://www.lekunberri.eus/es/${slug}/">${name}</a></h2></article>`;

test('discovers municipal calls on a reusable paginated category and excludes unrelated news',()=>{
  const html=`<h1>Empleo público</h1>${card(title,'convocatoria-secretaria')}${card('Oferta privada de empleo','privado')}${card('Lista provisional del Ayuntamiento de Lekunberri','lista')}<a class="page-numbers" href="${LEKUNBERRI_LIST}page/4/">4</a>`;
  assert.deepEqual(parseLekunberriList(html),{listings:[{title,url}],pages:4});
});

test('requires original municipal bases before creating a call',()=>{
  const listing={title,url};
  const content=`<article><h1>${title}</h1><p>El Ayuntamiento de Lekunberri publica la convocatoria.</p><a href="https://www.lekunberri.eus/wp-content/uploads/2026/04/BASES-conv.pdf">Descarga</a></article>`;
  const call=parseLekunberriDetail(content,listing,'2026-12-21T00:00:00Z');
  assert.equal(call?.organization,'Ayuntamiento de Lekunberri');
  assert.equal(call?.documents[0].kind,'bases');
  assert.equal(call?.status,'Pendiente de confirmar');
  assert.equal(parseLekunberriDetail(`<article><h1>${title}</h1><p>El Ayuntamiento de Lekunberri.</p></article>`,listing,'2026-12-21T00:00:00Z'),null);
});
