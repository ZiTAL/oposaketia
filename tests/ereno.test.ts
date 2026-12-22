import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ERENO_IVAP_SEARCH,parseErenoSearch,parseErenoDetail,dedupeEreno} from '../scripts/scrapers/ereno';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-22T00:00:00Z';
const detailUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/ereno_other/es_def/index.shtml';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const basesUrl='https://www.ivap.euskadi.eus/contenidos/empleo_publico/ereno_other/es_def/adjuntos/Bases_Ereno.pdf';
const rawBobUrl='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/01/01/II-1_eus.pdf#page=2';
const bobUrl='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/01/01/II-1_eus.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const listingHtml=(state='cerrado')=>card(
  detailUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: Ayuntamiento de Ereño (Ereño - Bizkaia) Nº Plazas: 1 Tipo de contrato: Funcionaria/o ${state==='cerrado'?'Plazo de inscripción cerrado (21/04/2023 - 22/05/2023)':'Plazo sin comenzar (07/01/2027 - 03/02/2027)'} BASES`,
  `<div class="r01srItemMetaData"><a href="${basesUrl}">BASES</a></div>`,
);

const legacyListing=()=>card(
  legacyUrl,
  'empleo_publico_1700000000000',
  'empleo_publico_1700000000000 Ofertante: Ayuntamiento de Ereño (Ereño - Comunidad Autónoma del País Vasco) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (21/04/2023 - 22/05/2023)',
);

const detailHtml=(title='Auxiliar administrativo/a',offerer='AYUNTAMIENTO DE EREÑO',bases=rawBobUrl,plazas='1')=>
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">¿Quién oferta?:</div><div class="r01gContentSeccionTexto">${offerer}</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Plaza:</div><div class="r01gContentSeccionTexto">${title}</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Nº Plazas:</div><div class="r01gContentSeccionTexto">${plazas}</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Grupo:</div><div class="r01gContentSeccionTexto">C2</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Titulación:</div><div class="r01gContentSeccionTexto">Graduado escolar o equivalente.</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Perfil lingüístico:</div><div class="r01gContentSeccionTexto">PL1 Preceptivo.</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Bases:</div><div class="r01gContentSeccionTexto"><a href="${bases}">BASES</a></div></div>`;

const legacyDetailHtml=(heading='1 plaza de Auxiliar administrativo en el Ayuntamiento de Ereño',offerer='Ayuntamiento de Ereño',bases=rawBobUrl)=>
  `<div id="divContenido"><h3>${heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${offerer}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">Graduado escolar o equivalente. Perfil Lingüístico 1 de euskera.</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">22/05/2023</div></div>`+
  `<div class="bloqueAttach"><div class="cabecera">Enlaces de Interés:</div><div class="info"><a href="${bases}">Convocatoria</a></div></div></div>`;

test('Ereño discovery reads only Ereño calls from the official IVAP search',()=>{
  assert.equal(new URL(ERENO_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ERENO_IVAP_SEARCH,/Ayuntamiento%20de%20Ere%C3%B1o/);
  const listings=parseErenoSearch(listingHtml());
  assert.equal(listings.length,1);
  assert.equal(listings[0].deadline,'2023-05-22');
  assert.equal(listings[0].startDate,'2023-04-21');
  assert.equal(listings[0].places,1);

  const basque=card(
    'https://www.ivap.euskadi.eus/empleo_publico/ereno_other/webivap00-a3lanesk/eu/',
    'Administrari laguntzailea',
    'Administrari laguntzailea Ofertante: Ereñoko Udala (Ereño - Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)',
  );
  assert.equal(parseErenoSearch(basque).length,1);

  const other=card(detailUrl.replace('ereno_other','other'),'Otro','Ofertante: Ayuntamiento de Otro Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)');
  assert.throws(()=>parseErenoSearch(other));
});

test('Ereño accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseErenoSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseErenoSearch('<body>Menú de empleo</body>'));
});

test('Ereño maps IVAP records to the municipality and upgrades approved HTTP document links',()=>{
  const listing=parseErenoSearch(listingHtml())[0];
  const call=parseErenoDetail(detailHtml(),listing,now);
  assert.equal(call.sourceId,'ereno');
  assert.equal(call.organization,'Ayuntamiento de Ereño');
  assert.equal(call.location,'Ereño');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.deadline,'2023-05-22');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.match(call.requirements.join(' '),/PL1 Preceptivo/i);
  assert.equal(call.documents.some(document=>document.url===bobUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===detailUrl),false);
  assert.throws(()=>parseErenoDetail(detailHtml(undefined,'AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Ereño reads legacy generic headings, requirements, places and deadlines',()=>{
  const listing=parseErenoSearch(legacyListing())[0];
  const call=parseErenoDetail(legacyDetailHtml(),listing,now);
  assert.equal(call.sourceId,'ereno');
  assert.equal(call.title,'1 plaza de Auxiliar administrativo en el Ayuntamiento de Ereño');
  assert.equal(call.deadline,'2023-05-22');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.match(call.requirements.join(' '),/Graduado escolar/i);
  assert.equal(call.documents.some(document=>document.url===bobUrl&&document.kind==='bases'),true);
  assert.throws(()=>parseErenoDetail(legacyDetailHtml(undefined,'Ayuntamiento de Otro'),listing,now));
});

test('Ereño removes a legacy duplicate in favour of a structured record with the same bases',()=>{
  const legacy=parseErenoDetail(legacyDetailHtml(),parseErenoSearch(legacyListing())[0],now);
  const structured=parseErenoDetail(detailHtml(),parseErenoSearch(listingHtml())[0],now);
  assert.deepEqual(dedupeEreno([legacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeEreno([structured,legacy]).map(call=>call.id),[structured.id]);
});

test('Ereño marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseErenoSearch(listingHtml('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-02-03');
  assert.equal(listing.startDate,'2027-01-07');
  assert.equal(parseErenoDetail(detailHtml(),listing,now).status,'Próximamente');
  assert.equal(parseErenoDetail(detailHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseErenoDetail(detailHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Ereño scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('ereno'));
  assert.equal(sources.find(source=>source.id==='ereno')?.url,ERENO_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-ereno');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('ereno'));
  assert.equal(entry?.officialEmploymentUrl,ERENO_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['ereno']);
});
