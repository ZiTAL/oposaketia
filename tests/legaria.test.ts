import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  LEGARIA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LEGARIA_IVAP_SEARCH,
  LEGARIAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_LEGARIA_IVAP_SEARCH,
  LEGARIA_LEGARIA_IVAP_SEARCH,
  LEGARIA_LEGARIA_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LEGARIA_LEGARIA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LEGARIA_LEGARIA_UNSPACED_IVAP_SEARCH,
  LEGARIA_IVAP_SEARCHES,
  parseLegariaSearch,
  parseLegariaDetail,
  dedupeLegariaCalls,
  scrapeLegaria,
} from '../scripts/scrapers/legaria';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-legaria/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/legaria_peon/es_def/adjuntos/Temario_Legaria.pdf';
const municipalBasesHttp='http://www.legaria.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE LEGARIA')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Legaria - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Legaria',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Legaria Ofertante: Ayuntamiento de Legaria (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE LEGARIA')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Legaria'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Legaria IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(LEGARIA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'LEGARIA','AYUNTAMIENTO%20DE%20LEGARIA','LEGARIAKO%20UDALA','UDALA%20DE%20LEGARIA',
    'LEGARIA%20%2F%20LEGARIA','LEGARIA%2FLEGARIA',
    'AYUNTAMIENTO%20DE%20LEGARIA%20%2F%20LEGARIA','AYUNTAMIENTO%20DE%20LEGARIA%2FLEGARIA',
  ];
  const urls=[
    LEGARIA_IVAP_SEARCH,AYUNTAMIENTO_DE_LEGARIA_IVAP_SEARCH,LEGARIAKO_UDALA_IVAP_SEARCH,UDALA_DE_LEGARIA_IVAP_SEARCH,
    LEGARIA_LEGARIA_IVAP_SEARCH,LEGARIA_LEGARIA_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_LEGARIA_LEGARIA_IVAP_SEARCH,AYUNTAMIENTO_DE_LEGARIA_LEGARIA_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(LEGARIA_IVAP_SEARCHES.length,8);
  assert.deepEqual([...LEGARIA_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('legaria'));
  const source=sources.find(item=>item.id==='legaria');
  assert.equal(source?.url,LEGARIA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Ayuntamientos de Legaria, Oco, Etayo y Olejua/);
  assert.match(source?.coverage??'',/LEGARIAKO UDALA/);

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
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];municipalTitleNotices:unknown[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalHomepageOutcome?:string;municipalRobotsUrl?:string;municipalRobotsSha256?:string;municipalRobotsOutcome?:string;municipalEmploymentListingNote?:string;
      municipalPostSitemapUrl?:string;municipalPostSitemapSha256?:string;municipalPageSitemapUrl?:string;municipalPageSitemapSha256?:string;municipalEmploymentPageUrl?:string;municipalEmploymentPageSha256?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-148');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('legaria'));
  assert.equal(entry?.officialEmploymentUrl,LEGARIA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  assert.match(entry?.note??'',/zortzi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2014ko Juez de Paz/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,LEGARIA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,LEGARIA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['legaria']);
  assert.match(review?.priorReview??'',/2026-12-01T09:37:31Z/);
  assert.match(review?.priorReview??'',/no-municipal-call-verified/);
  assert.match(review?.note??'',/eight exact sponsor labels/);
  assert.match(review?.note??'',/Agrupación de Ayuntamientos de Legaria, Oco, Etayo y Olejua/);
  assert.match(review?.note??'',/BON 2014\/221\/19/);
  assert.match(review?.note??'',/L1414849/);
  assert.match(review?.note??'',/2007-2009 plantilla orgánica/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,LEGARIA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'2fd689fdf8f6197a357bc398b2b4c4bf102d4bd151d4a51dfb0c949f657fe2aa');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.LEGARIA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'f88eaaa9b77aa417a798bc2b84c5de5768a6baa4a6ab00e0bb5b3381ff29d765');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,8);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'LEGARIA','AYUNTAMIENTO DE LEGARIA','LEGARIAKO UDALA','UDALA DE LEGARIA',
    'LEGARIA / LEGARIA','LEGARIA/LEGARIA','AYUNTAMIENTO DE LEGARIA / LEGARIA','AYUNTAMIENTO DE LEGARIA/LEGARIA',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'e59bbefa8132b0290e9cc9056050866f5bee1829ccb3d10cd85ec543a3bf6a79');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'9c51eddadfb9bcb2c1a696a29ef2241c01345bf80e038ccf8ec8dda82e5657b8');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchUrl,LEGARIAKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'6196787fb71333939f38e471ea2109a0a5ef0bf7f74b36fd5847d9eb1e07af4b');
  assert.equal(review?.ivapSearchVariants?.[2]?.allTimeSearchSha256,'2a4251946fd2a6f0405e46f234476fcf93e0deeb773858032fb996efde9f68a6');
  assert.equal(review?.ivapSearchVariants?.[3]?.activeSearchSha256,'d04f8c511a0eb3c10e221169688fd933e98076db20cb64ae9d9563a0248f34a7');
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchUrl,AYUNTAMIENTO_DE_LEGARIA_LEGARIA_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchSha256,'7dcd674f01f8db39e2e48cfa35f2c5b3fe89318e8e5f8ffb9f09009bc56ce98b');
  assert.equal(review?.ivapSearchVariants?.[7]?.allTimeSearchSha256,'1220600542aa94fa73b015f4cb9029557de52e6ffc504e57bb65ecc1e122a51d');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2014);
  assert.equal(historical[0]?.title,'Elección de Juez de Paz titular y sustituto en Legaria.');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/eleccion-de-juez-de-paz-titular-y-sustituto-en-legaria/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'6151382a3a22d0c9177c70c1974fdcac495fb11bb3a4c77739447a9d12978a64');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/2014_legaria_jdepaz/es_def/data/es_r01d0pd001499db4e32514d98531e3277954ec32f3');
  assert.equal(historical[0]?.dataSha256,'711be9e6b16427bcb2f1d3c319a7a084ea850a0940eec5a46012185f37e6f0fe');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/221/19');
  assert.equal(historical[0]?.bulletinSha256,'0c54241189f8a7d14702865d17d3fefa68f1165d1e1fb7b3b6f36f664c60e56f');
  assert.equal(historical[0]?.noticeCode,'L1414849');
  assert.equal(historical[0]?.publishedAt,'2014-11-11');
  assert.equal(historical[0]?.startDate,'2014-11-12');
  assert.equal(historical[0]?.endDate,'2014-11-28');
  assert.match(historical[0]?.note??'',/fifteen business days/);
  assert.match(historical[0]?.note??'',/José Javier Echeverría Martínez/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,5);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'4f0e7fcba0904000809fe32d4fc4d2819ec2d6a14873b271fa0c1cb3f72e886e');
  assert.equal(bon?.titleSearchSha256,'2985aa30649745e7b0ffa90e9b1a824dbbe54db827828b3c2bcf8b5088ce997a');
  assert.equal(bon?.municipalOrganoNotices.length,5);
  assert.equal(bon?.municipalTitleNotices.length,0);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),[
    'L2206471','L0901602','L0818957','L0805130','L0715796',
  ]);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2022/92/62');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'e4e81955290a68230d0e927caa679b5c2b199622c8347d7ce44e27062054b258');
  assert.match(bon?.municipalOrganoNotices[0]?.note??'',/separate agrupación/);
  assert.match(bon?.municipalOrganoNotices[4]?.note??'',/staff-template notice, not a selection call/);
  assert.match(bon?.note??'',/L1414849/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1480000');
  assert.equal(review?.directorySha256,'59dc727ec785e6a3583c9ffc5383b020bab91fabdd5bab12f9db7796c5f9e3ef');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'https://www.legaria.es/portal/');
  assert.equal(review?.municipalHomepageOutcome,'connection-timeout-2026-12-24-http-redirects-to-https-timeout');
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable municipal employment listing was verified/);
  assert.equal(review?.electronicOfficeUrl,'https://legaria.sedelectronica.es/info.0');
  assert.equal(review?.electronicOfficeOutcome,'redirect-loop-and-board-disallowed-by-robots');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://legaria.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.match(review?.electronicOfficeRobotsNote??'',/notice board/);
});

test('Legaria accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseLegariaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseLegariaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseLegariaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseLegariaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'LEGARIA',
    'LEGARIA / LEGARIA',
    'LEGARIA/LEGARIA',
    'AYUNTAMIENTO DE LEGARIA',
    'AYUNTAMIENTO DE LEGARIA / LEGARIA',
    'AYUNTAMIENTO DE LEGARIA/LEGARIA',
    'LEGARIAKO UDALA',
    'UDALA DE LEGARIA',
    'Ayuntamiento de Legaria',
    'Legaria (Navarra)',
    'Ayuntamiento de Legaria (Navarra)',
    'Legariako Udala',
    'Ayuntamiento de la Villa de Legaria',
  ])
    assert.equal(parseLegariaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Agrupación de Ayuntamientos de Legaria, Oco, Etayo y Olejua',
    'Mancomunidad de la Comarca de Pamplona',
    'Ayuntamiento de Oco',
    'Ayuntamiento de Etayo',
    'Ayuntamiento de Olejua',
    'Concejo de Legaria',
    'Legaria del Campo',
    'Ayuntamiento de Legaria de Otro',
    'Legaria / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseLegariaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Legaria maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseLegariaSearch(cardAdmin())[0];
  const call=parseLegariaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'legaria');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Legaria');
  assert.equal(call.location,'Legaria');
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
    ['https://www.legaria.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseLegariaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseLegariaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Agrupación de Ayuntamientos de Legaria, Oco, Etayo y Olejua',
    'Mancomunidad de la Comarca de Pamplona',
    'Concejo de Legaria',
    'Ayuntamiento de Oco',
    'Ayuntamiento de Legaria de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseLegariaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Legaria keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseLegariaSearch(cardLegacy())[0];
  const mismatched=parseLegariaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Legaria'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Legaria');
  assert.equal(mismatched.organization,'Ayuntamiento de Legaria');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseLegariaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Legaria',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseLegariaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Legaria'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseLegariaSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE LEGARIA (Legaria - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseLegariaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseLegariaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Legaria',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeLegariaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeLegariaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Legaria rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeLegaria(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Legaria accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(LEGARIA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeLegaria(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [LEGARIA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...LEGARIA_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeLegaria(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
