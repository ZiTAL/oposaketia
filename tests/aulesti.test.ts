import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AULESTI_IVAP_SEARCH,parseAulestiSearch,parseAulestiDetail} from '../scripts/scrapers/aulesti';

const now='2026-12-22T00:00:00Z';
const detailUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/aulesti_peoi/es_def/index.shtml';
const basesUrl='https://www.ivap.euskadi.eus/contenidos/empleo_publico/aulesti_peoi/es_def/adjuntos/Aulesti_peoi.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const listingHtml=(state='cerrado')=>card(
  detailUrl,
  'Peón',
  `Peón Ofertante: Ayuntamiento de Aulesti (Aulesti - Bizkaia) Nº Plazas: 1 ${state==='cerrado'?'Plazo de inscripción cerrado (15/12/2023 - 15/01/2024)':'Plazo sin comenzar (07/01/2027 - 03/02/2027)'} BASES`,
  `<div class="r01srItemMetaData"><a href="${basesUrl}">BASES (PDF, 2 MB)</a></div>`,
);

const detailHtml=(offerer='Ayuntamiento de Aulesti',plaza='Peón')=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Plaza:</span><span class="r01gContentSeccionTexto">${plaza}</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">¿Quién oferta?:</span><span class="r01gContentSeccionTexto">${offerer}</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Grupo:</span><span class="r01gContentSeccionTexto">AP</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Titulación:</span><span class="r01gContentSeccionTexto">Certificado de escolaridad o equivalente</span></div>`+
  `<a href="${basesUrl}">BASES (PDF, 2 MB)</a>`;

test('Aulesti discovery reads only Aulesti calls from the official IVAP search',()=>{
  assert.equal(new URL(AULESTI_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const listings=parseAulestiSearch(listingHtml());
  assert.equal(listings.length,1);
  assert.equal(listings[0].deadline,'2024-01-15');
  assert.equal(listings[0].startDate,'2023-12-15');
  assert.equal(listings[0].places,1);
  assert.equal(listings[0].documents[0].url,basesUrl);

  const other=card(detailUrl.replace('aulesti_peoi','other'),'Otro','Ofertante: Ayuntamiento de Otro Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)');
  assert.throws(()=>parseAulestiSearch(other));
});

test('Aulesti accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseAulestiSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseAulestiSearch('<body>Menú de empleo</body>'));
});

test('Aulesti maps IVAP records to the municipality and keeps historical calls closed',()=>{
  const listing=parseAulestiSearch(listingHtml())[0];
  const call=parseAulestiDetail(detailHtml(),listing,now);
  assert.equal(call.sourceId,'aulesti');
  assert.equal(call.organization,'Ayuntamiento de Aulesti');
  assert.equal(call.location,'Aulesti');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.deadline,'2024-01-15');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.documents.some(document=>document.url===basesUrl),true);
  assert.equal(call.acceptedQualifications.includes('eso'),false);
  assert.throws(()=>parseAulestiDetail(detailHtml('Ayuntamiento de Otro'),listing,now));
});

test('Aulesti marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseAulestiSearch(listingHtml('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-02-03');
  assert.equal(listing.startDate,'2027-01-07');
  const upcoming=parseAulestiDetail(detailHtml(),listing,now);
  assert.equal(upcoming.status,'Próximamente');
  assert.equal(parseAulestiDetail(detailHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseAulestiDetail(detailHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});
