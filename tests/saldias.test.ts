import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  SALDIAS_IVAP_SEARCH,
  SALDIAS_ACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SALDIAS_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SALDIAS_ACCENTED_IVAP_SEARCH,
  SALDIASKO_UDALA_IVAP_SEARCH,
  SALDIASKO_UDALA_ACCENTED_IVAP_SEARCH,
  UDALA_DE_SALDIAS_IVAP_SEARCH,
  UDALA_DE_SALDIAS_ACCENTED_IVAP_SEARCH,
  SALDIAS_SALDIAS_IVAP_SEARCH,
  SALDIAS_SALDIAS_ACCENTED_IVAP_SEARCH,
  SALDIAS_SALDIAS_UNSPACED_IVAP_SEARCH,
  SALDIAS_SALDIAS_UNSPACED_ACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SALDIAS_SALDIAS_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SALDIAS_SALDIAS_ACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SALDIAS_SALDIAS_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SALDIAS_SALDIAS_UNSPACED_ACCENTED_IVAP_SEARCH,
  SALDIAS_IVAP_SEARCHES,
  parseSaldiasSearch,
  parseSaldiasDetail,
  dedupeSaldiasCalls,
  scrapeSaldias,
} from '../scripts/scrapers/saldias';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-saldias/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2027/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/239/Anuncio-27/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/saldias_peon/es_def/adjuntos/Temario_Saldias.pdf';
const municipalBasesHttp='http://saldias.egoitzaelektronikoa.eus/wp-content/uploads/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE SALDIAS')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Saldias - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Saldias',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Saldias Ofertante: Ayuntamiento de Saldias (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE SALDIAS')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Saldias'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

const variantLabels=[
  'SALDIAS','SALDÍAS','AYUNTAMIENTO DE SALDIAS','AYUNTAMIENTO DE SALDÍAS',
  'SALDIASKO UDALA','SALDÍASKO UDALA','UDALA DE SALDIAS','UDALA DE SALDÍAS',
  'SALDIAS / SALDIAS','SALDÍAS / SALDÍAS','SALDIAS/SALDIAS','SALDÍAS/SALDÍAS',
  'AYUNTAMIENTO DE SALDIAS / SALDIAS','AYUNTAMIENTO DE SALDÍAS / SALDÍAS',
  'AYUNTAMIENTO DE SALDIAS/SALDIAS','AYUNTAMIENTO DE SALDÍAS/SALDÍAS',
];

test('Saldias IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(SALDIAS_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const urls=[
    SALDIAS_IVAP_SEARCH,SALDIAS_ACCENTED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_SALDIAS_IVAP_SEARCH,AYUNTAMIENTO_DE_SALDIAS_ACCENTED_IVAP_SEARCH,
    SALDIASKO_UDALA_IVAP_SEARCH,SALDIASKO_UDALA_ACCENTED_IVAP_SEARCH,
    UDALA_DE_SALDIAS_IVAP_SEARCH,UDALA_DE_SALDIAS_ACCENTED_IVAP_SEARCH,
    SALDIAS_SALDIAS_IVAP_SEARCH,SALDIAS_SALDIAS_ACCENTED_IVAP_SEARCH,
    SALDIAS_SALDIAS_UNSPACED_IVAP_SEARCH,SALDIAS_SALDIAS_UNSPACED_ACCENTED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_SALDIAS_SALDIAS_IVAP_SEARCH,AYUNTAMIENTO_DE_SALDIAS_SALDIAS_ACCENTED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_SALDIAS_SALDIAS_UNSPACED_IVAP_SEARCH,AYUNTAMIENTO_DE_SALDIAS_SALDIAS_UNSPACED_ACCENTED_IVAP_SEARCH,
  ];
  assert.equal(SALDIAS_IVAP_SEARCHES.length,16);
  assert.deepEqual([...SALDIAS_IVAP_SEARCHES],urls);
  urls.forEach(url=>{
    assert.ok(url.includes(',rrhhEndDate.GTE.TODAY'));
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('saldias'));
  const source=sources.find(item=>item.id==='saldias');
  assert.equal(source?.url,SALDIAS_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Ayuntamientos de Ezkurra, Eratsun y Saldías/);
  assert.match(source?.coverage??'',/SALDIASKO UDALA/);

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
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];municipalTitleNotices:{year?:number;url?:string;sha256?:string;noticeCode?:string;note?:string}[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
      municipalEmploymentListingNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-213');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('saldias'));
  assert.equal(entry?.officialEmploymentUrl,SALDIAS_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hamasei babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,SALDIAS_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,SALDIAS_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['saldias']);
  assert.match(review?.priorReview??'',/2026-12-02T12:00:28Z/);
  assert.match(review?.priorReview??'',/official-sede-redirect-loop-group-call-bases-unavailable/);
  assert.match(review?.note??'',/sixteen exact sponsor labels/);
  assert.match(review?.note??'',/Agrupación de Ayuntamientos de Ezkurra, Eratsun y Saldías/);
  assert.match(review?.note??'',/BON 2026\/169\/20/);
  assert.match(review?.note??'',/L2611189/);
  assert.match(review?.note??'',/connected-partial/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,SALDIAS_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'e8fdd70510b9627a4d43c2910ed6e1e1113450bc84e8f9093b6e5e3f0b77d340');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.SALDIAS;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'96f6fc73884d91706e21d2753ce8d0ca91a3eb853d08e490893645d96a8158cc');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,16);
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'90d01ec683a9260564cde25f9617f2106cad82454edb48e7846eb11dfc218ebd');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'62dd96c4327cb130ab21068ccbd8f16d79ee9fccb272731b035678e3f1fa9682');
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchUrl,SALDIASKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchSha256,'e9053cde8f5d04db03886e5659046129ed271996b348e675fd8e9da437e2eafd');
  assert.equal(review?.ivapSearchVariants?.[15]?.activeSearchUrl,AYUNTAMIENTO_DE_SALDIAS_SALDIAS_UNSPACED_ACCENTED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[15]?.activeSearchSha256,'68941b98756a0232504546540740046fa56ac6324ea6b35d178638ee6a865164');
  assert.equal(review?.ivapSearchVariants?.[15]?.allTimeSearchSha256,'6c99b0fe063d6008cf45c9ccdc9d729867ec78defd98f70b3c44708f1b1aaa0b');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  assert.deepEqual(review?.officialHistoricalCalls,[]);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,1);
  assert.equal(bon?.municipalTitleResults,1);
  assert.equal(bon?.organoSearchSha256,'11ccd3ed1f697543109ad15281e860b57ee04a28011224d71ae3d4a2c1df8716');
  assert.equal(bon?.titleSearchSha256,'6a9ac677e93c1c7663a988e8aa843ad7fdf2eeb8f79b1ed6040826b748719cdc');
  assert.equal(bon?.municipalOrganoNotices.length,1);
  assert.equal(bon?.municipalTitleNotices.length,1);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2026/169/20');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'243ea6ee1908defd4a0a06f3613d4315e6d2eec151a6656879e0de04cd122ff3');
  assert.equal(bon?.municipalOrganoNotices[0]?.noticeCode,'L2611189');
  assert.match(bon?.municipalOrganoNotices[0]?.note??'',/Grouping of Ezkurra, Eratsun and Saldías/);
  assert.equal(bon?.municipalTitleNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2020/254/26');
  assert.equal(bon?.municipalTitleNotices[0]?.noticeCode,'F2012334');
  assert.match(bon?.municipalTitleNotices[0]?.note??'',/Unrelated/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2130000');
  assert.equal(review?.directorySha256,'1ab0e1c0199f58b1ad363e370a53ad04ebb58c1e6f015ec657c284f8d2d2ae2e');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.electronicOfficeUrl,'https://saldias.egoitzaelektronikoa.eus/info.0');
  assert.equal(review?.electronicOfficeOutcome,'http-302-self-redirect-loop');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://saldias.egoitzaelektronikoa.eus/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.match(review?.electronicOfficeRobotsNote??'',/allows only|except \/, \/info and \/info\.0/);
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable Saldias municipal employment listing/);
});

test('Saldias accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseSaldiasSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseSaldiasSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseSaldiasSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseSaldiasSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'SALDIAS',
    'SALDÍAS',
    'SALDIAS / SALDIAS',
    'SALDÍAS / SALDÍAS',
    'SALDIAS/SALDIAS',
    'SALDÍAS/SALDÍAS',
    'AYUNTAMIENTO DE SALDIAS',
    'AYUNTAMIENTO DE SALDÍAS',
    'AYUNTAMIENTO DE SALDIAS / SALDIAS',
    'AYUNTAMIENTO DE SALDÍAS / SALDÍAS',
    'SALDIASKO UDALA',
    'SALDÍASKO UDALA',
    'UDALA DE SALDIAS',
    'UDALA DE SALDÍAS',
    'Ayuntamiento de Saldias',
    'Saldias (Navarra)',
    'Ayuntamiento de Saldias (Navarra)',
    'Saldiasko Udala',
    'Ayuntamiento de la Villa de Saldias',
  ])
    assert.equal(parseSaldiasSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Agrupación de Ayuntamientos de Ezkurra, Eratsun y Saldías',
    'Ayuntamiento de Ezkurra',
    'Ayuntamiento de Eratsun',
    'Mancomunidad de Servicios Generales de Malerreka',
    'Concejo de Saldias',
    'Saldias del Valle',
    'Ayuntamiento de Saldias de Otro',
    'Saldias / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseSaldiasSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Saldias maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseSaldiasSearch(cardAdmin())[0];
  const call=parseSaldiasDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'saldias');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Saldias');
  assert.equal(call.location,'Saldias');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/239/Anuncio-27/','bases'],
    ['https://saldias.egoitzaelektronikoa.eus/wp-content/uploads/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseSaldiasDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseSaldiasDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Agrupación de Ayuntamientos de Ezkurra, Eratsun y Saldías',
    'Ayuntamiento de Ezkurra',
    'Ayuntamiento de Eratsun',
    'Mancomunidad de Servicios Generales de Malerreka',
    'Concejo de Saldias',
    'Ayuntamiento de Saldias de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseSaldiasDetail(detailStructured(offerer),listing,now),offerer);
});

test('Saldias keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseSaldiasSearch(cardLegacy())[0];
  const mismatched=parseSaldiasDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Saldias'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Saldias');
  assert.equal(mismatched.organization,'Ayuntamiento de Saldias');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseSaldiasDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Saldias',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseSaldiasDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Saldias'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseSaldiasSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE SALDIAS (Saldias - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseSaldiasDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseSaldiasDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Saldias',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeSaldiasCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeSaldiasCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Saldias rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeSaldias(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Saldias accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(SALDIAS_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeSaldias(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [SALDIAS_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...SALDIAS_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeSaldias(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
