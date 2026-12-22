import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BERRIATUA_IVAP_SEARCH,parseBerriatuaSearch,parseBerriatuaDetail} from '../scripts/scrapers/berriatua';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-22T00:00:00Z';
const detailUrl='https://www.ivap.euskadi.eus/empleo_publico/provision-de-juez-de-paz-titular-y-sustituto/webivap00-a3lanesk/es/';
const rawBobUrl='http://www.bizkaia.net/lehendakaritza/Bao_bob/2013/12/20131202a230.pdf#page=82';
const bobUrl='https://www.bizkaia.net/lehendakaritza/Bao_bob/2013/12/20131202a230.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const listingHtml=(state='cerrado')=>card(
  detailUrl,
  'Provisión de Juez de Paz titular y sustituto.',
  `Provisión de Juez de Paz titular y sustituto. Ofertante: AYUNTAMIENTO DE BERRIATUA (Bizkaia) Nº Plazas: 0 Tipo de contrato: ${state==='cerrado'?'Plazo de inscripción cerrado (03/12/2013 - 20/12/2013)':'Plazo sin comenzar (07/01/2027 - 03/02/2027)'} BASES`,
  `<div class="r01srItemMetaData"><a href="${rawBobUrl}">BASES</a></div>`,
);

const detailHtml=(offerer='AYUNTAMIENTO DE BERRIATUA',bases=rawBobUrl,plazas='')=>
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">¿Quién oferta?:</div><div class="r01gContentSeccionTexto">${offerer}</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Plaza:</div><div class="r01gContentSeccionTexto">Provisión de Juez de Paz titular y sustituto.</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Puesto:</div><div class="r01gContentSeccionTexto">Juez de Paz titular y sustituto</div></div>`+
  (plazas?`<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Nº Plazas:</div><div class="r01gContentSeccionTexto">${plazas}</div></div>`:'')+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Presencial:</div><div class="r01gContentSeccionTexto">Las personas interesadas pueden presentar la solicitud, acompañada del currículum, en la Secretaría del Ayuntamiento, en horario de 08:30 a 14:30 horas, durante el plazo de 15 días hábiles a contar del siguiente a la publicación del presente anuncio en el Boletín Oficial de Bizkaia.</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Bases:</div><div class="r01gContentSeccionTexto"><a href="${bases}">BASES</a></div></div>`;

test('Berriatua discovery reads only Berriatua calls from the official IVAP search',()=>{
  assert.equal(new URL(BERRIATUA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(BERRIATUA_IVAP_SEARCH,/Ayuntamiento%20de%20Berriatua/);
  const listings=parseBerriatuaSearch(listingHtml());
  assert.equal(listings.length,1);
  assert.equal(listings[0].deadline,'2013-12-20');
  assert.equal(listings[0].startDate,'2013-12-03');
  assert.equal(listings[0].places,null);

  const other=card(detailUrl.replace('provision-de-juez-de-paz-titular-y-sustituto','otro'),'Otro','Ofertante: Ayuntamiento de Otro Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)');
  assert.throws(()=>parseBerriatuaSearch(other));
});

test('Berriatua accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseBerriatuaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseBerriatuaSearch('<body>Menú de empleo</body>'));
});

test('Berriatua maps IVAP records to the municipality and upgrades approved HTTP document links',()=>{
  const listing=parseBerriatuaSearch(listingHtml())[0];
  const call=parseBerriatuaDetail(detailHtml(),listing,now);
  assert.equal(call.sourceId,'berriatua');
  assert.equal(call.organization,'Ayuntamiento de Berriatua');
  assert.equal(call.location,'Berriatua');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'Provisión de Juez de Paz titular y sustituto.');
  assert.equal(call.deadline,'2013-12-20');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,null);
  assert.equal(call.documents.some(document=>document.url===bobUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===detailUrl),false);
  assert.throws(()=>parseBerriatuaDetail(detailHtml('AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Berriatua uses an explicit detail places field when the listing omits it',()=>{
  const listing=parseBerriatuaSearch(listingHtml())[0];
  const call=parseBerriatuaDetail(detailHtml(undefined,rawBobUrl,'2'),listing,now);
  assert.equal(call.places,2);
});

test('Berriatua marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseBerriatuaSearch(listingHtml('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-02-03');
  assert.equal(listing.startDate,'2027-01-07');
  assert.equal(parseBerriatuaDetail(detailHtml(),listing,now).status,'Próximamente');
  assert.equal(parseBerriatuaDetail(detailHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseBerriatuaDetail(detailHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Berriatua scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('berriatua'));
  assert.equal(sources.find(source=>source.id==='berriatua')?.url,BERRIATUA_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];employmentPageReview?:{sourceIds?:string[]}}>;
  const entry=entries.find(item=>item.id==='municipality-berriatua');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('berriatua'));
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['berriatua']);
});
