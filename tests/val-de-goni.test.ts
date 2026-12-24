import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  VAL_DE_GONI_IVAP_SEARCH,
  GONI_IVAP_SEARCH,
  GONERRI_IVAP_SEARCH,
  VALLE_DE_GONI_IVAP_SEARCH,
  VAL_DE_GONI_GONERRI_IVAP_SEARCH,
  VAL_DE_GONI_GONERRI_UNSPACED_IVAP_SEARCH,
  GONI_GONERRI_IVAP_SEARCH,
  GONI_GONERRI_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GONI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GONERRI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VAL_DE_GONI_IVAP_SEARCH,
  AYUNTAMIENTO_DEL_VALLE_DE_GONI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VAL_DE_GONI_GONERRI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VAL_DE_GONI_GONERRI_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GONI_GONERRI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GONI_GONERRI_UNSPACED_IVAP_SEARCH,
  GONIKO_UDALA_IVAP_SEARCH,
  GONERRIKO_UDALA_IVAP_SEARCH,
  UDALA_DE_GONI_IVAP_SEARCH,
  UDALA_DE_GONERRI_IVAP_SEARCH,
  VAL_DE_GONI_IVAP_SEARCHES,
  parseValDeGoniSearch,
  parseValDeGoniDetail,
  dedupeValDeGoniCalls,
  scrapeValDeGoni,
} from '../scripts/scrapers/val-de-goni';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/empleado-servicios-multiples-val-de-goni/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/192/Anuncio-65/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/valdegoni_aux_adm/es_def/adjuntos/Temario_ValdeGoni.pdf';
const municipalBasesHttp='http://sedeelectronica.valledegoni.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE VAL DE GOÑI / GOÑERRI')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Goñi - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Val de Goñi',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Val de Goñi Ofertante: Ayuntamiento de Val de Goñi (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE VAL DE GOÑI / GOÑERRI')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Val de Goñi'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Val de Goñi / Goñerri IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(VAL_DE_GONI_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(VAL_DE_GONI_IVAP_SEARCH,/rrhhSponsor\.EQ\.VAL%20DE%20GO%C3%91I,rrhhEndDate/);
  assert.match(GONI_IVAP_SEARCH,/rrhhSponsor\.EQ\.GO%C3%91I,rrhhEndDate/);
  assert.match(GONERRI_IVAP_SEARCH,/rrhhSponsor\.EQ\.GO%C3%91ERRI,rrhhEndDate/);
  assert.match(VALLE_DE_GONI_IVAP_SEARCH,/rrhhSponsor\.EQ\.VALLE%20DE%20GO%C3%91I,rrhhEndDate/);
  assert.match(VAL_DE_GONI_GONERRI_IVAP_SEARCH,/rrhhSponsor\.EQ\.VAL%20DE%20GO%C3%91I%20%2F%20GO%C3%91ERRI,rrhhEndDate/);
  assert.match(VAL_DE_GONI_GONERRI_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.VAL%20DE%20GO%C3%91I%2FGO%C3%91ERRI,rrhhEndDate/);
  assert.match(GONI_GONERRI_IVAP_SEARCH,/rrhhSponsor\.EQ\.GO%C3%91I%20%2F%20GO%C3%91ERRI,rrhhEndDate/);
  assert.match(GONI_GONERRI_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.GO%C3%91I%2FGO%C3%91ERRI,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GONI_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GO%C3%91I,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GONERRI_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GO%C3%91ERRI,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_VAL_DE_GONI_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20VAL%20DE%20GO%C3%91I,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DEL_VALLE_DE_GONI_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DEL%20VALLE%20DE%20GO%C3%91I,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_VAL_DE_GONI_GONERRI_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20VAL%20DE%20GO%C3%91I%20%2F%20GO%C3%91ERRI,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_VAL_DE_GONI_GONERRI_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20VAL%20DE%20GO%C3%91I%2FGO%C3%91ERRI,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GONI_GONERRI_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GO%C3%91I%20%2F%20GO%C3%91ERRI,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GONI_GONERRI_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GO%C3%91I%2FGO%C3%91ERRI,rrhhEndDate/);
  assert.match(GONIKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.GO%C3%91IKO%20UDALA,rrhhEndDate/);
  assert.match(GONERRIKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.GO%C3%91ERRIKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_GONI_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20GO%C3%91I,rrhhEndDate/);
  assert.match(UDALA_DE_GONERRI_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20GO%C3%91ERRI,rrhhEndDate/);
  assert.equal(VAL_DE_GONI_IVAP_SEARCHES.length,20);
  assert.ok(recurringSourceIds.includes('val-de-goni'));
  const source=sources.find(item=>item.id==='val-de-goni');
  assert.equal(source?.url,VAL_DE_GONI_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Concejo de Goñi/);
  assert.match(source?.coverage??'',/Mancomunidad de la Comarca de Pamplona/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;note?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      directoryUrl?:string;directorySha256?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;
      electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;
      candidateMunicipalDomain?:string;candidateSitemapUrl?:string;candidateSitemapSha256?:string;candidateSitemapUrlCount?:number;
      candidateRobotsUrl?:string;candidateRobotsSha256?:string;candidateHomepageOutcome?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-118');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('val-de-goni'));
  assert.equal(entry?.officialEmploymentUrl,VAL_DE_GONI_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,VAL_DE_GONI_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,VAL_DE_GONI_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['val-de-goni']);
  assert.match(review?.priorReview??'',/2026-12-01T01:06:13Z/);
  assert.match(review?.priorReview??'',/official-notice-board-disallowed/);
  assert.match(review?.priorReview??'',/f5166ade1b829edc7c8006755d42436ca68417e16c57ae46388fbabc8987270e/);
  assert.match(review?.priorReview??'',/d683a856179cd03f095c8300ed83ab0059715445ccddd575fe95183ba475a990/);
  assert.match(review?.note??'',/20 exact sponsor labels/);
  assert.match(review?.note??'',/Concejo de Goñi/);
  assert.match(review?.note??'',/Aizpún/);
  assert.match(review?.note??'',/Mancomunidad de la Comarca de Pamplona/);
  assert.match(review?.note??'',/BON/);
  assert.match(review?.note??'',/sedeelectronica\.valledegoni\.es/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,VAL_DE_GONI_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'4bf6b2d9d915bf6238eb0527a6e34a9567dc7137715cee883a536c0196ce0643');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.VAL%20DE%20GO%C3%91I;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'28b2b03d86501d44454e793bc32138e9e04aab3dee04070a3ca842ad566e8b0b');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,20);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'VAL DE GOÑI','GOÑI','GOÑERRI','VALLE DE GOÑI',
    'VAL DE GOÑI / GOÑERRI','VAL DE GOÑI/GOÑERRI','GOÑI / GOÑERRI','GOÑI/GOÑERRI',
    'AYUNTAMIENTO DE GOÑI','AYUNTAMIENTO DE GOÑERRI','AYUNTAMIENTO DE VAL DE GOÑI',
    'AYUNTAMIENTO DEL VALLE DE GOÑI','AYUNTAMIENTO DE VAL DE GOÑI / GOÑERRI',
    'AYUNTAMIENTO DE VAL DE GOÑI/GOÑERRI','AYUNTAMIENTO DE GOÑI / GOÑERRI',
    'AYUNTAMIENTO DE GOÑI/GOÑERRI','GOÑIKO UDALA','GOÑERRIKO UDALA',
    'UDALA DE GOÑI','UDALA DE GOÑERRI',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[0]?.activeSearchSha256,'4bf6b2d9d915bf6238eb0527a6e34a9567dc7137715cee883a536c0196ce0643');
  assert.equal(review?.ivapSearchVariants?.[0]?.allTimeSearchSha256,'28b2b03d86501d44454e793bc32138e9e04aab3dee04070a3ca842ad566e8b0b');
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchSha256,'49a101066a8ad99daff5dcfe31fe3dbe5ce2b77eae5ea103d497899ea0e5c860');
  assert.equal(review?.ivapSearchVariants?.[4]?.allTimeSearchSha256,'54ea5c3f9bf3b2d58a176f1a8dfbf0bfd7911fd75e3d636e79a9ab8872bc99b5');
  assert.equal(review?.ivapSearchVariants?.[14]?.activeSearchSha256,'d2dedc559804f3a4b323b8e66049ede38883e9eb5e27899d21a50265abe91890');
  assert.equal(review?.ivapSearchVariants?.[17]?.activeSearchSha256,'a6bcce6707f39a7608764dea243b099380613929e541e786c88c7cc0fadd87d4');
  assert.equal(review?.ivapSearchVariants?.[19]?.allTimeSearchSha256,'e3d200fca7468903ccb62451678e1cde8c63ca1bc372680ea32c6ae512458140');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  assert.equal(review?.directoryUrl,'https://www.navarra.es/es/buscador-de-entidades-locales/-/detalle/2160');
  assert.equal(review?.directorySha256,'bbf19e500c8b706c69271a11593dd5af7e9d2cb42c9ed14af0ab6a26842bd238');
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.valledegoni.es/');
  assert.equal(review?.electronicOfficeOutcome,'public-sede-board-disallowed-by-robots');
  assert.equal(review?.electronicOfficeSha256,'e253d0e0b3cdff0b018f61d86e0038198fb3a3ca9adcbf06944ae3cdc5bf065d');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.valledegoni.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.equal(review?.candidateMunicipalDomain,'xn--valdegoi-j3a.es');
  assert.equal(review?.candidateSitemapUrl,'https://xn--valdegoi-j3a.es/sitemap.xml');
  assert.equal(review?.candidateSitemapSha256,'d683a856179cd03f095c8300ed83ab0059715445ccddd575fe95183ba475a990');
  assert.equal(review?.candidateSitemapUrlCount,14);
  assert.equal(review?.candidateRobotsUrl,'https://xn--valdegoi-j3a.es/robots.txt');
  assert.equal(review?.candidateRobotsSha256,'8c3aa51827779bd7d3da35dea2edb3e99df6a9737c2100c228cd67d97c41b9e8');
  assert.equal(review?.candidateHomepageOutcome,'proxy-403-categorization-block');
});

test('Val de Goñi / Goñerri accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseValDeGoniSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseValDeGoniSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseValDeGoniSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseValDeGoniSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'VAL DE GOÑI',
    'GOÑI',
    'GOÑERRI',
    'VALLE DE GOÑI',
    'VAL DE GOÑI / GOÑERRI',
    'VAL DE GOÑI/GOÑERRI',
    'GOÑI / GOÑERRI',
    'GOÑI/GOÑERRI',
    'AYUNTAMIENTO DE GOÑI',
    'AYUNTAMIENTO DE GOÑERRI',
    'AYUNTAMIENTO DE VAL DE GOÑI',
    'AYUNTAMIENTO DEL VALLE DE GOÑI',
    'AYUNTAMIENTO DE VAL DE GOÑI / GOÑERRI',
    'AYUNTAMIENTO DE VAL DE GOÑI/GOÑERRI',
    'AYUNTAMIENTO DE GOÑI / GOÑERRI',
    'AYUNTAMIENTO DE GOÑI/GOÑERRI',
    'GOÑIKO UDALA',
    'GOÑERRIKO UDALA',
    'UDALA DE GOÑI',
    'UDALA DE GOÑERRI',
    'Ayuntamiento de Val de Goñi',
    'Ayuntamiento de Goñerri',
    'Ayuntamiento del Valle de Goñi',
    'Val de Goñi (Navarra)',
    'Goñerri (Navarra)',
    'Ayuntamiento de Val de Goñi (Navarra)',
    'Goñerriko Udala',
  ])
    assert.equal(parseValDeGoniSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Concejo de Goñi',
    'Concejo de Aizpún',
    'Munárriz',
    'Urdánoz',
    'Azanza',
    'Mancomunidad de la Comarca de Pamplona',
    'Mancomunidad de Servicios Sociales de Base',
    'Agrupación de Ayuntamientos de Goñi y Munárriz',
    'Goñi del Campo',
    'Ayuntamiento de Goñi de Otro',
    'Val de Goñi / Otro',
    'Ayuntamiento de Otro',
    'Goñerri de Otro',
  ])
    assert.throws(()=>parseValDeGoniSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Val de Goñi / Goñerri maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseValDeGoniSearch(cardAdmin())[0];
  const call=parseValDeGoniDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'val-de-goni');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Val de Goñi / Goñerri');
  assert.equal(call.location,'Val de Goñi / Goñerri');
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
    ['https://sedeelectronica.valledegoni.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseValDeGoniDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseValDeGoniDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Goñi','Aizpún','Mancomunidad de la Comarca de Pamplona','Ayuntamiento de Goñi de Otro','Ayuntamiento de Otro'])
    assert.throws(()=>parseValDeGoniDetail(detailStructured(offerer),listing,now),offerer);
});

test('Val de Goñi / Goñerri keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseValDeGoniSearch(cardLegacy())[0];
  const mismatched=parseValDeGoniDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Val de Goñi'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Val de Goñi');
  assert.equal(mismatched.organization,'Ayuntamiento de Val de Goñi / Goñerri');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseValDeGoniDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Val de Goñi',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseValDeGoniDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Val de Goñi'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseValDeGoniSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE VAL DE GOÑI (Goñi - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseValDeGoniDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseValDeGoniDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Val de Goñi',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeValDeGoniCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeValDeGoniCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Val de Goñi / Goñerri rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeValDeGoni(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Val de Goñi / Goñerri accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(VAL_DE_GONI_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeValDeGoni(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [VAL_DE_GONI_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...VAL_DE_GONI_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeValDeGoni(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
