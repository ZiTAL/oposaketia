import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  GALLUES_IVAP_SEARCH,
  GALLUES_UNACCENTED_IVAP_SEARCH,
  GALOZE_IVAP_SEARCH,
  GALLUES_GALOZE_IVAP_SEARCH,
  GALLUES_GALOZE_UNSPACED_IVAP_SEARCH,
  GALLUES_UNACCENTED_GALOZE_IVAP_SEARCH,
  GALLUES_UNACCENTED_GALOZE_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GALLUES_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GALLUES_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GALOZE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GALLUES_GALOZE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GALLUES_GALOZE_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GALLUES_UNACCENTED_GALOZE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GALLUES_UNACCENTED_GALOZE_UNSPACED_IVAP_SEARCH,
  GALLUESKO_UDALA_IVAP_SEARCH,
  GALOZEKO_UDALA_IVAP_SEARCH,
  UDALA_DE_GALLUES_IVAP_SEARCH,
  UDALA_DE_GALLUES_UNACCENTED_IVAP_SEARCH,
  UDALA_DE_GALOZE_IVAP_SEARCH,
  GALLUES_IVAP_SEARCHES,
  parseGalluesSearch,
  parseGalluesDetail,
  dedupeGalluesCalls,
  scrapeGallues,
} from '../scripts/scrapers/gallues';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/emplado-servicios-multiples-gallues/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2014/119/Anuncio-28/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/gallues_aux_adm/es_def/adjuntos/Temario_Gallues.pdf';
const municipalBasesHttp='http://www.valledesalazar.com/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE GALLUÉS')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Gallués - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Gallués',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Gallués Ofertante: Ayuntamiento de Gallués (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE GALLUÉS')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Gallués'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Gallués / Galoze IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(GALLUES_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(GALLUES_IVAP_SEARCH,/rrhhSponsor\.EQ\.GALLU%C3%89S,rrhhEndDate/);
  assert.match(GALLUES_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.GALLUES,rrhhEndDate/);
  assert.match(GALOZE_IVAP_SEARCH,/rrhhSponsor\.EQ\.GALOZE,rrhhEndDate/);
  assert.match(GALLUES_GALOZE_IVAP_SEARCH,/rrhhSponsor\.EQ\.GALLU%C3%89S%20%2F%20GALOZE,rrhhEndDate/);
  assert.match(GALLUES_GALOZE_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.GALLU%C3%89S%2FGALOZE,rrhhEndDate/);
  assert.match(GALLUES_UNACCENTED_GALOZE_IVAP_SEARCH,/rrhhSponsor\.EQ\.GALLUES%20%2F%20GALOZE,rrhhEndDate/);
  assert.match(GALLUES_UNACCENTED_GALOZE_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.GALLUES%2FGALOZE,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GALLUES_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GALLU%C3%89S,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GALLUES_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GALLUES,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GALOZE_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GALOZE,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GALLUES_GALOZE_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GALLU%C3%89S%20%2F%20GALOZE,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GALLUES_GALOZE_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GALLU%C3%89S%2FGALOZE,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GALLUES_UNACCENTED_GALOZE_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GALLUES%20%2F%20GALOZE,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GALLUES_UNACCENTED_GALOZE_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GALLUES%2FGALOZE,rrhhEndDate/);
  assert.match(GALLUESKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.GALLUESKO%20UDALA,rrhhEndDate/);
  assert.match(GALOZEKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.GALOZEKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_GALLUES_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20GALLU%C3%89S,rrhhEndDate/);
  assert.match(UDALA_DE_GALLUES_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20GALLUES,rrhhEndDate/);
  assert.match(UDALA_DE_GALOZE_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20GALOZE,rrhhEndDate/);
  assert.equal(GALLUES_IVAP_SEARCHES.length,19);
  assert.ok(recurringSourceIds.includes('gallues'));
  const source=sources.find(item=>item.id==='gallues');
  assert.equal(source?.url,GALLUES_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Junta General del Valle de Salazar/);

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
      municipalHomepageSha256?:string;municipalGalluesPageSha256?:string;municipalRobotsSha256?:string;municipalSitemapSha256?:string;
      municipalConvocatoriasSha256?:string;municipalEstabilizacionSha256?:string;electronicSeatOutcome?:string;guessedCouncilSeatOutcome?:string;note?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-111');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('gallues'));
  assert.equal(entry?.officialEmploymentUrl,GALLUES_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,GALLUES_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,GALLUES_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['gallues']);
  assert.match(review?.priorReview??'',/2026-11-30T22:39:10Z/);
  assert.match(review?.priorReview??'',/no-municipal-call-verified/);
  assert.match(review?.priorReview??'',/https:\/\/www\.valledesalazar\.com\/los-pueblos\/gallues\//);
  assert.match(review?.note??'',/19 exact sponsor labels/);
  assert.match(review?.note??'',/Junta General del Valle de Salazar/);
  assert.match(review?.note??'',/BON 2014\/119\/28/);
  assert.match(review?.note??'',/BON 2017\/98\/49/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,GALLUES_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'288080d5ac23b44f5f31251bd80f6aab8c10857ccc63c9ddf80c1bd399796633');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.GALLU%C3%89S;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'bb29930cf02847d7b4afa9197f4718f49704eda59a0ccf213b76a2d89f6be07e');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,19);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'GALLUÉS','GALLUES','GALOZE','GALLUÉS / GALOZE','GALLUÉS/GALOZE','GALLUES / GALOZE','GALLUES/GALOZE',
    'AYUNTAMIENTO DE GALLUÉS','AYUNTAMIENTO DE GALLUES','AYUNTAMIENTO DE GALOZE',
    'AYUNTAMIENTO DE GALLUÉS / GALOZE','AYUNTAMIENTO DE GALLUÉS/GALOZE',
    'AYUNTAMIENTO DE GALLUES / GALOZE','AYUNTAMIENTO DE GALLUES/GALOZE',
    'GALLUESKO UDALA','GALOZEKO UDALA','UDALA DE GALLUÉS','UDALA DE GALLUES','UDALA DE GALOZE',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'c92b501b7e532276fd5778c3188999f427682cbba15a967589f7c2324d96616c');
  assert.equal(review?.ivapSearchVariants?.[18]?.activeSearchSha256,'06c46d179503a863af4464660893e6a27c39c455d85a870662c58b3eb69c235d');
  assert.equal(review?.ivapSearchVariants?.[18]?.allTimeSearchSha256,'58e698f68d73e9319b32f6777d7379bf893de7f69db39cbc59b61afb7e815e30');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,2);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,2);
  assert.equal(historical[0]?.year,2014);
  assert.equal(historical[0]?.title,'Convocatoria elección Juez Paz titular y sustituto en Gallués.');
  assert.equal(historical[0]?.detailSha256,'ddfa15e68f4bd7d6a6ecef64a3253d2f434cb1fb1de6ae9df0d0ebfa15e8c64f');
  assert.equal(historical[0]?.dataSha256,'bd7baf8279beffe3b362f43cdc65f75a03462f5bd2732fdfbb31236c2234c7c7');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/119/28');
  assert.equal(historical[0]?.bulletinSha256,'f15b3a6f74e0b0220db6c654b3991aa7a8bd73653e927c9fe703a9a8158fd4f6');
  assert.equal(historical[0]?.startDate,'2014-06-20');
  assert.equal(historical[0]?.endDate,'2014-07-07');
  assert.match(historical[0]?.note??'',/L1408534/);
  assert.equal(historical[1]?.year,2017);
  assert.equal(historical[1]?.title,'Vacante de Juez de Paz sustituto en Gallués');
  assert.equal(historical[1]?.detailSha256,'2917180c861a3db72a2b48bc770ee5ff9a1b69fd95b496301f99e50e0ecd8542');
  assert.equal(historical[1]?.dataSha256,'69d92191b94470200aad13501746a4348100ed16720af25285c9aded040c51cd');
  assert.equal(historical[1]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2017/98/49');
  assert.equal(historical[1]?.bulletinSha256,'ede89a8ead2be3a12578cdefba9acf8993dde63cd0b9ccdebcd85e9a0f7f6733');
  assert.equal(historical[1]?.startDate,'2017-05-24');
  assert.equal(historical[1]?.endDate,'2017-06-09');
  assert.match(historical[1]?.note??'',/L1705595/);
  assert.equal(review?.municipalHomepageSha256,'aae3c465de29b3427b4b66ba813df6291a9d73713a5d783d9eca11ca363b5e07');
  assert.equal(review?.municipalGalluesPageSha256,'079038a6bc50375116a5c0f6b47762b8a80adc693a8697e6c0ffe99e0106c58b');
  assert.equal(review?.municipalRobotsSha256,'82c74340177bfb4cfb537c40e95e50f57f2d1554caeb69d9de85258fe4e002c8');
  assert.equal(review?.municipalSitemapSha256,'9cae4b5c65336c6c4cf48ec616af979a71b4c7b23a3d332285a84bf4a135cf15');
  assert.equal(review?.municipalConvocatoriasSha256,'b9d4ee1f4c8b8915aba0f40f2fd753e39e3d8197bd76ec02bb26d70ac9ed4247');
  assert.equal(review?.municipalEstabilizacionSha256,'873da0c399d44bf36d6f05e62d7f3711270b279089a359c09ada605043fde2e2');
  assert.equal(review?.electronicSeatOutcome,'cloudflare-403');
  assert.equal(review?.guessedCouncilSeatOutcome,'generic-indeterminate-not-authenticated');
});

test('Gallués accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseGalluesSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseGalluesSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseGalluesSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseGalluesSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'GALLUÉS',
    'GALLUES',
    'GALOZE',
    'GALLUÉS / GALOZE',
    'GALLUÉS/GALOZE',
    'GALLUES / GALOZE',
    'GALLUES/GALOZE',
    'AYUNTAMIENTO DE GALLUÉS',
    'AYUNTAMIENTO DE GALLUES',
    'AYUNTAMIENTO DE GALOZE',
    'AYUNTAMIENTO DE GALLUÉS / GALOZE',
    'AYUNTAMIENTO DE GALLUÉS/GALOZE',
    'AYUNTAMIENTO DE GALLUES / GALOZE',
    'AYUNTAMIENTO DE GALLUES/GALOZE',
    'GALLUESKO UDALA',
    'GALOZEKO UDALA',
    'UDALA DE GALLUÉS',
    'UDALA DE GALLUES',
    'UDALA DE GALOZE',
    'Ayuntamiento de Gallués',
    'Ayuntamiento de Galoze',
    'Ayuntamiento Villa de Gallués',
    'Ayuntamiento de la Villa de Gallués',
    'Gallués (Navarra)',
    'Galoze (Navarra)',
    'Ayuntamiento de Gallués (Navarra)',
    'Galluesko Udala',
    'Galozeko Udala',
  ])
    assert.equal(parseGalluesSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Güesa',
    'Esparza de Salazar',
    'Sarriés',
    'Ezcároz',
    'Jaurrieta',
    'Oronz',
    'Mancomunidad de Servicios de la Comarca de Sangüesa',
    'Mancomunidad de Servicios Sociales de Base zona Gallués',
    'Junta General del Valle de Salazar',
    'Agrupación de Ayuntamientos de Ezcároz, Jaurrieta y Oronz',
    'Concejo de Gallués',
    'Gallués del Campo',
    'Ayuntamiento de Gallués de Otro',
    'Gallués / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseGalluesSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Gallués maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseGalluesSearch(cardAdmin())[0];
  const call=parseGalluesDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'gallues');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Gallués / Galoze');
  assert.equal(call.location,'Gallués / Galoze');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2014/119/Anuncio-28/','bases'],
    ['https://www.valledesalazar.com/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseGalluesDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseGalluesDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Gallués','Mancomunidad de Servicios de la Comarca de Sangüesa','Junta General del Valle de Salazar','Ayuntamiento de Gallués de Otro','Ayuntamiento de Otro'])
    assert.throws(()=>parseGalluesDetail(detailStructured(offerer),listing,now),offerer);
});

test('Gallués keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseGalluesSearch(cardLegacy())[0];
  const mismatched=parseGalluesDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Gallués'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Gallués');
  assert.equal(mismatched.organization,'Ayuntamiento de Gallués / Galoze');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseGalluesDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Gallués',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseGalluesDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Gallués'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseGalluesSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE GALLUÉS (Gallués - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseGalluesDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseGalluesDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Gallués',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeGalluesCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeGalluesCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Gallués rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeGallues(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Gallués accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(GALLUES_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeGallues(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [GALLUES_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...GALLUES_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeGallues(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
