import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  IZAGAONDOA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_IZAGAONDOA_IVAP_SEARCH,
  IZAGAONDOAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_IZAGAONDOA_IVAP_SEARCH,
  IZAGAONDOA_IZAGAONDOA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_IZAGAONDOA_IZAGAONDOA_IVAP_SEARCH,
  IZAGAONDOA_IVAP_SEARCHES,
  parseIzagaondoaSearch,
  parseIzagaondoaDetail,
  dedupeIzagaondoaCalls,
  scrapeIzagaondoa,
} from '../scripts/scrapers/izagaondoa';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-izagaondoa/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/120/Anuncio-22/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/izagaondoa_aux_adm/es_def/adjuntos/Temario_Izagaondoa.pdf';
const municipalBasesHttp='http://www.izaga.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE IZAGAONDOA')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Izagaondoa - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Izagaondoa',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Izagaondoa Ofertante: Ayuntamiento de Izagaondoa (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE IZAGAONDOA')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Izagaondoa'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Izagaondoa IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(IZAGAONDOA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(IZAGAONDOA_IVAP_SEARCH,/rrhhSponsor\.EQ\.IZAGAONDOA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_IZAGAONDOA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20IZAGAONDOA,rrhhEndDate/);
  assert.match(IZAGAONDOAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.IZAGAONDOAKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_IZAGAONDOA_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20IZAGAONDOA,rrhhEndDate/);
  assert.match(IZAGAONDOA_IZAGAONDOA_IVAP_SEARCH,/rrhhSponsor\.EQ\.IZAGAONDOA%20%2F%20IZAGAONDOA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_IZAGAONDOA_IZAGAONDOA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20IZAGAONDOA%20%2F%20IZAGAONDOA,rrhhEndDate/);
  assert.equal(IZAGAONDOA_IVAP_SEARCHES.length,6);
  assert.ok(recurringSourceIds.includes('izagaondoa'));
  const source=sources.find(item=>item.id==='izagaondoa');
  assert.equal(source?.url,IZAGAONDOA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Administrativos de Izaga/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Sociales -Izaga-/);
  assert.match(source?.coverage??'',/Izagaondoako concejoak/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;note?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;officialDataCatalogSeparateMatches?:number;
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      municipalSitemapUrl?:string;municipalSitemapSha256?:string;
      municipalTablonUrl?:string;municipalTablonSha256?:string;
      municipalCategoryUrl?:string;municipalCategorySha256?:string;
      municipalHttpsOutcome?:string;municipalSharedSiteNote?:string;
      municipalMancomunidadEmploymentUrl?:string;municipalMancomunidadEmploymentSha256?:string;
      municipalSharedNoticeUrl?:string;municipalSharedNoticeSha256?:string;
      municipalSharedBasesUrl?:string;municipalSharedBasesSha256?:string;
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;contentSearchRawResults?:number;contentSearchSha256?:string;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];note:string};
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;
      electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-132');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('izagaondoa'));
  assert.equal(entry?.officialEmploymentUrl,IZAGAONDOA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,IZAGAONDOA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,IZAGAONDOA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['izagaondoa']);
  assert.match(review?.priorReview??'',/2026-12-01T05:20:57Z/);
  assert.match(review?.priorReview??'',/no-municipal-call-verified/);
  assert.match(review?.priorReview??'',/Mancomunidad de Servicios Administrativos de Izaga/);
  assert.match(review?.priorReview??'',/tablondeanuncios/);
  assert.match(review?.note??'',/six exact sponsor labels/);
  assert.match(review?.note??'',/Mancomunidad de Servicios Administrativos de Izaga/);
  assert.match(review?.note??'',/Ardanaz de Izagaondoa/);
  assert.match(review?.note??'',/L0815949/);
  assert.match(review?.note??'',/L0806938/);
  assert.match(review?.note??'',/BON 2008\/137\/22/);
  assert.match(review?.note??'',/tablondeanuncios/);
  assert.match(review?.note??'',/No dedicated reusable Izagaondoa municipal employment listing was verified/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,IZAGAONDOA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'d5cba128b34ff32a0d38eff9e26a3566eeff4c33378443667117cc839ba8e350');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.IZAGAONDOA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'86fb49d2fbf9c395761e4e27c5fcff57582b465c04d7448b3301f3f83057023d');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,6);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'IZAGAONDOA','AYUNTAMIENTO DE IZAGAONDOA','IZAGAONDOAKO UDALA',
    'UDALA DE IZAGAONDOA','IZAGAONDOA / IZAGAONDOA','AYUNTAMIENTO DE IZAGAONDOA / IZAGAONDOA',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'0c1a37f1c0e921daa0cd8e4721fd843b1649fde9430b576fcb8a0fbe3c394ad1');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'bef52658baca291279ab437ce91833589a70a885471e7a51a544a22a41c0b13d');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'96fb529e26e08a044ee3595b2189f8c95fcf221186320cd1baddc2a44f219bf6');
  assert.equal(review?.ivapSearchVariants?.[5]?.allTimeSearchSha256,'499853a9c2423751ff738bd1da9bd02aaa29f18a90d38aea0297d41c015baf73');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  assert.equal(review?.officialDataCatalogSeparateMatches,3);
  assert.equal(review?.directoryUrl,'https://www.navarra.es/es/buscador-de-entidades-locales/-/detalle/2257');
  assert.equal(review?.directorySha256,'2941e7426414dbfdf0c698c8bda3dfb7f69adfb31b9d9d2c45db4ed551f12774');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'http://www.izaga.es/izagaondoa/');
  assert.equal(review?.municipalHomepageSha256,'155b159ae43c1b96b2cefdf1b91f0dc94321d5b5e3dd579ddd01bb410a08ee81');
  assert.equal(review?.municipalRobotsUrl,'http://www.izaga.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'2355f4148ddc15537e854fa9818d49d71e0f38f561e316f4bd9e0ef49f8df4c4');
  assert.equal(review?.municipalSitemapUrl,'http://www.izaga.es/sitemap.xml');
  assert.equal(review?.municipalSitemapSha256,'89f4e4393806342931c16ca8f880921e4d6901cc7b35c2170950ee371ed1b520');
  assert.equal(review?.municipalTablonUrl,'http://www.izaga.es/izagaondoa/tablon/');
  assert.equal(review?.municipalTablonSha256,'004c9c2732b18461b216ba15e742da702a4a7c6f130f711b2af1cffa20cb130c');
  assert.equal(review?.municipalCategoryUrl,'http://www.izaga.es/category/izagaondoa-tablon/');
  assert.equal(review?.municipalCategorySha256,'59f9c3b14792ffb6d21eaa25d75b46194318e1a4a05fe8e6848c619bde3a81ab');
  assert.equal(review?.municipalHttpsOutcome,'connection-reset');
  assert.match(review?.municipalSharedSiteNote??'',/Mancomunidad de Servicios Administrativos de Izaga/);
  assert.match(review?.municipalSharedSiteNote??'',/No Izagaondoa-only reusable municipal employment listing was verified/);
  assert.equal(review?.municipalMancomunidadEmploymentUrl,'http://www.izaga.es/mancomunidad/empleo-publico-mancomunidad/');
  assert.equal(review?.municipalMancomunidadEmploymentSha256,'e64a5326025af1bf0f7c6b044239dd50febef76d5cf0dc7e14059485bb36959f');
  assert.match(review?.municipalSharedNoticeUrl??'',/anuncio-aprobacion-de-convocatoria-provision-temporal/);
  assert.equal(review?.municipalSharedNoticeSha256,'92cc5353d3b4fc3e97a2947c3e79df464dab651b8551747eebe814548c839ced');
  assert.equal(review?.municipalSharedBasesUrl,'http://www.izaga.es/wp-content/uploads/sites/70/2026/05/1.-Bases-operario.a-de-servicios-multiples.refuerzo-brigada-2026.-Def.pdf');
  assert.equal(review?.municipalSharedBasesSha256,'dabe4cf497feeb4dadf0c9dda860e241e6bef51badd3b43c29afab750e3420a9');
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.izagaondoa.es/');
  assert.equal(review?.electronicOfficeOutcome,'public-sede-board-disallowed-by-robots');
  assert.equal(review?.electronicOfficeSha256,'738bd4e34a598be578c484e1d607fb0e92e265d87ea22fe78083038987752d3d');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.izagaondoa.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  const bonSearch=review?.bonSearch;
  assert.equal(bonSearch?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bonSearch?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bonSearch?.municipalOrganoResults,4);
  assert.equal(bonSearch?.municipalTitleResults,0);
  assert.equal(bonSearch?.organoSearchSha256,'3f76c120b67f32ee0e2d92b6c48805bb68f948be4e2eddc27baf5fc28e802dd0');
  assert.equal(bonSearch?.titleSearchSha256,'ea61f05f578731d7b1d541d54a135038165bc05c1beaa5c139e186db45a772c6');
  assert.equal(bonSearch?.contentSearchRawResults,52);
  assert.equal(bonSearch?.contentSearchSha256,'0be3cedeb0f2497f46b2c96630a19d623f47316aa7d56e1c762eba5c49d3283f');
  assert.equal(bonSearch?.municipalOrganoNotices?.length,4);
  assert.deepEqual(bonSearch?.municipalOrganoNotices?.map(row=>row.noticeCode),['L0815949','L0806938','L0800125','L0707814']);
  assert.equal(bonSearch?.municipalOrganoNotices?.[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2008/137/22');
  assert.equal(bonSearch?.municipalOrganoNotices?.[1]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2008/65/79');
  assert.equal(bonSearch?.municipalOrganoNotices?.[1]?.sha256,'fde84f878da30be1275d5d352060e0ef0286a7c36b14e81ec7fe767cbaaf8dbf');
  assert.match(bonSearch?.municipalOrganoNotices?.[1]?.note??'',/Mancomunidad de Servicios Administrativos de Izaga/);
  assert.match(bonSearch?.note??'',/Mancomunidad de Servicios Administrativos de Izaga/);
});

test('Izagaondoa accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseIzagaondoaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseIzagaondoaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseIzagaondoaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseIzagaondoaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'IZAGAONDOA',
    'AYUNTAMIENTO DE IZAGAONDOA',
    'IZAGAONDOAKO UDALA',
    'UDALA DE IZAGAONDOA',
    'IZAGAONDOA / IZAGAONDOA',
    'AYUNTAMIENTO DE IZAGAONDOA / IZAGAONDOA',
    'Ayuntamiento de Izagaondoa',
    'Izagaondoa (Navarra)',
    'Ayuntamiento de Izagaondoa (Navarra)',
    'Izagaondoako Udala',
  ])
    assert.equal(parseIzagaondoaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Servicios Administrativos de Izaga',
    'Mancomunidad de Servicios Sociales -Izaga-',
    'Mancomunidad de la Comarca de Pamplona',
    'Mancomunidad de Residuos Sólidos Urbanos Irati',
    'Concejo de Izagaondoa',
    'Concejo de Ardanaz de Izagaondoa',
    'Ardanaz de Izagaondoa',
    'Lizarraga de Izagaondoa',
    'Beroiz',
    'Idoate',
    'Ayuntamiento de Urroz-Villa',
    'Ayuntamiento de Monreal',
    'Ayuntamiento de Unciti',
    'Ayuntamiento de Ibargoiti',
    'Ayuntamiento de Lizoáin-Arriasgoiti',
    'Izagaondoa del Campo',
    'Ayuntamiento de Izagaondoa de Otro',
    'Izagaondoa / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseIzagaondoaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Izagaondoa maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseIzagaondoaSearch(cardAdmin())[0];
  const call=parseIzagaondoaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'izagaondoa');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Izagaondoa');
  assert.equal(call.location,'Izagaondoa');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/120/Anuncio-22/','bases'],
    ['https://www.izaga.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseIzagaondoaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseIzagaondoaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Izagaondoa','Concejo de Ardanaz de Izagaondoa','Mancomunidad de Servicios Administrativos de Izaga','Mancomunidad de Servicios Sociales -Izaga-','Mancomunidad de la Comarca de Pamplona','Ayuntamiento de Monreal','Ayuntamiento de Urroz-Villa','Ayuntamiento de Izagaondoa de Otro','Ayuntamiento de Otro','Ardanaz de Izagaondoa'])
    assert.throws(()=>parseIzagaondoaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Izagaondoa keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseIzagaondoaSearch(cardLegacy())[0];
  const mismatched=parseIzagaondoaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Izagaondoa'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Izagaondoa');
  assert.equal(mismatched.organization,'Ayuntamiento de Izagaondoa');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseIzagaondoaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Izagaondoa',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseIzagaondoaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Izagaondoa'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseIzagaondoaSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE IZAGAONDOA (Izagaondoa - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseIzagaondoaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseIzagaondoaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Izagaondoa',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeIzagaondoaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeIzagaondoaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Izagaondoa rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeIzagaondoa(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Izagaondoa accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(IZAGAONDOA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeIzagaondoa(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [IZAGAONDOA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [AYUNTAMIENTO_DE_IZAGAONDOA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [IZAGAONDOAKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_IZAGAONDOA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [IZAGAONDOA_IZAGAONDOA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_IZAGAONDOA_IZAGAONDOA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeIzagaondoa(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
