import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  GARRALDA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GARRALDA_IVAP_SEARCH,
  GARRALDAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_GARRALDA_IVAP_SEARCH,
  GARRALDA_GARRALDA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GARRALDA_GARRALDA_IVAP_SEARCH,
  GARRALDA_IVAP_SEARCHES,
  parseGarraldaSearch,
  parseGarraldaDetail,
  dedupeGarraldaCalls,
  scrapeGarralda,
} from '../scripts/scrapers/garralda';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-garralda/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/192/Anuncio-65/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/garralda_aux_adm/es_def/adjuntos/Temario_Garralda.pdf';
const municipalBasesHttp='http://www.garralda.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE GARRALDA')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Garralda - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Garralda',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Garralda Ofertante: Ayuntamiento de Garralda (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE GARRALDA')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Garralda'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Garralda IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(GARRALDA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(GARRALDA_IVAP_SEARCH,/rrhhSponsor\.EQ\.GARRALDA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GARRALDA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GARRALDA,rrhhEndDate/);
  assert.match(GARRALDAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.GARRALDAKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_GARRALDA_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20GARRALDA,rrhhEndDate/);
  assert.match(GARRALDA_GARRALDA_IVAP_SEARCH,/rrhhSponsor\.EQ\.GARRALDA%20%2F%20GARRALDA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GARRALDA_GARRALDA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GARRALDA%20%2F%20GARRALDA,rrhhEndDate/);
  assert.equal(GARRALDA_IVAP_SEARCHES.length,6);
  assert.ok(recurringSourceIds.includes('garralda'));
  const source=sources.find(item=>item.id==='garralda');
  assert.equal(source?.url,GARRALDA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Ayuntamientos Garralda-Aria/);
  assert.match(source?.coverage??'',/\bAria\b/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;note?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      officialHistoricalCalls?:{year:number;title:string;detailUrl?:string;detailSha256:string;dataUrl?:string;dataSha256:string;bulletinUrl:string;bulletinSha256:string;startDate?:string;endDate?:string;note?:string}[];
      directoryUrl?:string;directorySha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      municipalNewsUrl?:string;municipalNewsSha256?:string;
      municipalSitemapUrl?:string;municipalSitemapSha256?:string;
      municipalNoticiasSitemapUrl?:string;municipalNoticiasSitemapSha256?:string;municipalNoticiasCount?:number;
      municipalTypesApiUrl?:string;municipalTypesApiSha256?:string;
      municipalPostsApiUrl?:string;municipalPostsApiSha256?:string;municipalPostsCount?:number;
      municipalPagesApiUrl?:string;municipalPagesApiSha256?:string;municipalPagesCount?:number;
      municipalHttpsOutcome?:string;municipalEmploymentPageUrl?:string;municipalEmploymentPageSha256?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;
      electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-115');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('garralda'));
  assert.equal(entry?.officialEmploymentUrl,GARRALDA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,GARRALDA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,GARRALDA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['garralda']);
  assert.match(review?.priorReview??'',/2026-11-30T23:34:18Z/);
  assert.match(review?.priorReview??'',/verified-closed-joint-call-http-only/);
  assert.match(review?.priorReview??'',/937d5f35e65d284d79d98be422de8cc21faedd87b675bda2ae7b7eda178c7bda/);
  assert.match(review?.note??'',/six exact sponsor labels/);
  assert.match(review?.note??'',/Agrupación de Ayuntamientos Garralda-Aria/);
  assert.match(review?.note??'',/BON 2014\/207\/8/);
  assert.match(review?.note??'',/L1413862/);
  assert.match(review?.note??'',/noticia/);
  assert.match(review?.note??'',/sedeelectronica\.garralda\.es/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,GARRALDA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'6c9a2e3697f4cf4d4ec3244599e7c77e6dc3db0b3ab03b6b8ff304c51bec1fa9');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.GARRALDA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'4aff0209cf47f1c312f87de541ecb0b3532d02acde3b7a0779f91952183498d5');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,6);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'GARRALDA','AYUNTAMIENTO DE GARRALDA','GARRALDAKO UDALA',
    'UDALA DE GARRALDA','GARRALDA / GARRALDA','AYUNTAMIENTO DE GARRALDA / GARRALDA',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'52977592aa372ab4ef216a275d6cc76d0b2f0c51842c79c21876d3586a7b24a9');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'29a1805681ec1e1004170f72d242bce94b9da2f46ad907627a663a99d276b2b4');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'1967939a7d44f589113d1123f094be5bc713d78e868ac0a4342c19bd2f73d415');
  assert.equal(review?.ivapSearchVariants?.[5]?.allTimeSearchSha256,'7a2590a29b01dc5229a2c88554b0268560158667bf4ea2f82d13abfbeef42503');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2014);
  assert.equal(historical[0]?.title,'Elección de Juez de Paz titular y sustituto en Garralda.');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/eleccion-de-juez-de-paz-titular-y-sustituto-en-garralda/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'b415816a878ed9b76bd91fb2ac88b5d64d21a7c30960e4903a4d21a8403db00d');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/2014_garralada_jdepaz/es_def/data/es_r01d0pd0149368cc4fb4133572960cc16dcf2908d5');
  assert.equal(historical[0]?.dataSha256,'2761ea2c4ee0c781105aed9618747302e857cc6da0ef9ac93a2753d1abcbc7cf');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/207/8');
  assert.equal(historical[0]?.bulletinSha256,'f18183ec4924149f18511c355f55dcc8e3237435cd7e6df9629c567ba975deba');
  assert.equal(historical[0]?.startDate,'2014-10-23');
  assert.equal(historical[0]?.endDate,'2014-11-10');
  assert.match(historical[0]?.note??'',/L1413862/);
  assert.match(historical[0]?.note??'',/fifteen business days/);
  assert.equal(review?.directoryUrl,'https://www.navarra.es/es/buscador-de-entidades-locales/-/detalle/2148');
  assert.equal(review?.directorySha256,'798a4d399c653c2db766aa79e6de2339ab005177308d442c6321cdca511f3f04');
  assert.equal(review?.municipalHomepageUrl,'http://www.garralda.es/');
  assert.equal(review?.municipalHomepageSha256,'fd2931d17437ec355eee98b8b8e85039d202ddf8a70e5a507fc32685015a8307');
  assert.equal(review?.municipalRobotsUrl,'http://www.garralda.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'11dc139e447d721a17d4564f3263f17cfa01e4c3d7c7d4a2437d1e72400a0d23');
  assert.equal(review?.municipalNewsUrl,'http://www.garralda.es/noticias/');
  assert.equal(review?.municipalNewsSha256,'b825f2e228a28f1b19d5632ce167b9f55994aeafa69abc9cfe8027105c9b3587');
  assert.equal(review?.municipalSitemapUrl,'http://www.garralda.es/wp-sitemap.xml');
  assert.equal(review?.municipalSitemapSha256,'7f624d189d2c4e804260d232f9b354e3b584d58b5868151c6fb3d3313d59a0bf');
  assert.equal(review?.municipalNoticiasSitemapUrl,'http://www.garralda.es/wp-sitemap-posts-noticias-1.xml');
  assert.equal(review?.municipalNoticiasSitemapSha256,'295a4dd1fd7855dc7a3db00a0cc2092b3d88e6c294892196052b567bd086967a');
  assert.equal(review?.municipalNoticiasCount,49);
  assert.equal(review?.municipalTypesApiUrl,'http://www.garralda.es/wp-json/wp/v2/types');
  assert.equal(review?.municipalTypesApiSha256,'0c9c8cdb74a0e537cd4f4a92481796198eda16d6f3323c1f7c3f9c1b40193e85');
  assert.equal(review?.municipalPostsApiUrl,'http://www.garralda.es/wp-json/wp/v2/posts?per_page=100');
  assert.equal(review?.municipalPostsApiSha256,'2543f6c3bad170f6c509f46a9a60637804f1ad4f3c2e227d60f9962908cccd1f');
  assert.equal(review?.municipalPostsCount,1);
  assert.equal(review?.municipalPagesApiUrl,'http://www.garralda.es/wp-json/wp/v2/pages?per_page=100');
  assert.equal(review?.municipalPagesApiSha256,'3139927190e125c3b2cef6c62175620490aedeff95ce38e405bf52fa79f83184');
  assert.equal(review?.municipalPagesCount,64);
  assert.equal(review?.municipalHttpsOutcome,'connection-reset');
  assert.equal(review?.municipalEmploymentPageUrl,'http://www.garralda.es/noticias/condicionado-para-cubrir-temporalmente-y-en-regimen-administrativo-la-plaza-de-secretaria/');
  assert.equal(review?.municipalEmploymentPageSha256,'4cdd524be1765a26d6f5d2c367fa96653265701c2ed72bcc105c47da2151fa8a');
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.garralda.es/');
  assert.equal(review?.electronicOfficeOutcome,'public-sede-board-disallowed-by-robots');
  assert.equal(review?.electronicOfficeSha256,'0525ff7d40ab8a5935b872b17af3f9a34072d31ca41ccd347f3c7d25a8831745');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.garralda.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
});

test('Garralda accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseGarraldaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseGarraldaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseGarraldaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseGarraldaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'GARRALDA',
    'AYUNTAMIENTO DE GARRALDA',
    'GARRALDAKO UDALA',
    'UDALA DE GARRALDA',
    'GARRALDA / GARRALDA',
    'AYUNTAMIENTO DE GARRALDA / GARRALDA',
    'Ayuntamiento de Garralda',
    'Garralda (Navarra)',
    'Ayuntamiento de Garralda (Navarra)',
    'Garraldako Udala',
  ])
    assert.equal(parseGarraldaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Aria',
    'Garralda / Aria',
    'Garralda-Aria',
    'Agrupación de Ayuntamientos Garralda-Aria',
    'Agrupación de Ayuntamientos de Garralda y Aria',
    'Mancomunidad de Servicios de la Zona Media',
    'Concejo de Garralda',
    'Garralda del Campo',
    'Ayuntamiento de Garralda de Otro',
    'Garralda / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseGarraldaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Garralda maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseGarraldaSearch(cardAdmin())[0];
  const call=parseGarraldaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'garralda');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Garralda');
  assert.equal(call.location,'Garralda');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/192/Anuncio-65/','bases'],
    ['https://www.garralda.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseGarraldaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseGarraldaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Garralda','Agrupación de Ayuntamientos Garralda-Aria','Agrupación de Ayuntamientos de Garralda y Aria','Ayuntamiento de Aria','Ayuntamiento de Garralda de Otro','Ayuntamiento de Otro','Aria'])
    assert.throws(()=>parseGarraldaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Garralda keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseGarraldaSearch(cardLegacy())[0];
  const mismatched=parseGarraldaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Garralda'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Garralda');
  assert.equal(mismatched.organization,'Ayuntamiento de Garralda');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseGarraldaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Garralda',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseGarraldaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Garralda'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseGarraldaSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE GARRALDA (Garralda - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseGarraldaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseGarraldaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Garralda',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeGarraldaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeGarraldaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Garralda rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeGarralda(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Garralda accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(GARRALDA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeGarralda(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [GARRALDA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [AYUNTAMIENTO_DE_GARRALDA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [GARRALDAKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_GARRALDA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [GARRALDA_GARRALDA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_GARRALDA_GARRALDA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeGarralda(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
