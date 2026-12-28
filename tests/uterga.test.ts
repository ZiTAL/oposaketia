import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  UTERGA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_UTERGA_IVAP_SEARCH,
  UTERGAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_UTERGA_IVAP_SEARCH,
  UTERGA_UTERGA_IVAP_SEARCH,
  UTERGA_UTERGA_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_UTERGA_UTERGA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_UTERGA_UTERGA_UNSPACED_IVAP_SEARCH,
  UTERGA_IVAP_SEARCHES,
  parseUtergaSearch,
  parseUtergaDetail,
  dedupeUtergaCalls,
  scrapeUterga,
} from '../scripts/scrapers/uterga';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-uterga/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/uterga_peon/es_def/adjuntos/Temario_Uterga.pdf';
const municipalBasesHttp='http://uterga.sedelectronica.es/media/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE UTERGA')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Uterga - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Uterga',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Uterga Ofertante: Ayuntamiento de Uterga (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE UTERGA')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Uterga'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Uterga IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(UTERGA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'UTERGA','AYUNTAMIENTO%20DE%20UTERGA','UTERGAKO%20UDALA','UDALA%20DE%20UTERGA',
    'UTERGA%20%2F%20UTERGA','UTERGA%2FUTERGA',
    'AYUNTAMIENTO%20DE%20UTERGA%20%2F%20UTERGA','AYUNTAMIENTO%20DE%20UTERGA%2FUTERGA',
  ];
  const urls=[
    UTERGA_IVAP_SEARCH,AYUNTAMIENTO_DE_UTERGA_IVAP_SEARCH,UTERGAKO_UDALA_IVAP_SEARCH,UDALA_DE_UTERGA_IVAP_SEARCH,
    UTERGA_UTERGA_IVAP_SEARCH,UTERGA_UTERGA_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_UTERGA_UTERGA_IVAP_SEARCH,AYUNTAMIENTO_DE_UTERGA_UTERGA_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(UTERGA_IVAP_SEARCHES.length,8);
  assert.deepEqual([...UTERGA_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('uterga'));
  const source=sources.find(item=>item.id==='uterga');
  assert.equal(source?.url,UTERGA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Administrativos Valdizarbe/);
  assert.match(source?.coverage??'',/UTERGAKO UDALA/);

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
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];municipalTitleNotices:unknown[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalHomepageOutcome?:string;municipalRobotsUrl?:string;municipalRobotsSha256?:string;municipalRobotsOutcome?:string;municipalEmploymentListingNote?:string;
      municipalPostSitemapUrl?:string;municipalPostSitemapSha256?:string;municipalPageSitemapUrl?:string;municipalPageSitemapSha256?:string;municipalEmploymentPageUrl?:string;municipalEmploymentPageSha256?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeHomeSha256?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-246');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('uterga'));
  assert.equal(entry?.officialEmploymentUrl,UTERGA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/zortzi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2015eko Juez de Paz/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,UTERGA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,UTERGA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['uterga']);
  assert.match(review?.priorReview??'',/2026-12-02/);
  assert.match(review?.priorReview??'',/source-access-limited/);
  assert.match(review?.priorReview??'',/2460000/);
  assert.match(review?.priorReview??'',/curl 47/);
  assert.match(review?.note??'',/eight exact sponsor labels/);
  assert.match(review?.note??'',/Mancomunidad de Servicios Administrativos Valdizarbe/);
  assert.match(review?.note??'',/BON 2015\/42\/49/);
  assert.match(review?.note??'',/L1502712/);
  assert.match(review?.note??'',/2005-2009 plantilla orgánica/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,UTERGA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'b5b16b153793690a86af63990f0fd69d58234f1c32b869cb5cb8d3c2f29145f2');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.UTERGA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'d7cedee68cef0903120b3695ea604bcbe401374ad728d6d2d469f98862629256');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,8);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'UTERGA','AYUNTAMIENTO DE UTERGA','UTERGAKO UDALA','UDALA DE UTERGA',
    'UTERGA / UTERGA','UTERGA/UTERGA','AYUNTAMIENTO DE UTERGA / UTERGA','AYUNTAMIENTO DE UTERGA/UTERGA',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'7b7d2cab63273491a9ca90e5681e474ec1770d90398f73622b119fe69bec3553');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'446ab6a343c35551a993973baa2bce242ab7f87363bcb6cbcdf1d8b4e4b057df');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchUrl,UTERGAKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'5ad0d1bf19258749147c59e0a3ec2949f62d955dce1a332235d48cf6dd8757bb');
  assert.equal(review?.ivapSearchVariants?.[2]?.allTimeSearchSha256,'df7afa709e4bd2f025f77a22c6a181332f1b5336c21d1f391c0c9c430b1a92ca');
  assert.equal(review?.ivapSearchVariants?.[3]?.activeSearchSha256,'7a65439979f71524546e1b114bc075df8bf9a99766b6e92ae6f59f374af3a9db');
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchUrl,AYUNTAMIENTO_DE_UTERGA_UTERGA_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchSha256,'ae920e0e3ce1cf18f35380b272184e6eef4242e427f0dec16edd9149e893c7ee');
  assert.equal(review?.ivapSearchVariants?.[7]?.allTimeSearchSha256,'bc6b4f2921c251ccfca842c3610061bd2291a99144dd1c266810d2ebab91bfd9');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2015);
  assert.equal(historical[0]?.title,'Convocatoria para elección de Juez Paz titular y sustituto en Uterga');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/convocatoria-para-eleccion-de-juez-paz-titular-y-sustituto-en-uterga/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'cc1319a7c440ef5dacb28eff5f4a45857d20ba897874a7cb54642c114a025580');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/uterga_juez/es_def/data/es_r01dtpd14be9fd496c1acf5d108cb50680944254f9');
  assert.equal(historical[0]?.dataSha256,'5610ff334c02e236b5652e48a6f77dbe9e78542b3f192473548295187a0bb5b5');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2015/42/49');
  assert.equal(historical[0]?.bulletinSha256,'41383811d36973162d92f4de1f1025553b5533639676ea632971888cfc171014');
  assert.equal(historical[0]?.noticeCode,'L1502712');
  assert.equal(historical[0]?.publishedAt,'2015-03-03');
  assert.equal(historical[0]?.startDate,'2015-03-04');
  assert.equal(historical[0]?.endDate,'2015-03-21');
  assert.match(historical[0]?.note??'',/fifteen business days/);
  assert.match(historical[0]?.note??'',/Pedro María Nagore Lanas/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,8);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'e2358e61aefdb177db0047a13ff30f0e099f23c0303a4791f287858be95518a9');
  assert.equal(bon?.titleSearchSha256,'412aa9cbfecde12d8e3d7a54aadb79d8d4d036d65938ba2eb1905e60619dd8b1');
  assert.equal(bon?.municipalOrganoNotices.length,8);
  assert.equal(bon?.municipalTitleNotices.length,0);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),[
    'L0819798','L0817174','L0719052','L0618599','L0603627','L0601208','L0511367','L0502651',
  ]);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2009/10/34');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'09c9a47774c38abb667afb0b2d9d56e9a99fd4793db27031c273008b1b228fc1');
  assert.match(bon?.municipalOrganoNotices[0]?.note??'',/staff-template notice, not a selection call/);
  assert.match(bon?.municipalOrganoNotices[4]?.note??'',/concurso oposición/);
  assert.match(bon?.note??'',/L1502712/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2460000');
  assert.equal(review?.directorySha256,'94eb5a88c8b076d6ff0897ce2fb03c978324df01f0e525f61f50fa4a792e4597');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.electronicOfficeUrl,'https://uterga.sedelectronica.es/info.0');
  assert.equal(review?.electronicOfficeOutcome,'http-200-after-same-url-redirect-with-session-cookie');
  assert.equal(review?.electronicOfficeHomeSha256,'eb99bb5a5fb8a953d38a609a2f02feef97e6ca12acefda37537a9b58b23008b5');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://uterga.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.match(review?.electronicOfficeRobotsNote??'',/notice board/);
});

test('Uterga accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseUtergaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseUtergaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseUtergaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseUtergaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'UTERGA',
    'UTERGA / UTERGA',
    'UTERGA/UTERGA',
    'AYUNTAMIENTO DE UTERGA',
    'AYUNTAMIENTO DE UTERGA / UTERGA',
    'AYUNTAMIENTO DE UTERGA/UTERGA',
    'UTERGAKO UDALA',
    'UDALA DE UTERGA',
    'Ayuntamiento de Uterga',
    'Uterga (Navarra)',
    'Ayuntamiento de Uterga (Navarra)',
    'Utergako Udala',
    'Ayuntamiento de la Villa de Uterga',
  ])
    assert.equal(parseUtergaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Servicios Administrativos Valdizarbe',
    'Mancomunidad de la Comarca de Pamplona',
    'Ayuntamiento de Obanos',
    'Ayuntamiento de Legarda',
    'Concejo de Uterga',
    'Agrupación de Ayuntamientos de Obanos, Legarda y Uterga',
    'Uterga del Campo',
    'Ayuntamiento de Uterga de Otro',
    'Uterga / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseUtergaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Uterga maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseUtergaSearch(cardAdmin())[0];
  const call=parseUtergaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'uterga');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Uterga');
  assert.equal(call.location,'Uterga');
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
    ['https://uterga.sedelectronica.es/media/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseUtergaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseUtergaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Mancomunidad de Servicios Administrativos Valdizarbe',
    'Mancomunidad de la Comarca de Pamplona',
    'Concejo de Uterga',
    'Ayuntamiento de Obanos',
    'Ayuntamiento de Uterga de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseUtergaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Uterga keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseUtergaSearch(cardLegacy())[0];
  const mismatched=parseUtergaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Uterga'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Uterga');
  assert.equal(mismatched.organization,'Ayuntamiento de Uterga');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseUtergaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Uterga',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseUtergaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Uterga'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseUtergaSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE UTERGA (Uterga - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseUtergaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseUtergaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Uterga',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeUtergaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeUtergaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Uterga rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeUterga(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Uterga accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(UTERGA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeUterga(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [UTERGA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...UTERGA_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeUterga(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
