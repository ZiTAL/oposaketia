import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  MARANON_IVAP_SEARCH,
  MARANON_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MARANON_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MARANON_UNACCENTED_IVAP_SEARCH,
  MARANONGO_UDALA_IVAP_SEARCH,
  MARANONGO_UDALA_UNACCENTED_IVAP_SEARCH,
  UDALA_DE_MARANON_IVAP_SEARCH,
  UDALA_DE_MARANON_UNACCENTED_IVAP_SEARCH,
  MARANON_MARANON_IVAP_SEARCH,
  MARANON_MARANON_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MARANON_MARANON_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MARANON_MARANON_UNACCENTED_IVAP_SEARCH,
  MARANON_IVAP_SEARCHES,
  parseMaranonSearch,
  parseMaranonDetail,
  dedupeMaranonCalls,
  scrapeMaranon,
} from '../scripts/scrapers/maranon';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-maranon/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/maranon_peon/es_def/adjuntos/Temario_Maranon.pdf';
const municipalBasesHttp='http://www.maranon.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE MARAÑÓN')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Marañón - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Marañón',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Marañón Ofertante: Ayuntamiento de Marañón (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE MARAÑÓN')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Marañón'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Marañón IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(MARANON_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'MARA%C3%91%C3%93N','MARANON',
    'AYUNTAMIENTO%20DE%20MARA%C3%91%C3%93N','AYUNTAMIENTO%20DE%20MARANON',
    'MARA%C3%91ONGO%20UDALA','MARANONGO%20UDALA',
    'UDALA%20DE%20MARA%C3%91%C3%93N','UDALA%20DE%20MARANON',
    'MARA%C3%91%C3%93N%20%2F%20MARA%C3%91%C3%93N','MARANON%20%2F%20MARANON',
    'AYUNTAMIENTO%20DE%20MARA%C3%91%C3%93N%20%2F%20MARA%C3%91%C3%93N','AYUNTAMIENTO%20DE%20MARANON%20%2F%20MARANON',
  ];
  const urls=[
    MARANON_IVAP_SEARCH,MARANON_UNACCENTED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_MARANON_IVAP_SEARCH,AYUNTAMIENTO_DE_MARANON_UNACCENTED_IVAP_SEARCH,
    MARANONGO_UDALA_IVAP_SEARCH,MARANONGO_UDALA_UNACCENTED_IVAP_SEARCH,
    UDALA_DE_MARANON_IVAP_SEARCH,UDALA_DE_MARANON_UNACCENTED_IVAP_SEARCH,
    MARANON_MARANON_IVAP_SEARCH,MARANON_MARANON_UNACCENTED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_MARANON_MARANON_IVAP_SEARCH,AYUNTAMIENTO_DE_MARANON_MARANON_UNACCENTED_IVAP_SEARCH,
  ];
  assert.equal(MARANON_IVAP_SEARCHES.length,12);
  assert.deepEqual([...MARANON_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('maranon'));
  const source=sources.find(item=>item.id==='maranon');
  assert.equal(source?.url,MARANON_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Administrativos de la Sierra de Codés/);
  assert.match(source?.coverage??'',/MARAÑONGO UDALA/);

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
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];municipalTitleNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageOutcome?:string;municipalHomepageSha256?:string;municipalRobotsUrl?:string;municipalRobotsOutcome?:string;municipalRobotsSha256?:string;
      municipalSitemapIndexUrl?:string;municipalSitemapIndexSha256?:string;municipalPostSitemapUrl?:string;municipalPostSitemapSha256?:string;municipalPageSitemapUrl?:string;municipalPageSitemapSha256?:string;
      municipalEmploymentPageUrl?:string;municipalEmploymentPageSha256?:string;municipalEmploymentListingNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-162');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('maranon'));
  assert.equal(entry?.officialEmploymentUrl,MARANON_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  assert.match(entry?.note??'',/hamabi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2022ko garbiketa-postuaren deialdia/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,MARANON_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,MARANON_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['maranon']);
  assert.match(review?.priorReview??'',/2026-12-21T06:52:00Z/);
  assert.match(review?.priorReview??'',/historical-bon-bases-and-appointment-verified-municipal-source-inaccessible/);
  assert.match(review?.priorReview??'',/BON 2022\/247\/38/);
  assert.match(review?.note??'',/twelve exact sponsor labels/);
  assert.match(review?.note??'',/Mancomunidad de Servicios Administrativos de la Sierra de Codés/);
  assert.match(review?.note??'',/MARAÑONGO UDALA/);
  assert.match(review?.note??'',/BON 2022\/247\/38/);
  assert.match(review?.note??'',/L2216156/);
  assert.match(review?.note??'',/L2417366/);
  assert.match(review?.note??'',/none is a current open municipal selection call/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,MARANON_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'9599f8d81315c2fd4efb3e66acd0ccfa2735834b2245cf25478f595e6a6cccd2');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.MARA%C3%91%C3%93N;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'3b9e498728cd59ac2d584221c711e705654cded45f29ed0c5e5c5efa3e494714');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,12);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'MARAÑÓN','MARANON','AYUNTAMIENTO DE MARAÑÓN','AYUNTAMIENTO DE MARANON',
    'MARAÑONGO UDALA','MARANONGO UDALA','UDALA DE MARAÑÓN','UDALA DE MARANON',
    'MARAÑÓN / MARAÑÓN','MARANON / MARANON','AYUNTAMIENTO DE MARAÑÓN / MARAÑÓN','AYUNTAMIENTO DE MARANON / MARANON',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'ace2f99142c32415685d71e2f63d23697342ad7e5651816c7646f0d09cafc53f');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'a9ed9230c9fbef7d2b374c6506f570851626adac5476752d13b1198b850b8fd6');
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchUrl,MARANONGO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchSha256,'522cc2aa13db3177f63d4d06c221a051765de4574e7305ec9105f32f43501ef4');
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchUrl,AYUNTAMIENTO_DE_MARANON_MARANON_UNACCENTED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchSha256,'9dd90437a3f7edce1e29629df4534567dcca41f3678d8129164724945401a328');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'b7e8a63065657ff779258a83e2db8fa11849ed8f66fe5d2ffe8ae6d9af23f5c4');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,14);
  assert.equal(bon?.municipalTitleResults,1);
  assert.equal(bon?.organoSearchSha256,'3b7254db10b0f09a7db602a89f1836c50d797305586dd8688cd988b4a4e25f30');
  assert.equal(bon?.titleSearchSha256,'1d8322efa00ebe0e69ff0df3e8301864efd9b1cc92a71643f736c1a12b91471d');
  assert.equal(bon?.municipalOrganoNotices.length,14);
  assert.equal(bon?.municipalTitleNotices.length,1);
  assert.equal(bon?.municipalOrganoNotices[0]?.noticeCode,'L2417366');
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2024/252/52');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'73b0efa065d5ad371bba8eb6ba48518e5bdc5386fbc5e0a74b34de1b0c352795');
  assert.equal(bon?.municipalOrganoNotices[1]?.noticeCode,'L2216156');
  assert.equal(bon?.municipalOrganoNotices[2]?.noticeCode,'L2207183');
  assert.equal(bon?.municipalOrganoNotices[13]?.noticeCode,'L0409823');
  assert.equal(bon?.municipalTitleNotices[0]?.noticeCode,'L2216156');
  assert.match(bon?.municipalOrganoNotices[1]?.note??'',/historical closed call, not current/);
  assert.match(bon?.municipalOrganoNotices[11]?.note??'',/not a selection call/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1620000');
  assert.equal(review?.directorySha256,'63c3297c82ebf69db09b55bde82db3f1f84677590f95548a08e3e12d26611a8c');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'http://www.maranon.es/');
  assert.equal(review?.municipalHomepageOutcome,'http-200-https-connection-reset');
  assert.equal(review?.municipalHomepageSha256,'6445b008235017193a2da5435f89907ecce1fa7710a4b9e896f5066ec1adfd6d');
  assert.equal(review?.municipalRobotsUrl,'http://www.maranon.es/robots.txt');
  assert.equal(review?.municipalRobotsOutcome,'http-200-allows-all');
  assert.equal(review?.municipalRobotsSha256,'7af004169db1314bf7cccab540a946810fed6fa2075e646be322c2ab451698d8');
  assert.equal(review?.municipalSitemapIndexUrl,'http://www.maranon.es/sitemap_index.xml');
  assert.equal(review?.municipalSitemapIndexSha256,'08d1f55a0b94c2c040df966d39b90460c6d300d642b05b363a616c8865d53d31');
  assert.equal(review?.municipalPostSitemapUrl,'http://www.maranon.es/post-sitemap.xml');
  assert.equal(review?.municipalPostSitemapSha256,'8806e224221d0ab6cf4f9b9eb522e31a4b67aee2f6b2b3f53971cccceb0b520c');
  assert.equal(review?.municipalPageSitemapUrl,'http://www.maranon.es/page-sitemap.xml');
  assert.equal(review?.municipalPageSitemapSha256,'1cb2e44eec57450ad0cd4a05f8d7a2a9a9ebff88534e07373ef19d05f9b13f5b');
  assert.equal(review?.municipalEmploymentPageUrl,'http://www.maranon.es/proceso-extraordinario-de-estabilizacion-y-consolidacion-de-empleo-temporal/');
  assert.equal(review?.municipalEmploymentPageSha256,'3217ce49630d6cab6f5b5bcee02580e36cedc549289cde1ce95b166921592e6a');
  assert.match(review?.municipalEmploymentListingNote??'',/empty body/);
  assert.match(review?.municipalEmploymentListingNote??'',/No municipal scraper is added/);
  assert.equal(review?.electronicOfficeUrl,'https://maranon.sedelectronica.es/info.0');
  assert.equal(review?.electronicOfficeOutcome,'redirect-loop-and-board-disallowed-by-robots');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://maranon.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.match(review?.electronicOfficeRobotsNote??'',/notice board/);
});

test('Marañón accepts explicit empty IVAP results and rejects service errors or other entities',()=>{
  assert.deepEqual(parseMaranonSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseMaranonSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseMaranonSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseMaranonSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'MARAÑÓN',
    'MARANON',
    'MARAÑÓN / MARAÑÓN',
    'MARANON / MARANON',
    'AYUNTAMIENTO DE MARAÑÓN',
    'AYUNTAMIENTO DE MARANON',
    'AYUNTAMIENTO DE MARAÑÓN / MARAÑÓN',
    'AYUNTAMIENTO DE MARANON / MARANON',
    'MARAÑONGO UDALA',
    'MARANONGO UDALA',
    'UDALA DE MARAÑÓN',
    'UDALA DE MARANON',
    'Ayuntamiento de Marañón',
    'Marañón (Navarra)',
    'Ayuntamiento de Marañón (Navarra)',
    'Marañongo Udala',
    'Ayuntamiento de la Villa de Marañón',
  ])
    assert.equal(parseMaranonSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Servicios Administrativos de la Sierra de Codés',
    'Agrupación de Ayuntamientos de la Sierra de Codés',
    'Mancomunidad de la Comarca de Pamplona',
    'Ayuntamiento de Cabredo',
    'Ayuntamiento de Genevilla',
    'Ayuntamiento de Lapoblación',
    'Concejo de Marañón',
    'Marañón del Campo',
    'Marañón / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseMaranonSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Marañón maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseMaranonSearch(cardAdmin())[0];
  const call=parseMaranonDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'maranon');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Marañón');
  assert.equal(call.location,'Marañón');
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
    ['https://www.maranon.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseMaranonDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseMaranonDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Mancomunidad de Servicios Administrativos de la Sierra de Codés',
    'Agrupación de Ayuntamientos de la Sierra de Codés',
    'Mancomunidad de la Comarca de Pamplona',
    'Concejo de Marañón',
    'Ayuntamiento de Cabredo',
    'Ayuntamiento de Marañón de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseMaranonDetail(detailStructured(offerer),listing,now),offerer);
});

test('Marañón keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseMaranonSearch(cardLegacy())[0];
  const mismatched=parseMaranonDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Marañón'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Marañón');
  assert.equal(mismatched.organization,'Ayuntamiento de Marañón');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseMaranonDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Marañón',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseMaranonDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Marañón'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseMaranonSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE MARAÑÓN (Marañón - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseMaranonDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseMaranonDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Marañón',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeMaranonCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeMaranonCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Marañón rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeMaranon(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Marañón accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(MARANON_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeMaranon(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [MARANON_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...MARANON_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeMaranon(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
