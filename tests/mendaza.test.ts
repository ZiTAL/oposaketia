import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  MENDAZA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MENDAZA_IVAP_SEARCH,
  AYUNTAMIENTO_DEL_DISTRITO_DE_MENDAZA_IVAP_SEARCH,
  DISTRITO_DE_MENDAZA_IVAP_SEARCH,
  MENDAZAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_MENDAZA_IVAP_SEARCH,
  MENDAZA_MENDAZA_IVAP_SEARCH,
  MENDAZA_MENDAZA_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MENDAZA_MENDAZA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MENDAZA_MENDAZA_UNSPACED_IVAP_SEARCH,
  MENDAZA_IVAP_SEARCHES,
  parseMendazaSearch,
  parseMendazaDetail,
  dedupeMendazaCalls,
  scrapeMendaza,
} from '../scripts/scrapers/mendaza';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-mendaza/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/mendaza_peon/es_def/adjuntos/Temario_Mendaza.pdf';
const municipalBasesHttp='http://www.mendaza.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE MENDAZA')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Mendaza - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Mendaza',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Mendaza Ofertante: Ayuntamiento de Mendaza (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE MENDAZA')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Mendaza'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Mendaza IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(MENDAZA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'MENDAZA','AYUNTAMIENTO%20DE%20MENDAZA',
    'AYUNTAMIENTO%20DEL%20DISTRITO%20DE%20MENDAZA','DISTRITO%20DE%20MENDAZA',
    'MENDAZAKO%20UDALA','UDALA%20DE%20MENDAZA',
    'MENDAZA%20%2F%20MENDAZA','MENDAZA%2FMENDAZA',
    'AYUNTAMIENTO%20DE%20MENDAZA%20%2F%20MENDAZA','AYUNTAMIENTO%20DE%20MENDAZA%2FMENDAZA',
  ];
  const urls=[
    MENDAZA_IVAP_SEARCH,AYUNTAMIENTO_DE_MENDAZA_IVAP_SEARCH,
    AYUNTAMIENTO_DEL_DISTRITO_DE_MENDAZA_IVAP_SEARCH,DISTRITO_DE_MENDAZA_IVAP_SEARCH,
    MENDAZAKO_UDALA_IVAP_SEARCH,UDALA_DE_MENDAZA_IVAP_SEARCH,
    MENDAZA_MENDAZA_IVAP_SEARCH,MENDAZA_MENDAZA_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_MENDAZA_MENDAZA_IVAP_SEARCH,AYUNTAMIENTO_DE_MENDAZA_MENDAZA_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(MENDAZA_IVAP_SEARCHES.length,10);
  assert.deepEqual([...MENDAZA_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('mendaza'));
  const source=sources.find(item=>item.id==='mendaza');
  assert.equal(source?.url,MENDAZA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Ayuntamientos de Mendaza, Mirafuentes y Nazar/);
  assert.match(source?.coverage??'',/MENDAZAKO UDALA/);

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
  const entry=entries.find(item=>item.id==='municipality-navarra-166');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('mendaza'));
  assert.equal(entry?.officialEmploymentUrl,MENDAZA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hamar babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2014ko Juez de Paz/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,MENDAZA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,MENDAZA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['mendaza']);
  assert.match(review?.priorReview??'',/2026-12-01T19:50:24Z/);
  assert.match(review?.priorReview??'',/official-site-verified-grouping-call-not-municipal/);
  assert.match(review?.note??'',/ten exact sponsor labels/);
  assert.match(review?.note??'',/Agrupación de Ayuntamientos de Mendaza, Mirafuentes y Nazar/);
  assert.match(review?.note??'',/BON 2014\/129\/50/);
  assert.match(review?.note??'',/L1409283/);
  assert.match(review?.note??'',/L2417980/);
  assert.match(review?.note??'',/4 historical notices for organizer MENDAZA/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,MENDAZA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'ea332a28e93313dad032756674c8fdfef892fc0a0fbfad35ca782430cfbe366a');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.MENDAZA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'d35c80d754a625729505ad9d11e083987c20316260b856271e0f7e6d30e907fb');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,10);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'MENDAZA','AYUNTAMIENTO DE MENDAZA','AYUNTAMIENTO DEL DISTRITO DE MENDAZA','DISTRITO DE MENDAZA',
    'MENDAZAKO UDALA','UDALA DE MENDAZA','MENDAZA / MENDAZA','MENDAZA/MENDAZA',
    'AYUNTAMIENTO DE MENDAZA / MENDAZA','AYUNTAMIENTO DE MENDAZA/MENDAZA',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'b36d040c73d215e297fc1566c64541a7b37a81b5ce42526e6bd736dc99c7c100');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'e0e43c460b39f8d4aabe4ab27ddf1ad744624ad97f5af5b0d116a3e47d03944b');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchUrl,AYUNTAMIENTO_DEL_DISTRITO_DE_MENDAZA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'2cc4eb95e8850b03841b10b82dc294d5c43cc477dc43445c4b45117d5a18a28e');
  assert.equal(review?.ivapSearchVariants?.[2]?.allTimeSearchSha256,'4dfd35adc5fd277c8ae03b0c02f8977fc4fed68a2ab585fed95a02417b2eeeaf');
  assert.equal(review?.ivapSearchVariants?.[3]?.activeSearchUrl,DISTRITO_DE_MENDAZA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchUrl,MENDAZAKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchSha256,'5e75f682481af9d4d11df69dc25cf1dd4337916bf5d222b3e60d3afa371385ba');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchUrl,UDALA_DE_MENDAZA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'d201765ca69eb141bfe8977aeda318db269fa0f356404a7cb49c7296b97cef55');
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchUrl,MENDAZA_MENDAZA_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[9]?.activeSearchUrl,AYUNTAMIENTO_DE_MENDAZA_MENDAZA_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[9]?.activeSearchSha256,'26e9b05f67d2dc354a411c103de047dfdf65c47e455ee8bb3af48e33ab2fbcf7');
  assert.equal(review?.ivapSearchVariants?.[9]?.allTimeSearchSha256,'d12c273e15f9a2efcab1f43820ab15cc57511f3420a8df352a3f5bd308b35315');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,1);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2014);
  assert.equal(historical[0]?.title,'Convocatoria elección Juez Paz titular y sustituto en Mendaza.');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/convocatoria-eleccion-juez-paz-titular-y-sustituto-en-mendaza/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'f787ec4dfd065b01a578609f7b9475696813ebc4f83b024278763e5c99d3d1bb');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/2014_mendaza_jdepaz/es_def/data/es_r01dpd0146fae83ff9150ca645f986a8386df89d5');
  assert.equal(historical[0]?.dataSha256,'55020ba94ed977edea13f6cdf6d7592d01326410c56c52323c3fd7d82ed8c0fd');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/129/50');
  assert.equal(historical[0]?.bulletinSha256,'49849a0958f007608aab61460561ba5cce90fd015120d7c4f995febf4dd749df');
  assert.equal(historical[0]?.noticeCode,'L1409283');
  assert.equal(historical[0]?.publishedAt,'2014-07-03');
  assert.equal(historical[0]?.startDate,'2014-07-04');
  assert.equal(historical[0]?.endDate,'2014-07-21');
  assert.match(historical[0]?.note??'',/fifteen business days/);
  assert.match(historical[0]?.note??'',/Jesús María Gambra Zubiría/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,4);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'1efb805efbb70da783a5fc9e747ed609e60932f307d3bcecaf22e9ab171e3c7e');
  assert.equal(bon?.titleSearchSha256,'faf230833e285ca031a95e789856e1cd6a37b2da2cae9f904475f5dd4b37acc8');
  assert.equal(bon?.municipalOrganoNotices.length,4);
  assert.equal(bon?.municipalTitleNotices.length,0);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),[
    'L2417980','L2415460','L2410812','L2409795',
  ]);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2024/258/84');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'a663f172ddc13fa0425ddedca7c592b2ac58f2d5f25ab7b78d03e71ab368b934');
  assert.match(bon?.municipalOrganoNotices[0]?.note??'',/not a new call/);
  assert.match(bon?.municipalOrganoNotices[2]?.note??'',/historical grouping call/);
  assert.match(bon?.note??'',/L1409283/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1660000');
  assert.equal(review?.directorySha256,'74b848e41c3524f7134b680fc65a7023a059caae67c87be2d1201b18081ab541');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'https://www.mendaza.es/');
  assert.equal(review?.municipalHomepageOutcome,'connection-timeout-2026-12-28-http-and-https-timeout');
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable municipal employment listing was verified/);
  assert.match(review?.municipalEmploymentListingNote??'',/Agrupación de Ayuntamientos de Mendaza, Mirafuentes y Nazar/);
  assert.equal(review?.electronicOfficeUrl,'https://mendaza.sedelectronica.es/');
  assert.equal(review?.electronicOfficeOutcome,'generic-sede-electronica-indeterminada-board-disallowed-by-robots');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://mendaza.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.match(review?.electronicOfficeRobotsNote??'',/notice board/);
});

test('Mendaza accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseMendazaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseMendazaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseMendazaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseMendazaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'MENDAZA',
    'MENDAZA / MENDAZA',
    'MENDAZA/MENDAZA',
    'AYUNTAMIENTO DE MENDAZA',
    'AYUNTAMIENTO DEL DISTRITO DE MENDAZA',
    'DISTRITO DE MENDAZA',
    'AYUNTAMIENTO DE MENDAZA / MENDAZA',
    'AYUNTAMIENTO DE MENDAZA/MENDAZA',
    'MENDAZAKO UDALA',
    'UDALA DE MENDAZA',
    'Ayuntamiento de Mendaza',
    'Mendaza (Navarra)',
    'Ayuntamiento de Mendaza (Navarra)',
    'Ayuntamiento del Distrito de Mendaza (Navarra)',
    'Distrito de Mendaza (Navarra)',
    'Mendazako Udala',
    'Ayuntamiento de la Villa de Mendaza',
  ])
    assert.equal(parseMendazaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Agrupación de Ayuntamientos de Mendaza, Mirafuentes y Nazar',
    'Agrupación de Ayuntamientos de Mendaza y Mirafuentes',
    'Mancomunidad de la Comarca de Pamplona',
    'Ayuntamiento de Mirafuentes',
    'Ayuntamiento de Nazar',
    'Concejo de Mendaza',
    'Concejo de Acedo',
    'Concejo de Asarta',
    'Concejo de Ubago',
    'Mendaza del Campo',
    'Mendaza / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseMendazaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Mendaza maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseMendazaSearch(cardAdmin())[0];
  const call=parseMendazaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'mendaza');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Mendaza');
  assert.equal(call.location,'Mendaza');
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
    ['https://www.mendaza.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseMendazaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseMendazaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  assert.equal(parseMendazaDetail(detailStructured('AYUNTAMIENTO DEL DISTRITO DE MENDAZA'),listing,now).organization,'Ayuntamiento de Mendaza');
  for(const offerer of [
    'Agrupación de Ayuntamientos de Mendaza, Mirafuentes y Nazar',
    'Mancomunidad de la Comarca de Pamplona',
    'Concejo de Mendaza',
    'Ayuntamiento de Mirafuentes',
    'Ayuntamiento de Nazar',
    'Ayuntamiento de Mendaza de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseMendazaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Mendaza keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseMendazaSearch(cardLegacy())[0];
  const mismatched=parseMendazaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Mendaza'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Mendaza');
  assert.equal(mismatched.organization,'Ayuntamiento de Mendaza');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseMendazaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Mendaza',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseMendazaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Mendaza'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseMendazaSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE MENDAZA (Mendaza - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseMendazaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseMendazaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Mendaza',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeMendazaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeMendazaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Mendaza rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeMendaza(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Mendaza accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(MENDAZA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeMendaza(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [MENDAZA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...MENDAZA_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeMendaza(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
