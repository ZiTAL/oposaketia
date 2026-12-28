import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  NAVASCUES_IVAP_SEARCH,
  NAVASCUES_UNACCENTED_IVAP_SEARCH,
  NABASKOZE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_NAVASCUES_IVAP_SEARCH,
  AYUNTAMIENTO_DE_NAVASCUES_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_NABASKOZE_IVAP_SEARCH,
  NAVASCUES_NABASKOZE_IVAP_SEARCH,
  NAVASCUES_NABASKOZE_UNSPACED_IVAP_SEARCH,
  NAVASCUES_UNACCENTED_NABASKOZE_IVAP_SEARCH,
  NAVASCUES_UNACCENTED_NABASKOZE_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_NAVASCUES_NABASKOZE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_NAVASCUES_NABASKOZE_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_NAVASCUES_UNACCENTED_NABASKOZE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_NAVASCUES_UNACCENTED_NABASKOZE_UNSPACED_IVAP_SEARCH,
  NABASKOZEKO_UDALA_IVAP_SEARCH,
  UDALA_DE_NAVASCUES_IVAP_SEARCH,
  UDALA_DE_NAVASCUES_UNACCENTED_IVAP_SEARCH,
  UDALA_DE_NABASKOZE_IVAP_SEARCH,
  NAVASCUES_IVAP_SEARCHES,
  parseNavascuesSearch,
  parseNavascuesDetail,
  dedupeNavascuesCalls,
  scrapeNavascues,
} from '../scripts/scrapers/navascues';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-navascues/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/navascues_peon/es_def/adjuntos/Temario_Navascues.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE NAVASCUÉS / NABASKOZE')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Navascués - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Navascués',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Navascués Ofertante: Ayuntamiento de Navascués (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE NAVASCUÉS / NABASKOZE')=>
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
  `<a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Navascués'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

const rejectedOfferers=[
  'Mancomunidad de Servicios Sociales -Salazar y Navascués-',
  'Mancomunidad de Servicios Sociales de Salazar y Navascués',
  'Mancomunidad de Aguas Arratoz',
  'Mancomunidad de Residuos Sólidos Esca-Salazar',
  'Mancomunidad de Servicios de la Comarca de Sangüesa',
  'Concejo de Navascués',
  'Concejo de Aspurz',
  'Concejo de Ustés',
  'Ayuntamiento de Aspurz',
  'Ayuntamiento de Ustés',
  'Ayuntamiento de Navascués de Otro',
  'Navascués / Otro',
  'Ayuntamiento de Otro',
];

test('Navascués IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(NAVASCUES_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'NAVASCU%C3%89S','NAVASCUES','NABASKOZE',
    'AYUNTAMIENTO%20DE%20NAVASCU%C3%89S','AYUNTAMIENTO%20DE%20NAVASCUES','AYUNTAMIENTO%20DE%20NABASKOZE',
    'NAVASCU%C3%89S%20%2F%20NABASKOZE','NAVASCU%C3%89S%2FNABASKOZE',
    'NAVASCUES%20%2F%20NABASKOZE','NAVASCUES%2FNABASKOZE',
    'AYUNTAMIENTO%20DE%20NAVASCU%C3%89S%20%2F%20NABASKOZE','AYUNTAMIENTO%20DE%20NAVASCU%C3%89S%2FNABASKOZE',
    'AYUNTAMIENTO%20DE%20NAVASCUES%20%2F%20NABASKOZE','AYUNTAMIENTO%20DE%20NAVASCUES%2FNABASKOZE',
    'NABASKOZEKO%20UDALA',
    'UDALA%20DE%20NAVASCU%C3%89S','UDALA%20DE%20NAVASCUES','UDALA%20DE%20NABASKOZE',
  ];
  const urls=[
    NAVASCUES_IVAP_SEARCH,NAVASCUES_UNACCENTED_IVAP_SEARCH,NABASKOZE_IVAP_SEARCH,
    AYUNTAMIENTO_DE_NAVASCUES_IVAP_SEARCH,AYUNTAMIENTO_DE_NAVASCUES_UNACCENTED_IVAP_SEARCH,AYUNTAMIENTO_DE_NABASKOZE_IVAP_SEARCH,
    NAVASCUES_NABASKOZE_IVAP_SEARCH,NAVASCUES_NABASKOZE_UNSPACED_IVAP_SEARCH,
    NAVASCUES_UNACCENTED_NABASKOZE_IVAP_SEARCH,NAVASCUES_UNACCENTED_NABASKOZE_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_NAVASCUES_NABASKOZE_IVAP_SEARCH,AYUNTAMIENTO_DE_NAVASCUES_NABASKOZE_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_NAVASCUES_UNACCENTED_NABASKOZE_IVAP_SEARCH,AYUNTAMIENTO_DE_NAVASCUES_UNACCENTED_NABASKOZE_UNSPACED_IVAP_SEARCH,
    NABASKOZEKO_UDALA_IVAP_SEARCH,
    UDALA_DE_NAVASCUES_IVAP_SEARCH,UDALA_DE_NAVASCUES_UNACCENTED_IVAP_SEARCH,UDALA_DE_NABASKOZE_IVAP_SEARCH,
  ];
  assert.equal(NAVASCUES_IVAP_SEARCHES.length,18);
  assert.deepEqual([...NAVASCUES_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('navascues'));
  const source=sources.find(item=>item.id==='navascues');
  assert.equal(source?.url,NAVASCUES_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Concejo de Navascués/);
  assert.match(source?.coverage??'',/NABASKOZEKO UDALA/);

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
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchRawResults?:number;organoSearchExcludedSeparateEntityResults?:number;titleSearchRawResults?:number;titleSearchExcludedSeparateEntityResults?:number;organoSearchSha256?:string;organoSearchPage2Sha256?:string;titleSearchSha256?:string;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;organizer?:string;note:string}[];municipalTitleNotices:unknown[];concejoNavascuesNotices?:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];note:string};
      municipalWebsiteUrl?:string;municipalWebsiteSha256?:string;municipalWebsiteNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsSha256?:string;
      directoryUrl?:string;directorySha256?:string;entityRegisterUrl?:string;entityRegisterSha256?:string;
      registrationCsvUrl?:string;registrationCsvSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-181');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('navascues'));
  assert.equal(entry?.officialEmploymentUrl,NAVASCUES_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hemezortzi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2015eko Juez de Paz/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,NAVASCUES_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,NAVASCUES_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['navascues']);
  assert.match(review?.priorReview??'',/2026-12-21T09:13:21Z/);
  assert.match(review?.priorReview??'',/official-site-no-verified-call/);
  assert.match(review?.note??'',/eighteen exact sponsor labels/);
  assert.match(review?.note??'',/Nabaskozeko Udala/);
  assert.match(review?.note??'',/Concejo de Navascués/);
  assert.match(review?.note??'',/not a municipal staff selection call/);
  assert.match(review?.note??'',/40 raw notices/);
  assert.match(review?.note??'',/33 for the separate Mancomunidad/);
  assert.match(review?.note??'',/only 3 for the Ayuntamiento de Navascués/);
  assert.match(review?.note??'',/Title search NAVASCUÉS returned 3 raw notices/);
  assert.match(review?.note??'',/new official municipal website/);
  assert.match(review?.note??'',/sede-portal\/tablon/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,NAVASCUES_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'6aad1ee8b33de75ba918895694075debd04e3095efbc8c1cbdccac602f931173');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.NAVASCU%C3%89S;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'11f1e1fcddd52ae089cbb808bb3452d9da140cd4441e073964f49140df5e9eb4');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,18);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'NAVASCUÉS','NAVASCUES','NABASKOZE',
    'AYUNTAMIENTO DE NAVASCUÉS','AYUNTAMIENTO DE NAVASCUES','AYUNTAMIENTO DE NABASKOZE',
    'NAVASCUÉS / NABASKOZE','NAVASCUÉS/NABASKOZE','NAVASCUES / NABASKOZE','NAVASCUES/NABASKOZE',
    'AYUNTAMIENTO DE NAVASCUÉS / NABASKOZE','AYUNTAMIENTO DE NAVASCUÉS/NABASKOZE',
    'AYUNTAMIENTO DE NAVASCUES / NABASKOZE','AYUNTAMIENTO DE NAVASCUES/NABASKOZE',
    'NABASKOZEKO UDALA','UDALA DE NAVASCUÉS','UDALA DE NAVASCUES','UDALA DE NABASKOZE',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'96265a63318be04687026b3787f445ce1d6adf362d63d570ca5b7dc4be4c45e2');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'ff6dd90496c99d267487230ed40d7a218549a5f570d354edfdf7207e622b0c67');
  assert.equal(review?.ivapSearchVariants?.[14]?.activeSearchSha256,'1c00d269f60517249f237c78d382da2db89d38345532a9a404ada608daf820ba');
  assert.equal(review?.ivapSearchVariants?.[17]?.activeSearchUrl,UDALA_DE_NABASKOZE_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[17]?.allTimeSearchSha256,'0de5890915f02268cc9081bf56b32fdbb5eddee94c84e0a0b6b157b632b3b4e9');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,3);
  assert.equal(review?.officialDataCatalogSeparateMatches,2);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2015);
  assert.equal(historical[0]?.title,'Vacante de Juez de Paz de Navascués.');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/vacante-de-juez-de-paz-de-navascues/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'9fb04c447f9b0729cf6e1f1c8bb2b06d63f2b429d736afe170112364c80e5ff5');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/navascues_juez/es_def/data/es_r01dtpd14f4f38e02c19ca91b8667edfcb0b7d888e');
  assert.equal(historical[0]?.dataSha256,'33b41f0225056b57f51702337686bcd754ac1a99513312ed2b4d7a583b5b7b08');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2015/163/27');
  assert.equal(historical[0]?.bulletinSha256,'1c6e96f5e41aa401ac069ca8c73edfae36bed6dd963d288144ab7ec438642e79');
  assert.equal(historical[0]?.noticeCode,'L1511585');
  assert.equal(historical[0]?.publishedAt,'2015-08-21');
  assert.equal(historical[0]?.startDate,'2015-08-22');
  assert.equal(historical[0]?.endDate,'2015-09-08');
  assert.match(historical[0]?.note??'',/fifteen business days/);
  assert.match(historical[0]?.note??'',/Cruz M. Moriones Uriz/);
  assert.match(historical[0]?.note??'',/not a municipal staff selection call/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,3);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchRawResults,40);
  assert.equal(bon?.organoSearchExcludedSeparateEntityResults,37);
  assert.equal(bon?.titleSearchRawResults,3);
  assert.equal(bon?.titleSearchExcludedSeparateEntityResults,3);
  assert.equal(bon?.organoSearchSha256,'25009fbd72d70d1b487393c258d3ba8fa59286f49911dd11ff876b0ba0f85d3a');
  assert.equal(bon?.organoSearchPage2Sha256,'0ed2cccb690ef47df833d65e24846d55a0d1a644f99c9c8571241067efcfe436');
  assert.equal(bon?.municipalOrganoNotices.length,3);
  assert.equal(bon?.municipalTitleNotices.length,0);
  assert.equal(bon?.concejoNavascuesNotices?.length,4);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),['L0814455','L0700403','L0603776']);
  assert.deepEqual(bon?.concejoNavascuesNotices?.map(row=>row.noticeCode),['L2304058','L2214565','L2207504','L2207147']);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2008/124/66');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'ad68c36925d856a1fc500261c870349b28ae1f24b3a67095ee497fc60352c1ff');
  assert.match(bon?.note??'',/No current Ayuntamiento de Navascués selection call/);
  assert.equal(review?.municipalWebsiteUrl,'http://www.navascues.es/');
  assert.equal(review?.municipalWebsiteSha256,'8a54b8f7ba98f6bff5c51232b439bb8dcbbf56711d46d73810f2b84c9bcd481e');
  assert.match(review?.municipalWebsiteNote??'',/No municipal website scraper was added/);
  assert.equal(review?.electronicOfficeUrl,'https://navascues.tecsoluciones.es/sede-portal/home');
  assert.equal(review?.electronicOfficeOutcome,'public-procedures-only-notice-board-requires-identification');
  assert.equal(review?.electronicOfficeRobotsSha256,'3073d1e371afb3271c7666148766fedc5145f7d8440f7114062db79b7bd58add');
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1810000');
  assert.equal(review?.directorySha256,'5a95fd4cbbfd84290419f1d95732bda7d511bee752c7125fc77734c7d0242b92');
  assert.equal(review?.entityRegisterUrl,'https://www.navarra.es/es/buscador-de-entidades-locales/-/detalle/2518');
  assert.equal(review?.entityRegisterSha256,'ddcbf818cfea6383be3260b5c67503efb3807c7b6fa8efb191a0eaa2b6f46c23');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
});

test('Navascués accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseNavascuesSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseNavascuesSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseNavascuesSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseNavascuesSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'NAVASCUÉS','NAVASCUES','NABASKOZE',
    'NAVASCUÉS / NABASKOZE','NAVASCUES / NABASKOZE','NAVASCUÉS/NABASKOZE','NAVASCUES/NABASKOZE',
    'AYUNTAMIENTO DE NAVASCUÉS','AYUNTAMIENTO DE NAVASCUES','AYUNTAMIENTO DE NABASKOZE',
    'AYUNTAMIENTO DE NAVASCUÉS / NABASKOZE','AYUNTAMIENTO DE NAVASCUES / NABASKOZE',
    'AYUNTAMIENTO DE NAVASCUÉS/NABASKOZE','AYUNTAMIENTO DE NAVASCUES/NABASKOZE',
    'NABASKOZEKO UDALA',
    'UDALA DE NAVASCUÉS','UDALA DE NAVASCUES','UDALA DE NABASKOZE',
    'Ayuntamiento de Navascués', 'Ayuntamiento de Nabaskoze',
    'Navascués (Navarra)', 'Ayuntamiento de Navascués (Navarra)',
    'Nabaskozeko Udala', 'Ayuntamiento de la Villa de Navascués',
  ])
    assert.equal(parseNavascuesSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of rejectedOfferers)
    assert.throws(()=>parseNavascuesSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Navascués maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseNavascuesSearch(cardAdmin())[0];
  const call=parseNavascuesDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'navascues');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Navascués / Nabaskoze');
  assert.equal(call.location,'Navascués / Nabaskoze');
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
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseNavascuesDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseNavascuesDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of rejectedOfferers)
    assert.throws(()=>parseNavascuesDetail(detailStructured(offerer),listing,now),offerer);
});

test('Navascués keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseNavascuesSearch(cardLegacy())[0];
  const mismatched=parseNavascuesDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Navascués'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Navascués');
  assert.equal(mismatched.organization,'Ayuntamiento de Navascués / Nabaskoze');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseNavascuesDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Navascués',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseNavascuesDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Navascués'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseNavascuesSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE NAVASCUÉS (Navascués - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseNavascuesDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseNavascuesDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Navascués',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeNavascuesCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeNavascuesCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Navascués rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeNavascues(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Navascués accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(NAVASCUES_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeNavascues(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [NAVASCUES_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...NAVASCUES_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeNavascues(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
