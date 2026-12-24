import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  LEOZ_IVAP_SEARCH,
  LEOTZ_IVAP_SEARCH,
  LEOZ_LEOTZ_IVAP_SEARCH,
  LEOZ_LEOTZ_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LEOZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LEOTZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LEOZ_LEOTZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LEOZ_LEOTZ_UNSPACED_IVAP_SEARCH,
  LEOZKO_UDALA_IVAP_SEARCH,
  LEOTZKO_UDALA_IVAP_SEARCH,
  UDALA_DE_LEOZ_IVAP_SEARCH,
  UDALA_DE_LEOTZ_IVAP_SEARCH,
  LEOZ_IVAP_SEARCHES,
  parseLeozSearch,
  parseLeozDetail,
  dedupeLeozCalls,
  scrapeLeoz,
} from '../scripts/scrapers/leoz';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-leoz/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/63/Anuncio-30/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/leoz_aux_adm/es_def/adjuntos/Temario_Leoz.pdf';
const municipalBasesHttp='http://www.leoz.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE LEOZ')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Leoz - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Leoz',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Leoz Ofertante: Ayuntamiento de Leoz (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE LEOZ / LEOTZ')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Leoz'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Leoz / Leotz IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(LEOZ_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'LEOZ','LEOTZ','AYUNTAMIENTO%20DE%20LEOZ','AYUNTAMIENTO%20DE%20LEOTZ',
    'LEOZKO%20UDALA','LEOTZKO%20UDALA','UDALA%20DE%20LEOZ','UDALA%20DE%20LEOTZ',
    'LEOZ%20%2F%20LEOTZ','LEOZ%2FLEOTZ',
    'AYUNTAMIENTO%20DE%20LEOZ%20%2F%20LEOTZ','AYUNTAMIENTO%20DE%20LEOZ%2FLEOTZ',
  ];
  const urls=[LEOZ_IVAP_SEARCH,LEOTZ_IVAP_SEARCH,AYUNTAMIENTO_DE_LEOZ_IVAP_SEARCH,AYUNTAMIENTO_DE_LEOTZ_IVAP_SEARCH,LEOZKO_UDALA_IVAP_SEARCH,LEOTZKO_UDALA_IVAP_SEARCH,UDALA_DE_LEOZ_IVAP_SEARCH,UDALA_DE_LEOTZ_IVAP_SEARCH,LEOZ_LEOTZ_IVAP_SEARCH,LEOZ_LEOTZ_UNSPACED_IVAP_SEARCH,AYUNTAMIENTO_DE_LEOZ_LEOTZ_IVAP_SEARCH,AYUNTAMIENTO_DE_LEOZ_LEOTZ_UNSPACED_IVAP_SEARCH];
  assert.equal(LEOZ_IVAP_SEARCHES.length,12);
  assert.deepEqual([...LEOZ_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('leoz'));
  const source=sources.find(item=>item.id==='leoz');
  assert.equal(source?.url,LEOZ_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Servicios Administrativos de la Valdorba/);
  assert.match(source?.coverage??'',/LEOTZKO UDALA/);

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
      officialDataCatalogSeparateRecords?:{year:number;title:string;sponsor:string;startDate:string;endDate:string;detailUrl:string;detailSha256:string;dataUrl:string;dataSha256:string;note:string}[];
      officialHistoricalCalls?:{year:number;title:string;detailUrl?:string;detailSha256?:string;dataUrl?:string;dataSha256?:string;bulletinUrl:string;bulletinSha256:string;noticeCode?:string;publishedAt?:string;startDate?:string;endDate?:string;note:string}[];
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;leotzOrganoResults?:number;leotzTitleResults?:number;leotzOrganoSearchSha256?:string;leotzTitleSearchSha256?:string;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];municipalTitleNotices:unknown[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageOutcome?:string;municipalHomepageSha256?:string;municipalRobotsUrl?:string;municipalRobotsOutcome?:string;municipalRobotsSha256?:string;
      municipalSitemapIndexUrl?:string;municipalSitemapIndexSha256?:string;municipalPageSitemapUrl?:string;municipalPageSitemapSha256?:string;
      municipalEmploymentListingNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-150');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('leoz'));
  assert.equal(entry?.officialEmploymentUrl,LEOZ_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  assert.match(entry?.note??'',/hamabi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2016ko Juez de Paz/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,LEOZ_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,LEOZ_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['leoz']);
  assert.match(review?.priorReview??'',/2026-12-01T09:51:37Z/);
  assert.match(review?.priorReview??'',/access-limited-no-municipal-call-verified/);
  assert.match(review?.priorReview??'',/https:\/\/leoz\.sedipualba\.es\//);
  assert.match(review?.note??'',/twelve exact sponsor labels/);
  assert.match(review?.note??'',/LEOTZKO UDALA/);
  assert.match(review?.note??'',/Agrupación de Servicios Administrativos de la Valdorba/);
  assert.match(review?.note??'',/BON 2016\/63\/30/);
  assert.match(review?.note??'',/L1603509/);
  assert.match(review?.note??'',/BON 2004\/51\/54/);
  assert.match(review?.note??'',/L0404209/);
  assert.match(review?.note??'',/No dedicated reusable municipal employment listing/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,LEOZ_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'c41c67cee106fc0f40141ea0b69e17120466de7285e065d1b7a953a654125d89');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.LEOZ;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'985b003878d60cb37a8a94d223db7e7f706cd699b239a149a4a35bd49bd07842');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,12);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'LEOZ','LEOTZ','AYUNTAMIENTO DE LEOZ','AYUNTAMIENTO DE LEOTZ',
    'LEOZKO UDALA','LEOTZKO UDALA','UDALA DE LEOZ','UDALA DE LEOTZ',
    'LEOZ / LEOTZ','LEOZ/LEOTZ',
    'AYUNTAMIENTO DE LEOZ / LEOTZ','AYUNTAMIENTO DE LEOZ/LEOTZ',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'c046ebde31c17e00075b61050b9805b395dc1aeb88142fac83a754dad5c288c7');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'3c9619ccd4324749848f77c23bd0444c8b91df151720cafce43d3a231641ac1d');
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchUrl,LEOZKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchSha256,'ed755589e7930afcbc1bc97fda7c1a061f46319223a1ca04a432dbccc2e15e0d');
  assert.equal(review?.ivapSearchVariants?.[4]?.allTimeSearchSha256,'e786793da894a5c88993cc1c905701caa7016189968b9769dcc16b135aa356f6');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'2c1c5b545b3997e98c9628baa813efc60df7045d4d1866d05cdf5e5a09de5a5b');
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchUrl,AYUNTAMIENTO_DE_LEOZ_LEOTZ_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchSha256,'225eafcf01c12cf85075d6f5f72a5061b649349806c24c53efbe4fe7483f18b6');
  assert.equal(review?.ivapSearchVariants?.[11]?.allTimeSearchSha256,'94cc5e257bb2680f64893a66eb63e7c0254a18b7a84f466d8dceb3554c1382c6');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'b7e8a63065657ff779258a83e2db8fa11849ed8f66fe5d2ffe8ae6d9af23f5c4');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,2);
  assert.equal(review?.officialDataCatalogSeparateRecords?.length,2);
  assert.match(review?.officialDataCatalogSeparateRecords?.[0]?.sponsor??'',/AGRUPACIÓN DE SERVICIOS ADMINISTRATIVOS DE LA VALDORBA/);
  assert.equal(review?.officialDataCatalogSeparateRecords?.[1]?.endDate,'2027-01-16');
  assert.equal(review?.officialDataCatalogSeparateRecords?.[1]?.detailSha256,'f73b34798c941f1b80c66458fe6401a234e406bc00e38e071290d04ee19eb49a');
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2016);
  assert.equal(historical[0]?.title,'Juez de Paz titular en Leoz');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-en-leoz/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'1ef8a44add118447445b803b43b7acafd553393a21615c05d81af35bb9ec9c81');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/juez_paz_titu_sup_leotz/es_def/data/es_r01dtpd153e00a9e0d183b5674381b61b2d9ba9ef3');
  assert.equal(historical[0]?.dataSha256,'462d7648f5b0fad66e6dc0b09104db9f9cae8f6e039a955066524b72a457e9f0');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2016/63/30');
  assert.equal(historical[0]?.bulletinSha256,'5c99ca98576ecca40ab0b5114429f34c6d2bef17515f438f568b0fc99e07ae7c');
  assert.equal(historical[0]?.noticeCode,'L1603509');
  assert.equal(historical[0]?.publishedAt,'2016-04-04');
  assert.equal(historical[0]?.startDate,'2016-04-05');
  assert.equal(historical[0]?.endDate,'2016-04-21');
  assert.match(historical[0]?.note??'',/fifteen business days/);
  assert.match(historical[0]?.note??'',/Arrate Febrero Vadillo/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,14);
  assert.equal(bon?.municipalTitleResults,4);
  assert.equal(bon?.organoSearchSha256,'d6cf9bf8f1806a48a0d7b913e7ad8ad5db75b34b48b5ebe0507edcc1c9516c01');
  assert.equal(bon?.titleSearchSha256,'ac42ef84097cd381eac6d99f6cfae113adddcd841c946c2bd69cbdd7329fb3e6');
  assert.equal(bon?.leotzOrganoResults,0);
  assert.equal(bon?.leotzTitleResults,0);
  assert.equal(bon?.leotzOrganoSearchSha256,'f780a3f4d69c46123438245a927f50ee4c04b3e7bb43bbea6252281807fc62b2');
  assert.equal(bon?.leotzTitleSearchSha256,'d15a76f7c45ef4664b2678035bb386c6c410d2dedff1ee17028f71535880016e');
  assert.equal(bon?.municipalOrganoNotices.length,14);
  assert.equal(bon?.municipalTitleNotices.length,4);
  assert.equal(bon?.municipalOrganoNotices[0]?.noticeCode,'L0916938');
  assert.equal(bon?.municipalOrganoNotices[13]?.noticeCode,'L0404209');
  assert.equal(bon?.municipalOrganoNotices[13]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2004/51/54');
  assert.equal(bon?.municipalOrganoNotices[13]?.sha256,'aadb9aac8141c26c8aa819aed9372ad4077c1a03054f64089f6ad17355a127f1');
  assert.match(bon?.note??'',/no current municipal selection call/i);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1500000');
  assert.equal(review?.directorySha256,'641a77f4672fea0a31d0a2051e49c4d1c37ccc3e49d690cd47359e76c475bb91');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'http://www.leoz.es/');
  assert.equal(review?.municipalHomepageOutcome,'http-200-https-connection-reset');
  assert.equal(review?.municipalHomepageSha256,'eb9b95be6b4af543fb194aa7e982ac5a4f37508bf68347fcd336ec0c1468ea97');
  assert.equal(review?.municipalRobotsUrl,'http://www.leoz.es/robots.txt');
  assert.equal(review?.municipalRobotsOutcome,'allowed-all');
  assert.equal(review?.municipalRobotsSha256,'eca38696d8c9d7c2a483e1284fa01dd6adce918718c62cf9232e9469f3d9fbc6');
  assert.equal(review?.municipalSitemapIndexUrl,'http://www.leoz.es/sitemap_index.xml');
  assert.equal(review?.municipalSitemapIndexSha256,'87f9e471f3c9ad93ceb92a8029553c555debe17228738bb9d86c6bf62218c6ee');
  assert.equal(review?.municipalPageSitemapUrl,'http://www.leoz.es/page-sitemap.xml');
  assert.equal(review?.municipalPageSitemapSha256,'b5fdd848f4e9e89fd449dbc956402f66882eb12cafa64dacaf7b598cc6d501d1');
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable municipal employment listing was verified/);
  assert.equal(review?.electronicOfficeUrl,'https://leoz.sedipualba.es/');
  assert.equal(review?.electronicOfficeOutcome,'board-disallowed-by-robots');
  assert.equal(review?.electronicOfficeSha256,'91acbe122b5d8fbb161c66565b4e39dd8c4ed030fdd05bd3e48d16903a9620aa');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://leoz.sedipualba.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.match(review?.electronicOfficeRobotsNote??'',/tablondeanuncios/);
});

test('Leoz / Leotz accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseLeozSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseLeozSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseLeozSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseLeozSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'LEOZ',
    'LEOTZ',
    'LEOZ / LEOTZ',
    'LEOZ/LEOTZ',
    'AYUNTAMIENTO DE LEOZ',
    'AYUNTAMIENTO DE LEOTZ',
    'AYUNTAMIENTO DE LEOZ / LEOTZ',
    'AYUNTAMIENTO DE LEOZ/LEOTZ',
    'LEOZKO UDALA',
    'LEOTZKO UDALA',
    'UDALA DE LEOZ',
    'UDALA DE LEOTZ',
    'Ayuntamiento de Leoz / Leotz',
    'Leoz / Leotz (Navarra)',
    'Ayuntamiento de Leoz / Leotz (Navarra)',
    'Leozko Udala',
    'Leotzko Udala',
    'Ayuntamiento de la Villa de Leoz',
  ])
    assert.equal(parseLeozSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Agrupación de Servicios Administrativos de la Valdorba',
    'Mancomunidad de Servicios de la Valdorba',
    'Concejo de Leoz',
    'Concejo de Iratxeta',
    'Ayuntamiento de Iratxeta',
    'Ayuntamiento de Olleta',
    'Ayuntamiento de Garínoain',
    'Leoz del Campo',
    'Ayuntamiento de Leoz de Otro',
    'Leoz / Otro',
    'Leotz / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseLeozSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Leoz / Leotz maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseLeozSearch(cardAdmin())[0];
  const call=parseLeozDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'leoz');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Leoz / Leotz');
  assert.equal(call.location,'Leoz / Leotz');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/63/Anuncio-30/','bases'],
    ['https://www.leoz.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseLeozDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseLeozDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Agrupación de Servicios Administrativos de la Valdorba',
    'Mancomunidad de Servicios de la Valdorba',
    'Concejo de Leoz',
    'Concejo de Iratxeta',
    'Ayuntamiento de Iratxeta',
    'Ayuntamiento de Olleta',
    'Ayuntamiento de Leoz de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseLeozDetail(detailStructured(offerer),listing,now),offerer);
});

test('Leoz / Leotz keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseLeozSearch(cardLegacy())[0];
  const mismatched=parseLeozDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Leoz'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Leoz');
  assert.equal(mismatched.organization,'Ayuntamiento de Leoz / Leotz');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseLeozDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Leoz',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseLeozDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Leoz'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseLeozSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE LEOZ (Leoz - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseLeozDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseLeozDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Leoz',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeLeozCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeLeozCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Leoz / Leotz rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeLeoz(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Leoz / Leotz accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(LEOZ_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeLeoz(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [LEOZ_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...LEOZ_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeLeoz(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
