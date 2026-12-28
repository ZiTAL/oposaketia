import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  MIRAFUENTES_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MIRAFUENTES_IVAP_SEARCH,
  MIRAFUENTESKO_UDALA_IVAP_SEARCH,
  UDALA_DE_MIRAFUENTES_IVAP_SEARCH,
  MIRAFUENTES_MIRAFUENTES_IVAP_SEARCH,
  MIRAFUENTES_MIRAFUENTES_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MIRAFUENTES_MIRAFUENTES_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MIRAFUENTES_MIRAFUENTES_UNSPACED_IVAP_SEARCH,
  MIRAFUENTES_IVAP_SEARCHES,
  parseMirafuentesSearch,
  parseMirafuentesDetail,
  dedupeMirafuentesCalls,
  scrapeMirafuentes,
} from '../scripts/scrapers/mirafuentes';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-mirafuentes/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/mirafuentes_peon/es_def/adjuntos/Temario_Mirafuentes.pdf';
const municipalBasesHttp='http://www.mirafuentes.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE MIRAFUENTES')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Mirafuentes - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Mirafuentes',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Mirafuentes Ofertante: Ayuntamiento de Mirafuentes (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE MIRAFUENTES')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Mirafuentes'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Mirafuentes IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(MIRAFUENTES_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'MIRAFUENTES','AYUNTAMIENTO%20DE%20MIRAFUENTES',
    'MIRAFUENTESKO%20UDALA','UDALA%20DE%20MIRAFUENTES',
    'MIRAFUENTES%20%2F%20MIRAFUENTES','MIRAFUENTES%2FMIRAFUENTES',
    'AYUNTAMIENTO%20DE%20MIRAFUENTES%20%2F%20MIRAFUENTES','AYUNTAMIENTO%20DE%20MIRAFUENTES%2FMIRAFUENTES',
  ];
  const urls=[
    MIRAFUENTES_IVAP_SEARCH,AYUNTAMIENTO_DE_MIRAFUENTES_IVAP_SEARCH,
    MIRAFUENTESKO_UDALA_IVAP_SEARCH,UDALA_DE_MIRAFUENTES_IVAP_SEARCH,
    MIRAFUENTES_MIRAFUENTES_IVAP_SEARCH,MIRAFUENTES_MIRAFUENTES_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_MIRAFUENTES_MIRAFUENTES_IVAP_SEARCH,AYUNTAMIENTO_DE_MIRAFUENTES_MIRAFUENTES_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(MIRAFUENTES_IVAP_SEARCHES.length,8);
  assert.deepEqual([...MIRAFUENTES_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('mirafuentes'));
  const source=sources.find(item=>item.id==='mirafuentes');
  assert.equal(source?.url,MIRAFUENTES_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Ayuntamientos de Mendaza, Mirafuentes y Nazar/);
  assert.match(source?.coverage??'',/MIRAFUENTESKO UDALA/);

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
      municipalHomepageUrl?:string;municipalHomepageOutcome?:string;municipalEmploymentListingNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-170');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('mirafuentes'));
  assert.equal(entry?.officialEmploymentUrl,MIRAFUENTES_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/zortzi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2014ko Juez de Paz/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,MIRAFUENTES_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,MIRAFUENTES_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['mirafuentes']);
  assert.match(review?.priorReview??'',/2026-12-01T20:03:19Z/);
  assert.match(review?.priorReview??'',/municipal-site-reviewed-joint-employer-call-only/);
  assert.match(review?.note??'',/eight exact sponsor labels/);
  assert.match(review?.note??'',/Agrupación de Ayuntamientos de Mendaza, Mirafuentes y Nazar/);
  assert.match(review?.note??'',/BON 2014\/129\/51/);
  assert.match(review?.note??'',/L1409282/);
  assert.match(review?.note??'',/L2417980/);
  assert.match(review?.note??'',/4 historical notices for organizer MIRAFUENTES/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,MIRAFUENTES_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'aa08f28c76075499a06f5c35a7c4acc9751f87efe40f6e3ba4a9f886b6530747');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.MIRAFUENTES;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'dca870787533411f5bf7b41381b36239781e78aad79defa7686b3b250633297d');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,8);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'MIRAFUENTES','AYUNTAMIENTO DE MIRAFUENTES','MIRAFUENTESKO UDALA','UDALA DE MIRAFUENTES',
    'MIRAFUENTES / MIRAFUENTES','MIRAFUENTES/MIRAFUENTES',
    'AYUNTAMIENTO DE MIRAFUENTES / MIRAFUENTES','AYUNTAMIENTO DE MIRAFUENTES/MIRAFUENTES',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'2f60f1600c09d93f7dfebd3ea7c26af4510b343c62ab2e017bcaa0b40be7cba0');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'e41fffb95550d5a6c1d394e6ac32700df89eb7de32d8f2669784e522ee631625');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchUrl,MIRAFUENTESKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'42d198e7e84ace3bc26b3550a5a9b15afb8cc4eb2aa99b21df1929aff4b3e99a');
  assert.equal(review?.ivapSearchVariants?.[2]?.allTimeSearchSha256,'e46dcda1c273f2b1d867682ef30443c853db98b8c51031211811e79618a56ce0');
  assert.equal(review?.ivapSearchVariants?.[3]?.activeSearchUrl,UDALA_DE_MIRAFUENTES_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchUrl,MIRAFUENTES_MIRAFUENTES_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchSha256,'c1ada446d11835131121b33356dbc014e5fe08dccd4f90745151a9b4a7ac2aee');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchUrl,MIRAFUENTES_MIRAFUENTES_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'ecc422b9f070c06427bd3c215ad9d880c8f672b8ab14f24e8d3c77ada7170760');
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchUrl,AYUNTAMIENTO_DE_MIRAFUENTES_MIRAFUENTES_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchSha256,'c63d3ae4709e939f82ed97dd27b098ee17c42f656bb049bd6cb1c72848a27d7e');
  assert.equal(review?.ivapSearchVariants?.[7]?.allTimeSearchSha256,'a7145fe534f08293290b43b00b281110176ff1acae6a5d53413b74851389e573');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,1);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2014);
  assert.equal(historical[0]?.title,'Convocatoria elección Juez Paz titular y sustituto en Mirafuentes.');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/convocatoria-eleccion-juez-paz-titular-y-sustituto-en-mirafuentes/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'09ce9f95ab06c5075c851ac5134ac1f60feeb43fe66091e94102246a0587ec22');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/2014_mirafuentes_jdepaz/es_def/data/es_r01dpd0146fadbac3815862e21e7b41538d2d759a');
  assert.equal(historical[0]?.dataSha256,'5057854aeab569ef6f95d1454d33ebd13172602d7638e1d09c07ca750aa17562');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/129/51');
  assert.equal(historical[0]?.bulletinSha256,'92743b09e10b3cb1c9e342ab7ff4300c6866aeb5d956120f0559fce299bb69db');
  assert.equal(historical[0]?.noticeCode,'L1409282');
  assert.equal(historical[0]?.publishedAt,'2014-07-03');
  assert.equal(historical[0]?.startDate,'2014-07-04');
  assert.equal(historical[0]?.endDate,'2014-07-21');
  assert.match(historical[0]?.note??'',/fifteen business days/);
  assert.match(historical[0]?.note??'',/Angel Chasco Arzoz/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,4);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'9c4bf3dc9db52eb3a34a8d9f3a1f0e3e31098f02294f88dac330cb3c3d857b15');
  assert.equal(bon?.titleSearchSha256,'7eee4613858db587e828142260806c9f5158d62f953468324defda7c1021614a');
  assert.equal(bon?.municipalOrganoNotices.length,4);
  assert.equal(bon?.municipalTitleNotices.length,0);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),[
    'L2417980','L2415460','L2410812','L2409795',
  ]);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2024/258/84');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'062a9061cf5ad7bce5bff710a9fcbc27ba0e6227ed90a008793bb05b770557cd');
  assert.match(bon?.municipalOrganoNotices[0]?.note??'',/not a new call/);
  assert.match(bon?.municipalOrganoNotices[2]?.note??'',/historical grouping call/);
  assert.match(bon?.note??'',/L1409282/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1700000');
  assert.equal(review?.directorySha256,'e8f8f7728fc141163b70a297bbfc2ecf581a379a477c95e92fdf1df33897452d');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'https://www.mirafuentes.es/');
  assert.equal(review?.municipalHomepageOutcome,'connection-timeout-2026-12-28-http-and-https-timeout');
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable municipal employment listing was verified/);
  assert.match(review?.municipalEmploymentListingNote??'',/Agrupación de Ayuntamientos de Mendaza, Mirafuentes y Nazar/);
  assert.equal(review?.electronicOfficeUrl,'https://mirafuentes.sedelectronica.es/');
  assert.equal(review?.electronicOfficeOutcome,'generic-sede-electronica-indeterminada-board-disallowed-by-robots');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://mirafuentes.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.match(review?.electronicOfficeRobotsNote??'',/notice board/);
});

test('Mirafuentes accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseMirafuentesSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseMirafuentesSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseMirafuentesSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseMirafuentesSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'MIRAFUENTES',
    'MIRAFUENTES / MIRAFUENTES',
    'MIRAFUENTES/MIRAFUENTES',
    'AYUNTAMIENTO DE MIRAFUENTES',
    'AYUNTAMIENTO DE MIRAFUENTES / MIRAFUENTES',
    'AYUNTAMIENTO DE MIRAFUENTES/MIRAFUENTES',
    'MIRAFUENTESKO UDALA',
    'UDALA DE MIRAFUENTES',
    'Ayuntamiento de Mirafuentes',
    'Mirafuentes (Navarra)',
    'Ayuntamiento de Mirafuentes (Navarra)',
    'Mirafuentesko Udala',
    'Ayuntamiento de la Villa de Mirafuentes',
  ])
    assert.equal(parseMirafuentesSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Agrupación de Ayuntamientos de Mendaza, Mirafuentes y Nazar',
    'Agrupación de Ayuntamientos de Mendaza y Mirafuentes',
    'Mancomunidad de la Comarca de Pamplona',
    'Ayuntamiento de Mendaza',
    'Ayuntamiento de Nazar',
    'Concejo de Mirafuentes',
    'Concejo de Mendaza',
    'Concejo de Acedo',
    'Concejo de Asarta',
    'Concejo de Ubago',
    'Mirafuentes del Campo',
    'Mirafuentes / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseMirafuentesSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Mirafuentes maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseMirafuentesSearch(cardAdmin())[0];
  const call=parseMirafuentesDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'mirafuentes');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Mirafuentes');
  assert.equal(call.location,'Mirafuentes');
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
    ['https://www.mirafuentes.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseMirafuentesDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseMirafuentesDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  assert.equal(parseMirafuentesDetail(detailStructured('MIRAFUENTESKO UDALA'),listing,now).organization,'Ayuntamiento de Mirafuentes');
  for(const offerer of [
    'Agrupación de Ayuntamientos de Mendaza, Mirafuentes y Nazar',
    'Mancomunidad de la Comarca de Pamplona',
    'Concejo de Mirafuentes',
    'Ayuntamiento de Mendaza',
    'Ayuntamiento de Nazar',
    'Ayuntamiento de Mirafuentes de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseMirafuentesDetail(detailStructured(offerer),listing,now),offerer);
});

test('Mirafuentes keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseMirafuentesSearch(cardLegacy())[0];
  const mismatched=parseMirafuentesDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Mirafuentes'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Mirafuentes');
  assert.equal(mismatched.organization,'Ayuntamiento de Mirafuentes');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseMirafuentesDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Mirafuentes',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseMirafuentesDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Mirafuentes'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseMirafuentesSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE MIRAFUENTES (Mirafuentes - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseMirafuentesDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseMirafuentesDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Mirafuentes',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeMirafuentesCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeMirafuentesCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Mirafuentes rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeMirafuentes(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Mirafuentes accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(MIRAFUENTES_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeMirafuentes(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [MIRAFUENTES_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...MIRAFUENTES_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeMirafuentes(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
