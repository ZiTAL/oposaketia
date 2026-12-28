import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ODIETA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ODIETA_IVAP_SEARCH,
  ODIETAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_ODIETA_IVAP_SEARCH,
  ODIETA_ODIETA_IVAP_SEARCH,
  ODIETA_ODIETA_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ODIETA_ODIETA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ODIETA_ODIETA_UNSPACED_IVAP_SEARCH,
  ODIETA_IVAP_SEARCHES,
  parseOdietaSearch,
  parseOdietaDetail,
  dedupeOdietaCalls,
  scrapeOdieta,
} from '../scripts/scrapers/odieta';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-odieta/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/odieta_peon/es_def/adjuntos/Temario_Odieta.pdf';
const municipalBasesHttp='http://sedeelectronica.odieta.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE ODIETA')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Odieta - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Odieta',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Odieta Ofertante: Ayuntamiento de Odieta (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE ODIETA')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Peón de servicios múltiples')+
  field('Puesto','Peón de servicios múltiples')+
  field('Nº Plazas','1')+
  field('Clase','Funcionaria/o')+
  field('Tipo de contrato','Funcionaria/o')+
  field('Grupo','E')+
  field('Titulación','Título de Graduado Escolar, Formación Profesional de primer grado o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico: 2, preceptivo.')+
  field('Otros requisitos','Carnet de conducir clase B.')+
  field('Presencial','Las instancias se presentarán en el Registro General durante 30 días naturales desde la publicación en el BON.')+
  field('Plazo','31/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Odieta'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Odieta IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ODIETA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'ODIETA','AYUNTAMIENTO%20DE%20ODIETA',
    'ODIETAKO%20UDALA','UDALA%20DE%20ODIETA',
    'ODIETA%20%2F%20ODIETA','ODIETA%2FODIETA',
    'AYUNTAMIENTO%20DE%20ODIETA%20%2F%20ODIETA','AYUNTAMIENTO%20DE%20ODIETA%2FODIETA',
  ];
  const urls=[
    ODIETA_IVAP_SEARCH,AYUNTAMIENTO_DE_ODIETA_IVAP_SEARCH,
    ODIETAKO_UDALA_IVAP_SEARCH,UDALA_DE_ODIETA_IVAP_SEARCH,
    ODIETA_ODIETA_IVAP_SEARCH,ODIETA_ODIETA_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_ODIETA_ODIETA_IVAP_SEARCH,AYUNTAMIENTO_DE_ODIETA_ODIETA_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(ODIETA_IVAP_SEARCHES.length,8);
  assert.deepEqual([...ODIETA_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('odieta'));
  const source=sources.find(item=>item.id==='odieta');
  assert.equal(source?.url,ODIETA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Anocíbar \/ Anotzibar/);
  assert.match(source?.coverage??'',/ODIETAKO UDALA/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;note?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;note?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;
      officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;officialDataCatalogSeparateMatches?:number;
      officialHistoricalCalls?:{year:number;title:string;bulletinUrl:string;bulletinSha256:string;noticeCode?:string;publishedAt?:string;vacancy?:{title:string;level:string;regime:string;workingDay:string;destination:string;requiredQualification:string;mandatoryLanguages:string;places:number};procedure?:string;appointment?:{bulletinUrl:string;bulletinSha256:string;noticeCode:string;publishedDate:string;note:string};note:string}[];
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;organizer?:string;note:string}[];municipalTitleNotices:unknown[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageOutcome?:string;municipalEmploymentListingNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-186');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('odieta'));
  assert.equal(entry?.officialEmploymentUrl,ODIETA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/zortzi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/BON 2022\/225\/17/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,ODIETA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,ODIETA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['odieta']);
  assert.match(review?.priorReview??'',/2026-12-21/);
  assert.match(review?.priorReview??'',/original selection bases and their requirements, application period, and syllabus could not be verified/);
  assert.match(review?.note??'',/eight exact sponsor labels/);
  assert.match(review?.note??'',/Anocíbar \/ Anotzibar/);
  assert.match(review?.note??'',/BON 2022\/225\/17/);
  assert.match(review?.note??'',/L2214663/);
  assert.match(review?.note??'',/L2311058/);
  assert.match(review?.note??'',/16 historical notices for organizer ODIETA/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,ODIETA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'f73c12f80467a9bdee7bb8e62c7028abcd6b76567b9773d4264337cba041477e');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.ODIETA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'ad9ba0b5e10464302aa621b0c21e5911981095c256826bf0540ef575af03f383');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,8);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'ODIETA','AYUNTAMIENTO DE ODIETA','ODIETAKO UDALA','UDALA DE ODIETA',
    'ODIETA / ODIETA','ODIETA/ODIETA','AYUNTAMIENTO DE ODIETA / ODIETA','AYUNTAMIENTO DE ODIETA/ODIETA',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
    assert.ok(variant.activeSearchUrl.includes('rrhhEndDate.GTE.TODAY'));
    assert.ok(!variant.allTimeSearchUrl.includes('rrhhEndDate'));
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'6be676e9b9747687e6cffd57780f8bb48080974d3b6b48a4a5217a79e37e90c9');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'c7afd3a566912a22245de765251c3bc6b9056cddcfed5c49a1e63e353a751a01');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchUrl,ODIETAKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'d089835a9ea7a676b13a7d66e10ed79e82c84b0e409b4521bc8abd3557d9c02b');
  assert.equal(review?.ivapSearchVariants?.[2]?.allTimeSearchSha256,'e5f23d889775dbd562cbd9175c063841e1af23e9121ccee85a40631cf36b14d3');
  assert.equal(review?.ivapSearchVariants?.[3]?.activeSearchUrl,UDALA_DE_ODIETA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchUrl,ODIETA_ODIETA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchSha256,'04088dd61796ffc8fcb0fdf26039e0d1d0639e64bbbc0708dca06c90ba15592d');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchUrl,ODIETA_ODIETA_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'5da7ba807dce9214871ada129bfa0c70eeaf363d116078c689de48f838862303');
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchUrl,AYUNTAMIENTO_DE_ODIETA_ODIETA_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchSha256,'a2bbd2e19e5b2f302bde5adbb67dc50466fce2ec7522d95936f24958cc65d469');
  assert.equal(review?.ivapSearchVariants?.[7]?.allTimeSearchSha256,'a0e30a807c88b024c97bbdc856937d89c9ac6e6684393d1d36376e1999065917');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2022);
  assert.equal(historical[0]?.title,'Oficial administrativa · concurso de méritos de estabilización');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2022/225/17');
  assert.equal(historical[0]?.bulletinSha256,'594c6318722125436a16c050d1f1dc00c5044a7ef125054a752227e8254b87b4');
  assert.equal(historical[0]?.noticeCode,'L2214663');
  assert.equal(historical[0]?.publishedAt,'2022-11-14');
  assert.equal(historical[0]?.vacancy?.title,'Oficial administrativa');
  assert.equal(historical[0]?.vacancy?.level,'C');
  assert.equal(historical[0]?.vacancy?.workingDay,'81,82%');
  assert.match(historical[0]?.vacancy?.requiredQualification??'',/Bachiller Superior, FP2/);
  assert.match(historical[0]?.vacancy?.mandatoryLanguages??'',/Euskera nivel B2/);
  assert.match(historical[0]?.procedure??'',/fifteen natural days/);
  assert.equal(historical[0]?.appointment?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2023/161/23');
  assert.equal(historical[0]?.appointment?.noticeCode,'L2311058');
  assert.match(historical[0]?.note??'',/Historical closed municipal staff selection call/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,16);
  assert.equal(bon?.municipalTitleResults,1);
  assert.equal(bon?.organoSearchSha256,'5c4b68bf73b29b5c956c4b887234c11de36b534ecb8055a7fe00591c9fe02756');
  assert.equal(bon?.titleSearchSha256,'6486ad659d37a2bc69154fc8cfad72e23d7ca897df22d251c8a09d71a648b08a');
  assert.equal(bon?.municipalOrganoNotices.length,3);
  assert.equal(bon?.municipalTitleNotices.length,1);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),['L2214663','L2311058','L2206065']);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.url),[
    'https://bon.navarra.es/es/anuncio/-/texto/2022/225/17',
    'https://bon.navarra.es/es/anuncio/-/texto/2023/161/23',
    'https://bon.navarra.es/es/anuncio/-/texto/2022/92/72',
  ]);
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'594c6318722125436a16c050d1f1dc00c5044a7ef125054a752227e8254b87b4');
  assert.equal(bon?.municipalOrganoNotices[1]?.sha256,'5bdf8889bf788e341693a75a05596e29346ad746319581774bcdab1beda6d817');
  assert.equal(bon?.municipalOrganoNotices[2]?.sha256,'46f4d4b480ce3a1a4b6b2d663b66fd4769f47cc90955f5a39e54ad374f68af2f');
  assert.match(bon?.municipalOrganoNotices[0]?.note??'',/Historical closed stabilization call/);
  assert.match(bon?.municipalOrganoNotices[2]?.note??'',/Public employment offer for 2022/);
  assert.match(bon?.note??'',/plantilla orgánica approvals/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1860000');
  assert.equal(review?.directorySha256,'06ddf681d12bb4abf9f2ef8afd70dfdecbf68ef8f332286ad7b98a975def7fa9');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'https://www.odieta.es/');
  assert.equal(review?.municipalHomepageOutcome,'http-200-no-dedicated-reusable-employment-listing-general-news-only');
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable municipal employment listing was verified/);
  assert.match(review?.municipalEmploymentListingNote??'',/www\.odieta\.es/);
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.odieta.es/');
  assert.equal(review?.electronicOfficeOutcome,'sede-electronica-de-odieta-page-board-disallowed-by-robots');
  assert.equal(review?.electronicOfficeSha256,'4ae1c6d265c8172614ce21e215710231916ef76e39384f5829f2f61c986759ff');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.odieta.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.match(review?.electronicOfficeRobotsNote??'',/notice board/);
});

test('Odieta accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseOdietaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseOdietaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseOdietaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseOdietaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'ODIETA',
    'ODIETA / ODIETA',
    'ODIETA/ODIETA',
    'AYUNTAMIENTO DE ODIETA',
    'AYUNTAMIENTO DE ODIETA / ODIETA',
    'AYUNTAMIENTO DE ODIETA/ODIETA',
    'ODIETAKO UDALA',
    'UDALA DE ODIETA',
    'Ayuntamiento de Odieta',
    'Odieta (Navarra)',
    'Ayuntamiento de Odieta (Navarra)',
    'Odietako Udala',
    'Ayuntamiento de la Villa de Odieta',
  ])
    assert.equal(parseOdietaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Concejo de Anocíbar / Anotzibar',
    'Mancomunidad de Servicios Sociales de Base de Irurtzun',
    'Mancomunidad de Servicios Ultzanueta / Ultzanueta Zerbitzu Mankomunitatea',
    'Ayuntamiento de Irurtzun',
    'Concejo de Odieta',
    'Odieta de Otro',
    'Odieta / Otro',
    'Ayuntamiento de Otro',
    'Odietan',
  ])
    assert.throws(()=>parseOdietaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Odieta maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseOdietaSearch(cardAdmin())[0];
  const call=parseOdietaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'odieta');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Odieta');
  assert.equal(call.location,'Odieta');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Peón de servicios múltiples');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.equal(call.group,'E');
  assert.match(call.educationText,/Graduado Escolar/i);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.match(call.requirements.join(' '),/Perfil lingüístico: 2/i);
  assert.match(call.requirements.join(' '),/Registro General/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [temario,'temario'],
    [bases,'bases'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/','bases'],
    ['https://sedeelectronica.odieta.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseOdietaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseOdietaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Concejo de Anocíbar / Anotzibar',
    'Mancomunidad de Servicios Sociales de Base de Irurtzun',
    'Mancomunidad de Servicios Ultzanueta / Ultzanueta Zerbitzu Mankomunitatea',
    'Concejo de Odieta',
    'Ayuntamiento de Irurtzun',
    'Odieta de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseOdietaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Odieta keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseOdietaSearch(cardLegacy())[0];
  const mismatched=parseOdietaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Odieta'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Odieta');
  assert.equal(mismatched.organization,'Ayuntamiento de Odieta');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseOdietaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Odieta',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseOdietaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Odieta'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseOdietaSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE ODIETA (Odieta - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseOdietaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseOdietaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Odieta',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeOdietaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeOdietaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Odieta rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeOdieta(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Odieta accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ODIETA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeOdieta(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ODIETA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...ODIETA_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeOdieta(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
