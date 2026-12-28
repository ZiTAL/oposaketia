import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  MURUZABAL_IVAP_SEARCH,
  MURUZABAL_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MURUZABAL_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MURUZABAL_UNACCENTED_IVAP_SEARCH,
  MURUZABALGO_UDALA_IVAP_SEARCH,
  MURUZABALGO_UDALA_UNACCENTED_IVAP_SEARCH,
  UDALA_DE_MURUZABAL_IVAP_SEARCH,
  UDALA_DE_MURUZABAL_UNACCENTED_IVAP_SEARCH,
  MURUZABAL_MURUZABAL_IVAP_SEARCH,
  MURUZABAL_MURUZABAL_UNACCENTED_IVAP_SEARCH,
  MURUZABAL_MURUZABAL_UNSPACED_IVAP_SEARCH,
  MURUZABAL_MURUZABAL_UNACCENTED_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MURUZABAL_MURUZABAL_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MURUZABAL_MURUZABAL_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MURUZABAL_MURUZABAL_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MURUZABAL_MURUZABAL_UNACCENTED_UNSPACED_IVAP_SEARCH,
  MURUZABAL_IVAP_SEARCHES,
  parseMuruzabalSearch,
  parseMuruzabalDetail,
  dedupeMuruzabalCalls,
  scrapeMuruzabal,
} from '../scripts/scrapers/muruzabal';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-muruzabal/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/muruzabal_peon/es_def/adjuntos/Temario_Muruzabal.pdf';
const municipalBasesHttp='http://muruzabal.sedelectronica.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE MURUZÁBAL')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Muruzábal - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Muruzábal',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Muruzábal Ofertante: Ayuntamiento de Muruzábal (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE MURUZÁBAL')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Muruzábal'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

const rejectedOfferers=[
  'Mancomunidad de Servicios Administrativos Valdizarbe',
  'Mancomunidad de Servicios Sociales de Base de Valdizarbe',
  'Ayuntamiento de Adiós',
  'Ayuntamiento de Enériz',
  'Ayuntamiento de Úcar',
  'Muruzábal de Andión',
  'Concejo de Muruzábal',
  'Consorcio de la Zona Media',
  'Navarramedia',
  'Ayuntamiento de Muruzábal de Otro',
  'Muruzábal / Otro',
  'Ayuntamiento de Otro',
];

test('Muruzábal IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(MURUZABAL_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'MURUZ%C3%81BAL','MURUZABAL',
    'AYUNTAMIENTO%20DE%20MURUZ%C3%81BAL','AYUNTAMIENTO%20DE%20MURUZABAL',
    'MURUZ%C3%81BALGO%20UDALA','MURUZABALGO%20UDALA',
    'UDALA%20DE%20MURUZ%C3%81BAL','UDALA%20DE%20MURUZABAL',
    'MURUZ%C3%81BAL%20%2F%20MURUZ%C3%81BAL','MURUZABAL%20%2F%20MURUZABAL',
    'MURUZ%C3%81BAL%2FMURUZ%C3%81BAL','MURUZABAL%2FMURUZABAL',
    'AYUNTAMIENTO%20DE%20MURUZ%C3%81BAL%20%2F%20MURUZ%C3%81BAL','AYUNTAMIENTO%20DE%20MURUZABAL%20%2F%20MURUZABAL',
    'AYUNTAMIENTO%20DE%20MURUZ%C3%81BAL%2FMURUZ%C3%81BAL','AYUNTAMIENTO%20DE%20MURUZABAL%2FMURUZABAL',
  ];
  const urls=[
    MURUZABAL_IVAP_SEARCH,MURUZABAL_UNACCENTED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_MURUZABAL_IVAP_SEARCH,AYUNTAMIENTO_DE_MURUZABAL_UNACCENTED_IVAP_SEARCH,
    MURUZABALGO_UDALA_IVAP_SEARCH,MURUZABALGO_UDALA_UNACCENTED_IVAP_SEARCH,
    UDALA_DE_MURUZABAL_IVAP_SEARCH,UDALA_DE_MURUZABAL_UNACCENTED_IVAP_SEARCH,
    MURUZABAL_MURUZABAL_IVAP_SEARCH,MURUZABAL_MURUZABAL_UNACCENTED_IVAP_SEARCH,
    MURUZABAL_MURUZABAL_UNSPACED_IVAP_SEARCH,MURUZABAL_MURUZABAL_UNACCENTED_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_MURUZABAL_MURUZABAL_IVAP_SEARCH,AYUNTAMIENTO_DE_MURUZABAL_MURUZABAL_UNACCENTED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_MURUZABAL_MURUZABAL_UNSPACED_IVAP_SEARCH,AYUNTAMIENTO_DE_MURUZABAL_MURUZABAL_UNACCENTED_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(MURUZABAL_IVAP_SEARCHES.length,16);
  assert.deepEqual([...MURUZABAL_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('muruzabal'));
  const source=sources.find(item=>item.id==='muruzabal');
  assert.equal(source?.url,MURUZABAL_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Administrativos Valdizarbe/);
  assert.match(source?.coverage??'',/MURUZÁBALGO UDALA/);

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
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-180');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('muruzabal'));
  assert.equal(entry?.officialEmploymentUrl,MURUZABAL_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hamasei babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2014ko Juez de Paz/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,MURUZABAL_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,MURUZABAL_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['muruzabal']);
  assert.match(review?.priorReview??'',/2026-12-02T01:54:00Z/);
  assert.match(review?.priorReview??'',/official-seat-inaccessible/);
  assert.match(review?.note??'',/sixteen exact sponsor labels/);
  assert.match(review?.note??'',/Muruzabalgo Udala/);
  assert.match(review?.note??'',/Valdizarbe/);
  assert.match(review?.note??'',/not a municipal staff selection call/);
  assert.match(review?.note??'',/BON 2022\/231\/23/);
  assert.match(review?.note??'',/L2215050/);
  assert.match(review?.note??'',/BON 2023\/247\/10/);
  assert.match(review?.note??'',/L2316421/);
  assert.match(review?.note??'',/12 historical notices/);
  assert.match(review?.note??'',/0 results for title/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,MURUZABAL_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'c9d4e6b845d599b0dd87472fac12a0cf4a5815f43b95e3eee4841fb4360118cc');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.MURUZ%C3%81BAL;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'342cff3c464cc82350342afa14a5c368440c1637ba18574c2d278436126cc530');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,16);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'MURUZÁBAL','MURUZABAL','AYUNTAMIENTO DE MURUZÁBAL','AYUNTAMIENTO DE MURUZABAL',
    'MURUZÁBALGO UDALA','MURUZABALGO UDALA','UDALA DE MURUZÁBAL','UDALA DE MURUZABAL',
    'MURUZÁBAL / MURUZÁBAL','MURUZABAL / MURUZABAL','MURUZÁBAL/MURUZÁBAL','MURUZABAL/MURUZABAL',
    'AYUNTAMIENTO DE MURUZÁBAL / MURUZÁBAL','AYUNTAMIENTO DE MURUZABAL / MURUZABAL',
    'AYUNTAMIENTO DE MURUZÁBAL/MURUZÁBAL','AYUNTAMIENTO DE MURUZABAL/MURUZABAL',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'b9486152d14596eaea3e6fb7c5291f4e6da4c382af8baf93ec4adf9469592a8d');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'1a01102c6e9e0f28390d15c329e6106633ccb1887ab5caf99ab457d4fa669b75');
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchSha256,'7f2660fcf5ef7f6c771183a3d3d629ca8974798b14d2f04fc78739f1288b43dc');
  assert.equal(review?.ivapSearchVariants?.[15]?.activeSearchUrl,AYUNTAMIENTO_DE_MURUZABAL_MURUZABAL_UNACCENTED_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[15]?.activeSearchSha256,'4cbf828335e8eccfe44775559f13d6db6d898e658064b637f5abc2706f557bc8');
  assert.equal(review?.ivapSearchVariants?.[15]?.allTimeSearchSha256,'a809943478d969440ba4e481077afe2d6407f7d2371ac36f3dd2ba73788fc839');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2014);
  assert.equal(historical[0]?.title,'Convocatoria elección Juez Paz titular y sustituto');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/convocatoria-eleccion-juez-paz-titular-y-sustituto/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'240657242fef66700629ab0fa4653108131cfaccd84dcb4b33a6e9c67e2d9446');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/2014_muruzabal_jdepaz/es_def/data/es_r01dpd145888ab69e185bdaf394878e89341f66bc');
  assert.equal(historical[0]?.dataSha256,'5a99d5a27d122e8fd6450a885b4117623f8b5c23476cf2243e08bd5f0ebb8495');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/77/61');
  assert.equal(historical[0]?.bulletinSha256,'4764ce3be00d942fb24d560c48e9e3dc44d153cb05296035eafd867b3b5149c7');
  assert.equal(historical[0]?.noticeCode,'L1405423');
  assert.equal(historical[0]?.publishedAt,'2014-04-22');
  assert.equal(historical[0]?.startDate,'2014-04-23');
  assert.equal(historical[0]?.endDate,'2014-05-10');
  assert.match(historical[0]?.note??'',/fifteen business days/);
  assert.match(historical[0]?.note??'',/Francisco Javier Arraiza Azparren/);
  assert.match(historical[0]?.note??'',/not a municipal staff selection call/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,12);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'14600f3b2352e898cde7b3ec4f9e09360419dda08a541519f9d0bda8db372ef4');
  assert.equal(bon?.titleSearchSha256,'0a87c9ece5b2f068459d5db92166b24ac606f355e72251414e95af11401487e4');
  assert.equal(bon?.municipalOrganoNotices.length,12);
  assert.equal(bon?.municipalTitleNotices.length,0);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),[
    'L2316421','L2215050','L2207058','L0902141','L0819669','L0719899','L0716669','L0704313',
    'L0701317','L0608713','L0605211','L0511189',
  ]);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2023/247/10');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'1d516a98bda0b7417856252ac7fd5aa1283ffa7266bdf870b9684a430a1b1647');
  assert.match(bon?.municipalOrganoNotices[1]?.note??'',/Historical closed municipal stabilization call/);
  assert.match(bon?.municipalOrganoNotices[2]?.note??'',/2022 public employment offer/);
  assert.match(bon?.municipalOrganoNotices[3]?.note??'',/2009 plantilla orgánica/);
  assert.match(bon?.note??'',/No current municipal selection call/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1800000');
  assert.equal(review?.directorySha256,'6d261d88781e92c0b885d3ef4cf671d19b0edc37784f797c4d98cb6f2c26a51c');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.electronicOfficeUrl,'https://muruzabal.sedelectronica.es/info.0');
  assert.equal(review?.electronicOfficeOutcome,'redirect-loop');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://muruzabal.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.match(review?.electronicOfficeRobotsNote??'',/notice board/);
});

test('Muruzábal accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseMuruzabalSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseMuruzabalSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseMuruzabalSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseMuruzabalSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'MURUZÁBAL',
    'MURUZABAL',
    'MURUZÁBAL / MURUZÁBAL',
    'MURUZABAL / MURUZABAL',
    'MURUZÁBAL/MURUZÁBAL',
    'MURUZABAL/MURUZABAL',
    'AYUNTAMIENTO DE MURUZÁBAL',
    'AYUNTAMIENTO DE MURUZABAL',
    'AYUNTAMIENTO DE MURUZÁBAL / MURUZÁBAL',
    'AYUNTAMIENTO DE MURUZABAL / MURUZABAL',
    'AYUNTAMIENTO DE MURUZÁBAL/MURUZÁBAL',
    'AYUNTAMIENTO DE MURUZABAL/MURUZABAL',
    'MURUZÁBALGO UDALA',
    'MURUZABALGO UDALA',
    'UDALA DE MURUZÁBAL',
    'UDALA DE MURUZABAL',
    'Ayuntamiento de Muruzábal',
    'Ayuntamiento de Muruzabal',
    'Muruzábal (Navarra)',
    'Ayuntamiento de Muruzábal (Navarra)',
    'Muruzabalgo Udala',
    'Ayuntamiento de la Villa de Muruzábal',
  ])
    assert.equal(parseMuruzabalSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of rejectedOfferers)
    assert.throws(()=>parseMuruzabalSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Muruzábal maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseMuruzabalSearch(cardAdmin())[0];
  const call=parseMuruzabalDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'muruzabal');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Muruzábal');
  assert.equal(call.location,'Muruzábal');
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
    ['https://muruzabal.sedelectronica.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseMuruzabalDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseMuruzabalDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of rejectedOfferers)
    assert.throws(()=>parseMuruzabalDetail(detailStructured(offerer),listing,now),offerer);
});

test('Muruzábal keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseMuruzabalSearch(cardLegacy())[0];
  const mismatched=parseMuruzabalDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Muruzábal'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Muruzábal');
  assert.equal(mismatched.organization,'Ayuntamiento de Muruzábal');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseMuruzabalDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Muruzábal',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseMuruzabalDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Muruzábal'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseMuruzabalSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE MURUZÁBAL (Muruzábal - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseMuruzabalDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseMuruzabalDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Muruzábal',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeMuruzabalCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeMuruzabalCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Muruzábal rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeMuruzabal(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Muruzábal accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(MURUZABAL_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeMuruzabal(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [MURUZABAL_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...MURUZABAL_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeMuruzabal(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
