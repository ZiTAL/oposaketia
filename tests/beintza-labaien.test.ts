import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  BEINTZA_LABAIEN_IVAP_SEARCH,
  BEINTZA_LABAIEN_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BEINTZA_LABAIEN_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BEINTZA_LABAIEN_UNSPACED_IVAP_SEARCH,
  BEINTZA_LABAIENGO_UDALA_IVAP_SEARCH,
  BEINTZA_LABAIENKO_UDALA_IVAP_SEARCH,
  BEINTZA_LABAIENGO_UDALA_UNSPACED_IVAP_SEARCH,
  BEINTZA_LABAIENKO_UDALA_UNSPACED_IVAP_SEARCH,
  UDALA_DE_BEINTZA_LABAIEN_IVAP_SEARCH,
  UDALA_DE_BEINTZA_LABAIEN_UNSPACED_IVAP_SEARCH,
  BEINTZA_LABAIEN_DUPLICATED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BEINTZA_LABAIEN_DUPLICATED_IVAP_SEARCH,
  BEINTZA_LABAIEN_IVAP_SEARCHES,
  parseBeintzaLabaienSearch,
  parseBeintzaLabaienDetail,
  dedupeBeintzaLabaienCalls,
  scrapeBeintzaLabaien,
} from '../scripts/scrapers/beintza-labaien';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-beintza-labaien/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.labaien.eus/wp-content/uploads/bases.pdf';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/beintza_labaien/es_def/adjuntos/Temario_Beintza.pdf';
const municipalBases='http://www.labaien.org/transparencia/bases.pdf#page=2';
const officialBases='http://sedeelectronica.labaien.org/tablondeanuncios/documento.aspx?id=57167&modo=abrir';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE BEINTZA-LABAIEN')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Beintza-Labaien - Navarra) Nº Plazas: 1 Tipo de contrato: Laboral temporal Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Beintza-Labaien',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Beintza-Labaien Ofertante: Ayuntamiento de Beintza-Labaien (Navarra) Nº Plazas: 0 Tipo de contrato: Laboral temporal Plazo de inscripción cerrado (07/06/2026 - 06/07/2026)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE BEINTZA-LABAIEN')=>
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
  `<a href="${basesHttp}">Bases</a><a href="${municipalBases}">Bases</a><a href="${officialBases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Beintza-Labaien'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Certificado de escolaridad o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2026'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Beintza-Labaien IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(BEINTZA_LABAIEN_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(BEINTZA_LABAIEN_IVAP_SEARCH,/rrhhSponsor\.EQ\.BEINTZA-LABAIEN,rrhhEndDate/);
  assert.match(BEINTZA_LABAIEN_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.BEINTZA%20LABAIEN,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_BEINTZA_LABAIEN_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20BEINTZA-LABAIEN,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_BEINTZA_LABAIEN_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20BEINTZA%20LABAIEN,rrhhEndDate/);
  assert.match(BEINTZA_LABAIENGO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.BEINTZA-LABAIENGO%20UDALA,rrhhEndDate/);
  assert.match(BEINTZA_LABAIENKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.BEINTZA-LABAIENKO%20UDALA,rrhhEndDate/);
  assert.match(BEINTZA_LABAIENGO_UDALA_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.BEINTZA%20LABAIENGO%20UDALA,rrhhEndDate/);
  assert.match(BEINTZA_LABAIENKO_UDALA_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.BEINTZA%20LABAIENKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_BEINTZA_LABAIEN_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20BEINTZA-LABAIEN,rrhhEndDate/);
  assert.match(UDALA_DE_BEINTZA_LABAIEN_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20BEINTZA%20LABAIEN,rrhhEndDate/);
  assert.match(BEINTZA_LABAIEN_DUPLICATED_IVAP_SEARCH,/rrhhSponsor\.EQ\.BEINTZA-LABAIEN%20%2F%20BEINTZA-LABAIEN,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_BEINTZA_LABAIEN_DUPLICATED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20BEINTZA-LABAIEN%20%2F%20BEINTZA-LABAIEN,rrhhEndDate/);
  assert.equal(BEINTZA_LABAIEN_IVAP_SEARCHES.length,12);
  assert.ok(recurringSourceIds.includes('beintza-labaien'));
  const source=sources.find(item=>item.id==='beintza-labaien');
  assert.equal(source?.url,BEINTZA_LABAIEN_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Sociales de Base/);
  assert.match(source?.coverage??'',/BEINTZA-LABAIENGO UDALA/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;note?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;note?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;officialDataCatalogSeparateMatches?:number;
      officialHistoricalCalls?:{year:number;title:string;detailUrl?:string;detailSha256:string;dataUrl?:string;dataSha256:string;bulletinUrl:string;bulletinSha256:string;startDate?:string;endDate?:string;note?:string}[];
      registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalRobotsUrl?:string;municipalRobotsSha256?:string;municipalSitemapUrl?:string;municipalSitemapSha256?:string;
      municipalPostsApiUrl?:string;municipalPostsApiSha256?:string;municipalPagesApiUrl?:string;municipalPagesApiSha256?:string;municipalCategoriesApiUrl?:string;municipalCategoriesApiSha256?:string;
      municipalNoticePostUrl?:string;municipalNoticePostSha256?:string;municipalEmploymentListingNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];municipalTitleNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];note:string};
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-137');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('beintza-labaien'));
  assert.equal(entry?.officialEmploymentUrl,BEINTZA_LABAIEN_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  assert.match(entry?.note??'',/hamabi babesle-izen/);
  assert.match(entry?.note??'',/2015eko Juez de Paz/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,BEINTZA_LABAIEN_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,BEINTZA_LABAIEN_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['beintza-labaien']);
  assert.match(review?.priorReview??'',/2026-12-21/);
  assert.match(review?.priorReview??'',/municipal-calls-verified-board-robots-blocked/);
  assert.match(review?.priorReview??'',/anuncio\.aspx\?id=23887/);
  assert.match(review?.note??'',/twelve exact sponsor labels/);
  assert.match(review?.note??'',/BON 2015\/37\/7/);
  assert.match(review?.note??'',/no dedicated municipal employment listing/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,BEINTZA_LABAIEN_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'1f8d2085b5ec6ad868f1fbdf0655d8bb4a8ae242dad6be698a2c58103080dbd1');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.BEINTZA-LABAIEN;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'ed44c7ff5ab3ac2779d59510e20ec78482e68ff3f73c836418c36c848102d313');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,12);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'BEINTZA-LABAIEN','BEINTZA LABAIEN','AYUNTAMIENTO DE BEINTZA-LABAIEN','AYUNTAMIENTO DE BEINTZA LABAIEN',
    'BEINTZA-LABAIENGO UDALA','BEINTZA-LABAIENKO UDALA','BEINTZA LABAIENGO UDALA','BEINTZA LABAIENKO UDALA',
    'UDALA DE BEINTZA-LABAIEN','UDALA DE BEINTZA LABAIEN','BEINTZA-LABAIEN / BEINTZA-LABAIEN',
    'AYUNTAMIENTO DE BEINTZA-LABAIEN / BEINTZA-LABAIEN',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'34e317f2b252d70eaa83178595d4bf082aca9433d02b534af93dd949c9be6d58');
  assert.equal(review?.ivapSearchVariants?.[5]?.allTimeSearchSha256,'c86196a36fee1e2a0000f80cce99248b202e0b6b33ffb0d0adbe42533468d11a');
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchSha256,'b4b98b6f77de0e8212eefb04e195722ec51c24590c145d6a5d394376f5456bdf');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2015);
  assert.equal(historical[0]?.title,'Vacante de juez de paz titular y su sustituto en Beintza-Labaien.');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/vacante-de-juez-de-paz-titular-y-su-sustituto-en-beintza-labaien/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'1e6ff427a7b2e28ca79c98ed222770b3dc73fab46f7da7b554844b3efbf8c739');
  assert.equal(historical[0]?.dataSha256,'149dbc724a3e536de1784c1a8bc58da68dfeef3f6f733d6a93aed5ca57cf14ca');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2015/37/7');
  assert.equal(historical[0]?.bulletinSha256,'6c994cefee7ef6f33f35843de0f253b503059dbd3775b0695b54aeae6eb0ef2f');
  assert.equal(historical[0]?.startDate,'2015-02-25');
  assert.equal(historical[0]?.endDate,'2015-03-13');
  assert.match(historical[0]?.note??'',/L1502498/);
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'http://www.labaien.eus/');
  assert.equal(review?.municipalHomepageSha256,'90017ae0fb163befa6c0f7b2e9276d6737928bcf36072c2a1c3ac642a7124446');
  assert.equal(review?.municipalRobotsSha256,'4b77e58364a06bbc979ab2286e02c6bf564f16ea79d721c057e7d01c96da82bc');
  assert.equal(review?.municipalSitemapSha256,'e7de86a4555d2fc32183f21334ecaf6cd2a015aa80dd65156c005716f07732fa');
  assert.equal(review?.municipalPostsApiSha256,'1106d66fbcecb97e22b5fff9b2cacf18967a7a54c4f3625e3e55508702067ce2');
  assert.equal(review?.municipalPagesApiSha256,'442a7a6dad64100a9c7ad9850336e2e0fe3a5f6dfbdd0d8d058eb1f1877ae8f6');
  assert.equal(review?.municipalCategoriesApiSha256,'2fe73c24b16d9ccd7eba2480246b921b731963c37d5b090f3c220955941b64e4');
  assert.equal(review?.municipalNoticePostSha256,'acd1669d5925bcccfd17cedce84b8bb85ddd0e4da9e2702a7fb9486439a8b6f7');
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.labaien.org/default.aspx');
  assert.equal(review?.electronicOfficeOutcome,'homepage-http-200-dynamic-tokens-notice-board-disallowed');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.labaien.org/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,8);
  assert.equal(bon?.municipalTitleResults,5);
  assert.deepEqual(bon?.municipalOrganoNotices?.map(row=>row.noticeCode),['L0916047','L0910862','L0807251','L0803126','L0709296','L0702539','L0608445','L0409125']);
  assert.deepEqual(bon?.municipalTitleNotices?.map(row=>row.noticeCode),['L2314121','L1907691','L1502498','L1020830','L0615484']);
  assert.match(bon?.municipalOrganoNotices?.[0]?.note??'',/not a selection call/);
  assert.match(bon?.municipalTitleNotices?.[2]?.note??'',/official Euskadi open-data catalogue/);
  assert.match(bon?.note??'',/No current municipal selection call/);
});

test('Beintza-Labaien accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseBeintzaLabaienSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseBeintzaLabaienSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseBeintzaLabaienSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseBeintzaLabaienSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'BEINTZA-LABAIEN',
    'BEINTZA LABAIEN',
    'AYUNTAMIENTO DE BEINTZA-LABAIEN',
    'AYUNTAMIENTO DE BEINTZA LABAIEN',
    'BEINTZA-LABAIENGO UDALA',
    'BEINTZA-LABAIENKO UDALA',
    'BEINTZA LABAIENGO UDALA',
    'BEINTZA LABAIENKO UDALA',
    'UDALA DE BEINTZA-LABAIEN',
    'UDALA DE BEINTZA LABAIEN',
    'BEINTZA-LABAIEN / BEINTZA-LABAIEN',
    'AYUNTAMIENTO DE BEINTZA-LABAIEN / BEINTZA-LABAIEN',
    'Ayuntamiento de Beintza-Labaien',
    'Beintza-Labaien (Navarra)',
    'Ayuntamiento de Beintza-Labaien (Navarra)',
    'Beintza-Labaiengo Udala',
    'Beintza-Labaienko Udala',
  ])
    assert.equal(parseBeintzaLabaienSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Leurtza Naturgunea S.L.',
    'Mancomunidad de Servicios Sociales de Base de Ansoáin, Berrioplano, Berriozar, Iza y Juslapeña',
    'Mancomunidad de la Comarca de Pamplona',
    'Concejo de Beintza-Labaien',
    'Agrupación de Servicios Administrativos Valdemañeru',
    'Ayuntamiento de Beintza-Labaien de Otro',
    'Beintza-Labaien / Otro',
    'Beintza-Labaien / Labaien',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseBeintzaLabaienSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Beintza-Labaien maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseBeintzaLabaienSearch(cardAdmin())[0];
  const call=parseBeintzaLabaienDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'beintza-labaien');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Beintza-Labaien');
  assert.equal(call.location,'Beintza-Labaien');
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
    ['https://bon.navarra.es/es/anuncio/-/texto/2026/52/20','bases'],
    ['https://sedeelectronica.labaien.org/tablondeanuncios/documento.aspx?id=57167&modo=abrir','bases'],
    ['https://www.ivap.euskadi.eus/contenidos/empleo_publico/beintza_labaien/es_def/adjuntos/Temario_Beintza.pdf','temario'],
    ['https://www.labaien.eus/wp-content/uploads/bases.pdf','bases'],
    ['https://www.labaien.org/transparencia/bases.pdf','bases'],
  ].sort());
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseBeintzaLabaienDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseBeintzaLabaienDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Leurtza Naturgunea S.L.',
    'Mancomunidad de Servicios Sociales de Base de Ansoáin, Berrioplano, Berriozar, Iza y Juslapeña',
    'Mancomunidad de la Comarca de Pamplona',
    'Concejo de Beintza-Labaien',
    'Ayuntamiento de Beintza-Labaien de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseBeintzaLabaienDetail(detailStructured(offerer),listing,now),offerer);
});

test('Beintza-Labaien keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseBeintzaLabaienSearch(cardLegacy())[0];
  const mismatched=parseBeintzaLabaienDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Beintza-Labaien'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Beintza-Labaien');
  assert.equal(mismatched.organization,'Ayuntamiento de Beintza-Labaien');
  assert.equal(mismatched.deadline,'2026-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseBeintzaLabaienDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Beintza-Labaien',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseBeintzaLabaienDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Beintza-Labaien'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Certificado de escolaridad/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseBeintzaLabaienSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE BEINTZA-LABAIEN (Beintza-Labaien - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2026 - 06/07/2026)',
  ))[0];
  const sameStructured=parseBeintzaLabaienDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseBeintzaLabaienDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Beintza-Labaien',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeBeintzaLabaienCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeBeintzaLabaienCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Beintza-Labaien rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeBeintzaLabaien(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Beintza-Labaien accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(BEINTZA_LABAIEN_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeBeintzaLabaien(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [BEINTZA_LABAIEN_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...BEINTZA_LABAIEN_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeBeintzaLabaien(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
