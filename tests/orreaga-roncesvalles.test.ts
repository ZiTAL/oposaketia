import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ORREAGA_IVAP_SEARCH,
  RONCESVALLES_IVAP_SEARCH,
  ORREAGA_RONCESVALLES_IVAP_SEARCH,
  ORREAGA_RONCESVALLES_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ORREAGA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_RONCESVALLES_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ORREAGA_RONCESVALLES_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ORREAGA_RONCESVALLES_UNSPACED_IVAP_SEARCH,
  ORREAGAKO_UDALA_IVAP_SEARCH,
  RONCESVALLESKO_UDALA_IVAP_SEARCH,
  UDALA_DE_ORREAGA_IVAP_SEARCH,
  UDALA_DE_RONCESVALLES_IVAP_SEARCH,
  ORREAGA_RONCESVALLES_IVAP_SEARCHES,
  parseOrreagaRoncesvallesSearch,
  parseOrreagaRoncesvallesDetail,
  dedupeOrreagaRoncesvallesCalls,
  scrapeOrreagaRoncesvalles,
} from '../scripts/scrapers/orreaga-roncesvalles';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/empleado-servicios-multiples-orreaga-roncesvalles/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2016/58/23';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/58/Anuncio-23/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/orreaga_aux_adm/es_def/adjuntos/Temario_Orreaga.pdf';
const municipalBasesHttp='http://www.burguete.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE ORREAGA / RONCESVALLES')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Roncesvalles - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Orreaga / Roncesvalles',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Orreaga / Roncesvalles Ofertante: Ayuntamiento de Orreaga / Roncesvalles (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE ORREAGA / RONCESVALLES')=>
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
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="https://www.auritz-burguete.eus/bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Orreaga / Roncesvalles'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Orreaga / Roncesvalles IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ORREAGA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'ORREAGA','RONCESVALLES','ORREAGA%20%2F%20RONCESVALLES','ORREAGA%2FRONCESVALLES',
    'AYUNTAMIENTO%20DE%20ORREAGA','AYUNTAMIENTO%20DE%20RONCESVALLES',
    'AYUNTAMIENTO%20DE%20ORREAGA%20%2F%20RONCESVALLES','AYUNTAMIENTO%20DE%20ORREAGA%2FRONCESVALLES',
    'ORREAGAKO%20UDALA','RONCESVALLESKO%20UDALA','UDALA%20DE%20ORREAGA','UDALA%20DE%20RONCESVALLES',
  ];
  const urls=[ORREAGA_IVAP_SEARCH,RONCESVALLES_IVAP_SEARCH,ORREAGA_RONCESVALLES_IVAP_SEARCH,ORREAGA_RONCESVALLES_UNSPACED_IVAP_SEARCH,AYUNTAMIENTO_DE_ORREAGA_IVAP_SEARCH,AYUNTAMIENTO_DE_RONCESVALLES_IVAP_SEARCH,AYUNTAMIENTO_DE_ORREAGA_RONCESVALLES_IVAP_SEARCH,AYUNTAMIENTO_DE_ORREAGA_RONCESVALLES_UNSPACED_IVAP_SEARCH,ORREAGAKO_UDALA_IVAP_SEARCH,RONCESVALLESKO_UDALA_IVAP_SEARCH,UDALA_DE_ORREAGA_IVAP_SEARCH,UDALA_DE_RONCESVALLES_IVAP_SEARCH];
  assert.equal(ORREAGA_RONCESVALLES_IVAP_SEARCHES.length,12);
  assert.deepEqual([...ORREAGA_RONCESVALLES_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('orreaga-roncesvalles'));
  const source=sources.find(item=>item.id==='orreaga-roncesvalles');
  assert.equal(source?.url,ORREAGA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Municipios de Auritz\/Burguete, Orreaga\/Roncesvalles y Erro/);
  assert.match(source?.coverage??'',/Mancomunidad Deportiva Orreaga/);
  assert.match(source?.coverage??'',/ORREAGAKO UDALA/);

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
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;organizerQueries?:{query:string;results:number;sha256:string;separateEntityResults?:number}[];titleQueries?:{query:string;results:number;sha256:string;separateEntityResults?:number}[];municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;organizer?:string;note:string}[];municipalTitleNotices:unknown[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalHomepageOutcome?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      sharedSitePostSitemapUrl?:string;sharedSitePostSitemapSha256?:string;
      sharedSitePageSitemapUrl?:string;sharedSitePageSitemapSha256?:string;
      sharedSitePostsApiUrl?:string;sharedSitePostsApiSha256?:string;sharedSitePostsTotal?:number;sharedSitePostsPage5Sha256?:string;
      orreagaNoticeUrl?:string;orreagaNoticeSha256?:string;
      municipalEmploymentListingNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-211');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('orreaga-roncesvalles'));
  assert.equal(entry?.officialEmploymentUrl,ORREAGA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hamabi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/Juez de Paz titular eta suplente/);
  assert.match(entry?.note??'',/Agrupación de Municipios de Auritz\/Burguete, Orreaga\/Roncesvalles y Erro/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,ORREAGA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,ORREAGA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['orreaga-roncesvalles']);
  assert.match(review?.priorReview??'',/2026-12-04/);
  assert.match(review?.priorReview??'',/official-shared-site-http-only-no-verified-call/);
  assert.match(review?.priorReview??'',/9aca2bab348092deedae3729c4933d77c25e45722a0b286627cecd1a89204ca8/);
  assert.match(review?.note??'',/twelve exact sponsor labels/);
  assert.match(review?.note??'',/Agrupación de Municipios de Auritz\/Burguete, Orreaga\/Roncesvalles y Erro/);
  assert.match(review?.note??'',/Juez de Paz titular/);
  assert.match(review?.note??'',/L1603211/);
  assert.match(review?.note??'',/not a municipal staff selection call/);
  assert.match(review?.note??'',/connected-partial/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,ORREAGA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'1479f35923de6de215c628de0e05077d1f64016bd623b32468180cf57cf20ea2');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.ORREAGA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'c7995246e8c81c7f34708bddfdbbfae7e607ba0a8efc6b09ff08a02c652cfe5c');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,12);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'ORREAGA','RONCESVALLES','ORREAGA / RONCESVALLES','ORREAGA/RONCESVALLES',
    'AYUNTAMIENTO DE ORREAGA','AYUNTAMIENTO DE RONCESVALLES',
    'AYUNTAMIENTO DE ORREAGA / RONCESVALLES','AYUNTAMIENTO DE ORREAGA/RONCESVALLES',
    'ORREAGAKO UDALA','RONCESVALLESKO UDALA','UDALA DE ORREAGA','UDALA DE RONCESVALLES',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'eba41f1a9537c705840711f78f5939598e16ca165ff7b08a4664bf4c26864c67');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'fde7f829dd929f64258a3c1f063dfc3c9ec4d91c347be3382cecec5c17791b30');
  assert.equal(review?.ivapSearchVariants?.[8]?.activeSearchUrl,ORREAGAKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[9]?.activeSearchUrl,RONCESVALLESKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[10]?.activeSearchUrl,UDALA_DE_ORREAGA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchUrl,UDALA_DE_RONCESVALLES_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchSha256,'82fe36707bc0a847425d7750c6a4cf5555aba14a38378c7e55cabfbd03d65136');
  assert.equal(review?.ivapSearchVariants?.[11]?.allTimeSearchSha256,'d12fb2c9dd3e424809b1b91b7236094aff0860d07d9c737699afc31216714360');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2016);
  assert.equal(historical[0]?.title,'Juez de Paz titular y suplente en Orreaga/Roncesvalles');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-suplente-en-orreagaroncesvalles/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'bf275e0c309db4c3ee599914c864382766db56b65816c2c2830de4b8209044d1');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/juez_paz_titu_sup_roncesvalles/es_def/data/es_r01dtpd153a26fd669183b567414f32deefd3b075a');
  assert.equal(historical[0]?.dataSha256,'bed5d84e3a2bdb655b716dd7d37d856995c802b22043f90d68519c396c3c429e');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2016/58/23');
  assert.equal(historical[0]?.bulletinSha256,'eebb37560dfc07b12d7a3ab4cb851312e7e9d3dd989f02c495a213bb170fd45d');
  assert.equal(historical[0]?.noticeCode,'L1603211');
  assert.equal(historical[0]?.publishedAt,'2016-03-23');
  assert.equal(historical[0]?.startDate,'2016-03-26');
  assert.equal(historical[0]?.endDate,'2016-04-13');
  assert.match(historical[0]?.note??'',/fifteen business days/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,23);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'62fd768be4909b098e7d6efad158b7a311fd9a6b6b16617d09d5543a4ffe63f4');
  assert.equal(bon?.titleSearchSha256,'615beb9da890de1cdc72907f24976b04da660b3643b6c8eba2e7a7bf9f1f82d8');
  assert.deepEqual(bon?.organizerQueries?.map(row=>[row.query,row.results,row.separateEntityResults]),[
    ['ORREAGA',23,9],['RONCESVALLES',20,9],['ORREAGA / RONCESVALLES',20,9],['ORREAGA/RONCESVALLES',20,9],
  ]);
  assert.deepEqual(bon?.titleQueries?.map(row=>[row.query,row.results]),[['ORREAGA',0],['RONCESVALLES',0]]);
  assert.equal(bon?.municipalOrganoNotices.length,14);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),[
    'L1008676','L1006579','L0915024','L0910320','L0807134','L0806200','L0803531',
    'L0707944','L0702880','L0605640','L0514635','L0505215','L0410852','L0407957',
  ]);
  for(const notice of bon?.municipalOrganoNotices??[])assert.match(notice.note,/not a selection call/);
  assert.equal(bon?.municipalTitleNotices.length,0);
  assert.match(bon?.note??'',/dynamic tokens/);
  assert.match(bon?.note??'',/Agrupación de Municipios de Auritz\/Burguete, Orreaga\/Roncesvalles y Erro/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2110000');
  assert.equal(review?.directorySha256,'1546ee286fdd7391eedc75abcdda48ce80190f72016c790538c1db54ec9c6c28');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'http://www.burguete.es/');
  assert.equal(review?.municipalHomepageSha256,'67e435eeb6b433e70af17f2e8e55db04e2eef2677de0bc3c313b1655e66230d1');
  assert.equal(review?.municipalHomepageOutcome,'http-200-https-connection-reset');
  assert.equal(review?.municipalRobotsUrl,'http://www.burguete.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'d35a7d66e3150de89f7e95bea09e411dff5480782f317622855f14cd9445bd5c');
  assert.equal(review?.sharedSitePostSitemapUrl,'http://www.burguete.es/post-sitemap.xml');
  assert.equal(review?.sharedSitePostSitemapSha256,'8c40e00875b7a806e5bb47f675c69ca44e1d918da687170bcd963df70571c48c');
  assert.equal(review?.sharedSitePageSitemapUrl,'http://www.burguete.es/page-sitemap.xml');
  assert.equal(review?.sharedSitePageSitemapSha256,'9e38488b1b04230e4f2b241965d4f78034011bb9bb2fcf58fed41d58ba472910');
  assert.equal(review?.sharedSitePostsApiUrl,'http://www.burguete.es/wp-json/wp/v2/posts?per_page=100&_fields=id,date,link,title');
  assert.equal(review?.sharedSitePostsApiSha256,'3e4c2c0eb6def84a59abd09c722c9337bdd3ee9dc0734b387ea8fd4f06c64ee0');
  assert.equal(review?.sharedSitePostsTotal,438);
  assert.equal(review?.orreagaNoticeUrl,'http://www.burguete.es/subvenciones-plan-del-pirineo-ayuntamiento-orreaga-roncesvalles/');
  assert.equal(review?.orreagaNoticeSha256,'97eb2b2f957271e2fae66e9fa6e9327dc9eea7a07f97ec482d2176200a0855cb');
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable Orreaga \/ Roncesvalles municipal employment listing under HTTPS was verified/);
});

test('Orreaga / Roncesvalles accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseOrreagaRoncesvallesSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseOrreagaRoncesvallesSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseOrreagaRoncesvallesSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseOrreagaRoncesvallesSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'ORREAGA',
    'RONCESVALLES',
    'ORREAGA / RONCESVALLES',
    'ORREAGA/RONCESVALLES',
    'AYUNTAMIENTO DE ORREAGA',
    'AYUNTAMIENTO DE RONCESVALLES',
    'AYUNTAMIENTO DE ORREAGA / RONCESVALLES',
    'AYUNTAMIENTO DE ORREAGA/RONCESVALLES',
    'ORREAGAKO UDALA',
    'RONCESVALLESKO UDALA',
    'UDALA DE ORREAGA',
    'UDALA DE RONCESVALLES',
    'Ayuntamiento de Orreaga / Roncesvalles',
    'Orreaga / Roncesvalles (Navarra)',
    'Ayuntamiento de Orreaga / Roncesvalles (Navarra)',
    'Orreagako Udala',
    'Roncesvallesko Udala',
    'Ayuntamiento de la Villa de Orreaga',
  ])
    assert.equal(parseOrreagaRoncesvallesSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Agrupación de Municipios de Auritz/Burguete, Orreaga/Roncesvalles y Erro',
    'Agrupación de Ayuntamientos de Auritz/Burguete, Orreaga/Roncesvalles y Erro',
    'Mancomunidad Deportiva Orreaga',
    'Ayuntamiento de Auritz / Burguete',
    'Ayuntamiento de Burguete',
    'Ayuntamiento de Erro',
    'Valle de Erro / Erroibar',
    'Concejo de Orreaga',
    'Burlada / Burlata',
    'Orreaga / Otro',
    'Roncesvalles / Otro',
    'Ayuntamiento de Roncesvalles de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseOrreagaRoncesvallesSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Orreaga / Roncesvalles maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseOrreagaRoncesvallesSearch(cardAdmin())[0];
  const call=parseOrreagaRoncesvallesDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'orreaga-roncesvalles');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Orreaga / Roncesvalles');
  assert.equal(call.location,'Orreaga / Roncesvalles');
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
  assert.match(call.description,/Agrupación de Municipios de Auritz\/Burguete, Orreaga\/Roncesvalles y Erro/);
  assert.match(call.description,/Mancomunidad Deportiva Orreaga/);
  assert.deepEqual(call.documents.map(doc=>doc.url).sort(),[
    bases,
    'https://www.burguete.es/media/2027/01/bases.pdf',
    'https://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/58/Anuncio-23/',
    temario,
  ].sort());
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url.includes('auritz-burguete.eus')||doc.url===callUrl),false);
  assert.equal(parseOrreagaRoncesvallesDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseOrreagaRoncesvallesDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Agrupación de Municipios de Auritz/Burguete, Orreaga/Roncesvalles y Erro',
    'Ayuntamiento de Auritz / Burguete',
    'Valle de Erro / Erroibar',
    'Mancomunidad Deportiva Orreaga',
    'Concejo de Orreaga',
    'Orreaga de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseOrreagaRoncesvallesDetail(detailStructured(offerer),listing,now),offerer);
});

test('Orreaga / Roncesvalles keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseOrreagaRoncesvallesSearch(cardLegacy())[0];
  const mismatched=parseOrreagaRoncesvallesDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Orreaga'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Orreaga / Roncesvalles');
  assert.equal(mismatched.organization,'Ayuntamiento de Orreaga / Roncesvalles');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseOrreagaRoncesvallesDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Orreaga / Roncesvalles',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseOrreagaRoncesvallesDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Orreaga / Roncesvalles'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseOrreagaRoncesvallesSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE ORREAGA/RONCESVALLES (Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseOrreagaRoncesvallesDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseOrreagaRoncesvallesDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Orreaga / Roncesvalles',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeOrreagaRoncesvallesCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeOrreagaRoncesvallesCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Orreaga / Roncesvalles rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeOrreagaRoncesvalles(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Orreaga / Roncesvalles accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ORREAGA_RONCESVALLES_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeOrreagaRoncesvalles(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ORREAGA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...ORREAGA_RONCESVALLES_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeOrreagaRoncesvalles(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
