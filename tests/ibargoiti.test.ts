import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  IBARGOITI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_IBARGOITI_IVAP_SEARCH,
  IBARGOITIKO_UDALA_IVAP_SEARCH,
  UDALA_DE_IBARGOITI_IVAP_SEARCH,
  IBARGOITI_IBARGOITI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_IBARGOITI_IBARGOITI_IVAP_SEARCH,
  IBARGOITI_IVAP_SEARCHES,
  parseIbargoitiSearch,
  parseIbargoitiDetail,
  dedupeIbargoitiCalls,
  scrapeIbargoiti,
} from '../scripts/scrapers/ibargoiti';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-ibargoiti/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/120/Anuncio-22/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/ibargoiti_aux_adm/es_def/adjuntos/Temario_Ibargoiti.pdf';
const municipalBasesHttp='http://www.izaga.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE IBARGOITI')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Ibargoiti - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Ibargoiti',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Ibargoiti Ofertante: Ayuntamiento de Ibargoiti (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE IBARGOITI')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Ibargoiti'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Ibargoiti IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(IBARGOITI_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(IBARGOITI_IVAP_SEARCH,/rrhhSponsor\.EQ\.IBARGOITI,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_IBARGOITI_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20IBARGOITI,rrhhEndDate/);
  assert.match(IBARGOITIKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.IBARGOITIKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_IBARGOITI_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20IBARGOITI,rrhhEndDate/);
  assert.match(IBARGOITI_IBARGOITI_IVAP_SEARCH,/rrhhSponsor\.EQ\.IBARGOITI%20%2F%20IBARGOITI,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_IBARGOITI_IBARGOITI_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20IBARGOITI%20%2F%20IBARGOITI,rrhhEndDate/);
  assert.equal(IBARGOITI_IVAP_SEARCHES.length,6);
  assert.ok(recurringSourceIds.includes('ibargoiti'));
  const source=sources.find(item=>item.id==='ibargoiti');
  assert.equal(source?.url,IBARGOITI_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Administrativos de Izaga/);
  assert.match(source?.coverage??'',/Salinas de Ibargoiti/);
  assert.match(source?.coverage??'',/Zabalza de Ibargoiti/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;note?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      officialHistoricalCalls?:{year:number;title:string;detailUrl?:string;detailSha256:string;dataUrl?:string;dataSha256:string;bulletinUrl:string;bulletinSha256:string;startDate?:string;endDate?:string;note?:string}[];
      directoryUrl?:string;directorySha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      municipalSitemapUrl?:string;municipalSitemapSha256?:string;
      municipalTablonUrl?:string;municipalTablonSha256?:string;
      municipalHttpsOutcome?:string;municipalSharedSiteNote?:string;
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];note:string};
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;
      electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-124');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('ibargoiti'));
  assert.equal(entry?.officialEmploymentUrl,IBARGOITI_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,IBARGOITI_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,IBARGOITI_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['ibargoiti']);
  assert.match(review?.priorReview??'',/2026-12-01T03:06:08Z/);
  assert.match(review?.priorReview??'',/no-municipal-call-verified/);
  assert.match(review?.priorReview??'',/Mancomunidad de Servicios Administrativos de Izaga/);
  assert.match(review?.priorReview??'',/tablondeanuncios/);
  assert.match(review?.note??'',/six exact sponsor labels/);
  assert.match(review?.note??'',/Mancomunidad de Servicios Administrativos de Izaga/);
  assert.match(review?.note??'',/Salinas de Ibargoiti/);
  assert.match(review?.note??'',/L1508523/);
  assert.match(review?.note??'',/L1604384/);
  assert.match(review?.note??'',/BON 2008\/142\/67/);
  assert.match(review?.note??'',/tablondeanuncios/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,IBARGOITI_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'2d02cc48c2a6a4d7702be194e3f816e4c696f55a119ef0b9c093438e4cf548d5');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.IBARGOITI;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'99891108e1ce786ee7ad3eb89a4ea6f658f90ee415b5d8494df4e2ca839946bd');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,6);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'IBARGOITI','AYUNTAMIENTO DE IBARGOITI','IBARGOITIKO UDALA',
    'UDALA DE IBARGOITI','IBARGOITI / IBARGOITI','AYUNTAMIENTO DE IBARGOITI / IBARGOITI',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'11c212b424022051f60863610dae04d21777ca36a1e8cd543f2bbeb739b90b66');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'157c3142609ac69596d784a17413df7dca2b18c464b8d53447ec91012aa888c4');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'1f14ca5daa99e53669360c3f69a5dea1dd254686cda2ebcb5770c9c55d5b00b2');
  assert.equal(review?.ivapSearchVariants?.[5]?.allTimeSearchSha256,'4a671baea160039a4f78a84caf324cca33524197085248c86a431b597413dcc8');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,2);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,2);
  assert.equal(historical[0]?.year,2015);
  assert.equal(historical[0]?.title,'Juez de Paz titular y Juez de Paz sustituto en Ibargoiti');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-juez-de-paz-sustituto-en-ibargoiti/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'1d4573a948721327c35d07648dd5c3e31c4e5ec5af6e2a65f55ea019b0e28a1b');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/ibargoiti_juez/es_def/data/es_r01dtpd14e1f1716001a79ec0c94683ef7e9bebd42');
  assert.equal(historical[0]?.dataSha256,'0e483d6bf0b41ba6d18dd5db09927a5f3174e550711cb402c91fc4cd3194b364');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2015/120/22');
  assert.equal(historical[0]?.bulletinSha256,'528d9c35e91ef8cc43cbcd3add4d28419052bbeea40f2a019ad12218cb427a9d');
  assert.equal(historical[0]?.startDate,'2015-06-24');
  assert.equal(historical[0]?.endDate,'2015-07-10');
  assert.match(historical[0]?.note??'',/L1508523/);
  assert.match(historical[0]?.note??'',/José Javier Eslava Armendáriz/);
  assert.equal(historical[1]?.year,2016);
  assert.equal(historical[1]?.title,'Juez de Paz titular y suplente en Ibargoiti');
  assert.equal(historical[1]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-suplente-en-ibargoiti/webivap00-a2enpleg/es/');
  assert.equal(historical[1]?.detailSha256,'09b3fbda3c97e577e3bd94dfa3b3e19e62eabc8840754f9cd400f45e121edc17');
  assert.equal(historical[1]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/juez_paz_titu_sup_ibargoiti/es_def/data/es_r01dtpd15427f22e01192aae17fa821d1e02cfdcb8');
  assert.equal(historical[1]?.dataSha256,'c0595d0a6aa90e8915457b6bf11226add62e66b7e159f7506648def8541bd473');
  assert.equal(historical[1]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2016/73/21');
  assert.equal(historical[1]?.bulletinSha256,'8955ea641077bce9afd69a1b31afdc1e943462683c5a1db62b800dc80c31f61f');
  assert.equal(historical[1]?.startDate,'2016-04-19');
  assert.equal(historical[1]?.endDate,'2016-05-06');
  assert.match(historical[1]?.note??'',/L1604384/);
  assert.match(historical[1]?.note??'',/solo.*sustituto|only the sustituto/i);
  assert.match(historical[1]?.note??'',/discrepancy/i);
  assert.equal(review?.directoryUrl,'https://www.navarra.es/es/buscador-de-entidades-locales/-/detalle/2201');
  assert.equal(review?.directorySha256,'eb03d826859c4c29c7a0db296734cfcce0bfb5d817f85e774812219b60d2fa63');
  assert.equal(review?.municipalHomepageUrl,'http://www.izaga.es/ibargoiti/');
  assert.equal(review?.municipalHomepageSha256,'3d797f6e9da6fd77a916bb446b92ec38b2e83e2e45bc906ea95311004a5483cd');
  assert.equal(review?.municipalRobotsUrl,'http://www.izaga.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'2355f4148ddc15537e854fa9818d49d71e0f38f561e316f4bd9e0ef49f8df4c4');
  assert.equal(review?.municipalSitemapUrl,'http://www.izaga.es/sitemap.xml');
  assert.equal(review?.municipalSitemapSha256,'89f4e4393806342931c16ca8f880921e4d6901cc7b35c2170950ee371ed1b520');
  assert.equal(review?.municipalTablonUrl,'http://www.izaga.es/ibargoiti/tablon/');
  assert.equal(review?.municipalTablonSha256,'33831d0a13aaaab5ecfde7d6aa481ecf07342b46636a6b49d5ecf5b2295c4362');
  assert.equal(review?.municipalHttpsOutcome,'connection-reset');
  assert.match(review?.municipalSharedSiteNote??'',/Mancomunidad de Servicios Administrativos de Izaga/);
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.ibargoiti.es/');
  assert.equal(review?.electronicOfficeOutcome,'public-sede-board-disallowed-by-robots');
  assert.equal(review?.electronicOfficeSha256,'7e3fff460c6d1f32c21267508260adb1c2693dad643c386be4c950f3ad71d1cc');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.ibargoiti.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  const bonSearch=review?.bonSearch;
  assert.equal(bonSearch?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bonSearch?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bonSearch?.municipalOrganoResults,4);
  assert.equal(bonSearch?.municipalTitleResults,0);
  assert.equal(bonSearch?.municipalOrganoNotices?.length,4);
  assert.deepEqual(bonSearch?.municipalOrganoNotices?.map(row=>row.noticeCode),['L0816619','L0806937','L0800123','L0707815']);
  assert.equal(bonSearch?.municipalOrganoNotices?.[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2008/142/67');
});

test('Ibargoiti accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseIbargoitiSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseIbargoitiSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseIbargoitiSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseIbargoitiSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'IBARGOITI',
    'AYUNTAMIENTO DE IBARGOITI',
    'IBARGOITIKO UDALA',
    'UDALA DE IBARGOITI',
    'IBARGOITI / IBARGOITI',
    'AYUNTAMIENTO DE IBARGOITI / IBARGOITI',
    'Ayuntamiento de Ibargoiti',
    'Ibargoiti (Navarra)',
    'Ayuntamiento de Ibargoiti (Navarra)',
    'Ibargoitiko Udala',
  ])
    assert.equal(parseIbargoitiSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Abínzano',
    'Idocin',
    'Izco',
    'Salinas de Ibargoiti / Getze Ibargoiti',
    'Monreal / Elo',
    'Unciti',
    'Lizoáin-Arriasgoiti',
    'Izagaondoa',
    'Mancomunidad de Servicios Administrativos de Izaga',
    'Mancomunidad de Servicios de Izaga',
    'Mancomunidad de la Comarca de Pamplona',
    'Mancomunidad de Residuos Sólidos Urbanos Irati',
    'Mancomunidad de Servicios Sociales de la Zona de Noáin',
    'Concejo de Ibargoiti',
    'Concejo de Salinas de Ibargoiti',
    'Ibargoiti del Campo',
    'Ayuntamiento de Ibargoiti de Otro',
    'Ibargoiti / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseIbargoitiSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Ibargoiti maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseIbargoitiSearch(cardAdmin())[0];
  const call=parseIbargoitiDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'ibargoiti');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Ibargoiti');
  assert.equal(call.location,'Ibargoiti');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/120/Anuncio-22/','bases'],
    ['https://www.izaga.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseIbargoitiDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseIbargoitiDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Ibargoiti','Concejo de Salinas de Ibargoiti','Mancomunidad de Servicios Administrativos de Izaga','Mancomunidad de Servicios de Izaga','Mancomunidad de la Comarca de Pamplona','Ayuntamiento de Monreal','Ayuntamiento de Ibargoiti de Otro','Ayuntamiento de Otro','Salinas de Ibargoiti'])
    assert.throws(()=>parseIbargoitiDetail(detailStructured(offerer),listing,now),offerer);
});

test('Ibargoiti keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseIbargoitiSearch(cardLegacy())[0];
  const mismatched=parseIbargoitiDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Ibargoiti'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Ibargoiti');
  assert.equal(mismatched.organization,'Ayuntamiento de Ibargoiti');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseIbargoitiDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Ibargoiti',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseIbargoitiDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Ibargoiti'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseIbargoitiSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE IBARGOITI (Ibargoiti - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseIbargoitiDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseIbargoitiDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Ibargoiti',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeIbargoitiCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeIbargoitiCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Ibargoiti rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeIbargoiti(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Ibargoiti accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(IBARGOITI_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeIbargoiti(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [IBARGOITI_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [AYUNTAMIENTO_DE_IBARGOITI_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [IBARGOITIKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_IBARGOITI_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [IBARGOITI_IBARGOITI_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_IBARGOITI_IBARGOITI_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeIbargoiti(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
