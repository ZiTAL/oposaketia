import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  OCO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_OCO_IVAP_SEARCH,
  OCOKO_UDALA_IVAP_SEARCH,
  UDALA_DE_OCO_IVAP_SEARCH,
  OCO_OCO_IVAP_SEARCH,
  OCO_OCO_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_OCO_OCO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_OCO_OCO_UNSPACED_IVAP_SEARCH,
  OCO_IVAP_SEARCHES,
  parseOcoSearch,
  parseOcoDetail,
  dedupeOcoCalls,
  scrapeOco,
} from '../scripts/scrapers/oco';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-oco/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/oco_peon/es_def/adjuntos/Temario_Oco.pdf';
const municipalBasesHttp='http://oco.sedelectronica.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE OCO')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Oco - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Oco',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Oco Ofertante: Ayuntamiento de Oco (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE OCO')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Oco'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Oco IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(OCO_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'OCO','AYUNTAMIENTO%20DE%20OCO',
    'OCOKO%20UDALA','UDALA%20DE%20OCO',
    'OCO%20%2F%20OCO','OCO%2FOCO',
    'AYUNTAMIENTO%20DE%20OCO%20%2F%20OCO','AYUNTAMIENTO%20DE%20OCO%2FOCO',
  ];
  const urls=[
    OCO_IVAP_SEARCH,AYUNTAMIENTO_DE_OCO_IVAP_SEARCH,
    OCOKO_UDALA_IVAP_SEARCH,UDALA_DE_OCO_IVAP_SEARCH,
    OCO_OCO_IVAP_SEARCH,OCO_OCO_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_OCO_OCO_IVAP_SEARCH,AYUNTAMIENTO_DE_OCO_OCO_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(OCO_IVAP_SEARCHES.length,8);
  assert.deepEqual([...OCO_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('oco'));
  const source=sources.find(item=>item.id==='oco');
  assert.equal(source?.url,OCO_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Ayuntamientos de Legaria, Oco, Etayo y Olejua/);
  assert.match(source?.coverage??'',/OCOKO UDALA/);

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
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;organizer?:string;note:string}[];municipalTitleNotices:unknown[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageOutcome?:string;municipalEmploymentListingNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-184');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('oco'));
  assert.equal(entry?.officialEmploymentUrl,OCO_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/zortzi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2014ko Juez de Paz/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,OCO_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,OCO_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['oco']);
  assert.match(review?.priorReview??'',/2026-12-02/);
  assert.match(review?.priorReview??'',/no-municipal-employment-call-verified/);
  assert.match(review?.note??'',/eight exact sponsor labels/);
  assert.match(review?.note??'',/Agrupación de Ayuntamientos de Legaria, Oco, Etayo y Olejua/);
  assert.match(review?.note??'',/BON 2014\/222\/23/);
  assert.match(review?.note??'',/L1414900/);
  assert.match(review?.note??'',/L0901964/);
  assert.match(review?.note??'',/1 historical notice for organizer OCO/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,OCO_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'695dcf3122043a272eb576da87a60cc6c0420100413744db03bba34467012458');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.OCO;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'881014503e003720c81f78a567767b749fd121d87b1af7344d40792cf722726c');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,8);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'OCO','AYUNTAMIENTO DE OCO','OCOKO UDALA','UDALA DE OCO',
    'OCO / OCO','OCO/OCO','AYUNTAMIENTO DE OCO / OCO','AYUNTAMIENTO DE OCO/OCO',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'93b7ff246c320231492481034879b719729d3f6c001a9950f708c29dccf1d4e4');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'7aac1104a6d43843c6227861aee1e6624a49ebaaac88d2a58f8439890cccc21f');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchUrl,OCOKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'4357799eab03a3bf78a709d29df550f755c899788a8f4ad5514564865552e407');
  assert.equal(review?.ivapSearchVariants?.[2]?.allTimeSearchSha256,'92e65dc13ab20334b5025b1121211921e96cd784d16116c1dfbd653ef332ff16');
  assert.equal(review?.ivapSearchVariants?.[3]?.activeSearchUrl,UDALA_DE_OCO_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchUrl,OCO_OCO_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchSha256,'6398b31b7d1ac8001707a9fca3add039879dafe24549596977201fbae1718d5d');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchUrl,OCO_OCO_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'94c9a57289a450e04c9d223c23a591253521349e27e418b6ef8f87bd62415f2b');
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchUrl,AYUNTAMIENTO_DE_OCO_OCO_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchSha256,'e6b0b83504fd7e729683c5fc2adb3807930646efa52fa39c11f53846bb97ebd1');
  assert.equal(review?.ivapSearchVariants?.[7]?.allTimeSearchSha256,'0efb9d2eb2d47294e903f85e53e0f89408b26331fbf6a533bf5c5f3fe769fc24');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2014);
  assert.equal(historical[0]?.title,'Vacante Juez de Paz y sustituto en Oco');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/vacante-juez-de-paz-y-sustituto-en-oco/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'cbe364a143bdd377e6242c4d09d88039b8ad40cd44260ea15dfb0585795bc503');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/oco_juez/es_def/data/es_r01d0pd149a2e131ad1a12ddfe6f5c0b70677d6d96');
  assert.equal(historical[0]?.dataSha256,'ee55a5fc1f2885a5bf6f61cbb46850d9f6889848927666718aab37d903b0ebea');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/222/23');
  assert.equal(historical[0]?.bulletinSha256,'02e6b4306759b6f9f5c57e4220feb088d9272b61904465669efcddc48c0fc3b3');
  assert.equal(historical[0]?.noticeCode,'L1414900');
  assert.equal(historical[0]?.publishedAt,'2014-11-12');
  assert.equal(historical[0]?.startDate,'2014-11-13');
  assert.equal(historical[0]?.endDate,'2014-11-29');
  assert.match(historical[0]?.note??'',/fifteen business days/);
  assert.match(historical[0]?.note??'',/Francisco Javier Bujanda Martínez/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,1);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'4a8547a6d64e3515ac296b0876acd09e4d4439cb844698d1495ac9db117136d1');
  assert.equal(bon?.titleSearchSha256,'04ee40043f08549d41fed18014dc95f1e30dd88d62bc4330ae740d331c58a123');
  assert.equal(bon?.municipalOrganoNotices.length,1);
  assert.equal(bon?.municipalTitleNotices.length,0);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),['L0901964']);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2009/27/55');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'440c3ad501fbbe0fd9cc2b1c18437e3777ace0bec53ca0a025f89c01bfe183b2');
  assert.match(bon?.municipalOrganoNotices[0]?.note??'',/plantilla orgánica/);
  assert.match(bon?.note??'',/L1414900/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1840000');
  assert.equal(review?.directorySha256,'8c4a34e3de4ca61a6c06c3ebb9611246f14a206cc093871469e012e31e01bbb2');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'https://www.oco.es/');
  assert.equal(review?.municipalHomepageOutcome,'connection-timeout-2026-12-28-http-and-https-timeout');
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable municipal employment listing was verified/);
  assert.match(review?.municipalEmploymentListingNote??'',/www\.oco\.es/);
  assert.equal(review?.electronicOfficeUrl,'https://oco.sedelectronica.es/info.0');
  assert.equal(review?.electronicOfficeOutcome,'sede-electronica-de-oco-page-board-disallowed-by-robots');
  assert.equal(review?.electronicOfficeSha256,'26cf641a07498fffbdf657ef8be538e2eb6f8740fbf3b109a772a731ed73f029');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://oco.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.match(review?.electronicOfficeRobotsNote??'',/notice board/);
});

test('Oco accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseOcoSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseOcoSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseOcoSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseOcoSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'OCO',
    'OCO / OCO',
    'OCO/OCO',
    'AYUNTAMIENTO DE OCO',
    'AYUNTAMIENTO DE OCO / OCO',
    'AYUNTAMIENTO DE OCO/OCO',
    'OCOKO UDALA',
    'UDALA DE OCO',
    'Ayuntamiento de Oco',
    'Oco (Navarra)',
    'Ayuntamiento de Oco (Navarra)',
    'Ocoko Udala',
    'Ayuntamiento de la Villa de Oco',
  ])
    assert.equal(parseOcoSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Agrupación de Ayuntamientos de Legaria, Oco, Etayo y Olejua',
    'Agrupación de Ayuntamientos de Legaria y Olejua',
    'Mancomunidad de la Comarca de Pamplona',
    'Ayuntamiento de Legaria',
    'Ayuntamiento de Etayo',
    'Ayuntamiento de Olejua',
    'Concejo de Oco',
    'Oco de Otro',
    'Oco / Otro',
    'Ayuntamiento de Otro',
    'Ocon',
  ])
    assert.throws(()=>parseOcoSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Oco maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseOcoSearch(cardAdmin())[0];
  const call=parseOcoDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'oco');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Oco');
  assert.equal(call.location,'Oco');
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
    ['https://oco.sedelectronica.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseOcoDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseOcoDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Agrupación de Ayuntamientos de Legaria, Oco, Etayo y Olejua',
    'Mancomunidad de la Comarca de Pamplona',
    'Concejo de Oco',
    'Ayuntamiento de Legaria',
    'Ayuntamiento de Etayo',
    'Ayuntamiento de Olejua',
    'Oco de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseOcoDetail(detailStructured(offerer),listing,now),offerer);
});

test('Oco keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseOcoSearch(cardLegacy())[0];
  const mismatched=parseOcoDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Oco'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Oco');
  assert.equal(mismatched.organization,'Ayuntamiento de Oco');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseOcoDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Oco',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseOcoDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Oco'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseOcoSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE OCO (Oco - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseOcoDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseOcoDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Oco',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeOcoCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeOcoCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Oco rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeOco(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Oco accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(OCO_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeOco(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [OCO_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...OCO_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeOco(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
