import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NABARNIZ_IVAP_SEARCH,parseNabarnizSearch,parseNabarnizDetail,dedupeNabarnizCalls} from '../scripts/scrapers/nabarniz';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-22T00:00:00Z';
const detailUrl='https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-suplente-en-nabarniz/webivap00-a3lanesk/es/';
const genericUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1573464382154/es_def/index.shtml';
const basesUrl='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2016/11/20161114a216.pdf';
const rawBasesUrl='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2016/11/20161114a216.pdf#page=19';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const listingHtml=(state='cerrado')=>card(
  detailUrl,
  'Juez de Paz titular y suplente en Nabarniz',
  `Juez de Paz titular y suplente en Nabarniz Ofertante: AYUNTAMIENTO DE NABARNIZ (Bizkaia) Nº Plazas: 2 Tipo de contrato: ${state==='cerrado'?'Plazo de inscripción cerrado (15/11/2016 - 05/12/2016)':'Plazo sin comenzar (07/01/2027 - 03/02/2027)'} BASES`,
  `<div class="r01srItemMetaData"><a href="${rawBasesUrl}">BASES</a></div>`,
);

const detailHtml=(offerer='AYUNTAMIENTO DE NABARNIZ')=>
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">¿Quién oferta?:</div><div class="r01gContentSeccionTexto">${offerer}</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Plaza:</div><div class="r01gContentSeccionTexto">Juez de Paz titular y suplente en Nabarniz</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Puesto:</div><div class="r01gContentSeccionTexto">Juez de Paz: Titular y suplente</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Nº Plazas:</div><div class="r01gContentSeccionTexto">2</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Presencial:</div><div class="r01gContentSeccionTexto">Las personas interesadas deberán presentar solicitud ante el Ayuntamiento de Nabarniz en el plazo de 15 días hábiles contados a partir de la publicación en el «Boletín Oficial de Bizkaia».</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Bases:</div><div class="r01gContentSeccionTexto"><a href="${rawBasesUrl}">BASES</a></div></div>`+
  `<a href="#body_convocatoria">Convocatoria</a>`;

test('Nabarniz discovery reads only Nabarniz calls from the official IVAP search',()=>{
  assert.equal(new URL(NABARNIZ_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(NABARNIZ_IVAP_SEARCH,/Ayuntamiento%20de%20Nabarniz/);
  const listings=parseNabarnizSearch(listingHtml());
  assert.equal(listings.length,1);
  assert.equal(listings[0].deadline,'2016-12-05');
  assert.equal(listings[0].startDate,'2016-11-15');
  assert.equal(listings[0].places,2);

  const other=card(detailUrl.replace('juez-de-paz-titular-y-suplente-en-nabarniz','otro'),'Otro','Ofertante: Ayuntamiento de Otro Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)');
  assert.throws(()=>parseNabarnizSearch(other));
});

test('Nabarniz accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseNabarnizSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseNabarnizSearch('<body>Menú de empleo</body>'));
});

test('Nabarniz maps IVAP records to the municipality, keeps historical calls closed and upgrades official bases to HTTPS',()=>{
  const listing=parseNabarnizSearch(listingHtml())[0];
  const call=parseNabarnizDetail(detailHtml(),listing,now);
  assert.equal(call.sourceId,'nabarniz');
  assert.equal(call.organization,'Ayuntamiento de Nabarniz');
  assert.equal(call.location,'Nabarniz');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.deadline,'2016-12-05');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,2);
  assert.equal(call.documents.some(document=>document.url===basesUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===detailUrl),false);
  assert.throws(()=>parseNabarnizDetail(detailHtml('AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Nabarniz marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseNabarnizSearch(listingHtml('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-02-03');
  assert.equal(listing.startDate,'2027-01-07');
  assert.equal(parseNabarnizDetail(detailHtml(),listing,now).status,'Próximamente');
  assert.equal(parseNabarnizDetail(detailHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseNabarnizDetail(detailHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Nabarniz keeps the structured call when a generic IVAP announcement links the same official bases',()=>{
  const primaryListing=parseNabarnizSearch(listingHtml())[0];
  const genericListing={...primaryListing,url:genericUrl,title:'Juez de Paz en Nabarniz',places:null};
  const generic=parseNabarnizDetail(detailHtml(),genericListing,now);
  generic.places=null;
  const primary=parseNabarnizDetail(detailHtml(),primaryListing,now);
  assert.deepEqual(dedupeNabarnizCalls([generic,primary]).map(call=>call.id),[primary.id]);
  assert.deepEqual(dedupeNabarnizCalls([primary,generic]).map(call=>call.id),[primary.id]);
});

test('Nabarniz scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('nabarniz'));
  assert.equal(sources.find(source=>source.id==='nabarniz')?.url,NABARNIZ_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];employmentPageReview?:{sourceIds?:string[]}}>;
  const entry=entries.find(item=>item.id==='municipality-nabarniz');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('nabarniz'));
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['nabarniz']);
});
