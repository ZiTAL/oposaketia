import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  SAN_MARTIN_DE_UNX_IVAP_SEARCH,
  SAN_MARTIN_DE_UNX_ACCENTED_IVAP_SEARCH,
  SAN_MARTIN_UNX_IVAP_SEARCH,
  SAN_MARTIN_UNX_ACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SAN_MARTIN_DE_UNX_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SAN_MARTIN_DE_UNX_ACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SAN_MARTIN_UNX_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SAN_MARTIN_UNX_ACCENTED_IVAP_SEARCH,
  UDALA_DE_SAN_MARTIN_DE_UNX_IVAP_SEARCH,
  UDALA_DE_SAN_MARTIN_DE_UNX_ACCENTED_IVAP_SEARCH,
  SAN_MARTIN_DE_UNX_IVAP_SEARCHES,
  parseSanMartinDeUnxSearch,
  parseSanMartinDeUnxDetail,
  dedupeSanMartinDeUnxCalls,
  scrapeSanMartinDeUnx,
} from '../scripts/scrapers/san-martin-de-unx';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-san-martin-de-unx/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2027/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/239/Anuncio-27/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/san_martin_de_unx_peon/es_def/adjuntos/Temario_San_Martin_de_Unx.pdf';
const municipalBases='https://sanmartindeunx.es/wp-content/uploads/2027/01/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;
const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE SAN MARTÍN DE UNX')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (San Martín de Unx - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);
const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de San Martín de Unx',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de San Martín de Unx Ofertante: Ayuntamiento de San Martín de Unx (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);
const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;
const detailStructured=(offerer='AYUNTAMIENTO DE SAN MARTÍN DE UNX')=>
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
  `<a href="${basesHttp}">Bases</a><a href="${municipalBases}#page=2">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;
const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de San Martín de Unx'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

const variantLabels=[
  'SAN MARTIN DE UNX','SAN MARTÍN DE UNX','SAN MARTIN UNX','SAN MARTÍN UNX',
  'AYUNTAMIENTO DE SAN MARTIN DE UNX','AYUNTAMIENTO DE SAN MARTÍN DE UNX',
  'AYUNTAMIENTO DE SAN MARTIN UNX','AYUNTAMIENTO DE SAN MARTÍN UNX',
  'UDALA DE SAN MARTIN DE UNX','UDALA DE SAN MARTÍN DE UNX',
];

test('San Martín de Unx IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(SAN_MARTIN_DE_UNX_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const urls=[
    SAN_MARTIN_DE_UNX_IVAP_SEARCH,SAN_MARTIN_DE_UNX_ACCENTED_IVAP_SEARCH,
    SAN_MARTIN_UNX_IVAP_SEARCH,SAN_MARTIN_UNX_ACCENTED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_SAN_MARTIN_DE_UNX_IVAP_SEARCH,AYUNTAMIENTO_DE_SAN_MARTIN_DE_UNX_ACCENTED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_SAN_MARTIN_UNX_IVAP_SEARCH,AYUNTAMIENTO_DE_SAN_MARTIN_UNX_ACCENTED_IVAP_SEARCH,
    UDALA_DE_SAN_MARTIN_DE_UNX_IVAP_SEARCH,UDALA_DE_SAN_MARTIN_DE_UNX_ACCENTED_IVAP_SEARCH,
  ];
  assert.equal(SAN_MARTIN_DE_UNX_IVAP_SEARCHES.length,10);
  assert.deepEqual([...SAN_MARTIN_DE_UNX_IVAP_SEARCHES],urls);
  urls.forEach(url=>{
    assert.ok(url.includes(',rrhhEndDate.GTE.TODAY'));
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('san-martin-de-unx'));
  const source=sources.find(item=>item.id==='san-martin-de-unx');
  assert.equal(source?.url,SAN_MARTIN_DE_UNX_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Mairaga-Zona Media/);
  assert.match(source?.coverage??'',/AYUNTAMIENTO DE SAN MARTÍN DE UNX/);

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
      officialHistoricalCalls?:unknown[];
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];municipalTitleNotices:unknown[];historicalJuezDePazNotices?:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      navarraEntityRegistryUrl?:string;navarraEntityRegistrySha256?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
      municipalEmploymentListingNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-217');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('san-martin-de-unx'));
  assert.equal(entry?.officialEmploymentUrl,SAN_MARTIN_DE_UNX_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hamar babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,SAN_MARTIN_DE_UNX_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,SAN_MARTIN_DE_UNX_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['san-martin-de-unx']);
  assert.match(review?.priorReview??'',/2026-12-02T12:26:50Z/);
  assert.match(review?.priorReview??'',/no-verified-call/);
  assert.match(review?.note??'',/ten exact sponsor labels/);
  assert.match(review?.note??'',/Ayuntamiento de Ujué/);
  assert.match(review?.note??'',/BON 2022\/106\/21/);
  assert.match(review?.note??'',/L2207657/);
  assert.match(review?.note??'',/connected-partial/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,SAN_MARTIN_DE_UNX_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'50a7dd40652fd2ca95d1542745c2de0363a7618c647f5b9bcd124d7815648ae6');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.SAN%20MARTIN%20DE%20UNX;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'ece4b73b64e502b89e6d4c14548b0f31c314b2a9558b1b17784371f80c197370');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,10);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),variantLabels);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
    assert.ok(variant.activeSearchUrl.includes('rrhhEndDate.GTE.TODAY'));
    assert.ok(!variant.allTimeSearchUrl.includes('rrhhEndDate'));
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'e03b685d488cc035a91cf4f305c9100d27f5c59358d51e430141c586289b5ba7');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'e31a6066f069f057818658956555a8530f2747b88e49e380b3a500354dda878a');
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchUrl,AYUNTAMIENTO_DE_SAN_MARTIN_DE_UNX_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchSha256,'bb21570aa823074c8896d88a5038a3f425335f6759db550067209c61cda97a81');
  assert.equal(review?.ivapSearchVariants?.[9]?.activeSearchUrl,UDALA_DE_SAN_MARTIN_DE_UNX_ACCENTED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[9]?.activeSearchSha256,'d2ca30cc6f082a53ff543896666c0e47ae1c4761927a7ed95b767f584dcc676f');
  assert.equal(review?.ivapSearchVariants?.[9]?.allTimeSearchSha256,'88f0215904e7fb57968237f74e7dfe52f62b638674e9ef8264a17a426e33da51');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  assert.deepEqual(review?.officialHistoricalCalls,[]);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,3);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'1e0ad4d6e58f3778b74ac31fd4e94a8ba969f45d5d76dd617ed512670061b7dc');
  assert.equal(bon?.titleSearchSha256,'278dd2e68bd679caaf9eb92c7173b7e0921aec92bb1211cc58d6f65b95d25602');
  assert.equal(bon?.municipalOrganoNotices.length,3);
  assert.equal(bon?.municipalTitleNotices.length,0);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2022/106/21');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'c526026b576e1b13b459d103f15bb7291686ce79b2d5f4f9c2fe28adc2825d32');
  assert.equal(bon?.municipalOrganoNotices[0]?.noticeCode,'L2207657');
  assert.match(bon?.municipalOrganoNotices[0]?.note??'',/shared with Ujué/);
  assert.equal(bon?.municipalOrganoNotices[1]?.noticeCode,'L0605919');
  assert.equal(bon?.municipalOrganoNotices[2]?.noticeCode,'L0407199');
  assert.equal(bon?.historicalJuezDePazNotices?.length,4);
  assert.match(bon?.note??'',/dynamic tokens/);
  assert.match(bon?.note??'',/Juez de Paz/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2170000');
  assert.equal(review?.directorySha256,'f5052fb64c135d0b6beedc424d7e33b0d09ffb95e239870e2a538ddf2dce88a');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.navarraEntityRegistryUrl,'https://www.navarra.es/es/buscador-de-entidades-locales/-/detalle/2688');
  assert.equal(review?.navarraEntityRegistrySha256,'b6c49fe66ab70bc08d7403a2db1cb30256456b80341b5639210fadc5ba496252');
  assert.equal(review?.electronicOfficeUrl,'https://sanmartindeunx.sedelectronica.es/');
  assert.equal(review?.electronicOfficeOutcome,'hosted-sede-indeterminada-not-municipal');
  assert.equal(review?.electronicOfficeSha256,'d97aad9cf0d17e362084a4c8d98efcc8da81ce323e30ca7ab7561e0a3e2c926f');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sanmartindeunx.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.match(review?.electronicOfficeRobotsNote??'',/Sede Electrónica Indeterminada/);
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable San Martín de Unx municipal employment listing/);
});

test('San Martín de Unx accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseSanMartinDeUnxSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseSanMartinDeUnxSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseSanMartinDeUnxSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseSanMartinDeUnxSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'SAN MARTIN DE UNX',
    'SAN MARTÍN DE UNX',
    'SAN MARTIN UNX',
    'SAN MARTÍN UNX',
    'AYUNTAMIENTO DE SAN MARTIN DE UNX',
    'AYUNTAMIENTO DE SAN MARTÍN DE UNX',
    'AYUNTAMIENTO DE SAN MARTIN UNX',
    'AYUNTAMIENTO DE SAN MARTÍN UNX',
    'Ayuntamiento de San Martín de Unx',
    'Ayuntamiento de San Martin de Unx',
    'San Martín de Unx (Navarra)',
    'Ayuntamiento de San Martín de Unx (Navarra)',
    'Ayuntamiento de la Villa de San Martín de Unx',
    'San Martín de Unx / San Martín de Unx',
    'UDALA DE SAN MARTIN DE UNX',
    'UDALA DE SAN MARTÍN DE UNX',
  ])
    assert.equal(parseSanMartinDeUnxSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Mairaga-Zona Media<>Erdi Aldea',
    'Mancomunidad de Servicios Deportivos y Socioculturales de la Zona Media de Navarra',
    'Mancomunidad de Servicios Sociales de Base de la Zona de Olite',
    'Ayuntamiento de Ujué',
    'Agrupación de Ayuntamientos de San Martín de Unx y Ujué',
    'Concejo de San Martín de Unx',
    'San Martín de Unx de Otro',
    'San Martín de Unx / Otro',
    'Ayuntamiento de San Martín de Unx de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseSanMartinDeUnxSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('San Martín de Unx maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseSanMartinDeUnxSearch(cardAdmin())[0];
  const call=parseSanMartinDeUnxDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'san-martin-de-unx');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de San Martín de Unx');
  assert.equal(call.location,'San Martín de Unx');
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
    [municipalBases,'bases'],
    [bases,'bases'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/239/Anuncio-27/','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseSanMartinDeUnxDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseSanMartinDeUnxDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Mancomunidad de Mairaga-Zona Media<>Erdi Aldea',
    'Mancomunidad de Servicios Deportivos y Socioculturales de la Zona Media de Navarra',
    'Mancomunidad de Servicios Sociales de Base de la Zona de Olite',
    'Ayuntamiento de Ujué',
    'Agrupación de Ayuntamientos de San Martín de Unx y Ujué',
    'Concejo de San Martín de Unx',
    'San Martín de Unx de Otro',
    'San Martín de Unx / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseSanMartinDeUnxDetail(detailStructured(offerer),listing,now),offerer);
});

test('San Martín de Unx keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseSanMartinDeUnxSearch(cardLegacy())[0];
  const mismatched=parseSanMartinDeUnxDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de San Martín de Unx'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de San Martín de Unx');
  assert.equal(mismatched.organization,'Ayuntamiento de San Martín de Unx');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseSanMartinDeUnxDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de San Martín de Unx',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseSanMartinDeUnxDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de San Martín de Unx'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseSanMartinDeUnxSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE SAN MARTÍN DE UNX (San Martín de Unx - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseSanMartinDeUnxDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseSanMartinDeUnxDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de San Martín de Unx',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeSanMartinDeUnxCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeSanMartinDeUnxCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('San Martín de Unx rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeSanMartinDeUnx(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('San Martín de Unx accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(SAN_MARTIN_DE_UNX_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeSanMartinDeUnx(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [SAN_MARTIN_DE_UNX_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...SAN_MARTIN_DE_UNX_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeSanMartinDeUnx(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
