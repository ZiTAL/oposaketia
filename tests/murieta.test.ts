import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  MURIETA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MURIETA_IVAP_SEARCH,
  MURIETAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_MURIETA_IVAP_SEARCH,
  MURIETA_MURIETA_IVAP_SEARCH,
  MURIETA_MURIETA_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MURIETA_MURIETA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MURIETA_MURIETA_UNSPACED_IVAP_SEARCH,
  MURIETA_IVAP_SEARCHES,
  parseMurietaSearch,
  parseMurietaDetail,
  dedupeMurietaCalls,
  scrapeMurieta,
} from '../scripts/scrapers/murieta';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-murieta/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/murieta_peon/es_def/adjuntos/Temario_Murieta.pdf';
const municipalBasesHttp='http://www.murieta.org/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE MURIETA')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Murieta - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Murieta',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Murieta Ofertante: Ayuntamiento de Murieta (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE MURIETA')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Murieta'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Murieta IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(MURIETA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'MURIETA','AYUNTAMIENTO%20DE%20MURIETA','MURIETAKO%20UDALA','UDALA%20DE%20MURIETA',
    'MURIETA%20%2F%20MURIETA','MURIETA%2FMURIETA',
    'AYUNTAMIENTO%20DE%20MURIETA%20%2F%20MURIETA','AYUNTAMIENTO%20DE%20MURIETA%2FMURIETA',
  ];
  const urls=[
    MURIETA_IVAP_SEARCH,AYUNTAMIENTO_DE_MURIETA_IVAP_SEARCH,MURIETAKO_UDALA_IVAP_SEARCH,UDALA_DE_MURIETA_IVAP_SEARCH,
    MURIETA_MURIETA_IVAP_SEARCH,MURIETA_MURIETA_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_MURIETA_MURIETA_IVAP_SEARCH,AYUNTAMIENTO_DE_MURIETA_MURIETA_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(MURIETA_IVAP_SEARCHES.length,8);
  assert.deepEqual([...MURIETA_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('murieta'));
  const source=sources.find(item=>item.id==='murieta');
  assert.equal(source?.url,MURIETA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Montejurra/);
  assert.match(source?.coverage??'',/MURIETAKO UDALA/);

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
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;organizer?:string;note:string}[];municipalTitleNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      municipalSitemapUrl?:string;municipalSitemapSha256?:string;municipalPageSitemapUrl?:string;municipalPageSitemapSha256?:string;
      municipalPagesApiUrl?:string;municipalPagesApiSha256?:string;municipalPageCount?:number;
      municipalPostsApiUrl?:string;municipalPostsApiSha256?:string;municipalPostCount?:number;
      municipalMediaApiUrl?:string;municipalMediaApiSha256?:string;municipalMediaCount?:number;
      municipalCategoriesApiUrl?:string;municipalCategoriesApiSha256?:string;municipalCategoryCount?:number;
      municipalEmploymentListingNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-177');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('murieta'));
  assert.equal(entry?.officialEmploymentUrl,MURIETA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/zortzi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2022ko zerbitzu anitzeko/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,MURIETA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,MURIETA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['murieta']);
  assert.match(review?.priorReview??'',/2026-12-04/);
  assert.match(review?.priorReview??'',/official-notice-board-not-crawlable-no-call-verified/);
  assert.match(review?.note??'',/eight exact sponsor labels/);
  assert.match(review?.note??'',/Agrupación de Ayuntamientos de Ancín, Murieta y Abáibar/);
  assert.match(review?.note??'',/Mancomunidad de Montejurra/);
  assert.match(review?.note??'',/BON 2022\/231\/21/);
  assert.match(review?.note??'',/L2215219/);
  assert.match(review?.note??'',/BON 2009\/17\/14/);
  assert.match(review?.note??'',/F0900249/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,MURIETA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'5386202195014135a6bc63ffed6037a6b694514d9a3ad69ad74f42a392572ce4');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.MURIETA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'55e857ca6583a588829e118168aec2d53ac132c2bf786bc7c51005a39ab2f88d');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,8);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'MURIETA','AYUNTAMIENTO DE MURIETA','MURIETAKO UDALA','UDALA DE MURIETA',
    'MURIETA / MURIETA','MURIETA/MURIETA','AYUNTAMIENTO DE MURIETA / MURIETA','AYUNTAMIENTO DE MURIETA/MURIETA',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'275778fa9a51831795857cd20d6191a4561f0a008a7b7d90f2ed108ccf902b7a');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'bfa9351a1af4d311916afd7cdb9ca8878fae63e2252072729be6c9c119f987a4');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchUrl,MURIETAKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'f4808b8bbd34beb60c28e224c15beb52cc974bdc5dc445306ed3c055eb83a434');
  assert.equal(review?.ivapSearchVariants?.[2]?.allTimeSearchSha256,'4d93da29452745e0882a5bb8ca4f2cca031aff5b6685d1372107cd45053c0596');
  assert.equal(review?.ivapSearchVariants?.[3]?.activeSearchSha256,'0b8c0f928fcacf40754feb8a2e8b030909a9489622f7f678f5265ac53341f7c6');
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchUrl,AYUNTAMIENTO_DE_MURIETA_MURIETA_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchSha256,'30a3cabb118fb5a1c3f066ad248aa7924076d77ff76e2c3f382fddc8428958eb');
  assert.equal(review?.ivapSearchVariants?.[7]?.allTimeSearchSha256,'78501abbfb492b234fcaa92803eda1fcc7c103f6ab4c9a5811049931bc393d6f');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,17);
  assert.equal(bon?.municipalTitleResults,1);
  assert.equal(bon?.organoSearchSha256,'4d8d06dd9e2ed9b07b3f387bd1c258e022c26a9ec33f1a82a8c0e5456fbdbc51');
  assert.equal(bon?.titleSearchSha256,'daa84e4e1b38bede1b6e1af6c9d26daec3d613f055518791ea76942bd27104c9');
  assert.equal(bon?.municipalOrganoNotices.length,17);
  assert.equal(bon?.municipalTitleNotices.length,1);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),[
    'L2303903','L2215219','L2206732','L0913432','L0808577','L0806549','L0708147','L0704134','L0704536',
    'L0611927','L0609250','L0511156','L0510280','L0418096','L0415394','L0409195','L0401872',
  ]);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2023/55/20');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'bdd6e6e1b44cf7e2652500c5138a63dc8d2372e0603633f0eb06ebbc9325488a');
  assert.equal(bon?.municipalOrganoNotices[1]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2022/231/21');
  assert.match(bon?.municipalOrganoNotices[1]?.note??'',/Historical closed municipal call/);
  assert.equal(bon?.municipalOrganoNotices[7]?.organizer,'AGRUPACION DE AYUNTAMIENTOS DE ANCIN-MURIETA Y ABAIGAR');
  assert.match(bon?.municipalOrganoNotices[15]?.note??'',/restricted internal promotion call/);
  assert.equal(bon?.municipalTitleNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2009/17/14');
  assert.equal(bon?.municipalTitleNotices[0]?.noticeCode,'F0900249');
  assert.match(bon?.municipalTitleNotices[0]?.note??'',/Unrelated/);
  assert.match(bon?.note??'',/No current municipal selection call/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1770000');
  assert.equal(review?.directorySha256,'743cd156660cd852f3b1ba8a451c1c72681cfac8231ac61969a5a678d56f115f');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'https://www.murieta.org/');
  assert.equal(review?.municipalHomepageSha256,'8536eeb04eaddff795a25f51d025812dcabc7d25119ead18c0f3636072d74254');
  assert.equal(review?.municipalRobotsUrl,'https://www.murieta.org/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'980728ce0673f116676645e70e35a9f73ad930401df6ce7cc86d4b57cb506a45');
  assert.equal(review?.municipalSitemapUrl,'https://www.murieta.org/sitemap_index.xml');
  assert.equal(review?.municipalSitemapSha256,'14d49808233cab3c3280773d30a2fc4d295dab4da7aa9ffa8f8189a8e339606d');
  assert.equal(review?.municipalPageSitemapUrl,'https://www.murieta.org/page-sitemap.xml');
  assert.equal(review?.municipalPageSitemapSha256,'656e267568af3f8dbe8ec4d29d148d769465824f7e4cd93321671650d1ca03b');
  assert.equal(review?.municipalPagesApiUrl,'https://www.murieta.org/wp-json/wp/v2/pages?per_page=100&_fields=id,date,link,title');
  assert.equal(review?.municipalPagesApiSha256,'6cc5d5d4387a7a1bc4d9e62484b8225ab3cdcd8981a6c9c8e15a2ddb33d11565');
  assert.equal(review?.municipalPageCount,93);
  assert.equal(review?.municipalPostsApiUrl,'https://www.murieta.org/wp-json/wp/v2/posts?per_page=100&_fields=id,date,link,title,content');
  assert.equal(review?.municipalPostsApiSha256,'dbff73bbff178412b36f38ee4b2e8a776eee8833cf4243e39750c44c154f4ad4');
  assert.equal(review?.municipalPostCount,2);
  assert.equal(review?.municipalMediaApiUrl,'https://www.murieta.org/wp-json/wp/v2/media?per_page=100&page=1&_fields=id,date,link,source_url,title,media_type');
  assert.equal(review?.municipalMediaApiSha256,'68637c16d741a9d35dcf563999931555e8861e75223165fad708952cc6bd11f8');
  assert.equal(review?.municipalMediaCount,296);
  assert.equal(review?.municipalCategoriesApiUrl,'https://www.murieta.org/wp-json/wp/v2/categories?per_page=100&_fields=id,name,count');
  assert.equal(review?.municipalCategoriesApiSha256,'6504540d9376cc0a056687712ba1603aa63275eddd4fb64d6f95d3e520e19e9e');
  assert.equal(review?.municipalCategoryCount,3);
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable municipal employment listing/);
  assert.equal(review?.electronicOfficeUrl,'https://murieta.sedelectronica.es/info.0');
  assert.equal(review?.electronicOfficeOutcome,'redirect-loop-and-board-disallowed-by-robots');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://murieta.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.match(review?.electronicOfficeRobotsNote??'',/notice board/);
});

test('Murieta accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseMurietaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseMurietaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseMurietaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseMurietaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'MURIETA',
    'MURIETA / MURIETA',
    'MURIETA/MURIETA',
    'AYUNTAMIENTO DE MURIETA',
    'AYUNTAMIENTO DE MURIETA / MURIETA',
    'AYUNTAMIENTO DE MURIETA/MURIETA',
    'MURIETAKO UDALA',
    'UDALA DE MURIETA',
    'Ayuntamiento de Murieta',
    'Murieta (Navarra)',
    'Ayuntamiento de Murieta (Navarra)',
    'Murietako Udala',
    'Ayuntamiento de la Villa de Murieta',
  ])
    assert.equal(parseMurietaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Agrupación de Ayuntamientos de Ancín, Murieta y Abáibar',
    'Agrupación de Ayuntamientos de Ancín-Murieta y Abáibar',
    'Mancomunidad de Montejurra',
    'Mancomunidad de Servicios Sociales de Base Ancín-Améscoa',
    'Ayuntamiento de Ancín',
    'Concejo de Murieta',
    'Sáinz de Murieta',
    'Murieta del Campo',
    'Ayuntamiento de Murieta de Otro',
    'Murieta / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseMurietaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Murieta maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseMurietaSearch(cardAdmin())[0];
  const call=parseMurietaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'murieta');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Murieta');
  assert.equal(call.location,'Murieta');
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
    ['https://www.murieta.org/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseMurietaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseMurietaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Agrupación de Ayuntamientos de Ancín, Murieta y Abáibar',
    'Mancomunidad de Montejurra',
    'Mancomunidad de Servicios Sociales de Base Ancín-Améscoa',
    'Concejo de Murieta',
    'Ayuntamiento de Ancín',
    'Sáinz de Murieta',
    'Ayuntamiento de Murieta de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseMurietaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Murieta keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseMurietaSearch(cardLegacy())[0];
  const mismatched=parseMurietaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Murieta'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Murieta');
  assert.equal(mismatched.organization,'Ayuntamiento de Murieta');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseMurietaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Murieta',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseMurietaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Murieta'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseMurietaSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE MURIETA (Murieta - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseMurietaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseMurietaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Murieta',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeMurietaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeMurietaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Murieta rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeMurieta(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Murieta accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(MURIETA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeMurieta(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [MURIETA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...MURIETA_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeMurieta(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
