import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  MENDIGORRIA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MENDIGORRIA_IVAP_SEARCH,
  MENDIGORRIAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_MENDIGORRIA_IVAP_SEARCH,
  MENDIGORRIA_MENDIGORRIA_IVAP_SEARCH,
  MENDIGORRIA_MENDIGORRIA_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MENDIGORRIA_MENDIGORRIA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MENDIGORRIA_MENDIGORRIA_UNSPACED_IVAP_SEARCH,
  MENDIGORRIA_IVAP_SEARCHES,
  parseMendigorriaSearch,
  parseMendigorriaDetail,
  dedupeMendigorriaCalls,
  scrapeMendigorria,
} from '../scripts/scrapers/mendigorria';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-mendigorria/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/mendigorria_peon/es_def/adjuntos/Temario_Mendigorria.pdf';
const municipalBasesHttp='http://www.mendigorria.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE MENDIGORRIA')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Mendigorria - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Mendigorria',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Mendigorria Ofertante: Ayuntamiento de Mendigorria (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE MENDIGORRIA')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Mendigorria'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Mendigorria IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(MENDIGORRIA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'MENDIGORRIA','AYUNTAMIENTO%20DE%20MENDIGORRIA','MENDIGORRIAKO%20UDALA','UDALA%20DE%20MENDIGORRIA',
    'MENDIGORRIA%20%2F%20MENDIGORRIA','MENDIGORRIA%2FMENDIGORRIA',
    'AYUNTAMIENTO%20DE%20MENDIGORRIA%20%2F%20MENDIGORRIA','AYUNTAMIENTO%20DE%20MENDIGORRIA%2FMENDIGORRIA',
  ];
  const urls=[
    MENDIGORRIA_IVAP_SEARCH,AYUNTAMIENTO_DE_MENDIGORRIA_IVAP_SEARCH,MENDIGORRIAKO_UDALA_IVAP_SEARCH,UDALA_DE_MENDIGORRIA_IVAP_SEARCH,
    MENDIGORRIA_MENDIGORRIA_IVAP_SEARCH,MENDIGORRIA_MENDIGORRIA_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_MENDIGORRIA_MENDIGORRIA_IVAP_SEARCH,AYUNTAMIENTO_DE_MENDIGORRIA_MENDIGORRIA_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(MENDIGORRIA_IVAP_SEARCHES.length,8);
  assert.deepEqual([...MENDIGORRIA_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('mendigorria'));
  const source=sources.find(item=>item.id==='mendigorria');
  assert.equal(source?.url,MENDIGORRIA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Valdizarbe/);
  assert.match(source?.coverage??'',/MENDIGORRIAKO UDALA/);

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
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];municipalTitleNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalHomepageOutcome?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;municipalRobotsOutcome?:string;
      municipalSitemapIndexUrl?:string;municipalSitemapIndexSha256?:string;
      municipalPageSitemapUrl?:string;municipalPageSitemapSha256?:string;
      municipalPostSitemapUrl?:string;municipalPostSitemapSha256?:string;
      municipalNoticiasSitemapUrl?:string;municipalNoticiasSitemapSha256?:string;
      municipalEmploymentCategoryUrl?:string;municipalEmploymentCategorySha256?:string;
      municipalNoticiasApiUrl?:string;municipalNoticiasApiSha256?:string;municipalNoticiasApiCount?:number;
      municipalEmploymentListingNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;
      electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-167');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('mendigorria'));
  assert.equal(entry?.officialEmploymentUrl,MENDIGORRIA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/zortzi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2016ko Bake Epaile/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,MENDIGORRIA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,MENDIGORRIA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['mendigorria']);
  assert.match(review?.priorReview??'',/2026-12-21/);
  assert.match(review?.priorReview??'',/official-historical-call-verified-correction-robots-blocks-scraper/);
  assert.match(review?.priorReview??'',/Resolution 65 of 13 March 2025/);
  assert.match(review?.note??'',/eight exact sponsor labels/);
  assert.match(review?.note??'',/Mancomunidad de Valdizarbe/);
  assert.match(review?.note??'',/BON 2025\/45\/23/);
  assert.match(review?.note??'',/L2615835/);
  assert.match(review?.note??'',/55 historical notices/);
  assert.match(review?.note??'',/95 noticias/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,MENDIGORRIA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'40e88301c5a3c1aa8efdb8ba73598184c174dfe156eaa5fd541f76c0db94ec55');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.MENDIGORRIA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'d440102a5504e26460da3ef164f6f6e9528fffbcd74128a2d57a12eee3ac9bbe');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,8);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'MENDIGORRIA','AYUNTAMIENTO DE MENDIGORRIA','MENDIGORRIAKO UDALA','UDALA DE MENDIGORRIA',
    'MENDIGORRIA / MENDIGORRIA','MENDIGORRIA/MENDIGORRIA','AYUNTAMIENTO DE MENDIGORRIA / MENDIGORRIA','AYUNTAMIENTO DE MENDIGORRIA/MENDIGORRIA',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'91cc603e5459b3a0e6ac2a3e1774bb4d6d5b449cd226a99e971075fcbc8ca26c');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'eb861db5b9239ec322d7699d1f63b870334ca5cae0df1d9e5576724ab78e9701');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchUrl,MENDIGORRIAKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'a231f8b0eb474267a8d9107f20024cf63b0037327229c9424999e88ff8114eae');
  assert.equal(review?.ivapSearchVariants?.[2]?.allTimeSearchSha256,'5e2c8985cb2e4078b3a106e3a4506eb129f47044af2f6b754fea78a03d3e01be');
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchUrl,AYUNTAMIENTO_DE_MENDIGORRIA_MENDIGORRIA_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchSha256,'b88d9ee14090305efd8b3af3d82e6cbbc3009d8a3b9ce4b26ae26014115324a0');
  assert.equal(review?.ivapSearchVariants?.[7]?.allTimeSearchSha256,'93c52da6a9df85b58ae8df8860dd9fac5afe956b0631a21d5b9b158cc1f2fa2f');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,5);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,5);
  assert.deepEqual(historical.map(row=>row.year),[2025,2025,2025,2016,2017]);
  assert.equal(historical[0]?.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Mendigorria');
  assert.equal(historical[0]?.noticeCode,'L2500505');
  assert.equal(historical[0]?.publishedAt,'2025-02-07');
  assert.equal(historical[0]?.startDate,'2025-02-12');
  assert.equal(historical[0]?.endDate,'2025-03-09');
  assert.equal(historical[0]?.detailSha256,'36a59d94fbf71be8e54b83d2d48c459de214ee2104a3707d6db1418a4cc5144c');
  assert.equal(historical[0]?.dataSha256,'153f7b847d4affa9a7e236f8b9c88ddeaab9dd0f30de865c7fa53adf1d78ed9b');
  assert.equal(historical[0]?.bulletinSha256,'4d0ae256e2abfa81bf78af94a4b329264ab7d11b1454310463c0c24a3a6f6227');
  assert.equal(historical[1]?.title,'2 plazas de personal de limpieza en el Ayuntamiento de Mendigorria');
  assert.equal(historical[1]?.noticeCode,'L2502686');
  assert.equal(historical[1]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2025/45/24');
  assert.match(historical[1]?.note??'',/L2513229/);
  assert.equal(historical[2]?.title,'1 plaza de auxiliar administrativo/a en el Ayuntamiento de Mendigorria');
  assert.equal(historical[2]?.noticeCode,'L2502685');
  assert.equal(historical[2]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2025/45/23');
  assert.match(historical[2]?.note??'',/Resolución 65 of 13 March 2025/);
  assert.match(historical[2]?.note??'',/L2504069/);
  assert.equal(historical[3]?.title,'Juez de Paz titular y suplente en Mendigorria');
  assert.equal(historical[3]?.noticeCode,'L1602761');
  assert.equal(historical[3]?.publishedAt,'2016-03-18');
  assert.equal(historical[3]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2016/54/54');
  assert.match(historical[3]?.note??'',/one month/);
  assert.equal(historical[4]?.title,'Convocatoria para la provisión de lista para suplencias de plazas de trabajo de limpieza.');
  assert.equal(historical[4]?.noticeCode,'L1701836');
  assert.equal(historical[4]?.dataUrl,undefined);
  assert.match(historical[4]?.note??'',/404/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,55);
  assert.equal(bon?.municipalTitleResults,2);
  assert.equal(bon?.organoSearchSha256,'4ffbdb864244fa36daee8e43409311811ba92ef3e258cab391928996564b8688');
  assert.equal(bon?.titleSearchSha256,'7b069fbc97dfbc77db74f636d6710761669b6f23b9d4e2eff4fd0674ddc337af');
  assert.equal(bon?.municipalOrganoNotices.length,17);
  assert.equal(bon?.municipalTitleNotices.length,2);
  assert.equal(bon?.municipalOrganoNotices[0]?.noticeCode,'L2615835');
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2026/256/8');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'72b00c957cf6dddbf917d748c2db8423f030c4e49efa6450e9af2fbe31ea70ea');
  assert.match(bon?.municipalOrganoNotices[0]?.note??'',/not a new call/);
  assert.equal(bon?.municipalTitleNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2004/69/23');
  assert.equal(bon?.municipalTitleNotices[1]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2004/87/36');
  assert.equal(bon?.municipalTitleNotices[1]?.noticeCode,'L0410256');
  assert.match(bon?.note??'',/55 historical notices/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1670000');
  assert.equal(review?.directorySha256,'4d3efdb78d46df4a06c1c891c66b4f83a49cb7788acd20e107174e219d0d1ba6');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'https://www.mendigorria.eus/');
  assert.equal(review?.municipalHomepageSha256,'eb1dc02a32b4c70e1e0526d2b165ecd3a9b69f885694133b155d1cc87763594e');
  assert.equal(review?.municipalHomepageOutcome,'http-ok-http-es-redirects-to-eus-direct-https-es-failed');
  assert.equal(review?.municipalRobotsUrl,'https://www.mendigorria.eus/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'2ec834446174bc143cc208e4c4a1905bd6447bd277807d8483227a486351b029');
  assert.equal(review?.municipalRobotsOutcome,'allowed-all');
  assert.equal(review?.municipalSitemapIndexUrl,'https://www.mendigorria.eus/sitemap_index.xml');
  assert.equal(review?.municipalSitemapIndexSha256,'890d5bc0232a800b9e7b38027e96357608fefee8fc87a7634620a318c448b7a7');
  assert.equal(review?.municipalPageSitemapSha256,'2ac36c23fd2a2ea8329bec4d780884ddc73e900aa551e27c15bb1aa0e705d04e');
  assert.equal(review?.municipalPostSitemapSha256,'70029748d64ef3c643571c377931c0ecb4162475a48744501be1fdbbf46793a6');
  assert.equal(review?.municipalNoticiasSitemapSha256,'86ccd9212eee6d41c8cf3836d9eff8ded39d60b53ee38c4fcaee9ef266c74cb7');
  assert.equal(review?.municipalEmploymentCategoryUrl,'https://www.mendigorria.eus/category/empleo-2/');
  assert.equal(review?.municipalEmploymentCategorySha256,'89ea7f2d40ec3cc62455ef2e70b4279c3204b280c929baff2978d14ff8ebfb14');
  assert.equal(review?.municipalNoticiasApiCount,95);
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable municipal employment listing/);
  assert.match(review?.municipalEmploymentListingNote??'',/Servicios Arga Valdizarbe/);
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.mendigorria.es/');
  assert.equal(review?.electronicOfficeOutcome,'board-disallowed-by-robots');
  assert.equal(review?.electronicOfficeSha256,'b911981f92506bc8b325da2d78174630dd223adaa8c3d68446fbce01649dbb4b');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.mendigorria.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.match(review?.electronicOfficeRobotsNote??'',/notice board/);
});

test('Mendigorria accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseMendigorriaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseMendigorriaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseMendigorriaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseMendigorriaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'MENDIGORRIA',
    'MENDIGORRIA / MENDIGORRIA',
    'MENDIGORRIA/MENDIGORRIA',
    'AYUNTAMIENTO DE MENDIGORRIA',
    'AYUNTAMIENTO DE MENDIGORRIA / MENDIGORRIA',
    'AYUNTAMIENTO DE MENDIGORRIA/MENDIGORRIA',
    'MENDIGORRIAKO UDALA',
    'UDALA DE MENDIGORRIA',
    'Ayuntamiento de Mendigorria',
    'Mendigorria (Navarra)',
    'Ayuntamiento de Mendigorria (Navarra)',
    'Mendigorriako Udala',
    'Ayuntamiento de la Villa de Mendigorria',
  ])
    assert.equal(parseMendigorriaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Valdizarbe / Izarbeibarko Mankomunitatea',
    'Mancomunidad de la Comarca de Pamplona',
    'Servicios Arga Valdizarbe S.L.',
    'Ayuntamiento de Obanos',
    'Concejo de Mendigorria',
    'Agrupación de Ayuntamientos de Mendigorria y Obanos',
    'Mendigorria del Campo',
    'Ayuntamiento de Mendigorria de Otro',
    'Mendigorria / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseMendigorriaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Mendigorria maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseMendigorriaSearch(cardAdmin())[0];
  const call=parseMendigorriaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'mendigorria');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Mendigorria');
  assert.equal(call.location,'Mendigorria');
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
    ['https://www.mendigorria.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseMendigorriaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseMendigorriaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Mancomunidad de Valdizarbe / Izarbeibarko Mankomunitatea',
    'Mancomunidad de la Comarca de Pamplona',
    'Concejo de Mendigorria',
    'Servicios Arga Valdizarbe S.L.',
    'Ayuntamiento de Mendigorria de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseMendigorriaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Mendigorria keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseMendigorriaSearch(cardLegacy())[0];
  const mismatched=parseMendigorriaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Mendigorria'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Mendigorria');
  assert.equal(mismatched.organization,'Ayuntamiento de Mendigorria');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseMendigorriaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Mendigorria',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseMendigorriaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Mendigorria'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseMendigorriaSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE MENDIGORRIA (Mendigorria - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseMendigorriaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseMendigorriaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Mendigorria',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeMendigorriaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeMendigorriaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Mendigorria rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeMendigorria(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Mendigorria accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(MENDIGORRIA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeMendigorria(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [MENDIGORRIA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...MENDIGORRIA_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeMendigorria(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
