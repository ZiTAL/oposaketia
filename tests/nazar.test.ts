import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  NAZAR_IVAP_SEARCH,
  AYUNTAMIENTO_DE_NAZAR_IVAP_SEARCH,
  NAZARKO_UDALA_IVAP_SEARCH,
  UDALA_DE_NAZAR_IVAP_SEARCH,
  NAZAR_NAZAR_IVAP_SEARCH,
  NAZAR_NAZAR_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_NAZAR_NAZAR_IVAP_SEARCH,
  AYUNTAMIENTO_DE_NAZAR_NAZAR_UNSPACED_IVAP_SEARCH,
  NAZAR_IVAP_SEARCHES,
  parseNazarSearch,
  parseNazarDetail,
  dedupeNazarCalls,
  scrapeNazar,
} from '../scripts/scrapers/nazar';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-nazar/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/nazar_peon/es_def/adjuntos/Temario_Nazar.pdf';
const municipalBasesHttp='http://nazar.sedelectronica.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE NAZAR')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Nazar - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Nazar',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Nazar Ofertante: Ayuntamiento de Nazar (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE NAZAR')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Nazar'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Nazar IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(NAZAR_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'NAZAR','AYUNTAMIENTO%20DE%20NAZAR',
    'NAZARKO%20UDALA','UDALA%20DE%20NAZAR',
    'NAZAR%20%2F%20NAZAR','NAZAR%2FNAZAR',
    'AYUNTAMIENTO%20DE%20NAZAR%20%2F%20NAZAR','AYUNTAMIENTO%20DE%20NAZAR%2FNAZAR',
  ];
  const urls=[
    NAZAR_IVAP_SEARCH,AYUNTAMIENTO_DE_NAZAR_IVAP_SEARCH,
    NAZARKO_UDALA_IVAP_SEARCH,UDALA_DE_NAZAR_IVAP_SEARCH,
    NAZAR_NAZAR_IVAP_SEARCH,NAZAR_NAZAR_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_NAZAR_NAZAR_IVAP_SEARCH,AYUNTAMIENTO_DE_NAZAR_NAZAR_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(NAZAR_IVAP_SEARCHES.length,8);
  assert.deepEqual([...NAZAR_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('nazar'));
  const source=sources.find(item=>item.id==='nazar');
  assert.equal(source?.url,NAZAR_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Ayuntamientos de Mendaza, Mirafuentes y Nazar/);
  assert.match(source?.coverage??'',/NAZARKO UDALA/);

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
  const entry=entries.find(item=>item.id==='municipality-navarra-182');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('nazar'));
  assert.equal(entry?.officialEmploymentUrl,NAZAR_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/zortzi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2014ko Juez de Paz/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,NAZAR_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,NAZAR_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['nazar']);
  assert.match(review?.priorReview??'',/2026-12-02T02:01:16Z/);
  assert.match(review?.priorReview??'',/no-municipal-call-verified/);
  assert.match(review?.note??'',/eight exact sponsor labels/);
  assert.match(review?.note??'',/Agrupación de Ayuntamientos de Mendaza, Mirafuentes y Nazar/);
  assert.match(review?.note??'',/BON 2014\/81\/35/);
  assert.match(review?.note??'',/L1405923/);
  assert.match(review?.note??'',/L2417980/);
  assert.match(review?.note??'',/4 historical notices for organizer NAZAR/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,NAZAR_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'7987943c6bf70837599709060203c3086f6c51a9bf557b6cd8e239201829eaff');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.NAZAR;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'72e50add75665e68155d5f08524f82f8db01a6750fd52fb3316962babf66fba3');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,8);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'NAZAR','AYUNTAMIENTO DE NAZAR','NAZARKO UDALA','UDALA DE NAZAR',
    'NAZAR / NAZAR','NAZAR/NAZAR','AYUNTAMIENTO DE NAZAR / NAZAR','AYUNTAMIENTO DE NAZAR/NAZAR',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'58dd233c5ff170f5af6677d631a784089b818b28b88e7c1ff02906922de75ded');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'f2ce6466d407c628c226d8ff3a675c983293fc6c4642912642ce957ec167f01c');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchUrl,NAZARKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'de9258d6eb00683cfce0ba04c07ba6ec5809b499de57de69febc6e785086ae06');
  assert.equal(review?.ivapSearchVariants?.[2]?.allTimeSearchSha256,'2e24f650f8f89a200dd797b1601d07175ae588e9a142d06654177421b40dcd9f');
  assert.equal(review?.ivapSearchVariants?.[3]?.activeSearchUrl,UDALA_DE_NAZAR_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchUrl,NAZAR_NAZAR_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchSha256,'7f8449915e1fb8bd1aa123d8383d1e3c76fb28dbcff4d3c2e2a0af2f1a6ed709');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchUrl,NAZAR_NAZAR_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'ec5cf22b8b44f1f416d2bf75a9337ba5aeb2cdc6bb8b037ed16ee430cdbc0c44');
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchUrl,AYUNTAMIENTO_DE_NAZAR_NAZAR_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchSha256,'c0422b47843b50016793cde485170670a6caa7c773e3d8a2750528689f5f8f26');
  assert.equal(review?.ivapSearchVariants?.[7]?.allTimeSearchSha256,'a8d5b15bcab44b2c2fb8fa6e04c90965bee383d89c38badcbefddf7e4fd4c183');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,1);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2014);
  assert.equal(historical[0]?.title,'Vacante Juez de Paz titular y vacante.');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/-vacante-juez-de-paz-titular-y-vacante/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'4af61e27a4845ee9213cb1512a13c7f48106a8ad785f2be711178e38086a45ef');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/2014_nazar_juezdepaz/es_def/data/es_r01dpd145ac55d96c188912999a4b6cbb1c35ae40');
  assert.equal(historical[0]?.dataSha256,'bc7bc598e8282bdb84c64f2e35468d73c935aaf40090849154a83123bfb37bf5');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/81/35');
  assert.equal(historical[0]?.bulletinSha256,'0a7223cd75e3de75f1ee4bf7bb84e709233f6b601abcdb6040059d41ce391b2e');
  assert.equal(historical[0]?.noticeCode,'L1405923');
  assert.equal(historical[0]?.publishedAt,'2014-04-28');
  assert.equal(historical[0]?.startDate,'2014-04-30');
  assert.equal(historical[0]?.endDate,'2014-05-17');
  assert.match(historical[0]?.note??'',/fifteen business days/);
  assert.match(historical[0]?.note??'',/Alfredo Montoya Bujanda/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,4);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'ac309f64c2b142f92aee02d81572f0090d5c89f09327743e9616d7dc626c9cb6');
  assert.equal(bon?.titleSearchSha256,'5a81fb4f8777a8e351bdbd31e92b367e21df41496a6f7edc450b42f12bb2c002');
  assert.equal(bon?.municipalOrganoNotices.length,4);
  assert.equal(bon?.municipalTitleNotices.length,0);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),[
    'L2417980','L2415460','L2410812','L2409795',
  ]);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2024/258/84');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'7c6c54eab7bffeaf13adbfc7d5beece848b86f55ad462fd3e94427a4166a0188');
  assert.equal(bon?.municipalOrganoNotices[2]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2024/152/60');
  assert.equal(bon?.municipalOrganoNotices[2]?.sha256,'ba491cc05bf53c16ea783bb82d15aaac81c2a4b132cec89325e69051e00214e7');
  assert.match(bon?.municipalOrganoNotices[0]?.note??'',/separate Agrupación de Ayuntamientos/);
  assert.match(bon?.municipalOrganoNotices[2]?.note??'',/historical grouping call/i);
  assert.match(bon?.note??'',/L1405923/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1820000');
  assert.equal(review?.directorySha256,'08dc1ef92206eae98d4ec94840b68904357125cb65b56338db3c1565634e2e4a');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'https://www.nazar.es/');
  assert.equal(review?.municipalHomepageOutcome,'connection-reset-or-timeout-2026-12-28');
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable municipal employment listing was verified/);
  assert.match(review?.municipalEmploymentListingNote??'',/Agrupación de Ayuntamientos de Mendaza, Mirafuentes y Nazar/);
  assert.equal(review?.electronicOfficeUrl,'https://nazar.sedelectronica.es/');
  assert.equal(review?.electronicOfficeOutcome,'generic-sede-electronica-indeterminada-board-disallowed-by-robots');
  assert.equal(review?.electronicOfficeSha256,'d97aad9cf0d17e362084a4c8d98efcc8da81ce323e30ca7ab7561e0a3e2c926f');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://nazar.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.match(review?.electronicOfficeRobotsNote??'',/notice board/);
});

test('Nazar accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseNazarSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseNazarSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseNazarSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseNazarSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'NAZAR',
    'NAZAR / NAZAR',
    'NAZAR/NAZAR',
    'AYUNTAMIENTO DE NAZAR',
    'AYUNTAMIENTO DE NAZAR / NAZAR',
    'AYUNTAMIENTO DE NAZAR/NAZAR',
    'NAZARKO UDALA',
    'UDALA DE NAZAR',
    'Ayuntamiento de Nazar',
    'Nazar (Navarra)',
    'Ayuntamiento de Nazar (Navarra)',
    'Nazarko Udala',
    'Ayuntamiento de la Villa de Nazar',
  ])
    assert.equal(parseNazarSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Agrupación de Ayuntamientos de Mendaza, Mirafuentes y Nazar',
    'Agrupación de Ayuntamientos de Mendaza y Mirafuentes',
    'Mancomunidad de la Comarca de Pamplona',
    'Ayuntamiento de Mendaza',
    'Ayuntamiento de Mirafuentes',
    'Concejo de Nazar',
    'Nazar de Otro',
    'Nazar / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseNazarSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Nazar maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseNazarSearch(cardAdmin())[0];
  const call=parseNazarDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'nazar');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Nazar');
  assert.equal(call.location,'Nazar');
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
    ['https://nazar.sedelectronica.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseNazarDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseNazarDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Agrupación de Ayuntamientos de Mendaza, Mirafuentes y Nazar',
    'Mancomunidad de la Comarca de Pamplona',
    'Concejo de Nazar',
    'Ayuntamiento de Mendaza',
    'Ayuntamiento de Mirafuentes',
    'Nazar de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseNazarDetail(detailStructured(offerer),listing,now),offerer);
});

test('Nazar keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseNazarSearch(cardLegacy())[0];
  const mismatched=parseNazarDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Nazar'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Nazar');
  assert.equal(mismatched.organization,'Ayuntamiento de Nazar');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseNazarDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Nazar',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseNazarDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Nazar'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseNazarSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE NAZAR (Nazar - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseNazarDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseNazarDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Nazar',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeNazarCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeNazarCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Nazar rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeNazar(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Nazar accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(NAZAR_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeNazar(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [NAZAR_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...NAZAR_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeNazar(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
