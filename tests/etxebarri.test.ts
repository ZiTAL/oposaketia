import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ETXEBARRI_IVAP_SEARCH,parseEtxebarriSearch,parseEtxebarriDetail,dedupeEtxebarriCalls} from '../scripts/scrapers/etxebarri';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-22T00:00:00Z';
const deportesUrl='https://www.ivap.euskadi.eus/empleo_publico/tecnicoa-del-area-sociocultural-deportes/webivap00-a3lanesk/es/';
const interventorUrl='https://www.ivap.euskadi.eus/empleo_publico/interventora-y-creacion-de-una-bolsa-de-trabajo-de-interventora-tesoreroa/webivap00-a3lanesk/es/';
const legacyInterventorUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1679657740168/es_def/index.shtml';
const bobBasesUrl='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/02/09/II-513_cas.pdf';
const ivapBasesUrl='https://www.ivap.euskadi.eus/contenidos/empleo_publico/etxebarri_interventora/es_def/adjuntos/Bases_Etxebarri_Interventor-a.pdf';
const ivapTemarioUrl='https://www.ivap.euskadi.eus/contenidos/empleo_publico/etxebarri_interventora/es_def/adjuntos/Temario_Etxebarri_Interventor-a.pdf';
const rawBobBasesUrl='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2023/03/24/II-1396_cas.pdf#page=1';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const deportesListing=(state='cerrado')=>card(
  deportesUrl,
  'Técnico/a del Área Sociocultural (Deportes)',
  `Técnico/a del Área Sociocultural (Deportes) Ofertante: AYUNTAMIENTO DE ETXEBARRI (Bizkaia) Nº Plazas: 1 Tipo de contrato: Funcionaria/o ${state==='cerrado'?'Plazo de inscripción cerrado (04/05/2026 - 29/05/2026)':'Plazo sin comenzar (07/01/2027 - 03/02/2027)'} BASES`,
  `<div class="r01srItemMetaData"><a href="${bobBasesUrl}">BASES</a></div>`,
);

const interventorListing=()=>card(
  interventorUrl,
  'Interventor/a y creación de una bolsa de trabajo de Interventor/a- Tesorero/a',
  'Interventor/a y creación de una bolsa de trabajo de Interventor/a- Tesorero/a Ofertante: Ayuntamiento de Etxebarri (Bizkaia) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción cerrado (27/03/2023 - 19/04/2023) BASES (PDF, 548 KB)',
  `<div class="r01srItemMetaData"><a href="${ivapBasesUrl}">BASES (PDF, 548 KB)</a></div>`,
);

const legacyInterventorListing=()=>card(
  legacyInterventorUrl,
  'Plaza de interventor/a municipal en el Ayuntamiento de Etxebarri',
  'Plaza de interventor/a municipal en el Ayuntamiento de Etxebarri Ofertante: Ayuntamiento de Etxebarri (Etxebarri - Comunidad Autónoma del País Vasco) Nº Plazas: 0 Plazo de inscripción cerrado (24/03/2023 - 19/04/2023)',
);

const detailHtml=(title='Técnico/a del Área Sociocultural (Deportes)',offerer='AYUNTAMIENTO DE ETXEBARRI',bases=bobBasesUrl,plazas='1')=>
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">¿Quién oferta?:</div><div class="r01gContentSeccionTexto">${offerer}</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Plaza:</div><div class="r01gContentSeccionTexto">${title}</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Nº Plazas:</div><div class="r01gContentSeccionTexto">${plazas}</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Grupo:</div><div class="r01gContentSeccionTexto">A2</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Titulación:</div><div class="r01gContentSeccionTexto">Título de doctor/a.</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Perfil lingüístico:</div><div class="r01gContentSeccionTexto">Perfil lingüístico: 3, preceptivo</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Bases:</div><div class="r01gContentSeccionTexto"><a href="${bases}">BASES</a></div></div>`+
  `<a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetailHtml=(offerer='Ayuntamiento de Etxebarri',bases=rawBobBasesUrl)=>
  `<div id="divContenido"><h3>Plaza de interventor/a municipal en el Ayuntamiento de Etxebarri</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${offerer}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">Estar en posesión de la titulación académica oficial de licenciatura o grado en Derecho, Ciencias Políticas y de la Administración o equivalente.</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">19/04/2023</div></div>`+
  `<div class="bloqueAttach"><div class="cabecera">Enlaces de Interés:</div><div class="info"><a href="${bases}">Convocatoria</a></div></div></div>`;

test('Etxebarri discovery reads only Etxebarri calls from the official IVAP search',()=>{
  assert.equal(new URL(ETXEBARRI_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ETXEBARRI_IVAP_SEARCH,/Ayuntamiento%20de%20Etxebarri/);
  const listings=parseEtxebarriSearch(deportesListing()+legacyInterventorListing());
  assert.equal(listings.length,2);
  assert.equal(listings[0].deadline,'2026-05-29');
  assert.equal(listings[0].startDate,'2026-05-04');
  assert.equal(listings[0].places,1);
  assert.equal(listings[1].deadline,'2023-04-19');
  assert.equal(listings[1].startDate,'2023-03-24');
  assert.equal(listings[1].places,null);

  const etxebarria=card(
    deportesUrl.replace('tecnicoa-del-area-sociocultural-deportes','otro'),
    'Otro',
    'Otro Ofertante: Ayuntamiento de Etxebarria (Etxebarria - Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)',
  );
  const other=card(deportesUrl.replace('tecnicoa-del-area-sociocultural-deportes','otro'),'Otro','Ofertante: Ayuntamiento de Otro Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)');
  assert.throws(()=>parseEtxebarriSearch(etxebarria));
  assert.throws(()=>parseEtxebarriSearch(other));
});

test('Etxebarri accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseEtxebarriSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseEtxebarriSearch('<body>Menú de empleo</body>'));
});

test('Etxebarri maps the 2026 sports technician call with its official BOB bases document',()=>{
  const listing=parseEtxebarriSearch(deportesListing())[0];
  const call=parseEtxebarriDetail(detailHtml(),listing,now);
  assert.equal(call.sourceId,'etxebarri');
  assert.equal(call.organization,'Ayuntamiento de Etxebarri');
  assert.equal(call.location,'Etxebarri');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'Técnico/a del Área Sociocultural (Deportes)');
  assert.equal(call.deadline,'2026-05-29');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.equal(call.group,'A2');
  assert.equal(call.documents.some(document=>document.url===bobBasesUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===deportesUrl),false);
  assert.throws(()=>parseEtxebarriDetail(detailHtml(undefined,'AYUNTAMIENTO DE ETXEBARRIA'),listing,now));
});

test('Etxebarri maps the 2023 interventor call and keeps its IVAP-hosted bases and syllabus',()=>{
  const listing=parseEtxebarriSearch(interventorListing())[0];
  const call=parseEtxebarriDetail(detailHtml('Interventor/a y creación de una bolsa de trabajo de Interventor/a- Tesorero/a','Ayuntamiento de Etxebarri',`<a href="${ivapBasesUrl}">BASES (PDF, 548 KB)</a><a href="${ivapTemarioUrl}">TEMARIO (PDF, 47 KB)</a>`),listing,now);
  assert.equal(call.deadline,'2023-04-19');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.equal(call.documents.some(document=>document.url===ivapBasesUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===ivapTemarioUrl&&document.kind==='temario'),true);
});

test('Etxebarri reads legacy requirements, uses detail places and upgrades approved HTTP documents to HTTPS',()=>{
  const listing=parseEtxebarriSearch(legacyInterventorListing())[0];
  const call=parseEtxebarriDetail(legacyDetailHtml(),listing,now);
  assert.equal(call.title,'Plaza de interventor/a municipal en el Ayuntamiento de Etxebarri');
  assert.equal(call.deadline,'2023-04-19');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,null);
  assert.match(call.requirements.join(' '),/licenciatura o grado en Derecho/i);
  const bobUrl='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2023/03/24/II-1396_cas.pdf';
  assert.equal(call.documents.some(document=>document.url===bobUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===legacyInterventorUrl),false);

  const withPlaces=parseEtxebarriDetail(detailHtml('Puesto','Ayuntamiento de Etxebarri',bobBasesUrl,'2'),{...listing,places:null},now);
  assert.equal(withPlaces.places,2);
  assert.throws(()=>parseEtxebarriDetail(legacyDetailHtml('Ayuntamiento de Otro'),listing,now));
});

test('Etxebarri keeps the structured record when a legacy announcement describes the same interventor process',()=>{
  const structuredListing=parseEtxebarriSearch(interventorListing())[0];
  const structured=parseEtxebarriDetail(detailHtml('Interventor/a y creación de una bolsa de trabajo de Interventor/a- Tesorero/a','Ayuntamiento de Etxebarri',ivapBasesUrl),structuredListing,now);
  const legacyListing=parseEtxebarriSearch(legacyInterventorListing())[0];
  const legacy=parseEtxebarriDetail(legacyDetailHtml(),legacyListing,now);
  assert.equal(structured.deadline,legacy.deadline);
  assert.deepEqual(dedupeEtxebarriCalls([legacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeEtxebarriCalls([structured,legacy]).map(call=>call.id),[structured.id]);
});

test('Etxebarri marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseEtxebarriSearch(deportesListing('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-02-03');
  assert.equal(listing.startDate,'2027-01-07');
  assert.equal(parseEtxebarriDetail(detailHtml(),listing,now).status,'Próximamente');
  assert.equal(parseEtxebarriDetail(detailHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseEtxebarriDetail(detailHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Etxebarri scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('etxebarri'));
  assert.equal(sources.find(source=>source.id==='etxebarri')?.url,ETXEBARRI_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-etxebarri');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('etxebarri'));
  assert.equal(entry?.officialEmploymentUrl,ETXEBARRI_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['etxebarri']);
});
