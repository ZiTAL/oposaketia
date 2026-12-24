import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  LANTZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LANTZ_IVAP_SEARCH,
  LANTZEKO_UDALA_IVAP_SEARCH,
  LANTZKO_UDALA_IVAP_SEARCH,
  UDALA_DE_LANTZ_IVAP_SEARCH,
  LANTZ_LANTZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LANTZ_LANTZ_IVAP_SEARCH,
  LANTZ_IVAP_SEARCHES,
  parseLantzSearch,
  parseLantzDetail,
  dedupeLantzCalls,
  scrapeLantz,
} from '../scripts/scrapers/lantz';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-lantz/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/48';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/20/Anuncio-93/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/lantz_peon/es_def/adjuntos/Temario_Lantz.pdf';
const municipalBasesHttp='http://www.lantz.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE LANTZ')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Lantz - Navarra) Nº Plazas: 1 Tipo de contrato: Laboral temporal Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Lantz',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Lantz Ofertante: Ayuntamiento de Lantz (Navarra) Nº Plazas: 0 Tipo de contrato: Laboral temporal Plazo de inscripción cerrado (07/06/2026 - 06/07/2026)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE LANTZ')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Peón de servicios múltiples')+
  field('Puesto','Peón de servicios múltiples')+
  field('Nº Plazas','1')+
  field('Clase','Laboral temporal')+
  field('Tipo de contrato','Laboral temporal')+
  field('Grupo','E')+
  field('Titulación','Certificado de escolaridad o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico: 2, preceptivo.')+
  field('Otros requisitos','Carnet de conducir clase B.')+
  field('Presencial','Las instancias se presentarán en el Registro General durante 15 días hábiles desde la publicación en el BON.')+
  field('Plazo','31/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Lantz'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Certificado de escolaridad o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2026'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Lantz IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(LANTZ_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(LANTZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.LANTZ,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_LANTZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20LANTZ,rrhhEndDate/);
  assert.match(LANTZEKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.LANTZEKO%20UDALA,rrhhEndDate/);
  assert.match(LANTZKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.LANTZKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_LANTZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20LANTZ,rrhhEndDate/);
  assert.match(LANTZ_LANTZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.LANTZ%20%2F%20LANTZ,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_LANTZ_LANTZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20LANTZ%20%2F%20LANTZ,rrhhEndDate/);
  assert.equal(LANTZ_IVAP_SEARCHES.length,7);
  assert.ok(recurringSourceIds.includes('lantz'));
  const source=sources.find(item=>item.id==='lantz');
  assert.equal(source?.url,LANTZ_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Sociales de Base de Ultzama/);
  assert.match(source?.coverage??'',/LANTZEKO UDALA/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;note?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;note?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      officialHistoricalCalls?:{year:number;title:string;detailUrl?:string;detailSha256:string;dataUrl?:string;dataSha256:string;bulletinUrl:string;bulletinSha256:string;startDate?:string;endDate?:string;note?:string}[];
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;municipalAllOrganoResults?:number;municipalTitleNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];note:string};
      registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      municipalSitemapUrl?:string;municipalSitemapSha256?:string;municipalPageSitemapUrl?:string;municipalPageSitemapSha256?:string;
      municipalPostSitemapUrl?:string;municipalPostSitemapSha256?:string;
      municipalPostsApiUrl?:string;municipalPostsApiSha256?:string;municipalPagesApiUrl?:string;municipalPagesApiSha256?:string;
      municipalCategoriesApiUrl?:string;municipalCategoriesApiSha256?:string;municipalServicesUrl?:string;municipalServicesSha256?:string;
      publicInformationUrl?:string;publicInformationSha256?:string;municipalEmploymentListingNote?:string;
      guessedCouncilSeatUrl?:string;guessedCouncilSeatOutcome?:string;guessedCouncilSeatSha256?:string;
      electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-140');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('lantz'));
  assert.equal(entry?.officialEmploymentUrl,LANTZ_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  assert.match(entry?.note??'',/zazpi kontsulta/);
  assert.match(entry?.note??'',/2015eko Juez de Paz/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,LANTZ_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,LANTZ_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['lantz']);
  assert.match(review?.priorReview??'',/2026-12-01T08:37:46Z/);
  assert.match(review?.priorReview??'',/no-municipal-staff-call-verified/);
  assert.match(review?.priorReview??'',/https:\/\/lantz\.es\/menu\//);
  assert.match(review?.note??'',/seven exact sponsor labels/);
  assert.match(review?.note??'',/LANTZEKO UDALA/);
  assert.match(review?.note??'',/Mancomunidad de Servicios Sociales de Base de Ultzama/);
  assert.match(review?.note??'',/BON 2015\/20\/93/);
  assert.match(review?.note??'',/L1500810/);
  assert.match(review?.note??'',/90 notices/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,LANTZ_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'d9aa4a2f18a935431ed671d37aa41fc371dc7637ea2d1473ff2357b336c739cd');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.LANTZ;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'e4ec38c3d09702bd0e86ef0f07da0b7dfabbc0f1ce9c8199ca60f39fb1f5f83d');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,7);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'LANTZ','AYUNTAMIENTO DE LANTZ','LANTZEKO UDALA','LANTZKO UDALA',
    'UDALA DE LANTZ','LANTZ / LANTZ','AYUNTAMIENTO DE LANTZ / LANTZ',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'4076a40c59d3cb3c876d3c310de10b16a1ffc894c43579842d1b061c9a668136');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'ef73ca82f45cdaeedb259e5b9a076ecdaf477afb54ad363d119dea00d608f712');
  assert.equal(review?.ivapSearchVariants?.[6]?.activeSearchSha256,'f3072b2ab6f7405855b7695e60c6009d871e24ae373239204053be7718d254f7');
  assert.equal(review?.ivapSearchVariants?.[6]?.allTimeSearchSha256,'4ecad16580a42474928fd2ce7a741a678614020f27498230906b09fc06cde2ee');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2015);
  assert.equal(historical[0]?.title,'Vacante de Juez de Paz en Lantz');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/vacante-de-juez-de-paz-en-lantz/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'928ee3656a73ae4cdf09410efbecc8b0d13aa4843819343c982e8d0ee042166c');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/lantz_juez/es_def/data/es_r01d0pd14b39fc98ef190bc61e9b9e4929b8f9f0b1');
  assert.equal(historical[0]?.dataSha256,'26a4d1f72dffa50355296665232d5dfb3219dc4012414600aad6f080869750c9');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2015/20/93');
  assert.equal(historical[0]?.bulletinSha256,'8fc511f3565359923ec8b851a74362054f2a16811f50e35cdf0113c27019d6c7');
  assert.equal(historical[0]?.startDate,'2015-01-31');
  assert.equal(historical[0]?.endDate,'2015-02-18');
  assert.match(historical[0]?.note??'',/L1500810/);
  assert.match(historical[0]?.note??'',/municipal offices/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,0);
  assert.equal(bon?.municipalTitleResults,5);
  assert.equal(bon?.municipalAllOrganoResults,90);
  assert.deepEqual(bon?.municipalTitleNotices?.map(row=>row.noticeCode),['L1905218','L2314495','L1500810','L1017044','L0608795']);
  assert.match(bon?.note??'',/No current municipal selection call/);
  assert.match(bon?.note??'',/plantilla orgánica/);
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'https://lantz.es/');
  assert.equal(review?.municipalHomepageSha256,'f4eef7dc12f2d510a877d184ba10a6a793b6a2ad1a6f82a2dc7a54aac363c39b');
  assert.equal(review?.municipalRobotsSha256,'f3832ac551913cf0a84b48c2163515af095b0c49c01504fa400c3cc6bfff636a');
  assert.equal(review?.municipalSitemapSha256,'997d0a76397f338d67b72bbcd1d2bb84b6f27b6ff490131cebaf58b8f7e28d07');
  assert.equal(review?.municipalPageSitemapSha256,'069294fff0a9044759b22a248942f0fad3abc2049adb4fe13a34685497b1cf7a');
  assert.equal(review?.municipalPostSitemapSha256,'e79152a4e57ddc9b4260ca9f990c1de7804e5d50caec9731f9c4b1f055c818cd');
  assert.equal(review?.municipalPostsApiSha256,'bea58756825aa4be78dac043c19b14ec5d96c504da05364b5f80bf6ed442e66c');
  assert.equal(review?.municipalPagesApiSha256,'be74f480b11eadc1648fe8d74b8a33dfbc4090172de7f72c6debe822466b5c24');
  assert.equal(review?.municipalCategoriesApiSha256,'dfa8ea434523c5d6fd454e232ccc87498d8b61e7fdac24cacd9d1955c4ac181d');
  assert.match(review?.municipalEmploymentListingNote??'',/no municipal scraper is added/);
  assert.equal(review?.guessedCouncilSeatUrl,'https://lantz.sedelectronica.es/');
  assert.equal(review?.guessedCouncilSeatOutcome,'generic-indeterminate-not-authenticated');
  assert.equal(review?.guessedCouncilSeatSha256,'d97aad9cf0d17e362084a4c8d98efcc8da81ce323e30ca7ab7561e0a3e2c926f');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
});

test('Lantz accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseLantzSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseLantzSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseLantzSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseLantzSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'LANTZ',
    'AYUNTAMIENTO DE LANTZ',
    'LANTZEKO UDALA',
    'LANTZKO UDALA',
    'UDALA DE LANTZ',
    'LANTZ / LANTZ',
    'AYUNTAMIENTO DE LANTZ / LANTZ',
    'Ayuntamiento de Lantz',
    'Lantz (Navarra)',
    'Ayuntamiento de Lantz (Navarra)',
    'Lantzeko Udala',
    'Lantzko Udala',
  ])
    assert.equal(parseLantzSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Servicios Sociales de Base de Ultzama, Basaburua, Odieta, Atez, Anue y Lantz',
    'Mancomunidad de Aguas',
    'Ayuntamientos del Valle de Anue, Odieta y Lantz',
    'Concejo de Lantz',
    'Agrupación de Lantz',
    'Lantz del Campo',
    'Ayuntamiento de Lantz de Otro',
    'Lantz / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseLantzSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Lantz maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseLantzSearch(cardAdmin())[0];
  const call=parseLantzDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'lantz');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Lantz');
  assert.equal(call.location,'Lantz');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Peón de servicios múltiples');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.equal(call.group,'E');
  assert.match(call.educationText,/Certificado de escolaridad/i);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.match(call.requirements.join(' '),/Perfil lingüístico: 2/i);
  assert.match(call.requirements.join(' '),/Registro General/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]).sort(),[
    ['https://bon.navarra.es/es/anuncio/-/texto/2026/75/48','bases'],
    ['https://www.ivap.euskadi.eus/contenidos/empleo_publico/lantz_peon/es_def/adjuntos/Temario_Lantz.pdf','temario'],
    ['https://www.lantz.es/media/2027/01/bases.pdf','bases'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/20/Anuncio-93/','bases'],
  ].sort());
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseLantzDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseLantzDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Mancomunidad de Servicios Sociales de Base de Ultzama, Basaburua, Odieta, Atez, Anue y Lantz',
    'Mancomunidad de Aguas',
    'Ayuntamientos del Valle de Anue, Odieta y Lantz',
    'Concejo de Lantz',
    'Ayuntamiento de Lantz de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseLantzDetail(detailStructured(offerer),listing,now),offerer);
});

test('Lantz keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseLantzSearch(cardLegacy())[0];
  const mismatched=parseLantzDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Lantz'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Lantz');
  assert.equal(mismatched.organization,'Ayuntamiento de Lantz');
  assert.equal(mismatched.deadline,'2026-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseLantzDetail(legacyDetail({heading:'1 plaza de Peón de Servicios Múltiples en el Ayuntamiento de Lantz',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseLantzDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Lantz'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Certificado de escolaridad/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),['https://bon.navarra.es/es/anuncio/-/texto/2026/75/48']);

  const bareListing=parseLantzSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE LANTZ (Lantz - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2026 - 06/07/2026)',
  ))[0];
  const sameStructured=parseLantzDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseLantzDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Lantz',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeLantzCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeLantzCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Lantz rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeLantz(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Lantz accepts the explicit empty active result without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(LANTZ_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeLantz(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([[callUrl,detailStructured()]]);
  for(const url of LANTZ_IVAP_SEARCHES)pages.set(url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>');
  pages.set(LANTZ_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>');
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeLantz(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
