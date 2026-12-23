import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ESPARZA_DE_SALAZAR_IVAP_SEARCH,
  ESPARTZA_ZARAITZU_IVAP_SEARCH,
  ESPARZA_DE_SALAZAR_ESPARTZA_ZARAITZU_IVAP_SEARCH,
  ESPARZA_DE_SALAZAR_ESPARTZA_ZARAITZU_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ESPARZA_DE_SALAZAR_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ESPARTZA_ZARAITZU_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ESPARZA_DE_SALAZAR_ESPARTZA_ZARAITZU_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ESPARZA_DE_SALAZAR_ESPARTZA_ZARAITZU_UNSPACED_IVAP_SEARCH,
  ESPARZAKO_UDALA_IVAP_SEARCH,
  ESPARTZAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_ESPARZA_DE_SALAZAR_IVAP_SEARCH,
  UDALA_DE_ESPARTZA_ZARAITZU_IVAP_SEARCH,
  ESPARZA_IVAP_SEARCHES,
  parseEsparzaSearch,
  parseEsparzaDetail,
  dedupeEsparzaCalls,
  scrapeEsparza,
} from '../scripts/scrapers/esparza';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/emplado-servicios-multiples-esparza/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2014/119/Anuncio-24/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/esparza_aux_adm/es_def/adjuntos/Temario_Esparza.pdf';
const municipalBasesHttp='http://www.esparzadesalazar.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE ESPARZA DE SALAZAR')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Esparza de Salazar - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Esparza de Salazar',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Esparza de Salazar Ofertante: Ayuntamiento de Esparza de Salazar (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE ESPARZA DE SALAZAR')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Empleado/a de servicios múltiples')+
  field('Puesto','Empleado/a de servicios múltiples')+
  field('Nº Plazas','1')+
  field('Clase','Funcionaria/o')+
  field('Tipo de contrato','Funcionaria/o')+
  field('Grupo','D')+
  field('Titulación','Título de Graduado Escolar, Formación Profesional de primer grado o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico: 2, preceptivo.')+
  field('Otros requisitos','Carnet de conducir clase B.')+
  field('Presencial','Las instancias se presentarán en el Registro General durante 30 días naturales desde la publicación en el BON.')+
  field('Plazo','31/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Esparza de Salazar'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Esparza de Salazar / Espartza Zaraitzu IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ESPARZA_DE_SALAZAR_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ESPARZA_DE_SALAZAR_IVAP_SEARCH,/rrhhSponsor\.EQ\.ESPARZA%20DE%20SALAZAR,rrhhEndDate/);
  assert.match(ESPARTZA_ZARAITZU_IVAP_SEARCH,/rrhhSponsor\.EQ\.ESPARTZA%20ZARAITZU,rrhhEndDate/);
  assert.match(ESPARZA_DE_SALAZAR_ESPARTZA_ZARAITZU_IVAP_SEARCH,/rrhhSponsor\.EQ\.ESPARZA%20DE%20SALAZAR%20%2F%20ESPARTZA%20ZARAITZU,rrhhEndDate/);
  assert.match(ESPARZA_DE_SALAZAR_ESPARTZA_ZARAITZU_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.ESPARZA%20DE%20SALAZAR%2FESPARTZA%20ZARAITZU,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ESPARZA_DE_SALAZAR_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ESPARZA%20DE%20SALAZAR,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ESPARTZA_ZARAITZU_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ESPARTZA%20ZARAITZU,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ESPARZA_DE_SALAZAR_ESPARTZA_ZARAITZU_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ESPARZA%20DE%20SALAZAR%20%2F%20ESPARTZA%20ZARAITZU,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ESPARZA_DE_SALAZAR_ESPARTZA_ZARAITZU_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ESPARZA%20DE%20SALAZAR%2FESPARTZA%20ZARAITZU,rrhhEndDate/);
  assert.match(ESPARZAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ESPARZAKO%20UDALA,rrhhEndDate/);
  assert.match(ESPARTZAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ESPARTZAKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_ESPARZA_DE_SALAZAR_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20ESPARZA%20DE%20SALAZAR,rrhhEndDate/);
  assert.match(UDALA_DE_ESPARTZA_ZARAITZU_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20ESPARTZA%20ZARAITZU,rrhhEndDate/);
  assert.equal(ESPARZA_IVAP_SEARCHES.length,12);
  assert.ok(recurringSourceIds.includes('esparza'));
  const source=sources.find(item=>item.id==='esparza');
  assert.equal(source?.url,ESPARZA_DE_SALAZAR_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios de la Comarca de Sangüesa/i);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      officialHistoricalCalls?:{year:number;title:string;detailUrl?:string;detailSha256:string;dataUrl?:string;dataSha256:string;bulletinUrl:string;bulletinSha256:string;startDate?:string;endDate?:string;note?:string}[];
      municipalHomepageSha256?:string;municipalLegalNoticeSha256?:string;municipalRobotsSha256?:string;municipalSitemapSha256?:string;
      municipalPagesApiCount?:number;municipalPostsApiCount?:number;electronicSeatOutcome?:string;historicalBasesOutcome?:string;note?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-095');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('esparza'));
  assert.equal(entry?.officialEmploymentUrl,ESPARZA_DE_SALAZAR_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-23');
  assert.equal(review?.url,ESPARZA_DE_SALAZAR_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,ESPARZA_DE_SALAZAR_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['esparza']);
  assert.match(review?.priorReview??'',/2026-12-01T15:26:00Z/);
  assert.match(review?.priorReview??'',/municipal-site-verified-notice-board-403-shared-historical-bases-404/);
  assert.match(review?.priorReview??'',/https:\/\/www\.esparzadesalazar\.es\//);
  assert.match(review?.note??'',/12 exact sponsor labels/);
  assert.match(review?.note??'',/Mancomunidad de Servicios de la Comarca de Sangüesa/);
  assert.match(review?.note??'',/BON 2014\/119\/24/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,ESPARZA_DE_SALAZAR_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'a09d13004cd9435a35f45f8792017eada2a7f9ece08ade76b1837da2de27b0c5');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.ESPARZA%20DE%20SALAZAR;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'ba708f731b9342cde9be149d8f32f507c950a34c8fbebf568657cd6893a45ac4');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,12);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'ESPARZA DE SALAZAR','ESPARTZA ZARAITZU','ESPARZA DE SALAZAR / ESPARTZA ZARAITZU','ESPARZA DE SALAZAR/ESPARTZA ZARAITZU',
    'AYUNTAMIENTO DE ESPARZA DE SALAZAR','AYUNTAMIENTO DE ESPARTZA ZARAITZU',
    'AYUNTAMIENTO DE ESPARZA DE SALAZAR / ESPARTZA ZARAITZU','AYUNTAMIENTO DE ESPARZA DE SALAZAR/ESPARTZA ZARAITZU',
    'ESPARZAKO UDALA','ESPARTZAKO UDALA','UDALA DE ESPARZA DE SALAZAR','UDALA DE ESPARTZA ZARAITZU',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'c3deb49a6c834bfa659ddc0accd7005b18dfb894b793703d9ec0fc36d2fd76aa');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'fa18724f22e4b3ee6687b6c04ba4f1b8bc24f6eaa63d9455ae6dff72472f6704');
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchSha256,'05980a452bdfaaa25143ac5343013d6b4351476c343d25284294a50564fef3c3');
  assert.equal(review?.ivapSearchVariants?.[11]?.allTimeSearchSha256,'faa01f6bf6d38e96fbfba135a62afc99bc6e4bcf9ce146ad874a7f6cea5dcd25');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2014);
  assert.equal(historical[0]?.title,'Convocatoria elección Juez Paz titular y sustituto en Esparza de Salazar.');
  assert.equal(historical[0]?.detailSha256,'4078ab06f024117d8a4f7daf098cc0295ad498a08c868ace65ece926fb80fed0');
  assert.equal(historical[0]?.dataSha256,'c6c24b1692a1e5e68f9b1e096ce5b1f74ab10cafde02e92b0c00dd4c84c9145b');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/119/24');
  assert.equal(historical[0]?.bulletinSha256,'267981490c445b756d61069f9a9e790ff8338e8e6b180a98bce13b2572011636');
  assert.equal(historical[0]?.startDate,'2014-06-20');
  assert.equal(historical[0]?.endDate,'2014-07-07');
  assert.match(historical[0]?.note??'',/L1408513/);
  assert.equal(review?.municipalHomepageSha256,'08aa7cdceb206e95aa203a5676d28d35cc909342d471b9c871da3ef82634b896');
  assert.equal(review?.municipalLegalNoticeSha256,'5689bb03a670eadbb15a91a532ebd964d1275682a6797d975e0d7bc24f6d1e33');
  assert.equal(review?.municipalRobotsSha256,'f4a9dd87099fe74a1fee4795af578fa2c19f4060a20fbfe12446f73d1a126673');
  assert.equal(review?.municipalSitemapSha256,'408ef7de19c0272fd1b122530dbc4d9104141feecff6293170116f97583c606b');
  assert.equal(review?.municipalPagesApiCount,33);
  assert.equal(review?.municipalPostsApiCount,2);
  assert.equal(review?.electronicSeatOutcome,'cloudflare-403');
  assert.equal(review?.historicalBasesOutcome,'not-found-404');
});

test('Esparza accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseEsparzaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseEsparzaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseEsparzaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseEsparzaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'ESPARZA DE SALAZAR',
    'ESPARTZA ZARAITZU',
    'ESPARZA DE SALAZAR / ESPARTZA ZARAITZU',
    'ESPARZA DE SALAZAR/ESPARTZA ZARAITZU',
    'AYUNTAMIENTO DE ESPARZA DE SALAZAR',
    'AYUNTAMIENTO DE ESPARTZA ZARAITZU',
    'AYUNTAMIENTO DE ESPARZA DE SALAZAR / ESPARTZA ZARAITZU',
    'AYUNTAMIENTO DE ESPARZA DE SALAZAR/ESPARTZA ZARAITZU',
    'ESPARZAKO UDALA',
    'ESPARTZAKO UDALA',
    'UDALA DE ESPARZA DE SALAZAR',
    'UDALA DE ESPARTZA ZARAITZU',
    'Ayuntamiento de Esparza de Salazar',
    'Ayuntamiento de Espartza Zaraitzu',
    'Ayuntamiento Villa de Esparza de Salazar',
    'Ayuntamiento de la Villa de Esparza de Salazar',
    'Esparza de Salazar (Navarra)',
    'Espartza Zaraitzu (Navarra)',
    'Ayuntamiento de Esparza de Salazar (Navarra)',
    'Esparzako Udala',
    'Espartzako Udala',
  ])
    assert.equal(parseEsparzaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Güesa',
    'Gallués',
    'Sarriés',
    'Oronz',
    'Ezcároz',
    'Jaurrieta',
    'Mancomunidad de Servicios de la Comarca de Sangüesa',
    'Mancomunidad de Servicios Sociales de Base zona Esparza',
    'Junta General del Valle de Salazar',
    'Agrupación de Ayuntamientos de Ezcároz, Jaurrieta y Oronz',
    'Concejo de Esparza',
    'Esparza de Salazar del Campo',
    'Ayuntamiento de Esparza de Salazar de Otro',
    'Esparza de Salazar / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseEsparzaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Esparza maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseEsparzaSearch(cardAdmin())[0];
  const call=parseEsparzaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'esparza');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Esparza de Salazar / Espartza Zaraitzu');
  assert.equal(call.location,'Esparza de Salazar / Espartza Zaraitzu');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Empleado/a de servicios múltiples');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.equal(call.group,'D');
  assert.match(call.educationText,/Graduado Escolar/i);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.match(call.requirements.join(' '),/Perfil lingüístico: 2/i);
  assert.match(call.requirements.join(' '),/Registro General/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [temario,'temario'],
    [bases,'bases'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2014/119/Anuncio-24/','bases'],
    ['https://www.esparzadesalazar.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseEsparzaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseEsparzaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Esparza','Mancomunidad de Servicios de la Comarca de Sangüesa','Junta General del Valle de Salazar','Ayuntamiento de Esparza de Salazar de Otro','Ayuntamiento de Otro'])
    assert.throws(()=>parseEsparzaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Esparza keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseEsparzaSearch(cardLegacy())[0];
  const mismatched=parseEsparzaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Esparza de Salazar'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Esparza de Salazar');
  assert.equal(mismatched.organization,'Ayuntamiento de Esparza de Salazar / Espartza Zaraitzu');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseEsparzaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Esparza de Salazar',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseEsparzaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Esparza de Salazar'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseEsparzaSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE ESPARZA DE SALAZAR (Esparza de Salazar - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseEsparzaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseEsparzaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Esparza de Salazar',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeEsparzaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeEsparzaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Esparza rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeEsparza(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Esparza accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ESPARZA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeEsparza(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ESPARZA_DE_SALAZAR_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...ESPARZA_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeEsparza(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
