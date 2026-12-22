import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ARANTZAZU_IVAP_SEARCH,parseArantzazuSearch,parseArantzazuDetail} from '../scripts/scrapers/arantzazu';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-22T00:00:00Z';
const detailUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/arantzazu_other/es_def/index.shtml';
const basesUrl='https://www.ivap.euskadi.eus/contenidos/empleo_publico/arantzazu_other/es_def/adjuntos/Bases_Arantzazu.pdf';
const rawBobUrl='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/01/01/II-1_cas.pdf#page=2';
const bobUrl='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/01/01/II-1_cas.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const listingHtml=(state='cerrado')=>card(
  detailUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: Ayuntamiento de Arantzazu (Arantzazu - Bizkaia) Nº Plazas: 1 Tipo de contrato: Funcionaria/o ${state==='cerrado'?'Plazo de inscripción cerrado (21/04/2023 - 22/05/2023)':'Plazo sin comenzar (07/01/2027 - 03/02/2027)'} BASES`,
  `<div class="r01srItemMetaData"><a href="${basesUrl}">BASES</a></div>`,
);

const detailHtml=(title='Auxiliar administrativo/a',offerer='AYUNTAMIENTO DE ARANTZAZU',bases=rawBobUrl,plazas='1')=>
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">¿Quién oferta?:</div><div class="r01gContentSeccionTexto">${offerer}</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Plaza:</div><div class="r01gContentSeccionTexto">${title}</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Nº Plazas:</div><div class="r01gContentSeccionTexto">${plazas}</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Grupo:</div><div class="r01gContentSeccionTexto">C2</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Titulación:</div><div class="r01gContentSeccionTexto">Graduado escolar o equivalente.</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Perfil lingüístico:</div><div class="r01gContentSeccionTexto">PL1 Preceptivo.</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Bases:</div><div class="r01gContentSeccionTexto"><a href="${bases}">BASES</a></div></div>`;

test('Arantzazu discovery reads only Arantzazu calls from the official IVAP search',()=>{
  assert.equal(new URL(ARANTZAZU_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ARANTZAZU_IVAP_SEARCH,/Ayuntamiento%20de%20Arantzazu/);
  const listings=parseArantzazuSearch(listingHtml());
  assert.equal(listings.length,1);
  assert.equal(listings[0].deadline,'2023-05-22');
  assert.equal(listings[0].startDate,'2023-04-21');
  assert.equal(listings[0].places,1);

  const other=card(detailUrl.replace('arantzazu_other','other'),'Otro','Ofertante: Ayuntamiento de Otro Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)');
  assert.throws(()=>parseArantzazuSearch(other));
});

test('Arantzazu accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseArantzazuSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseArantzazuSearch('<body>Menú de empleo</body>'));
});

test('Arantzazu maps IVAP records to the municipality and upgrades approved HTTP document links',()=>{
  const listing=parseArantzazuSearch(listingHtml())[0];
  const call=parseArantzazuDetail(detailHtml(),listing,now);
  assert.equal(call.sourceId,'arantzazu');
  assert.equal(call.organization,'Ayuntamiento de Arantzazu');
  assert.equal(call.location,'Arantzazu');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.deadline,'2023-05-22');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.match(call.requirements.join(' '),/PL1 Preceptivo/i);
  assert.equal(call.documents.some(document=>document.url===bobUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===detailUrl),false);
  assert.throws(()=>parseArantzazuDetail(detailHtml(undefined,'AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Arantzazu marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseArantzazuSearch(listingHtml('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-02-03');
  assert.equal(listing.startDate,'2027-01-07');
  assert.equal(parseArantzazuDetail(detailHtml(),listing,now).status,'Próximamente');
  assert.equal(parseArantzazuDetail(detailHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseArantzazuDetail(detailHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Arantzazu scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('arantzazu'));
  assert.equal(sources.find(source=>source.id==='arantzazu')?.url,ARANTZAZU_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];employmentPageReview?:{sourceIds?:string[]}}>;
  const entry=entries.find(item=>item.id==='municipality-arantzazu');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('arantzazu'));
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['arantzazu']);
});
