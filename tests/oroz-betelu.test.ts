import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  OROZ_BETELU_IVAP_SEARCH,
  OROTZ_BETELU_IVAP_SEARCH,
  OROZ_BETELU_OROTZ_BETELU_IVAP_SEARCH,
  OROZ_BETELU_OROTZ_BETELU_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_OROZ_BETELU_IVAP_SEARCH,
  AYUNTAMIENTO_DE_OROTZ_BETELU_IVAP_SEARCH,
  AYUNTAMIENTO_DE_OROZ_BETELU_OROTZ_BETELU_IVAP_SEARCH,
  AYUNTAMIENTO_DE_OROZ_BETELU_OROTZ_BETELU_UNSPACED_IVAP_SEARCH,
  OROTZ_BETELUKO_UDALA_IVAP_SEARCH,
  OROZ_BETELUKO_UDALA_IVAP_SEARCH,
  UDALA_DE_OROZ_BETELU_IVAP_SEARCH,
  UDALA_DE_OROTZ_BETELU_IVAP_SEARCH,
  OROZ_BETELU_IVAP_SEARCHES,
  parseOrozBeteluSearch,
  parseOrozBeteluDetail,
  dedupeOrozBeteluCalls,
  scrapeOrozBetelu,
} from '../scripts/scrapers/oroz-betelu';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/oficial-administrativo-a-oroz-betelu/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/999/1';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2026/999/Anuncio-1/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/oroz_betelu_oficial/es_def/adjuntos/Temario_Oroz_Betelu.pdf';
const municipalBasesHttp='http://oroz-betelu.sedelectronica.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE OROZ-BETELU')=>card(
  callUrl,
  'Oficial Administrativo/a',
  `Oficial Administrativo/a Ofertante: ${offerer} (Oroz-Betelu - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de oficial administrativo/a en el Ayuntamiento de Oroz-Betelu',
  '1 plaza de oficial administrativo/a en el Ayuntamiento de Oroz-Betelu Ofertante: Ayuntamiento de Oroz-Betelu (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE OROZ-BETELU')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Oficial Administrativo/a')+
  field('Puesto','Oficial Administrativo/a')+
  field('Nº Plazas','1')+
  field('Clase','Funcionaria/o')+
  field('Tipo de contrato','Funcionaria/o')+
  field('Grupo','C')+
  field('Titulación','Título de Bachiller, Formación Profesional de segundo grado o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico: 2, preceptivo.')+
  field('Otros requisitos','Carnet de conducir clase B.')+
  field('Presencial','Las instancias se presentarán en el Registro General durante 30 días naturales desde la publicación en el BON.')+
  field('Plazo','31/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="https://www.valledearce.com/convocatoria/">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Oroz-Betelu'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Bachillerato o Formación Profesional de segundo grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Oficial Administrativo/a por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Oroz-Betelu IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(OROZ_BETELU_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(OROZ_BETELU_IVAP_SEARCH,/rrhhSponsor\.EQ\.OROZ-BETELU,rrhhEndDate/);
  assert.match(OROTZ_BETELU_IVAP_SEARCH,/rrhhSponsor\.EQ\.OROTZ-BETELU,rrhhEndDate/);
  assert.match(OROZ_BETELU_OROTZ_BETELU_IVAP_SEARCH,/rrhhSponsor\.EQ\.OROZ-BETELU%20%2F%20OROTZ-BETELU,rrhhEndDate/);
  assert.match(OROZ_BETELU_OROTZ_BETELU_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.OROZ-BETELU%2FOROTZ-BETELU,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_OROZ_BETELU_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20OROZ-BETELU,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_OROTZ_BETELU_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20OROTZ-BETELU,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_OROZ_BETELU_OROTZ_BETELU_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20OROZ-BETELU%20%2F%20OROTZ-BETELU,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_OROZ_BETELU_OROTZ_BETELU_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20OROZ-BETELU%2FOROTZ-BETELU,rrhhEndDate/);
  assert.match(OROTZ_BETELUKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.OROTZ-BETELUKO%20UDALA,rrhhEndDate/);
  assert.match(OROZ_BETELUKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.OROZ-BETELUKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_OROZ_BETELU_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20OROZ-BETELU,rrhhEndDate/);
  assert.match(UDALA_DE_OROTZ_BETELU_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20OROTZ-BETELU,rrhhEndDate/);
  assert.equal(OROZ_BETELU_IVAP_SEARCHES.length,12);
  assert.deepEqual([...OROZ_BETELU_IVAP_SEARCHES],[
    OROZ_BETELU_IVAP_SEARCH,OROTZ_BETELU_IVAP_SEARCH,
    OROZ_BETELU_OROTZ_BETELU_IVAP_SEARCH,OROZ_BETELU_OROTZ_BETELU_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_OROZ_BETELU_IVAP_SEARCH,AYUNTAMIENTO_DE_OROTZ_BETELU_IVAP_SEARCH,
    AYUNTAMIENTO_DE_OROZ_BETELU_OROTZ_BETELU_IVAP_SEARCH,AYUNTAMIENTO_DE_OROZ_BETELU_OROTZ_BETELU_UNSPACED_IVAP_SEARCH,
    OROTZ_BETELUKO_UDALA_IVAP_SEARCH,OROZ_BETELUKO_UDALA_IVAP_SEARCH,
    UDALA_DE_OROZ_BETELU_IVAP_SEARCH,UDALA_DE_OROTZ_BETELU_IVAP_SEARCH,
  ]);
  assert.ok(recurringSourceIds.includes('oroz-betelu'));
  const source=sources.find(item=>item.id==='oroz-betelu');
  assert.equal(source?.url,OROZ_BETELU_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Ayuntamientos de Arce, Lónguida y Oroz-Betelu/);
  assert.match(source?.coverage??'',/OROTZ-BETELUKO UDALA/);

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
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;organizerQueries?:{query:string;results:number;sha256:string;separateEntityResults?:number}[];titleQueries?:{query:string;results:number;sha256:string;separateEntityResults?:number}[];municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;organizer?:string;note:string}[];municipalTitleNotices:unknown[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      municipalSitemapUrl?:string;municipalSitemapSha256?:string;
      municipalPagesApiUrl?:string;municipalPagesApiSha256?:string;
      municipalPostsApiUrl?:string;municipalPostsApiSha256?:string;
      municipalConvocatoriasUrl?:string;municipalConvocatoriasSha256?:string;
      municipalConvocatoriasPageId?:number;municipalConvocatoriasModified?:string;
      municipalEmploymentListingNote?:string;
      sharedCallPdfUrl?:string;sharedCallPdfSha256?:string;sharedCallNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-199');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('oroz-betelu'));
  assert.equal(entry?.officialEmploymentUrl,OROZ_BETELU_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hamabi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/Agrupación de Ayuntamientos de Arce, Lónguida y Oroz-Betelu/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,OROZ_BETELU_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,OROZ_BETELU_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['oroz-betelu']);
  assert.match(review?.priorReview??'',/2026-12-21T09:55:54Z/);
  assert.match(review?.priorReview??'',/no-municipal-call-verified/);
  assert.match(review?.priorReview??'',/HTTP 403/);
  assert.match(review?.note??'',/twelve exact sponsor labels/);
  assert.match(review?.note??'',/Agrupación de Ayuntamientos de Arce, Lónguida y Oroz-Betelu/);
  assert.match(review?.note??'',/L1511614/);
  assert.match(review?.note??'',/not an own municipal staff selection call/);
  assert.match(review?.note??'',/Convocatorias/);
  assert.match(review?.note??'',/Arce-Artzibar/);
  assert.match(review?.note??'',/connected-partial/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,OROZ_BETELU_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'f9421b87360ff2ee818e23c53c69baab5e0532e43e083a49bd546b712983b8f4');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.OROZ-BETELU;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'d280d5f49641aaebb83491d623c39bd54f0a9454eed7cfa19b55edb0ab71652a');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,12);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'OROZ-BETELU','OROTZ-BETELU','OROZ-BETELU / OROTZ-BETELU','OROZ-BETELU/OROTZ-BETELU',
    'AYUNTAMIENTO DE OROZ-BETELU','AYUNTAMIENTO DE OROTZ-BETELU',
    'AYUNTAMIENTO DE OROZ-BETELU / OROTZ-BETELU','AYUNTAMIENTO DE OROZ-BETELU/OROTZ-BETELU',
    'OROTZ-BETELUKO UDALA','OROZ-BETELUKO UDALA','UDALA DE OROZ-BETELU','UDALA DE OROTZ-BETELU',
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
  assert.equal(review?.ivapSearchVariants?.[0]?.activeSearchSha256,'f9421b87360ff2ee818e23c53c69baab5e0532e43e083a49bd546b712983b8f4');
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'a118df50e256f9410b4e928bc09abd90f954ffaa6a66d5ac1ee8c57d0afc0510');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'935ae8cd3119076aff8b243f2332006decd33108f2e889e00d3ab552567d0ce4');
  assert.equal(review?.ivapSearchVariants?.[8]?.activeSearchUrl,OROTZ_BETELUKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[9]?.activeSearchUrl,OROZ_BETELUKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[10]?.activeSearchUrl,UDALA_DE_OROZ_BETELU_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchUrl,UDALA_DE_OROTZ_BETELU_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchSha256,'ab5efe88fc717291dde2dcc8a02bf5cba0efc858c96d57357a114338968afa46');
  assert.equal(review?.ivapSearchVariants?.[11]?.allTimeSearchSha256,'348001f78e1a4d71dd14722bec0324893dca730f46ec1f107eeb121cc9045129');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2015);
  assert.equal(historical[0]?.title,'Vacante de Juez de Paz titular y sustituto en Oroz-Betelu.');
  assert.equal(historical[0]?.detailSha256,'ad386a7aebb58ba4639beb8cfebbdd13f64ad892da24d8b25ebedd05c4345a0b');
  assert.equal(historical[0]?.dataSha256,'1c3cc61369a35272dca32467d9e578abb937bd4b50ab4e7be444be07fc11bcb6');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2015/163/29');
  assert.equal(historical[0]?.bulletinSha256,'8f758ec13fc18ada6ae1fe03082ed9ec8c97d5acc5eed180ce841c825c6d0d18');
  assert.equal(historical[0]?.noticeCode,'L1511614');
  assert.equal(historical[0]?.startDate,'2015-08-22');
  assert.equal(historical[0]?.endDate,'2015-09-08');
  assert.match(historical[0]?.note??'',/L1511614/);
  assert.match(historical[0]?.note??'',/fifteen business days/);
  assert.match(historical[0]?.note??'',/not an own municipal staff selection call/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,13);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'e57ef6dcbc190eb7c891f0a6599d05fae074a13cd6d2becde88fa3780c1dac3e');
  assert.equal(bon?.titleSearchSha256,'ac23ebef0ea049c1fb20ac449d42d16f0464e7eb178a4d50ec20d1b88574eab6');
  assert.deepEqual(bon?.organizerQueries?.map(row=>[row.query,row.results,row.separateEntityResults]),[
    ['OROZ-BETELU',13,undefined],['OROTZ-BETELU',0,undefined],
  ]);
  assert.deepEqual(bon?.titleQueries?.map(row=>[row.query,row.results,row.separateEntityResults]),[
    ['OROZ-BETELU',3,3],['OROTZ-BETELU',1,1],
  ]);
  assert.equal(bon?.municipalOrganoNotices.length,13);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),[
    'L0916742','L0913653','L0812110','L0808808','L0802245','L0719523','L0711167',
    'L0707403','L0707724','L0704296','L0521503','L0513147','L0406051',
  ]);
  for(const notice of bon?.municipalOrganoNotices??[])assert.match(notice.note,/not a selection call/);
  assert.equal(bon?.municipalTitleNotices.length,0);
  assert.match(bon?.note??'',/dynamic tokens/);
  assert.match(bon?.note??'',/Lónguida/);
  assert.match(bon?.note??'',/2012\/27\/12/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1990000');
  assert.equal(review?.directorySha256,'4d7a064ba3dc7f86713ec6ba9567e0176e8f652ef891c4157eebc32e139b3b5f');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'https://www.oroz-betelu.com/');
  assert.equal(review?.municipalHomepageSha256,'70e3285d6b79f1c36a14fb173f2e3f0094532338c33c7418e6eec7ef9abf1f7d');
  assert.equal(review?.municipalRobotsUrl,'https://www.oroz-betelu.com/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'5b8719af2cb6da5c5a2d138acc843355f7d22add50d2cad1020ba5eedfedc053');
  assert.equal(review?.municipalSitemapUrl,'https://www.oroz-betelu.com/sitemap_index.xml');
  assert.equal(review?.municipalSitemapSha256,'1709ea08dde8e14b66df43ad5d6ea386c851d6d044ed721bc112c76f7612757b');
  assert.equal(review?.municipalPagesApiUrl,'https://www.oroz-betelu.com/wp-json/wp/v2/pages?per_page=100');
  assert.equal(review?.municipalPagesApiSha256,'c6b5a10ba7af5671bf1954f20774b46620b15b29dd470ab97d023499dd830cf5');
  assert.equal(review?.municipalPostsApiUrl,'https://www.oroz-betelu.com/wp-json/wp/v2/posts?per_page=100');
  assert.equal(review?.municipalPostsApiSha256,'4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945');
  assert.equal(review?.municipalConvocatoriasUrl,'https://www.oroz-betelu.com/ayuntamiento/convocatorias/');
  assert.equal(review?.municipalConvocatoriasSha256,'55d18948ca2df65dd0c300740bd22d577ec22e6e08934a817c16d781cd25e6b2');
  assert.equal(review?.municipalConvocatoriasPageId,3816);
  assert.equal(review?.municipalConvocatoriasModified,'2026-12-02T14:48:15');
  assert.match(review?.municipalEmploymentListingNote??'',/no municipal-website scraper is added/i);
  assert.equal(review?.sharedCallPdfUrl,'https://www.oroz-betelu.com/wp-content/uploads/2026/12/CONVOCATORIA%20PARA%20LA%20CONSTITUCI%C3%93N%20DE%20UNA%20LISTA%20DE%20ASPIRANTES%20Y%20LA%20CONTRATACI%C3%93N%20TEMPORAL_OFICIAL%20ADMINISTRATIVO-A_2026.pdf');
  assert.equal(review?.sharedCallPdfSha256,'ec8f43302f41f3e475ee7a8ad5eccefe940efc12b7cf3ec5712c8043f944a46d');
  assert.match(review?.sharedCallNote??'',/Arce-Artzibar/);
  assert.equal(review?.electronicOfficeUrl,'https://oroz-betelu.sedelectronica.es/');
  assert.equal(review?.electronicOfficeOutcome,'robots-allows-only-home-info-notice-board-not-inspected');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://oroz-betelu.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.match(review?.electronicOfficeRobotsNote??'',/not crawled or inspected/);
});

test('Oroz-Betelu accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseOrozBeteluSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseOrozBeteluSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseOrozBeteluSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseOrozBeteluSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Oficial Administrativo/a',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'OROZ-BETELU',
    'OROTZ-BETELU',
    'OROZ-BETELU / OROTZ-BETELU',
    'OROZ-BETELU/OROTZ-BETELU',
    'AYUNTAMIENTO DE OROZ-BETELU',
    'AYUNTAMIENTO DE OROTZ-BETELU',
    'AYUNTAMIENTO DE OROZ-BETELU / OROTZ-BETELU',
    'AYUNTAMIENTO DE OROZ-BETELU/OROTZ-BETELU',
    'OROTZ-BETELUKO UDALA',
    'OROZ-BETELUKO UDALA',
    'UDALA DE OROZ-BETELU',
    'UDALA DE OROTZ-BETELU',
    'Ayuntamiento de Oroz-Betelu (Navarra)',
    'Oroz-Betelu (Navarra)',
    'Orotz-Beteluko Udala',
    'Udala de Orotz-Betelu',
    'Ayuntamiento de la Villa de Oroz-Betelu',
    'Ayuntamiento de Oroz-Betelu / Orotz-Betelu',
  ])
    assert.equal(parseOrozBeteluSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Agrupación de Ayuntamientos de Arce, Lónguida y Oroz-Betelu',
    'Ayuntamiento de Arce, Lónguida y Oroz-Betelu',
    'Ayuntamiento del Valle de Arce-Artzibar',
    'Arce',
    'Lónguida',
    'Mancomunidad de Servicios Administrativos de Izaga',
    'Ayuntamiento de Betelu',
    'Betelu',
    'Concejo de Oroz-Betelu',
    'Oroz-Betelu de Otro',
    'Oroz-Betelu / Betelu',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseOrozBeteluSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Oroz-Betelu maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseOrozBeteluSearch(cardAdmin())[0];
  const call=parseOrozBeteluDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'oroz-betelu');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Oroz-Betelu');
  assert.equal(call.location,'Oroz-Betelu / Orotz-Betelu');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Oficial Administrativo/a');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.equal(call.group,'C');
  assert.match(call.educationText,/Bachiller/i);
  assert.deepEqual(call.acceptedQualifications,['bachiller','fp-superior']);
  assert.match(call.requirements.join(' '),/Perfil lingüístico: 2/i);
  assert.match(call.requirements.join(' '),/Registro General/i);
  assert.match(call.description,/Agrupación de Ayuntamientos de Arce, Lónguida y Oroz-Betelu/);
  assert.match(call.description,/Mancomunidad de Servicios Administrativos de Izaga/);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [temario,'temario'],
    ['https://www.valledearce.com/convocatoria/','bases'],
    [bases,'bases'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2026/999/Anuncio-1/','bases'],
    ['https://oroz-betelu.sedelectronica.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseOrozBeteluDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseOrozBeteluDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Agrupación de Ayuntamientos de Arce, Lónguida y Oroz-Betelu',
    'Ayuntamiento del Valle de Arce-Artzibar',
    'Mancomunidad de Servicios Administrativos de Izaga',
    'Ayuntamiento de Betelu',
    'Concejo de Oroz-Betelu',
    'Oroz-Betelu de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseOrozBeteluDetail(detailStructured(offerer),listing,now),offerer);
});

test('Oroz-Betelu keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseOrozBeteluSearch(cardLegacy())[0];
  const mismatched=parseOrozBeteluDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Oroz-Betelu'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de oficial administrativo/a en el Ayuntamiento de Oroz-Betelu');
  assert.equal(mismatched.organization,'Ayuntamiento de Oroz-Betelu');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseOrozBeteluDetail(legacyDetail({heading:'1 plaza de oficial administrativo/a en el Ayuntamiento de Oroz-Betelu',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseOrozBeteluDetail(legacyDetail({heading:'1 plaza de oficial administrativo/a en el Ayuntamiento de Oroz-Betelu'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Bachillerato/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseOrozBeteluSearch(card(
    callUrl,
    'Oficial Administrativo/a',
    'Oficial Administrativo/a Ofertante: AYUNTAMIENTO DE OROZ-BETELU (Oroz-Betelu - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseOrozBeteluDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseOrozBeteluDetail(legacyDetail({heading:'1 plaza de oficial administrativo/a en el Ayuntamiento de Oroz-Betelu',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeOrozBeteluCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeOrozBeteluCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Oroz-Betelu rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeOrozBetelu(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Oroz-Betelu accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(OROZ_BETELU_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeOrozBetelu(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [OROZ_BETELU_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...OROZ_BETELU_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeOrozBetelu(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Oficial Administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
