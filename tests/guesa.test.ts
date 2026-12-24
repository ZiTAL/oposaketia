import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  GUESA_IVAP_SEARCH,
  GUESA_UNACCENTED_IVAP_SEARCH,
  GORZA_IVAP_SEARCH,
  GUESA_GORZA_IVAP_SEARCH,
  GUESA_GORZA_UNSPACED_IVAP_SEARCH,
  GUESA_UNACCENTED_GORZA_IVAP_SEARCH,
  GUESA_UNACCENTED_GORZA_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GUESA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GUESA_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GORZA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GUESA_GORZA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GUESA_GORZA_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GUESA_UNACCENTED_GORZA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GUESA_UNACCENTED_GORZA_UNSPACED_IVAP_SEARCH,
  GUESAKO_UDALA_IVAP_SEARCH,
  GORZAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_GUESA_IVAP_SEARCH,
  UDALA_DE_GUESA_UNACCENTED_IVAP_SEARCH,
  UDALA_DE_GORZA_IVAP_SEARCH,
  GUESA_IVAP_SEARCHES,
  parseGuesaSearch,
  parseGuesaDetail,
  dedupeGuesaCalls,
  scrapeGuesa,
} from '../scripts/scrapers/guesa';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/emplado-servicios-multiples-guesa/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/198/Anuncio-27/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/guesa_aux_adm/es_def/adjuntos/Temario_Guesa.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE GÜESA')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Güesa - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Güesa',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Güesa Ofertante: Ayuntamiento de Güesa (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE GÜESA')=>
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
  `<a href="${basesHttp}">Bases</a><a href="https://guesa.sedelectronica.es/media/2027/01/bases.pdf#page=2">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Güesa'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Güesa / Gorza IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(GUESA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(GUESA_IVAP_SEARCH,/rrhhSponsor\.EQ\.G%C3%9CESA,rrhhEndDate/);
  assert.match(GUESA_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.GUESA,rrhhEndDate/);
  assert.match(GORZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.GORZA,rrhhEndDate/);
  assert.match(GUESA_GORZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.G%C3%9CESA%20%2F%20GORZA,rrhhEndDate/);
  assert.match(GUESA_GORZA_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.G%C3%9CESA%2FGORZA,rrhhEndDate/);
  assert.match(GUESA_UNACCENTED_GORZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.GUESA%20%2F%20GORZA,rrhhEndDate/);
  assert.match(GUESA_UNACCENTED_GORZA_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.GUESA%2FGORZA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GUESA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20G%C3%9CESA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GUESA_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GUESA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GORZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GORZA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GUESA_GORZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20G%C3%9CESA%20%2F%20GORZA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GUESA_GORZA_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20G%C3%9CESA%2FGORZA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GUESA_UNACCENTED_GORZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GUESA%20%2F%20GORZA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GUESA_UNACCENTED_GORZA_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GUESA%2FGORZA,rrhhEndDate/);
  assert.match(GUESAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.G%C3%9CESAKO%20UDALA,rrhhEndDate/);
  assert.match(GORZAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.GORZAKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_GUESA_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20G%C3%9CESA,rrhhEndDate/);
  assert.match(UDALA_DE_GUESA_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20GUESA,rrhhEndDate/);
  assert.match(UDALA_DE_GORZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20GORZA,rrhhEndDate/);
  assert.equal(GUESA_IVAP_SEARCHES.length,19);
  assert.ok(recurringSourceIds.includes('guesa'));
  const source=sources.find(item=>item.id==='guesa');
  assert.equal(source?.url,GUESA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Junta General del Valle de Salazar/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios de la Comarca de Sangüesa/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      officialHistoricalCalls?:{year:number;title:string;detailUrl?:string;detailSha256:string;dataUrl?:string;dataSha256:string;bulletinUrl:string;bulletinSha256:string;startDate?:string;endDate?:string;note?:string}[];
      directoryUrl?:string;directorySha256?:string;electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;
      electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;note?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-119');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('guesa'));
  assert.equal(entry?.officialEmploymentUrl,GUESA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,GUESA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,GUESA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['guesa']);
  assert.match(review?.priorReview??'',/2026-12-01T02:02:08Z/);
  assert.match(review?.priorReview??'',/official-selection-document-unavailable/);
  assert.match(review?.priorReview??'',/47631bce585e1026da6f8268ef1349748fedfec6f13ad2476426e61a63db5f58/);
  assert.match(review?.priorReview??'',/71\.pdf/);
  assert.match(review?.priorReview??'',/d97aad9cf0d17e362084a4c8d98efcc8da81ce323e30ca7ab7561e0a3e2c926f/);
  assert.match(review?.priorReview??'',/d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a/);
  assert.match(review?.note??'',/19 exact sponsor labels/);
  assert.match(review?.note??'',/Junta General del Valle de Salazar/);
  assert.match(review?.note??'',/Mancomunidad de Servicios de la Comarca de Sangüesa/);
  assert.match(review?.note??'',/BON 2013\/198\/27/);
  assert.match(review?.note??'',/L1313812/);
  assert.match(review?.note??'',/Celestino Larrambe Pascualena/);
  assert.match(review?.note??'',/1190000/);
  assert.match(review?.note??'',/404/);
  assert.match(review?.note??'',/Sede Electrónica Indeterminada/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,GUESA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'bcea786c10dd93cc8f52a5f35f461ef01809c4049b602070ee5e3f8fb0381073');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.G%C3%9CESA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'a239844f4b1b1c8e45c2b0402bfc59d104f64c49e0e25df36a5039b1dc435bae');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,19);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'GÜESA','GUESA','GORZA','GÜESA / GORZA','GÜESA/GORZA','GUESA / GORZA','GUESA/GORZA',
    'AYUNTAMIENTO DE GÜESA','AYUNTAMIENTO DE GUESA','AYUNTAMIENTO DE GORZA',
    'AYUNTAMIENTO DE GÜESA / GORZA','AYUNTAMIENTO DE GÜESA/GORZA',
    'AYUNTAMIENTO DE GUESA / GORZA','AYUNTAMIENTO DE GUESA/GORZA',
    'GÜESAKO UDALA','GORZAKO UDALA','UDALA DE GÜESA','UDALA DE GUESA','UDALA DE GORZA',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[0]?.activeSearchUrl,GUESA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[0]?.allTimeSearchUrl,review?.ivapAllTimeSearchUrl);
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'20820698b4b8cf47bfbc4645a188618096f29c72613e9a9f3a1457da28b58e8c');
  assert.equal(review?.ivapSearchVariants?.[2]?.allTimeSearchSha256,'6c54218c08fed6ae8ef65b1c3f89c0db256e5c9245862dbecd23f42d96df1e39');
  assert.equal(review?.ivapSearchVariants?.[18]?.activeSearchSha256,'383dc5fea374b3a8d47ed97e39e38ed330f0e407b5979df0ee2b2f34366ed30a');
  assert.equal(review?.ivapSearchVariants?.[18]?.allTimeSearchSha256,'7c26f770e5b92dedbadacddef02f76e2f1688f06e67f7365989a18113313f129');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2013);
  assert.equal(historical[0]?.title,'Vacante de Juez de Paz titular y sustituto');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/vacante-de-juez-de-paz-titular-y-sustituto/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'4ebc79e51d44db75f8036ba034822a6d0b1facbf200bb4b29ddd5747ec8792be');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/2013_guesa_juez/es_def/data/es_r01dpd0141bb9ffe431a84093a4817e950cf8c48b');
  assert.equal(historical[0]?.dataSha256,'54abe12e29c931b9aa81db4c37ccc26bf15d15c6216836d7100da0cd49ea34a4');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2013/198/27');
  assert.equal(historical[0]?.bulletinSha256,'3e83c75ecd424b396056e4f7844839a19b8831b20aae2210815e472d06068281');
  assert.equal(historical[0]?.startDate,'2013-10-14');
  assert.equal(historical[0]?.endDate,'2013-10-31');
  assert.match(historical[0]?.note??'',/L1313812/);
  assert.match(historical[0]?.note??'',/Celestino Larrambe Pascualena/);
  assert.equal(review?.directoryUrl,'https://www.navarra.es/es/buscador-de-entidades-locales/-/detalle/2166');
  assert.equal(review?.directorySha256,'14abb10568d6e03ca573560d24ec9d270d0882e83dd77aea931019fa216af7f6');
  assert.equal(review?.electronicOfficeUrl,'https://guesa.sedelectronica.es/');
  assert.equal(review?.electronicOfficeOutcome,'generic-indeterminate-not-authenticated');
  assert.equal(review?.electronicOfficeSha256,'d97aad9cf0d17e362084a4c8d98efcc8da81ce323e30ca7ab7561e0a3e2c926f');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://guesa.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
});

test('Güesa accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseGuesaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseGuesaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseGuesaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseGuesaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'GÜESA',
    'GUESA',
    'GORZA',
    'GÜESA / GORZA',
    'GÜESA/GORZA',
    'GUESA / GORZA',
    'GUESA/GORZA',
    'AYUNTAMIENTO DE GÜESA',
    'AYUNTAMIENTO DE GUESA',
    'AYUNTAMIENTO DE GORZA',
    'AYUNTAMIENTO DE GÜESA / GORZA',
    'AYUNTAMIENTO DE GÜESA/GORZA',
    'AYUNTAMIENTO DE GUESA / GORZA',
    'AYUNTAMIENTO DE GUESA/GORZA',
    'GUESAKO UDALA',
    'GORZAKO UDALA',
    'UDALA DE GÜESA',
    'UDALA DE GUESA',
    'UDALA DE GORZA',
    'Ayuntamiento de Güesa',
    'Ayuntamiento de Gorza',
    'Ayuntamiento Villa de Güesa',
    'Ayuntamiento de la Villa de Güesa',
    'Güesa (Navarra)',
    'Gorza (Navarra)',
    'Ayuntamiento de Güesa (Navarra)',
    'Guesako Udala',
    'Gorzako Udala',
  ])
    assert.equal(parseGuesaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Esparza de Salazar',
    'Sarriés',
    'Ezcároz',
    'Jaurrieta',
    'Oronz',
    'Mancomunidad de Servicios de la Comarca de Sangüesa',
    'Mancomunidad de Servicios Sociales de Base zona Güesa',
    'Junta General del Valle de Salazar',
    'Agrupación de Ayuntamientos de Ezcároz, Jaurrieta y Oronz',
    'Concejo de Güesa',
    'Güesa del Campo',
    'Ayuntamiento de Güesa de Otro',
    'Güesa / Otro',
    'Ayuntamiento de Otro',
    'Sangüesa',
    'Guesálaz',
    'Ayuntamiento de Sangüesa',
    'Gallués',
  ])
    assert.throws(()=>parseGuesaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Güesa maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseGuesaSearch(cardAdmin())[0];
  const call=parseGuesaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'guesa');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Güesa / Gorza');
  assert.equal(call.location,'Güesa / Gorza');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/198/Anuncio-27/','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url.includes('sedelectronica')||doc.url===callUrl),false);
  assert.equal(parseGuesaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseGuesaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Güesa','Mancomunidad de Servicios de la Comarca de Sangüesa','Junta General del Valle de Salazar','Ayuntamiento de Güesa de Otro','Ayuntamiento de Otro'])
    assert.throws(()=>parseGuesaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Güesa keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseGuesaSearch(cardLegacy())[0];
  const mismatched=parseGuesaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Güesa'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Güesa');
  assert.equal(mismatched.organization,'Ayuntamiento de Güesa / Gorza');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseGuesaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Güesa',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseGuesaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Güesa'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseGuesaSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE GÜESA (Güesa - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseGuesaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseGuesaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Güesa',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeGuesaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeGuesaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Güesa rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeGuesa(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Güesa accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(GUESA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeGuesa(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [GUESA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...GUESA_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeGuesa(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
