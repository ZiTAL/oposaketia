import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  PUEYO_IVAP_SEARCH,
  PUIU_IVAP_SEARCH,
  PUEYO_PUIU_IVAP_SEARCH,
  PUEYO_PUIU_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_PUEYO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_PUIU_IVAP_SEARCH,
  AYUNTAMIENTO_DE_PUEYO_PUIU_IVAP_SEARCH,
  AYUNTAMIENTO_DE_PUEYO_PUIU_UNSPACED_IVAP_SEARCH,
  PUEYOKO_UDALA_IVAP_SEARCH,
  PUIUKO_UDALA_IVAP_SEARCH,
  UDALA_DE_PUEYO_IVAP_SEARCH,
  UDALA_DE_PUIU_IVAP_SEARCH,
  PUEYO_IVAP_SEARCHES,
  parsePueyoSearch,
  parsePueyoDetail,
  dedupePueyoCalls,
  scrapePueyo,
} from '../scripts/scrapers/pueyo';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-pueyo/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2014/239/Anuncio-27/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/pueyo_aux_adm/es_def/adjuntos/Temario_Pueyo.pdf';
const municipalBasesHttp='http://www.pueyo.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE PUEYO')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Pueyo - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Pueyo',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Pueyo Ofertante: Ayuntamiento de Pueyo (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE PUEYO / PUIU')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Pueyo'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Pueyo / Puiu IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(PUEYO_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'PUEYO','PUIU','AYUNTAMIENTO%20DE%20PUEYO','AYUNTAMIENTO%20DE%20PUIU',
    'PUEYOKO%20UDALA','PUIUKO%20UDALA','UDALA%20DE%20PUEYO','UDALA%20DE%20PUIU',
    'PUEYO%20%2F%20PUIU','PUEYO%2FPUIU',
    'AYUNTAMIENTO%20DE%20PUEYO%20%2F%20PUIU','AYUNTAMIENTO%20DE%20PUEYO%2FPUIU',
  ];
  const urls=[PUEYO_IVAP_SEARCH,PUIU_IVAP_SEARCH,AYUNTAMIENTO_DE_PUEYO_IVAP_SEARCH,AYUNTAMIENTO_DE_PUIU_IVAP_SEARCH,PUEYOKO_UDALA_IVAP_SEARCH,PUIUKO_UDALA_IVAP_SEARCH,UDALA_DE_PUEYO_IVAP_SEARCH,UDALA_DE_PUIU_IVAP_SEARCH,PUEYO_PUIU_IVAP_SEARCH,PUEYO_PUIU_UNSPACED_IVAP_SEARCH,AYUNTAMIENTO_DE_PUEYO_PUIU_IVAP_SEARCH,AYUNTAMIENTO_DE_PUEYO_PUIU_UNSPACED_IVAP_SEARCH];
  assert.equal(PUEYO_IVAP_SEARCHES.length,12);
  assert.deepEqual([...PUEYO_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('pueyo'));
  const source=sources.find(item=>item.id==='pueyo');
  assert.equal(source?.url,PUEYO_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Servicios Administrativos de la Valdorba/);
  assert.match(source?.coverage??'',/Mancomunidad de Mairaga/);
  assert.match(source?.coverage??'',/Consorcio de la Zona Media/);
  assert.match(source?.coverage??'',/PUEYOKO UDALA/);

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
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;puiuOrganoResults?:number;puiuTitleResults?:number;puiuOrganoSearchSha256?:string;puiuTitleSearchSha256?:string;organizerQueries?:{query:string;results:number;sha256:string}[];titleQueries?:{query:string;results:number;sha256:string}[];municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;organizer?:string;note:string}[];municipalTitleNotices:{year:number;url:string;sha256:string;noticeCode:string;organizer?:string;note:string}[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalHomepageOutcome?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      municipalPostsApiUrl?:string;municipalPostsApiSha256?:string;municipalPostsPage2Sha256?:string;municipalPostsCount?:number;
      municipalPagesApiUrl?:string;municipalPagesApiSha256?:string;municipalPagesCount?:number;
      municipalEmploymentListingNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-207');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('pueyo'));
  assert.equal(entry?.officialEmploymentUrl,PUEYO_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hamabi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2025eko/);
  assert.match(entry?.note??'',/2023ko/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,PUEYO_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,PUEYO_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['pueyo']);
  assert.match(review?.priorReview??'',/2026-12-02/);
  assert.match(review?.priorReview??'',/municipal-call-verified-bases-inaccessible/);
  assert.match(review?.priorReview??'',/9d223dbe5757e012b981c345270fa901d38e215541754752c736e5ecb6987da4/);
  assert.match(review?.note??'',/twelve exact sponsor labels/);
  assert.match(review?.note??'',/Agrupación de Servicios Administrativos de la Valdorba/);
  assert.match(review?.note??'',/Mancomunidad de Mairaga/);
  assert.match(review?.note??'',/BON 2025\/40\/32/);
  assert.match(review?.note??'',/L2502179/);
  assert.match(review?.note??'',/BON 2023\/176\/13/);
  assert.match(review?.note??'',/L2311744/);
  assert.match(review?.note??'',/connected-partial/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,PUEYO_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'9459611be4bcb260946d1ba53960860f3ca449c8931f16edc7bbc1f87a0f9379');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.PUEYO;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'c786e4c7ae7a8795236a5bbbeff6376c9036fd9973b10eefa7bf92d796067ca9');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,12);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'PUEYO','PUIU','AYUNTAMIENTO DE PUEYO','AYUNTAMIENTO DE PUIU',
    'PUEYOKO UDALA','PUIUKO UDALA','UDALA DE PUEYO','UDALA DE PUIU',
    'PUEYO / PUIU','PUEYO/PUIU',
    'AYUNTAMIENTO DE PUEYO / PUIU','AYUNTAMIENTO DE PUEYO/PUIU',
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
  assert.equal(review?.ivapSearchVariants?.[0]?.allTimeSearchSha256,'c786e4c7ae7a8795236a5bbbeff6376c9036fd9973b10eefa7bf92d796067ca9');
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'707006f29d107d5814c81018670fe30be1b98092ac59cc36f7484b279200b037');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'519e3b6891ebacf0426850569259dfc63b6ff34c5835607ef5e5b5247ee9a252');
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchUrl,PUEYOKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchSha256,'ebf057f82f426baa88fbf041b8529bd70cdd727684c7c2ebbc984b052d4ff8e6');
  assert.equal(review?.ivapSearchVariants?.[4]?.allTimeSearchSha256,'d98e35ec24b4fcf6f1d3d2d4ab98add66230f20918aedfa71f2e2a7eebadfe41');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'87aafc9c061e22259b9a9e97cdb42b00e5c54888f8af1e8c368a8e350449fbec');
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchUrl,AYUNTAMIENTO_DE_PUEYO_PUIU_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchSha256,'2446b718339cd611b22fb3469112ff7489624a9e22ef7e668f4a9ad93b149fd6');
  assert.equal(review?.ivapSearchVariants?.[11]?.allTimeSearchSha256,'904fe10dd066ecdb846f383d83f1fc824cb61b5544629f080a66e701498f5f19');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,2);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,2);
  assert.equal(historical[0]?.year,2025);
  assert.equal(historical[0]?.title,'1 plaza empleado/a de servicios múltiples en el Ayuntamiento de Pueyo');
  assert.equal(historical[0]?.detailUrl,'https://www.gazteaukera.euskadi.eus/webgaz00-tramite3/es/contenidos/empleo_publico/empleo_publico_1741846620653/es_def/index.shtml');
  assert.equal(historical[0]?.detailSha256,'a56099fd3bef763f3e0247b8648cdff74c68a6870a22f2b363710c304a16c7a3');
  assert.equal(historical[0]?.dataUrl,'https://www.gazteaukera.euskadi.eus/contenidos/empleo_publico/empleo_publico_1741846620653/es_def/data/es_r01dtpd1958e2629ed1a853b8f4246a99aeaf0ef2d');
  assert.equal(historical[0]?.dataSha256,'e5e4680d63cac1e2a3486e4396474ade8aa2dc547ef84010052c8c8834db1ba9');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2025/40/32');
  assert.equal(historical[0]?.bulletinSha256,'4b48fb08c759e75d0ab69faaab3323bdd9d9b75d1609c3dd24eb0c9871384d79');
  assert.equal(historical[0]?.noticeCode,'L2502179');
  assert.equal(historical[0]?.publishedAt,'2025-02-27');
  assert.equal(historical[0]?.startDate,'2025-03-13');
  assert.equal(historical[0]?.endDate,'2025-03-29');
  assert.match(historical[0]?.note??'',/Graduado Escolar/);
  assert.match(historical[0]?.note??'',/30 natural days/);
  assert.equal(historical[1]?.year,2023);
  assert.equal(historical[1]?.title,'Bolsa de empleo: puesto de trabajo de servicios múltiples: Ayuntamiento de Pueyo');
  assert.equal(historical[1]?.detailUrl,'https://www.gazteaukera.euskadi.eus/webgaz00-tramite3/es/contenidos/empleo_publico/empleo_publico_1692944843299/es_def/index.shtml');
  assert.equal(historical[1]?.detailSha256,'9cfcfba498ba8ba3942b9331ef2217d5392781e0695101481b7141400024266d');
  assert.equal(historical[1]?.dataUrl,'https://www.gazteaukera.euskadi.eus/contenidos/empleo_publico/empleo_publico_1692944843299/es_def/data/es_r01dtpd0018a2b6042231b2dbabafee1b2db89bb42');
  assert.equal(historical[1]?.dataSha256,'d42c035104711791cd78045aa7b3b969df5d4eb25c2ab21866e9ecf356f3ac38');
  assert.equal(historical[1]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2023/176/13');
  assert.equal(historical[1]?.bulletinSha256,'72ec0e42e51237f451ed09960bdf878fbe53b5dfdf24eaaee95ef0f87d1f60b8');
  assert.equal(historical[1]?.noticeCode,'L2311744');
  assert.equal(historical[1]?.publishedAt,'2023-08-24');
  assert.equal(historical[1]?.startDate,'2023-08-25');
  assert.equal(historical[1]?.endDate,'2023-09-14');
  assert.match(historical[1]?.note??'',/15 business days/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,20);
  assert.equal(bon?.municipalTitleResults,1);
  assert.equal(bon?.organoSearchSha256,'96b2786155897e92cd9bf202177cc3331cef17d6666a2abaa317511b01f7c879');
  assert.equal(bon?.titleSearchSha256,'4a49fd97d7a20a7ea47342fd59b6aa9386aa3c907fe97bbf685e9b98405dc052');
  assert.equal(bon?.puiuOrganoResults,8);
  assert.equal(bon?.puiuTitleResults,0);
  assert.equal(bon?.puiuOrganoSearchSha256,'1334578276bf9d91ce954eb22195f14c9807642942185008fb50f49a2cbde5b7');
  assert.equal(bon?.puiuTitleSearchSha256,'e2847b6f03a148dc7333b812650a888d738f935589e67f7d5d8519421cd416b3');
  assert.deepEqual(bon?.organizerQueries?.map(row=>[row.query,row.results]),[['PUEYO',20],['PUIU',8]]);
  assert.deepEqual(bon?.titleQueries?.map(row=>[row.query,row.results]),[['PUEYO',1],['PUIU',0]]);
  assert.equal(bon?.municipalOrganoNotices.length,8);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),[
    'L2513530','L2512115','L2506544','L2505285','L2502179','L2501245','L2311744','L2304642',
  ]);
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'f97164243061d125286c14d873f79f7ce4f63c49a1285f2628a8866afdcb235f');
  assert.equal(bon?.municipalOrganoNotices[4]?.sha256,'4b48fb08c759e75d0ab69faaab3323bdd9d9b75d1609c3dd24eb0c9871384d79');
  assert.equal(bon?.municipalOrganoNotices[6]?.sha256,'72ec0e42e51237f451ed09960bdf878fbe53b5dfdf24eaaee95ef0f87d1f60b8');
  assert.equal(bon?.municipalTitleNotices.length,1);
  assert.equal(bon?.municipalTitleNotices[0]?.noticeCode,'L0413024');
  assert.equal(bon?.municipalTitleNotices[0]?.sha256,'e5c772a2a3e04595bf07d743b2163ce050f1dc9496aa6fb108164234ba89711f');
  assert.match(bon?.note??'',/dynamic tokens/);
  assert.match(bon?.note??'',/20 notices/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2070000');
  assert.equal(review?.directorySha256,'1b75a3d6697a68bd7b922880af586767935b4425515c893c77ea7a41cc68b22a');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'http://www.pueyo.es/');
  assert.equal(review?.municipalHomepageSha256,'b261d7053cf415e0a8601cdbe62e1e244962ff74a95089fa93f16bf79e04191d');
  assert.equal(review?.municipalHomepageOutcome,'http-200-https-connection-reset');
  assert.equal(review?.municipalRobotsUrl,'http://www.pueyo.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'11d342d953ed67d78c28163945e71e455ba31cadd87a9ae81a79f4ed16b7f6fd');
  assert.equal(review?.municipalPostsApiUrl,'http://www.pueyo.es/wp-json/wp/v2/posts?per_page=100&_fields=id,date,link,title,content,categories');
  assert.equal(review?.municipalPostsApiSha256,'8f20a9c800a01021c34ebfc4da57ef1238512a8e62f2e1f8d664447776d1bb34');
  assert.equal(review?.municipalPostsPage2Sha256,'85616f34fe4e24f14322f2223f39159c8afd7895e2bfc8a656e635068318dcf3');
  assert.equal(review?.municipalPostsCount,196);
  assert.equal(review?.municipalPagesApiUrl,'http://www.pueyo.es/wp-json/wp/v2/pages?per_page=100&_fields=id,date,modified,link,title,excerpt,content,parent');
  assert.equal(review?.municipalPagesApiSha256,'4ad1ab1afaa5940c383c5ebcbc000fed1c437b6cfbf5365477f6398ba9f3b2cc');
  assert.equal(review?.municipalPagesCount,8);
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable municipal employment listing under HTTPS was verified/);
});

test('Pueyo / Puiu accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parsePueyoSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parsePueyoSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parsePueyoSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parsePueyoSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'PUEYO',
    'PUIU',
    'PUEYO / PUIU',
    'PUEYO/PUIU',
    'AYUNTAMIENTO DE PUEYO',
    'AYUNTAMIENTO DE PUIU',
    'AYUNTAMIENTO DE PUEYO / PUIU',
    'AYUNTAMIENTO DE PUEYO/PUIU',
    'PUEYOKO UDALA',
    'PUIUKO UDALA',
    'UDALA DE PUEYO',
    'UDALA DE PUIU',
    'Ayuntamiento de Pueyo / Puiu',
    'Pueyo / Puiu (Navarra)',
    'Ayuntamiento de Pueyo / Puiu (Navarra)',
    'Pueyoko Udala',
    'Puiuko Udala',
    'Ayuntamiento de la Villa de Pueyo',
  ])
    assert.equal(parsePueyoSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Agrupación de Servicios Administrativos de la Valdorba',
    'Mancomunidad de Mairaga',
    'Consorcio de la Zona Media',
    'Ayuntamiento de Olite / Erriberri',
    'Ayuntamiento de Garínoain',
    'Ayuntamiento de Leoz / Leotz',
    'Ayuntamiento de Orísoain',
    'Concejo de Pueyo',
    'Pueyo del Campo',
    'Ayuntamiento de Pueyo de Otro',
    'Pueyo / Otro',
    'Puiu / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parsePueyoSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Pueyo / Puiu maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parsePueyoSearch(cardAdmin())[0];
  const call=parsePueyoDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'pueyo');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Pueyo / Puiu');
  assert.equal(call.location,'Pueyo / Puiu');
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
    ['https://www.pueyo.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parsePueyoDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parsePueyoDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Agrupación de Servicios Administrativos de la Valdorba',
    'Mancomunidad de Mairaga',
    'Consorcio de la Zona Media',
    'Ayuntamiento de Olite / Erriberri',
    'Ayuntamiento de Leoz / Leotz',
    'Concejo de Pueyo',
    'Ayuntamiento de Pueyo de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parsePueyoDetail(detailStructured(offerer),listing,now),offerer);
});

test('Pueyo / Puiu keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parsePueyoSearch(cardLegacy())[0];
  const mismatched=parsePueyoDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Pueyo'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Pueyo');
  assert.equal(mismatched.organization,'Ayuntamiento de Pueyo / Puiu');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parsePueyoDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Pueyo',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parsePueyoDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Pueyo'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parsePueyoSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE PUEYO (Pueyo - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parsePueyoDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parsePueyoDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Pueyo',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupePueyoCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupePueyoCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Pueyo / Puiu rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapePueyo(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Pueyo / Puiu accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(PUEYO_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapePueyo(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [PUEYO_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...PUEYO_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapePueyo(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
