import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  LAZAGURRIA_IVAP_SEARCH,
  LAZAGURRIA_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LAZAGURRIA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LAZAGURRIA_UNACCENTED_IVAP_SEARCH,
  LAZAGURRIAKO_UDALA_IVAP_SEARCH,
  LAZAGURRIAKO_UDALA_UNACCENTED_IVAP_SEARCH,
  UDALA_DE_LAZAGURRIA_IVAP_SEARCH,
  UDALA_DE_LAZAGURRIA_UNACCENTED_IVAP_SEARCH,
  LAZAGURRIA_LAZAGURRIA_IVAP_SEARCH,
  LAZAGURRIA_LAZAGURRIA_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LAZAGURRIA_LAZAGURRIA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LAZAGURRIA_LAZAGURRIA_UNACCENTED_IVAP_SEARCH,
  LAZAGURRIA_IVAP_SEARCHES,
  parseLazagurriaSearch,
  parseLazagurriaDetail,
  dedupeLazagurriaCalls,
  scrapeLazagurria,
} from '../scripts/scrapers/lazagurria';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-lazagurria/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/120/Anuncio-22/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/lazagurria_aux_adm/es_def/adjuntos/Temario_Lazagurria.pdf';
const municipalBasesHttp='http://www.lazagurria.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE LAZAGURRÍA')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Lazagurría - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionario/a Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Lazagurría',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Lazagurría Ofertante: Ayuntamiento de Lazagurría (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE LAZAGURRÍA')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Lazagurría'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Lazagurría IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(LAZAGURRIA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'LAZAGURR%C3%8DA',
    'LAZAGURRIA',
    'AYUNTAMIENTO%20DE%20LAZAGURR%C3%8DA',
    'AYUNTAMIENTO%20DE%20LAZAGURRIA',
    'LAZAGURR%C3%8DAKO%20UDALA',
    'LAZAGURRIAKO%20UDALA',
    'UDALA%20DE%20LAZAGURR%C3%8DA',
    'UDALA%20DE%20LAZAGURRIA',
    'LAZAGURR%C3%8DA%20%2F%20LAZAGURR%C3%8DA',
    'LAZAGURRIA%20%2F%20LAZAGURRIA',
    'AYUNTAMIENTO%20DE%20LAZAGURR%C3%8DA%20%2F%20LAZAGURR%C3%8DA',
    'AYUNTAMIENTO%20DE%20LAZAGURRIA%20%2F%20LAZAGURRIA',
  ];
  const urls=[LAZAGURRIA_IVAP_SEARCH,LAZAGURRIA_UNACCENTED_IVAP_SEARCH,AYUNTAMIENTO_DE_LAZAGURRIA_IVAP_SEARCH,AYUNTAMIENTO_DE_LAZAGURRIA_UNACCENTED_IVAP_SEARCH,LAZAGURRIAKO_UDALA_IVAP_SEARCH,LAZAGURRIAKO_UDALA_UNACCENTED_IVAP_SEARCH,UDALA_DE_LAZAGURRIA_IVAP_SEARCH,UDALA_DE_LAZAGURRIA_UNACCENTED_IVAP_SEARCH,LAZAGURRIA_LAZAGURRIA_IVAP_SEARCH,LAZAGURRIA_LAZAGURRIA_UNACCENTED_IVAP_SEARCH,AYUNTAMIENTO_DE_LAZAGURRIA_LAZAGURRIA_IVAP_SEARCH,AYUNTAMIENTO_DE_LAZAGURRIA_LAZAGURRIA_UNACCENTED_IVAP_SEARCH];
  assert.equal(LAZAGURRIA_IVAP_SEARCHES.length,12);
  assert.deepEqual([...LAZAGURRIA_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('lazagurria'));
  const source=sources.find(item=>item.id==='lazagurria');
  assert.equal(source?.url,LAZAGURRIA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Sociales de Lazagurría, Lodosa, Mendavia, Sartaguda y Sesma/);
  assert.match(source?.coverage??'',/Mancomunidad de Montejurra/);
  assert.match(source?.coverage??'',/Lazagurríako Udala/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;note?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;
      officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;officialDataCatalogSeparateMatches?:number;
      officialDataCatalogSeparateRecords?:{title:string;sponsor:string;startDate:string;endDate:string;detailUrl:string;detailSha256:string;dataUrl:string;dataSha256:string;note:string}[];
      officialHistoricalCalls?:{year:number;title:string;bulletinUrl:string;bulletinSha256:string;noticeCode:string;publishedDate:string;vacancy?:Record<string,string|number>;procedure?:string;appointment?:{bulletinUrl:string;bulletinSha256:string;noticeCode:string;publishedDate:string;note:string};note:string}[];
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;municipalRobotsOutcome?:string;
      municipalTablonUrl?:string;municipalTablonSha256?:string;
      municipalEmploymentListingNote?:string;
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;unaccentedOrganoSearchSha256?:string;contentSearchRawResults?:number;contentSearchSha256?:string;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];note:string};
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeBoardUrl?:string;electronicOfficeBoardSha256?:string;electronicOfficeBoardNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-145');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('lazagurria'));
  assert.equal(entry?.officialEmploymentUrl,LAZAGURRIA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,LAZAGURRIA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,LAZAGURRIA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['lazagurria']);
  assert.match(review?.priorReview??'',/2026-12-01T09:10:00Z/);
  assert.match(review?.priorReview??'',/no-municipal-call-verified/);
  assert.match(review?.priorReview??'',/No staff selection call with official bases was verified/);
  assert.match(review?.note??'',/twelve exact sponsor labels/);
  assert.match(review?.note??'',/Mancomunidad de Servicios Sociales de Lazagurría, Lodosa, Mendavia, Sartaguda y Sesma/);
  assert.match(review?.note??'',/Mancomunidad de Montejurra/);
  assert.match(review?.note??'',/BON 2022\/237\/17/);
  assert.match(review?.note??'',/L2215321/);
  assert.match(review?.note??'',/BON 2023\/34\/19/);
  assert.match(review?.note??'',/L2302300/);
  assert.match(review?.note??'',/BON 2022\/92\/61/);
  assert.match(review?.note??'',/L2206533/);
  assert.match(review?.note??'',/redirects \/ to \/info/);
  assert.match(review?.note??'',/No dedicated reusable municipal employment listing was verified/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,LAZAGURRIA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'32fe7299804bcf0c0e54c68757adf459836e2c114a18d452843bee94c34a593b');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.LAZAGURR%C3%8DA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'17a6a3e62485c6bdb699b5047bdccacdb16463139e6125b503e5853cd9061327');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,12);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'LAZAGURRÍA','LAZAGURRIA','AYUNTAMIENTO DE LAZAGURRÍA','AYUNTAMIENTO DE LAZAGURRIA',
    'LAZAGURRÍAKO UDALA','LAZAGURRIAKO UDALA','UDALA DE LAZAGURRÍA','UDALA DE LAZAGURRIA',
    'LAZAGURRÍA / LAZAGURRÍA','LAZAGURRIA / LAZAGURRIA',
    'AYUNTAMIENTO DE LAZAGURRÍA / LAZAGURRÍA','AYUNTAMIENTO DE LAZAGURRIA / LAZAGURRIA',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchUrl,LAZAGURRIA_UNACCENTED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'735aa316e495117b88a33be268d4c17e38f2056733158511749129c138b0ccfa');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'19c0ad4690bfef730e54b084d3e7038aa97be5c0563c68e1e3f9e8ed4772c834');
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchUrl,LAZAGURRIAKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchSha256,'3e1727634fc76b6646345a7cf7bff2cdf38b2c5fc44ada56c75c09fc84b09d14');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'6ebec161b13ffa24689bf20d38a726b1be842ff1e7d72b7a287f817dc0249fdb');
  assert.equal(review?.ivapSearchVariants?.[5]?.allTimeSearchSha256,'f96c0f28a4976f14c5e7e20533ef2752a6ce59e310e17ae3f844df7a9a9fd0d5');
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchUrl,AYUNTAMIENTO_DE_LAZAGURRIA_LAZAGURRIA_UNACCENTED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchSha256,'ac57dc0ac47597b1dad283bf9866826b3f1152948a27cd073898abccb2a449ff');
  assert.equal(review?.ivapSearchVariants?.[11]?.allTimeSearchSha256,'a09d90ebfefacb551cbf0361036dd0df82431a70f525b581fe54b01223946df2');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  assert.equal(review?.officialDataCatalogSeparateMatches,1);
  assert.equal(review?.officialDataCatalogSeparateRecords?.length,1);
  assert.match(review?.officialDataCatalogSeparateRecords?.[0]?.sponsor??'',/Mancomunidad de Servicios Sociales de Base de Lazagurría/);
  assert.equal(review?.officialDataCatalogSeparateRecords?.[0]?.startDate,'2022-02-25');
  assert.equal(review?.officialDataCatalogSeparateRecords?.[0]?.endDate,'2022-03-27');
  assert.equal(review?.officialDataCatalogSeparateRecords?.[0]?.detailSha256,'951398ae663c6043f30ff29d0f7006e98e0842ced22898e9b41f867cdac84b42');
  assert.equal(review?.officialDataCatalogSeparateRecords?.[0]?.dataSha256,'f25cfbc4b66bc8fe3bcf07ad10c5cb3a24e145c2702e68a36c606461a0fe4b85');
  assert.equal(review?.officialHistoricalCalls?.length,1);
  const call=review?.officialHistoricalCalls?.[0];
  assert.equal(call?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2022/237/17');
  assert.equal(call?.noticeCode,'L2215321');
  assert.equal(call?.publishedDate,'2022-11-28');
  assert.equal(call?.vacancy?.title,'Empleado de Servicios Múltiples');
  assert.equal(call?.vacancy?.level,'E');
  assert.equal(call?.vacancy?.workingDay,'Jornada parcial');
  assert.equal(call?.vacancy?.requiredQualification,'Certificado de Escolaridad o Equivalente');
  assert.equal(call?.vacancy?.places,1);
  assert.equal(call?.appointment?.noticeCode,'L2302300');
  assert.equal(call?.appointment?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2023/34/19');
  assert.match(call?.appointment?.note??'',/Soraya Baquedano Diaz/);
  assert.equal(review?.directoryUrl,'https://www.navarra.es/es/buscador-de-entidades-locales/-/detalle/2339');
  assert.equal(review?.directorySha256,'1e0300234f10346aff210a1c8dffeec64f6a11ab86f24295075971f6c65217f6');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'https://www.lazagurria.es/');
  assert.equal(review?.municipalHomepageSha256,'067b18f1b0fc77905e43011ceb465ce11343a56e5b0421272f5bd54870e591c2');
  assert.equal(review?.municipalRobotsUrl,'https://www.lazagurria.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'d5a89e26beae0bc03ad18a0b0d1d3d75f87c32047879d25da11970cb5c4662a3');
  assert.equal(review?.municipalRobotsOutcome,'not-found-404');
  assert.equal(review?.municipalTablonUrl,'https://www.lazagurria.es/es/tablon-anuncios.php');
  assert.equal(review?.municipalTablonSha256,'d616f18edd9d9502a4fad099a0fa011b656f795862792e77f9baae9aa60b1d9f');
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable municipal employment listing was verified/);
  const bonSearch=review?.bonSearch;
  assert.equal(bonSearch?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bonSearch?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bonSearch?.municipalOrganoResults,35);
  assert.equal(bonSearch?.municipalTitleResults,6);
  assert.equal(bonSearch?.organoSearchSha256,'394518cf984150121024055fa5658bbfff29a3683c711cf5eca3ec3592905fd0');
  assert.equal(bonSearch?.titleSearchSha256,'66ceb563346fba0f84274f70e442e2256e0f90e3e7591c15aa50640bcf6c5df5');
  assert.equal(bonSearch?.unaccentedOrganoSearchSha256,'9f522344436575d29b101b6d50c9e4f96e21be61524bd0f0879d086ade77e4fe');
  assert.equal(bonSearch?.contentSearchRawResults,86);
  assert.equal(bonSearch?.contentSearchSha256,'24f3580f58a42039f486830d8736530eba94a1937b38f728ef3dcbfee693034d');
  assert.equal(bonSearch?.municipalOrganoNotices?.length,8);
  assert.deepEqual(bonSearch?.municipalOrganoNotices?.map(row=>row.noticeCode),['L2215321','L2302300','L2206533','L0806968','L0710021','L0611988','L0516592','L0407642']);
  assert.equal(bonSearch?.municipalOrganoNotices?.[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2022/237/17');
  assert.equal(bonSearch?.municipalOrganoNotices?.[0]?.sha256,'eeb78fa8981683343719302b05c961790481b1b7f43cf427700b159fd8028932');
  assert.match(bonSearch?.municipalOrganoNotices?.[0]?.note??'',/fifteen natural days/);
  assert.match(bonSearch?.municipalOrganoNotices?.[4]?.note??'',/2007 plantilla orgánica/);
  assert.match(bonSearch?.note??'',/27 by the separate Mancomunidad/);
  assert.equal(review?.electronicOfficeUrl,'https://lazagurria.sedelectronica.es/');
  assert.equal(review?.electronicOfficeOutcome,'redirect-loop-and-board-disallowed-by-robots');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://lazagurria.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.equal(review?.electronicOfficeBoardUrl,'https://lazagurria.sedelectronica.es/board');
  assert.equal(review?.electronicOfficeBoardSha256,'32769302188862e43104ab9b9b180f3703cfabf5905e72e729cc8b120f51471a');
  assert.match(review?.electronicOfficeBoardNote??'',/not a staff call/);
});

test('Lazagurría accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseLazagurriaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseLazagurriaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseLazagurriaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseLazagurriaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'LAZAGURRÍA',
    'LAZAGURRIA',
    'AYUNTAMIENTO DE LAZAGURRÍA',
    'AYUNTAMIENTO DE LAZAGURRIA',
    'LAZAGURRÍAKO UDALA',
    'LAZAGURRIAKO UDALA',
    'UDALA DE LAZAGURRÍA',
    'UDALA DE LAZAGURRIA',
    'LAZAGURRÍA / LAZAGURRÍA',
    'LAZAGURRIA / LAZAGURRIA',
    'AYUNTAMIENTO DE LAZAGURRÍA / LAZAGURRÍA',
    'AYUNTAMIENTO DE LAZAGURRIA / LAZAGURRIA',
    'Ayuntamiento de Lazagurría',
    'Lazagurría (Navarra)',
    'Ayuntamiento de Lazagurría (Navarra)',
    'Lazagurriako Udala',
  ])
    assert.equal(parseLazagurriaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Servicios Sociales de Lazagurría, Lodosa, Mendavia, Sartaguda y Sesma',
    'Mancomunidad de Servicios Sociales de Base de Lazagurría, Lodosa, Mendavia, Sartaguda y Sesma',
    'Mancomunidad de Montejurra',
    'Ayuntamiento de Torres del Río, Armañanzas y Lazagurría',
    'Agrupación de Servicios Administrativos de Lazagurría',
    'Concejo de Lazagurría',
    'Ayuntamiento de Lodosa',
    'Ayuntamiento de Mendavia',
    'Ayuntamiento de Lazagurría de Otro',
    'Lazagurría / Otro',
    'Ayuntamiento de Lazagurría / Lodosa',
    'Ayuntamiento de Otro',
    'Mancomunidad de Servicios Sociales de Lazagurría, Lodosa, Mendavia, Sartaguda y Sesma / Lazagurría',
  ])
    assert.throws(()=>parseLazagurriaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Lazagurría maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseLazagurriaSearch(cardAdmin())[0];
  const call=parseLazagurriaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'lazagurria');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Lazagurría');
  assert.equal(call.location,'Lazagurría');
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
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]).sort(),[
    [temario,'temario'],
    [bases,'bases'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/120/Anuncio-22/','bases'],
    ['https://www.lazagurria.es/media/2027/01/bases.pdf','bases'],
  ].sort());
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseLazagurriaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseLazagurriaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Mancomunidad de Servicios Sociales de Lazagurría, Lodosa, Mendavia, Sartaguda y Sesma','Mancomunidad de Montejurra','Ayuntamiento de Torres del Río, Armañanzas y Lazagurría','Concejo de Lazagurría','Ayuntamiento de Lodosa','Ayuntamiento de Lazagurría de Otro','Ayuntamiento de Otro'])
    assert.throws(()=>parseLazagurriaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Lazagurría keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseLazagurriaSearch(cardLegacy())[0];
  const mismatched=parseLazagurriaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Lazagurría'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Lazagurría');
  assert.equal(mismatched.organization,'Ayuntamiento de Lazagurría');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseLazagurriaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Lazagurría',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseLazagurriaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Lazagurría'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseLazagurriaSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE LAZAGURRÍA (Lazagurría - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseLazagurriaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseLazagurriaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Lazagurría',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeLazagurriaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeLazagurriaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Lazagurría rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeLazagurria(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Lazagurría accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(LAZAGURRIA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeLazagurria(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [LAZAGURRIA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
  ]);
  for(const url of LAZAGURRIA_IVAP_SEARCHES.slice(1))pages.set(url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>');
  pages.set(callUrl,detailStructured());
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeLazagurria(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
