import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ORISOAIN_IVAP_SEARCH,
  ORISOAIN_UNACCENTED_IVAP_SEARCH,
  ORISOAIN_ORISOAIN_IVAP_SEARCH,
  ORISOAIN_ORISOAIN_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ORISOAIN_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ORISOAIN_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ORISOAIN_ORISOAIN_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ORISOAIN_ORISOAIN_UNSPACED_IVAP_SEARCH,
  ORISOAINGO_UDALA_IVAP_SEARCH,
  UDALA_DE_ORISOAIN_IVAP_SEARCH,
  UDALA_DE_ORISOAIN_UNACCENTED_IVAP_SEARCH,
  ORISOAIN_IVAP_SEARCHES,
  parseOrisoainSearch,
  parseOrisoainDetail,
  dedupeOrisoainCalls,
  scrapeOrisoain,
} from '../scripts/scrapers/orisoain';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-orisoain/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2006/43/18';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2006/43/Anuncio-18/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/orisoain_peon/es_def/adjuntos/Temario_Orisoain.pdf';
const municipalBasesHttp='http://orisoain.sedelectronica.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE ORÍSOAIN')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Orísoain - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Orísoain',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Orísoain Ofertante: Ayuntamiento de Orísoain (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE ORÍSOAIN')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Orísoain'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Orísoain IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ORISOAIN_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ORISOAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.OR%C3%8DSOAIN,rrhhEndDate/);
  assert.match(ORISOAIN_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.ORISOAIN,rrhhEndDate/);
  assert.match(ORISOAIN_ORISOAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.OR%C3%8DSOAIN%20%2F%20ORISOAIN,rrhhEndDate/);
  assert.match(ORISOAIN_ORISOAIN_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.OR%C3%8DSOAIN%2FORISOAIN,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ORISOAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20OR%C3%8DSOAIN,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ORISOAIN_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ORISOAIN,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ORISOAIN_ORISOAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20OR%C3%8DSOAIN%20%2F%20ORISOAIN,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ORISOAIN_ORISOAIN_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20OR%C3%8DSOAIN%2FORISOAIN,rrhhEndDate/);
  assert.match(ORISOAINGO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ORISOAINGO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_ORISOAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20OR%C3%8DSOAIN,rrhhEndDate/);
  assert.match(UDALA_DE_ORISOAIN_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20ORISOAIN,rrhhEndDate/);
  assert.equal(ORISOAIN_IVAP_SEARCHES.length,11);
  assert.deepEqual([...ORISOAIN_IVAP_SEARCHES],[
    ORISOAIN_IVAP_SEARCH,ORISOAIN_UNACCENTED_IVAP_SEARCH,
    ORISOAIN_ORISOAIN_IVAP_SEARCH,ORISOAIN_ORISOAIN_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_ORISOAIN_IVAP_SEARCH,AYUNTAMIENTO_DE_ORISOAIN_UNACCENTED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_ORISOAIN_ORISOAIN_IVAP_SEARCH,AYUNTAMIENTO_DE_ORISOAIN_ORISOAIN_UNSPACED_IVAP_SEARCH,
    ORISOAINGO_UDALA_IVAP_SEARCH,UDALA_DE_ORISOAIN_IVAP_SEARCH,UDALA_DE_ORISOAIN_UNACCENTED_IVAP_SEARCH,
  ]);
  assert.ok(recurringSourceIds.includes('orisoain'));
  const source=sources.find(item=>item.id==='orisoain');
  assert.equal(source?.url,ORISOAIN_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Servicios Administrativos de la Valdorba/);
  assert.match(source?.coverage??'',/ORISOAINGO UDALA/);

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
      officialDataCatalogSeparateRecords?:{year:number;title:string;sponsor:string;startDate:string;endDate:string;detailUrl:string;detailSha256:string;dataUrl:string;dataSha256:string;bulletinUrl?:string;bulletinSha256?:string;noticeCode?:string;note:string}[];
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;organizerQueries?:{query:string;results:number;sha256:string;separateEntity?:boolean}[];titleQueries?:{query:string;results:number;sha256:string}[];municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;organizer?:string;note:string}[];municipalTitleNotices:unknown[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalHomepageOutcome?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;municipalSitemapUrl?:string;municipalSitemapSha256?:string;
      municipalOrisoainPageUrl?:string;municipalOrisoainPageSha256?:string;municipalEmploymentListingNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-197');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('orisoain'));
  assert.equal(entry?.officialEmploymentUrl,ORISOAIN_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hamaika babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/Agrupación de Servicios Administrativos de la Valdorba/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,ORISOAIN_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,ORISOAIN_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['orisoain']);
  assert.match(review?.priorReview??'',/2026-12-21T09:53:18Z/);
  assert.match(review?.priorReview??'',/no-municipal-call-verified/);
  assert.match(review?.priorReview??'',/electronic office notice board/i);
  assert.match(review?.priorReview??'',/robots\.txt only allows the root/);
  assert.match(review?.note??'',/eleven exact sponsor labels/);
  assert.match(review?.note??'',/Agrupación de Servicios Administrativos de la Valdorba/);
  assert.match(review?.note??'',/BON 2026\/251\/25/);
  assert.match(review?.note??'',/L2615088/);
  assert.match(review?.note??'',/not a municipal Orísoain call/);
  assert.match(review?.note??'',/connected-partial/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,ORISOAIN_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'813ee3f5dcb60dee9ee51d0b711cfa9ddc2f69d23f612695a8fc2a52c72d64ef');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.OR%C3%8DSOAIN;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'fbd5b11911f83d268651f17d0301d13326f303544965d818debe0702ff243b0a');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,11);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'ORÍSOAIN','ORISOAIN','ORÍSOAIN / ORISOAIN','ORÍSOAIN/ORISOAIN',
    'AYUNTAMIENTO DE ORÍSOAIN','AYUNTAMIENTO DE ORISOAIN',
    'AYUNTAMIENTO DE ORÍSOAIN / ORISOAIN','AYUNTAMIENTO DE ORÍSOAIN/ORISOAIN',
    'ORISOAINGO UDALA','UDALA DE ORÍSOAIN','UDALA DE ORISOAIN',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchUrl,ORISOAIN_UNACCENTED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'76bdb7f36cd044772a693ad3be9d7fbb22185285dca16b7b0fe71872e6487343');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'8b5430a0a85b5927fae9125278752641a827eaf3419fac05db16d3af5d047ce3');
  assert.equal(review?.ivapSearchVariants?.[6]?.activeSearchUrl,AYUNTAMIENTO_DE_ORISOAIN_ORISOAIN_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[8]?.activeSearchUrl,ORISOAINGO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[10]?.activeSearchUrl,UDALA_DE_ORISOAIN_UNACCENTED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[10]?.activeSearchSha256,'8955ffe6817bed124644fc4679a53c024d9eed6bfdc637af9d8f43bdb0d83822');
  assert.equal(review?.ivapSearchVariants?.[10]?.allTimeSearchSha256,'1d3b5015acb82e9c2429c9a5716d58453e476c90b0933d7415b85487edcd30e4');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  assert.equal(review?.officialDataCatalogSeparateMatches,2);
  const separate=review?.officialDataCatalogSeparateRecords??[];
  assert.equal(separate.length,2);
  assert.equal(separate[0]?.year,2016);
  assert.match(separate[0]?.title??'',/LISTA DE ASPIRANTES/);
  assert.equal(separate[0]?.dataSha256,'b0204b2a5360b56849ba42b78d17639c02ea97efb0322b37005bb989b0f42470');
  assert.equal(separate[1]?.year,2026);
  assert.match(separate[1]?.title??'',/Agrupación de Servicios Administrativos de la Valdorba/);
  assert.equal(separate[1]?.startDate,'2026-12-17');
  assert.equal(separate[1]?.endDate,'2027-01-16');
  assert.equal(separate[1]?.dataSha256,'8c9573a9590a68ae86b7589302b687a118f29126d2b0f3b462f55c496cf527c6');
  assert.equal(separate[1]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2026/251/25');
  assert.equal(separate[1]?.noticeCode,'L2615088');
  assert.match(separate[1]?.note??'',/not the municipality of Orísoain/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,4);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'8c6687d5e537ea4c963e869e53832e8c83dae3ca890146acce52045e31fcca40');
  assert.equal(bon?.titleSearchSha256,'2491f043d4b49a2958f2befda9c13567317a739ef092af2c2ddeea02c31c848b');
  assert.deepEqual(bon?.organizerQueries?.map(row=>[row.query,row.results,row.separateEntity??false]),[
    ['ORÍSOAIN',4,false],['ORISOAIN',4,false],['AGRUPACIÓN DE SERVICIOS ADMINISTRATIVOS DE LA VALDORBA',9,true],
  ]);
  assert.deepEqual(bon?.titleQueries?.map(row=>[row.query,row.results]),[['ORÍSOAIN',0],['ORISOAIN',0]]);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>[row.url,row.noticeCode]),[
    ['https://bon.navarra.es/es/anuncio/-/texto/2006/91/42','L0611474'],
    ['https://bon.navarra.es/es/anuncio/-/texto/2006/43/18','L0604782'],
    ['https://bon.navarra.es/es/anuncio/-/texto/2005/97/29','L0515904'],
    ['https://bon.navarra.es/es/anuncio/-/texto/2005/65/38','L0512220'],
  ]);
  for(const notice of bon?.municipalOrganoNotices??[])assert.match(notice.note,/not a selection call/);
  assert.equal(bon?.municipalTitleNotices.length,0);
  assert.match(bon?.note??'',/dynamic tokens/);
  assert.match(bon?.note??'',/Agrupación de Servicios Administrativos de la Valdorba/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1970000');
  assert.equal(review?.directorySha256,'5856038e3c1947bcd1ffabcf12adb70c991ec830e829bdda90b05b038e14bf27');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'http://www.agrupacionvaldorba.es/');
  assert.equal(review?.municipalHomepageSha256,'d072dbcda922f2dcab4db7e265b2e7a8518b02ef69b7bc5c64727ad3cdd9f020');
  assert.match(review?.municipalHomepageOutcome??'',/shared-agrupacion-site/);
  assert.equal(review?.municipalRobotsUrl,'http://www.agrupacionvaldorba.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'aac55406dc3e6f0e728e4411927d9dbd2120ede738c94d6641615b0bf826ee75');
  assert.equal(review?.municipalSitemapUrl,'http://www.agrupacionvaldorba.es/sitemap_index.xml');
  assert.equal(review?.municipalSitemapSha256,'4800a7fa9f44a183542a5df22aa3d42dcfe350b0ffd6c2544463d1ed7ed08622');
  assert.equal(review?.municipalOrisoainPageUrl,'http://www.agrupacionvaldorba.es/orisoain');
  assert.equal(review?.municipalOrisoainPageSha256,'84fbb241598a5517210269db1d1a6c9242fb4aece38688623c5d5c79fbb9b55d');
  assert.match(review?.municipalEmploymentListingNote??'',/no municipal-website scraper is added/);
  assert.equal(review?.electronicOfficeUrl,'https://orisoain.sedelectronica.es/info.0');
  assert.match(review?.electronicOfficeOutcome??'',/board-disallowed-by-robots/);
  assert.equal(review?.electronicOfficeRobotsUrl,'https://orisoain.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.match(review?.electronicOfficeRobotsNote??'',/not crawled/);
});

test('Orísoain accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseOrisoainSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseOrisoainSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseOrisoainSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseOrisoainSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'ORÍSOAIN',
    'ORISOAIN',
    'ORÍSOAIN / ORISOAIN',
    'ORÍSOAIN/ORISOAIN',
    'AYUNTAMIENTO DE ORÍSOAIN',
    'AYUNTAMIENTO DE ORISOAIN',
    'AYUNTAMIENTO DE ORÍSOAIN / ORISOAIN',
    'AYUNTAMIENTO DE ORÍSOAIN/ORISOAIN',
    'ORISOAINGO UDALA',
    'UDALA DE ORÍSOAIN',
    'UDALA DE ORISOAIN',
    'Ayuntamiento de Orísoain (Navarra)',
    'Orísoain (Navarra)',
    'Orisoaingo Udala',
    'Udala de Orisoain',
    'Ayuntamiento de la Villa de Orísoain',
  ])
    assert.equal(parseOrisoainSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Agrupación de Servicios Administrativos de la Valdorba',
    'Agrupación de Ayuntamientos de Valdorba',
    'Garínoain',
    'Olóriz',
    'Pueyo',
    'Unzué',
    'Leoz',
    'Leotz',
    'Mancomunidad de Mairaga-Zona Media',
    'Concejo de Orísoain',
    'Orísoain de Otro',
    'Orisoain / Garinoain',
    'Ayuntamiento de Otro',
    'ORISOIAN',
  ])
    assert.throws(()=>parseOrisoainSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Orísoain maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseOrisoainSearch(cardAdmin())[0];
  const call=parseOrisoainDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'orisoain');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Orísoain');
  assert.equal(call.location,'Orísoain');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2006/43/Anuncio-18/','bases'],
    ['https://orisoain.sedelectronica.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseOrisoainDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseOrisoainDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Agrupación de Servicios Administrativos de la Valdorba',
    'Garínoain',
    'Olóriz',
    'Pueyo',
    'Unzué',
    'Leoz',
    'Mancomunidad de Mairaga-Zona Media',
    'Concejo de Orísoain',
    'Orísoain de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseOrisoainDetail(detailStructured(offerer),listing,now),offerer);
});

test('Orísoain keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseOrisoainSearch(cardLegacy())[0];
  const mismatched=parseOrisoainDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Orísoain'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Orísoain');
  assert.equal(mismatched.organization,'Ayuntamiento de Orísoain');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseOrisoainDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Orísoain',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseOrisoainDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Orísoain'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseOrisoainSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE ORÍSOAIN (Orísoain - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseOrisoainDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseOrisoainDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Orísoain',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeOrisoainCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeOrisoainCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Orísoain rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeOrisoain(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Orísoain accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ORISOAIN_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeOrisoain(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ORISOAIN_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...ORISOAIN_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeOrisoain(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
