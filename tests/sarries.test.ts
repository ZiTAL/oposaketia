import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  SARRIES_IVAP_SEARCH,
  SARRIES_UNACCENTED_IVAP_SEARCH,
  SARTZE_IVAP_SEARCH,
  SARRIES_SARTZE_IVAP_SEARCH,
  SARRIES_SARTZE_UNSPACED_IVAP_SEARCH,
  SARRIES_UNACCENTED_SARTZE_IVAP_SEARCH,
  SARRIES_UNACCENTED_SARTZE_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SARRIES_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SARRIES_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SARTZE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SARRIES_SARTZE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SARRIES_SARTZE_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SARRIES_UNACCENTED_SARTZE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SARRIES_UNACCENTED_SARTZE_UNSPACED_IVAP_SEARCH,
  SARRIESKO_UDALA_IVAP_SEARCH,
  SARRIESKO_UDALA_UNACCENTED_IVAP_SEARCH,
  SARTZEKO_UDALA_IVAP_SEARCH,
  UDALA_DE_SARRIES_IVAP_SEARCH,
  UDALA_DE_SARRIES_UNACCENTED_IVAP_SEARCH,
  UDALA_DE_SARTZE_IVAP_SEARCH,
  SARRIES_IVAP_SEARCHES,
  parseSarriesSearch,
  parseSarriesDetail,
  dedupeSarriesCalls,
  scrapeSarries,
} from '../scripts/scrapers/sarries';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-sarries/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2027/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2014/208/Anuncio-17/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/sarries_peon/es_def/adjuntos/Temario_Sarries.pdf';
const externalBasesHttp='http://www.valledesalazar.com/wp-content/uploads/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE SARRIÉS')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Sarriés / Sartze - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Sarriés',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Sarriés Ofertante: Ayuntamiento de Sarriés (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE SARRIÉS / SARTZE')=>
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
  `<a href="${basesHttp}">Bases</a><a href="${externalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Sarriés'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Sarriés / Sartze IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(SARRIES_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'SARRI%C3%89S','SARRIES','SARTZE',
    'SARRI%C3%89S%20%2F%20SARTZE','SARRI%C3%89S%2FSARTZE',
    'SARRIES%20%2F%20SARTZE','SARRIES%2FSARTZE',
    'AYUNTAMIENTO%20DE%20SARRI%C3%89S','AYUNTAMIENTO%20DE%20SARRIES','AYUNTAMIENTO%20DE%20SARTZE',
    'AYUNTAMIENTO%20DE%20SARRI%C3%89S%20%2F%20SARTZE','AYUNTAMIENTO%20DE%20SARRI%C3%89S%2FSARTZE',
    'AYUNTAMIENTO%20DE%20SARRIES%20%2F%20SARTZE','AYUNTAMIENTO%20DE%20SARRIES%2FSARTZE',
    'SARRI%C3%89SKO%20UDALA','SARRIESKO%20UDALA','SARTZEKO%20UDALA',
    'UDALA%20DE%20SARRI%C3%89S','UDALA%20DE%20SARRIES','UDALA%20DE%20SARTZE',
  ];
  const urls=[
    SARRIES_IVAP_SEARCH,SARRIES_UNACCENTED_IVAP_SEARCH,SARTZE_IVAP_SEARCH,
    SARRIES_SARTZE_IVAP_SEARCH,SARRIES_SARTZE_UNSPACED_IVAP_SEARCH,
    SARRIES_UNACCENTED_SARTZE_IVAP_SEARCH,SARRIES_UNACCENTED_SARTZE_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_SARRIES_IVAP_SEARCH,AYUNTAMIENTO_DE_SARRIES_UNACCENTED_IVAP_SEARCH,AYUNTAMIENTO_DE_SARTZE_IVAP_SEARCH,
    AYUNTAMIENTO_DE_SARRIES_SARTZE_IVAP_SEARCH,AYUNTAMIENTO_DE_SARRIES_SARTZE_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_SARRIES_UNACCENTED_SARTZE_IVAP_SEARCH,AYUNTAMIENTO_DE_SARRIES_UNACCENTED_SARTZE_UNSPACED_IVAP_SEARCH,
    SARRIESKO_UDALA_IVAP_SEARCH,SARRIESKO_UDALA_UNACCENTED_IVAP_SEARCH,SARTZEKO_UDALA_IVAP_SEARCH,
    UDALA_DE_SARRIES_IVAP_SEARCH,UDALA_DE_SARRIES_UNACCENTED_IVAP_SEARCH,UDALA_DE_SARTZE_IVAP_SEARCH,
  ];
  assert.equal(SARRIES_IVAP_SEARCHES.length,20);
  assert.deepEqual([...SARRIES_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('sarries'));
  const source=sources.find(item=>item.id==='sarries');
  assert.equal(source?.url,SARRIES_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Junta General del Valle de Salazar/);
  assert.match(source?.coverage??'',/SARRIESKO UDALA/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;note?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;note?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;
      officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      officialHistoricalCalls?:{year:number;title:string;detailUrl:string;detailSha256:string;dataUrl:string;dataSha256:string;bulletinUrl:string;bulletinSha256:string;noticeCode?:string;publishedAt?:string;startDate:string;endDate:string;note:string}[];
      bonSearch?:{
        url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;
        organoSearchSha256?:string;titleSearchSha256?:string;
        organizerQueries?:{query:string;results:number;sha256:string;separateEntityResults?:number}[];
        titleQueries?:{query:string;results:number;sha256:string}[];
        municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;organizer?:string;note:string}[];
        municipalTitleNotices:unknown[];note:string;
      };
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalEmploymentListingNote?:string;
      sharedValleySiteUrl?:string;sharedValleySiteSha256?:string;sharedValleySiteOutcome?:string;sharedValleySiteNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-222');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('sarries'));
  assert.equal(entry?.officialEmploymentUrl,SARRIES_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hogei babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/Junta General del Valle de Salazar/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,SARRIES_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,SARRIES_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['sarries']);
  assert.match(review?.priorReview??'',/2026-12-21T10:51:47Z/);
  assert.match(review?.priorReview??'',/shared-junta-site-identified-no-municipal-selection-documents-verified/);
  assert.match(review?.priorReview??'',/www\.valledesalazar\.com/);
  assert.match(review?.note??'',/twenty exact sponsor labels/);
  assert.match(review?.note??'',/Agrupación de Ayuntamientos de Esparza de Salazar, Sarriés, Güesa y Gallués/);
  assert.match(review?.note??'',/Concejo de Sarriés/);
  assert.match(review?.note??'',/L1414024/);
  assert.match(review?.note??'',/not a municipal staff selection call/);
  assert.match(review?.note??'',/No municipal or shared-site scraper is added/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,SARRIES_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'345d4b0b605d8b5b172b64b0f83ce11b83760d061f135161eef79da7e4eed62d');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.SARRI%C3%89S;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'5fd1f765be2fa1fa875692079e2ee0797b8867f5bd3eb76d14921a6fb9fb7c12');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,20);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'SARRIÉS','SARRIES','SARTZE',
    'SARRIÉS / SARTZE','SARRIÉS/SARTZE','SARRIES / SARTZE','SARRIES/SARTZE',
    'AYUNTAMIENTO DE SARRIÉS','AYUNTAMIENTO DE SARRIES','AYUNTAMIENTO DE SARTZE',
    'AYUNTAMIENTO DE SARRIÉS / SARTZE','AYUNTAMIENTO DE SARRIÉS/SARTZE',
    'AYUNTAMIENTO DE SARRIES / SARTZE','AYUNTAMIENTO DE SARRIES/SARTZE',
    'SARRIÉSKO UDALA','SARRIESKO UDALA','SARTZEKO UDALA',
    'UDALA DE SARRIÉS','UDALA DE SARRIES','UDALA DE SARTZE',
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
  assert.equal(review?.ivapSearchVariants?.[0]?.activeSearchSha256,'345d4b0b605d8b5b172b64b0f83ce11b83760d061f135161eef79da7e4eed62d');
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'20b3837b5a45de2bbd1a070b0d8c4b0f15ff32f19e84c159b62bc176f8ddf35c');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'886ee0ffc622076e209d0101caa2005fcba7fec515c9507ba30ba1edb974447b');
  assert.equal(review?.ivapSearchVariants?.[14]?.activeSearchUrl,SARRIESKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[15]?.activeSearchUrl,SARRIESKO_UDALA_UNACCENTED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[16]?.activeSearchUrl,SARTZEKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[19]?.activeSearchUrl,UDALA_DE_SARTZE_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[19]?.activeSearchSha256,'c8eadd2676e51c94bdd87ee1998b56d4405b93f7dfc39ff682828491072e97b3');
  assert.equal(review?.ivapSearchVariants?.[19]?.allTimeSearchSha256,'6650a331945978029820c6ab7c6668b00dbbc08d9b8090cb327bf22c4b68d7d6');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2014);
  assert.equal(historical[0]?.title,'Elección de Juez de Paz titular y sustituto en Sarriés.');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/eleccion-de-juez-de-paz-titular-y-sustituto-en-sarries/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'f867b89c035b5cc4e35b0b772fc8ce6f2e145ea4aca1f618ecc1720a5c07c680');
  assert.equal(historical[0]?.dataSha256,'0a959523cad516c1ee3aac2cb3a2d34f209bfc491744bd5999d87a4a1387c9da');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/208/17');
  assert.equal(historical[0]?.bulletinSha256,'220b25e217b112e23d4364765df65b3c7c292ae563f14e8dc15601c7fe488ef1');
  assert.equal(historical[0]?.noticeCode,'L1414024');
  assert.equal(historical[0]?.publishedAt,'2014-10-23');
  assert.equal(historical[0]?.startDate,'2014-10-24');
  assert.equal(historical[0]?.endDate,'2014-11-11');
  assert.match(historical[0]?.note??'',/L1414024/);
  assert.match(historical[0]?.note??'',/fifteen business days/);
  assert.match(historical[0]?.note??'',/not a municipal staff selection call/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,11);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'f92854776762e2f9469c484313b22b17995538ed0904f0b4ca5d697c28e7e9d6');
  assert.equal(bon?.titleSearchSha256,'9886537c472391e02061a51c439a2387f6d8d8db4b2a0089bfd1985c5e369c06');
  assert.deepEqual(bon?.organizerQueries?.map(row=>[row.query,row.results,row.separateEntityResults]),[
    ['SARRIÉS',13,2],['SARTZE',0,undefined],
  ]);
  assert.deepEqual(bon?.titleQueries?.map(row=>[row.query,row.results]),[
    ['SARRIÉS',0],['SARRIES',0],['SARTZE',0],
  ]);
  assert.equal(bon?.municipalOrganoNotices?.length,11);
  assert.deepEqual(bon?.municipalOrganoNotices?.map(row=>row.noticeCode),[
    'L0914185','L0901052','L0814246','L0810475','L0801944','L0709641',
    'L0704831','L0612017','L0609111','L0502510','L0400395',
  ]);
  assert.equal(bon?.municipalOrganoNotices?.[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2009/60/24');
  assert.equal(bon?.municipalOrganoNotices?.[0]?.sha256,'ce1cc54eb97e6a40f17be9037b6a1e98efd49711b2fb4fb9ae5f0ddd0676d230');
  assert.match(bon?.municipalOrganoNotices?.[0]?.note??'',/not a selection call/);
  assert.equal(bon?.municipalTitleNotices?.length,0);
  assert.match(bon?.note??'',/2007\/30\/73/);
  assert.match(bon?.note??'',/2007\/53\/17/);
  assert.match(bon?.note??'',/L2408986/);
  assert.match(bon?.note??'',/five historical closed Juez de Paz/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2220000');
  assert.equal(review?.directorySha256,'63d1548a94dc7284fa2700e8c7743279b366ef8a49302024092745e3fcc52335');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.sharedValleySiteUrl,'https://www.valledesalazar.com/');
  assert.equal(review?.sharedValleySiteSha256,'c22923d960d25ae84874945def84f84ce6d70062f61e7f572fccf031511470f0');
  assert.equal(review?.sharedValleySiteOutcome,'http-200-separate-junta-general-site-no-municipal-employment-listing');
  assert.match(review?.sharedValleySiteNote??'',/Junta General del Valle de Salazar/);
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated Sarriés municipal employment listing/);
});

test('Sarriés / Sartze accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseSarriesSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseSarriesSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseSarriesSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseSarriesSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'SARRIÉS',
    'SARRIES',
    'SARTZE',
    'SARRIÉS / SARTZE',
    'SARRIÉS/SARTZE',
    'SARRIES / SARTZE',
    'SARRIES/SARTZE',
    'AYUNTAMIENTO DE SARRIÉS',
    'AYUNTAMIENTO DE SARRIES',
    'AYUNTAMIENTO DE SARTZE',
    'AYUNTAMIENTO DE SARRIÉS / SARTZE',
    'AYUNTAMIENTO DE SARRIÉS/SARTZE',
    'AYUNTAMIENTO DE SARRIES / SARTZE',
    'AYUNTAMIENTO DE SARRIES/SARTZE',
    'Ayuntamiento de Sarriés / Sartze',
    'Sarriés / Sartze (Navarra)',
    'Ayuntamiento de Sarriés / Sartze (Navarra)',
    'SARRIÉSKO UDALA',
    'SARRIESKO UDALA',
    'SARTZEKO UDALA',
    'UDALA DE SARRIÉS',
    'UDALA DE SARRIES',
    'UDALA DE SARTZE',
    'Sarriésko Udala',
    'Sartzeko Udala',
    'Ayuntamiento de la Villa de Sarriés',
  ])
    assert.equal(parseSarriesSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Agrupación de Ayuntamientos de Esparza de Salazar, Sarriés, Güesa y Gallués',
    'Ayuntamiento de Esparza de Salazar / Espartza Zaraitzu',
    'Ayuntamiento de Gallués / Galoze',
    'Ayuntamiento de Güesa / Gorza',
    'Ayuntamiento de Izalzu / Itzaltzu',
    'Ayuntamiento de Ezcároz / Ezkaroze',
    'Ayuntamiento de Jaurrieta',
    'Ayuntamiento de Oronz / Orontze',
    'Ayuntamiento de Ochagavía / Otsagabia',
    'Ayuntamiento de Navascués / Nabaskoze',
    'Junta General del Valle de Salazar',
    'Universidad del Valle de Salazar',
    'Mancomunidad de Aguas Arratoz',
    'Mancomunidad de Residuos Sólidos Esca-Salazar / Eska-Zaraitzu Hondakin Solidoen Mankomunitatea',
    'Mancomunidad de Servicios Sociales -Salazar y Navascués-',
    'Mancomunidad de Servicios de la Comarca de Sangüesa',
    'Concejo de Sarriés',
    'Sarriés del Campo',
    'Ayuntamiento de Sarriés de Otro',
    'Sarriés / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseSarriesSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Sarriés / Sartze maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseSarriesSearch(cardAdmin())[0];
  const call=parseSarriesDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'sarries');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Sarriés / Sartze');
  assert.equal(call.location,'Sarriés / Sartze');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2014/208/Anuncio-17/','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url.includes('valledesalazar.com')||doc.url===callUrl),false);
  assert.equal(parseSarriesDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseSarriesDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Agrupación de Ayuntamientos de Esparza de Salazar, Sarriés, Güesa y Gallués',
    'Junta General del Valle de Salazar',
    'Ayuntamiento de Esparza de Salazar / Espartza Zaraitzu',
    'Ayuntamiento de Güesa / Gorza',
    'Concejo de Sarriés',
    'Ayuntamiento de Sarriés de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseSarriesDetail(detailStructured(offerer),listing,now),offerer);
});

test('Sarriés / Sartze keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseSarriesSearch(cardLegacy())[0];
  const mismatched=parseSarriesDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Sarriés'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Sarriés');
  assert.equal(mismatched.organization,'Ayuntamiento de Sarriés / Sartze');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseSarriesDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Sarriés',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseSarriesDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Sarriés'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseSarriesSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE SARRIÉS (Sarriés - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseSarriesDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseSarriesDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Sarriés',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeSarriesCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeSarriesCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Sarriés / Sartze rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeSarries(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Sarriés / Sartze accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(SARRIES_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeSarries(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [SARRIES_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...SARRIES_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeSarries(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
