import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  LEACHE_IVAP_SEARCH,
  LEATXE_IVAP_SEARCH,
  LEACHE_LEATXE_IVAP_SEARCH,
  LEACHE_LEATXE_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LEACHE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LEATXE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LEACHE_LEATXE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LEACHE_LEATXE_UNSPACED_IVAP_SEARCH,
  LEACHEKO_UDALA_IVAP_SEARCH,
  LEATXEKO_UDALA_IVAP_SEARCH,
  UDALA_DE_LEACHE_IVAP_SEARCH,
  UDALA_DE_LEATXE_IVAP_SEARCH,
  LEACHE_IVAP_SEARCHES,
  parseLeacheSearch,
  parseLeacheDetail,
  dedupeLeacheCalls,
  scrapeLeache,
} from '../scripts/scrapers/leache';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-leache/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2014/239/Anuncio-27/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/leache_aux_adm/es_def/adjuntos/Temario_Leache.pdf';
const municipalBasesHttp='http://www.leache.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE LEACHE')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Leache - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Leache',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Leache Ofertante: Ayuntamiento de Leache (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE LEACHE / LEATXE')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Leache'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Leache / Leatxe IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(LEACHE_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'LEACHE','LEATXE','AYUNTAMIENTO%20DE%20LEACHE','AYUNTAMIENTO%20DE%20LEATXE',
    'LEACHEKO%20UDALA','LEATXEKO%20UDALA','UDALA%20DE%20LEACHE','UDALA%20DE%20LEATXE',
    'LEACHE%20%2F%20LEATXE','LEACHE%2FLEATXE',
    'AYUNTAMIENTO%20DE%20LEACHE%20%2F%20LEATXE','AYUNTAMIENTO%20DE%20LEACHE%2FLEATXE',
  ];
  const urls=[LEACHE_IVAP_SEARCH,LEATXE_IVAP_SEARCH,AYUNTAMIENTO_DE_LEACHE_IVAP_SEARCH,AYUNTAMIENTO_DE_LEATXE_IVAP_SEARCH,LEACHEKO_UDALA_IVAP_SEARCH,LEATXEKO_UDALA_IVAP_SEARCH,UDALA_DE_LEACHE_IVAP_SEARCH,UDALA_DE_LEATXE_IVAP_SEARCH,LEACHE_LEATXE_IVAP_SEARCH,LEACHE_LEATXE_UNSPACED_IVAP_SEARCH,AYUNTAMIENTO_DE_LEACHE_LEATXE_IVAP_SEARCH,AYUNTAMIENTO_DE_LEACHE_LEATXE_UNSPACED_IVAP_SEARCH];
  assert.equal(LEACHE_IVAP_SEARCHES.length,12);
  assert.deepEqual([...LEACHE_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('leache'));
  const source=sources.find(item=>item.id==='leache');
  assert.equal(source?.url,LEACHE_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Ayuntamientos de Aibar \/ Oibar y Leache \/ Leatxe/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios de la Comarca de Sangüesa/);
  assert.match(source?.coverage??'',/LEACHEKO UDALA/);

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
      officialHistoricalCalls?:{year:number;title:string;detailUrl?:string;detailSha256?:string;dataUrl?:string;dataSha256?:string;bulletinUrl:string;bulletinSha256:string;noticeCode?:string;publishedAt?:string;startDate?:string;endDate?:string;note:string}[];
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;leatxeOrganoResults?:number;leatxeTitleResults?:number;leatxeOrganoSearchSha256?:string;leatxeTitleSearchSha256?:string;municipalOrganoNotices:unknown[];municipalTitleNotices:unknown[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageOutcome?:string;municipalRobotsUrl?:string;municipalRobotsOutcome?:string;municipalEmploymentListingNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-146');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('leache'));
  assert.ok(entry?.sourceIds.includes('leache-secretary-2022'));
  assert.equal(entry?.officialEmploymentUrl,LEACHE_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  assert.match(entry?.note??'',/hamabi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2014ko Juez de Paz/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,LEACHE_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,LEACHE_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['leache']);
  assert.match(review?.priorReview??'',/2026-12-21T04:22:00Z/);
  assert.match(review?.priorReview??'',/access-limited-no-municipal-call-verified/);
  assert.match(review?.priorReview??'',/2022\/262\/8/);
  assert.match(review?.note??'',/twelve exact sponsor labels/);
  assert.match(review?.note??'',/Agrupación de Ayuntamientos de Aibar \/ Oibar y Leache \/ Leatxe/);
  assert.match(review?.note??'',/Mancomunidad de Servicios de la Comarca de Sangüesa/);
  assert.match(review?.note??'',/BON 2014\/239\/27/);
  assert.match(review?.note??'',/L1416148/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,LEACHE_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'dfe3b3f6adb3823061a35013d11e913e28d07f13566e1f4f6cdfc15ccee8dd26');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.LEACHE;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'5f71bbda836ae202db6f8ed8cd12e2b97537a6151e7d4323b580e8deb52904ad');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,12);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'LEACHE','LEATXE','AYUNTAMIENTO DE LEACHE','AYUNTAMIENTO DE LEATXE',
    'LEACHEKO UDALA','LEATXEKO UDALA','UDALA DE LEACHE','UDALA DE LEATXE',
    'LEACHE / LEATXE','LEACHE/LEATXE',
    'AYUNTAMIENTO DE LEACHE / LEATXE','AYUNTAMIENTO DE LEACHE/LEATXE',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'94fea367eeffc02dbd57cd9b7db838249ac36b7e4c608f322e513e3c4773c1ac');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'37bbed4a930c38740d6f8d9f013115b044ef7700a622157b19ccc8efc240c99e');
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchUrl,LEACHEKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchSha256,'310e069d2fb57b53b14a003748ae28e0382961cd074e9da56ff5dc16a17738f7');
  assert.equal(review?.ivapSearchVariants?.[4]?.allTimeSearchSha256,'0c6db71801e36049b30dad2ea5915034cc58188fe2dae32197a900d4685edbf0');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'5ea46a6636992f83fbc97d3944dd9088a174a15a387fc88b72664f2887479e99');
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchUrl,AYUNTAMIENTO_DE_LEACHE_LEATXE_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchSha256,'358123cda6b88cd50fc465afbab86ce947e67ef4659a9d2748ad7c241fd562c3');
  assert.equal(review?.ivapSearchVariants?.[11]?.allTimeSearchSha256,'1a29de30db5f1486422295ff8976221010823d7740d5ceddbff20eee75eac0a1');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2014);
  assert.equal(historical[0]?.title,'Vacante de juez de paz, titular y sustituto en Leache.');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/vacante-de-juez-de-paz-titular-y-sustituto-en-leache/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'eea913745e73590777f9a4a142c782ce228fa96f1614f6b695aab9955b68b171');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/leache_juez/es_def/data/es_r01d0pd14a2e05941019d6ceed8351b102f398ff44');
  assert.equal(historical[0]?.dataSha256,'2c47a8399cf198fab4a481ff31f78b188012425cd8ac61a6f079c3bddd98cc4b');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/239/27');
  assert.equal(historical[0]?.bulletinSha256,'55d04e2d5e714901201a0650c47fdb2743dd784dfb64c12284a1efbf3d8329f8');
  assert.equal(historical[0]?.noticeCode,'L1416148');
  assert.equal(historical[0]?.publishedAt,'2014-12-09');
  assert.equal(historical[0]?.startDate,'2014-12-10');
  assert.equal(historical[0]?.endDate,'2014-12-20');
  assert.match(historical[0]?.note??'',/fifteen business days/);
  assert.match(historical[0]?.note??'',/Pedro Lanas Arbeloa/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,0);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'92dc2af0495ba8993c32017ef1850a71d91b0b29b229d9e1102c18d1f6d48e23');
  assert.equal(bon?.titleSearchSha256,'1fb2ebcdff6e8d90f1f4d8c31034401690db1ad503d14f6d22f97507a05f6e83');
  assert.equal(bon?.leatxeOrganoResults,0);
  assert.equal(bon?.leatxeTitleResults,0);
  assert.equal(bon?.leatxeOrganoSearchSha256,'877f5ccdeff86864fa4ee087bbba1c7176aefca9407626b957f479c9c8c107bc');
  assert.equal(bon?.leatxeTitleSearchSha256,'57ce98eea01978def78709984882bec0477c94d44d90d0f202aa5ca0708b31de');
  assert.equal(bon?.municipalOrganoNotices.length,0);
  assert.equal(bon?.municipalTitleNotices.length,0);
  assert.match(bon?.note??'',/2014\/239\/27/);
  assert.equal(review?.directoryUrl,'https://www.navarra.es/es/buscador-de-entidades-locales/-/detalle/2341');
  assert.equal(review?.directorySha256,'04f6fa589612e97f375fb1cb88c9dac9999806918b715259c5280af44293fcb9');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'https://www.leache.es/');
  assert.equal(review?.municipalHomepageOutcome,'connection-reset');
  assert.equal(review?.municipalRobotsUrl,'https://www.leache.es/robots.txt');
  assert.equal(review?.municipalRobotsOutcome,'connection-reset');
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable municipal employment listing was verified/);
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.leache.es/default.aspx');
  assert.equal(review?.electronicOfficeOutcome,'tls-verification-failed-board-disallowed-by-robots');
  assert.equal(review?.electronicOfficeSha256,'c783071d6e7ffb3cd9bd701d3dc80653986f1d99100c333a031d711df7a6250a');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.leache.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.match(review?.electronicOfficeRobotsNote??'',/tablondeanuncios/);
});

test('Leache / Leatxe accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseLeacheSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseLeacheSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseLeacheSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseLeacheSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'LEACHE',
    'LEATXE',
    'LEACHE / LEATXE',
    'LEACHE/LEATXE',
    'AYUNTAMIENTO DE LEACHE',
    'AYUNTAMIENTO DE LEATXE',
    'AYUNTAMIENTO DE LEACHE / LEATXE',
    'AYUNTAMIENTO DE LEACHE/LEATXE',
    'LEACHEKO UDALA',
    'LEATXEKO UDALA',
    'UDALA DE LEACHE',
    'UDALA DE LEATXE',
    'Ayuntamiento de Leache / Leatxe',
    'Leache / Leatxe (Navarra)',
    'Ayuntamiento de Leache / Leatxe (Navarra)',
    'Leacheko Udala',
    'Leatxeko Udala',
    'Ayuntamiento de la Villa de Leache',
  ])
    assert.equal(parseLeacheSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Servicios de la Comarca de Sangüesa',
    'Agrupación de Ayuntamientos de Aibar / Oibar y Leache / Leatxe',
    'Ayuntamiento de Aibar / Oibar',
    'Ayuntamiento de Aibar',
    'Ayuntamiento de Oibar',
    'Concejo de Leache',
    'Leache del Campo',
    'Ayuntamiento de Leache de Otro',
    'Leache / Otro',
    'Leatxe / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseLeacheSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Leache / Leatxe maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseLeacheSearch(cardAdmin())[0];
  const call=parseLeacheDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'leache');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Leache / Leatxe');
  assert.equal(call.location,'Leache / Leatxe');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2014/239/Anuncio-27/','bases'],
    ['https://www.leache.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseLeacheDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseLeacheDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Mancomunidad de Servicios de la Comarca de Sangüesa',
    'Agrupación de Ayuntamientos de Aibar / Oibar y Leache / Leatxe',
    'Ayuntamiento de Aibar / Oibar',
    'Concejo de Leache',
    'Ayuntamiento de Leache de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseLeacheDetail(detailStructured(offerer),listing,now),offerer);
});

test('Leache / Leatxe keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseLeacheSearch(cardLegacy())[0];
  const mismatched=parseLeacheDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Leache'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Leache');
  assert.equal(mismatched.organization,'Ayuntamiento de Leache / Leatxe');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseLeacheDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Leache',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseLeacheDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Leache'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseLeacheSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE LEACHE (Leache - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseLeacheDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseLeacheDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Leache',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeLeacheCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeLeacheCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Leache / Leatxe rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeLeache(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Leache / Leatxe accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(LEACHE_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeLeache(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [LEACHE_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...LEACHE_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeLeache(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
