import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  LEGARDA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LEGARDA_IVAP_SEARCH,
  LEGARDAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_LEGARDA_IVAP_SEARCH,
  LEGARDA_LEGARDA_IVAP_SEARCH,
  LEGARDA_LEGARDA_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LEGARDA_LEGARDA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LEGARDA_LEGARDA_UNSPACED_IVAP_SEARCH,
  LEGARDA_IVAP_SEARCHES,
  parseLegardaSearch,
  parseLegardaDetail,
  dedupeLegardaCalls,
  scrapeLegarda,
} from '../scripts/scrapers/legarda';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-legarda/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/legarda_peon/es_def/adjuntos/Temario_Legarda.pdf';
const municipalBasesHttp='http://www.legarda.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE LEGARDA')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Legarda - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Legarda',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Legarda Ofertante: Ayuntamiento de Legarda (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE LEGARDA')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Legarda'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Legarda IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(LEGARDA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'LEGARDA','AYUNTAMIENTO%20DE%20LEGARDA','LEGARDAKO%20UDALA','UDALA%20DE%20LEGARDA',
    'LEGARDA%20%2F%20LEGARDA','LEGARDA%2FLEGARDA',
    'AYUNTAMIENTO%20DE%20LEGARDA%20%2F%20LEGARDA','AYUNTAMIENTO%20DE%20LEGARDA%2FLEGARDA',
  ];
  const urls=[
    LEGARDA_IVAP_SEARCH,AYUNTAMIENTO_DE_LEGARDA_IVAP_SEARCH,LEGARDAKO_UDALA_IVAP_SEARCH,UDALA_DE_LEGARDA_IVAP_SEARCH,
    LEGARDA_LEGARDA_IVAP_SEARCH,LEGARDA_LEGARDA_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_LEGARDA_LEGARDA_IVAP_SEARCH,AYUNTAMIENTO_DE_LEGARDA_LEGARDA_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(LEGARDA_IVAP_SEARCHES.length,8);
  assert.deepEqual([...LEGARDA_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('legarda'));
  const source=sources.find(item=>item.id==='legarda');
  assert.equal(source?.url,LEGARDA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Administrativos Valdizarbe/);
  assert.match(source?.coverage??'',/LEGARDAKO UDALA/);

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
  const entry=entries.find(item=>item.id==='municipality-navarra-147');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('legarda'));
  assert.equal(entry?.officialEmploymentUrl,LEGARDA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  assert.match(entry?.note??'',/zortzi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2016ko Juez de Paz/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,LEGARDA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,LEGARDA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['legarda']);
  assert.match(review?.priorReview??'',/2026-12-01T19:12:51Z/);
  assert.match(review?.priorReview??'',/no-municipal-call-verified/);
  assert.match(review?.note??'',/eight exact sponsor labels/);
  assert.match(review?.note??'',/Mancomunidad de Servicios Administrativos Valdizarbe/);
  assert.match(review?.note??'',/BON 2016\/59\/25/);
  assert.match(review?.note??'',/L1603275/);
  assert.match(review?.note??'',/2005-2009 plantilla orgánica/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,LEGARDA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'a7cc2be7042a14e8dd5297b1aafd973b0535b81c22afad48aac7cdf5b107544a');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.LEGARDA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'dd037915ed27b24471da70993969b3b8d4b6d357f3fbc8ad6f69dd1d9106ed66');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,8);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'LEGARDA','AYUNTAMIENTO DE LEGARDA','LEGARDAKO UDALA','UDALA DE LEGARDA',
    'LEGARDA / LEGARDA','LEGARDA/LEGARDA','AYUNTAMIENTO DE LEGARDA / LEGARDA','AYUNTAMIENTO DE LEGARDA/LEGARDA',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'864c41931eb7707c445c0c5c0c961e719047dd33a1e403316690dbae97d32137');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'58ba5289901f7b721b5cd8a5d328b6dd93c6a2320bc086c9e2e6c5f0c1aa2464');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchUrl,LEGARDAKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'17336c25090aeba1967dc315eafb5452c5a5e509ea0a98ab29e19fd01839a6be');
  assert.equal(review?.ivapSearchVariants?.[2]?.allTimeSearchSha256,'a0f179b24a9787ec1ec9723d9379e59205b2f986b13200dd7c4a67dac971a664');
  assert.equal(review?.ivapSearchVariants?.[3]?.activeSearchSha256,'e5b62e232cbee3e3e12bf26533b17375bec1b6e14e6d7af6539307484512a9f5');
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchUrl,AYUNTAMIENTO_DE_LEGARDA_LEGARDA_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchSha256,'e0cb7b3833d309ee8127da5037ea6c33fa8d97f4505d5cfaa62b7dc85c7b6cd2');
  assert.equal(review?.ivapSearchVariants?.[7]?.allTimeSearchSha256,'b33ead4e49349bc23a1d81f83552d4edaa36c8b256b0050bb2dd94e0a0b8aa8d');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2016);
  assert.equal(historical[0]?.title,'Juez de Paz titular y suplente en Legarda');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-suplente-en-legarda/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'26d0fa08af729f61b4adf5ef9007af2d16747fdc013d02b99444c281359f24cd');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/juez_paz_titu_sup_legarda/es_def/data/es_r01dtpd153c11c956c183b5674e4074649c25f12b8');
  assert.equal(historical[0]?.dataSha256,'5621bb7fa08af31de02be1408a1b76744f83541e18858feb7fea3202420159e4');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2016/59/25');
  assert.equal(historical[0]?.bulletinSha256,'507041c71476cdf7bd5be57d1111e774a0d03c2a4017aa3453bd35936a677df4');
  assert.equal(historical[0]?.noticeCode,'L1603275');
  assert.equal(historical[0]?.publishedAt,'2016-03-29');
  assert.equal(historical[0]?.startDate,'2016-03-30');
  assert.equal(historical[0]?.endDate,'2016-04-15');
  assert.match(historical[0]?.note??'',/fifteen business days/);
  assert.match(historical[0]?.note??'',/Silvestre Belzunegui Otano/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,9);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'6fecb5cd621dbe21d397bfa07e128d69709e95b08f3db642a902ead94ff80796');
  assert.equal(bon?.titleSearchSha256,'f700ffb98a4b65b7bd3f0074eb6ad34421911124951aef23ce760bd2ca93bdbc');
  assert.equal(bon?.municipalOrganoNotices.length,9);
  assert.equal(bon?.municipalTitleNotices.length,0);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),[
    'L0819169','L0816511','L0801647','L0719524','L0705690','L0702440','L0602914','L0600363','L0511372',
  ]);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2009/6/44');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'d959ac264336f8df3cfc307ded0e4a580c354f9c3332b9010de269845c787277');
  assert.match(bon?.municipalOrganoNotices[0]?.note??'',/staff-template notice, not a selection call/);
  assert.match(bon?.municipalOrganoNotices[8]?.note??'',/concurso oposición/);
  assert.match(bon?.note??'',/L1603275/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1470000');
  assert.equal(review?.directorySha256,'82dff9bf702e45b79a6564ab33acecf815cf8d476373c62c349c63291bbfb4d5');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'http://www.legarda.es/');
  assert.equal(review?.municipalHomepageSha256,'25dfca52139f816b14aeae7195a665ecc96aea97960cd2ee62e55dfe9dde58d4');
  assert.equal(review?.municipalHomepageOutcome,'http-ok-https-connection-reset');
  assert.equal(review?.municipalRobotsUrl,'http://www.legarda.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'f3262decd0bebf90adeb60ba4aa19871fe8f7af313c5f44aafdef965a7739e0d');
  assert.equal(review?.municipalRobotsOutcome,'http-ok');
  assert.equal(review?.municipalEmploymentPageUrl,'http://www.legarda.es/proceso-extraordinario-de-estabilizacion-y-consolidacion-de-empleo-temporal/');
  assert.equal(review?.municipalEmploymentPageSha256,'316f0936a09ce34e63331329c2756aac0682564ee28c3c236039bd795c1d7b0a');
  assert.equal(review?.municipalPageSitemapSha256,'d976c7fa6edfa90b53e33c464a52b0804041cb7dc71363b5cef53d82c93a3762');
  assert.equal(review?.municipalPostSitemapUrl,'http://www.legarda.es/post-sitemap.xml');
  assert.equal(review?.municipalPostSitemapSha256,'9b1f3a44482679747076aa62db8933423c9af5957c6743bd0c8a77f609468abe');
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable municipal employment listing was verified/);
  assert.equal(review?.electronicOfficeUrl,'https://legarda.sedelectronica.es/info.0');
  assert.equal(review?.electronicOfficeOutcome,'redirect-loop-and-board-disallowed-by-robots');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://legarda.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.match(review?.electronicOfficeRobotsNote??'',/notice board/);
});

test('Legarda accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseLegardaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseLegardaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseLegardaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseLegardaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'LEGARDA',
    'LEGARDA / LEGARDA',
    'LEGARDA/LEGARDA',
    'AYUNTAMIENTO DE LEGARDA',
    'AYUNTAMIENTO DE LEGARDA / LEGARDA',
    'AYUNTAMIENTO DE LEGARDA/LEGARDA',
    'LEGARDAKO UDALA',
    'UDALA DE LEGARDA',
    'Ayuntamiento de Legarda',
    'Legarda (Navarra)',
    'Ayuntamiento de Legarda (Navarra)',
    'Legardako Udala',
    'Ayuntamiento de la Villa de Legarda',
  ])
    assert.equal(parseLegardaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Servicios Administrativos Valdizarbe',
    'Mancomunidad de la Comarca de Pamplona',
    'Ayuntamiento de Obanos',
    'Ayuntamiento de Uterga',
    'Concejo de Legarda',
    'Agrupación de Ayuntamientos de Obanos, Legarda y Uterga',
    'Legarda del Campo',
    'Ayuntamiento de Legarda de Otro',
    'Legarda / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseLegardaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Legarda maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseLegardaSearch(cardAdmin())[0];
  const call=parseLegardaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'legarda');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Legarda');
  assert.equal(call.location,'Legarda');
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
    ['https://www.legarda.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseLegardaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseLegardaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Mancomunidad de Servicios Administrativos Valdizarbe',
    'Mancomunidad de la Comarca de Pamplona',
    'Concejo de Legarda',
    'Ayuntamiento de Obanos',
    'Ayuntamiento de Legarda de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseLegardaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Legarda keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseLegardaSearch(cardLegacy())[0];
  const mismatched=parseLegardaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Legarda'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Legarda');
  assert.equal(mismatched.organization,'Ayuntamiento de Legarda');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseLegardaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Legarda',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseLegardaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Legarda'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseLegardaSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE LEGARDA (Legarda - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseLegardaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseLegardaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Legarda',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeLegardaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeLegardaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Legarda rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeLegarda(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Legarda accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(LEGARDA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeLegarda(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [LEGARDA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...LEGARDA_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeLegarda(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
