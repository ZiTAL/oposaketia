import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  LIZOAIN_IVAP_SEARCH,
  LIZOAIN_ARRIASGOITI_IVAP_SEARCH,
  LIZOAINIBAR_ARRIASGOITI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LIZOAIN_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LIZOAIN_ARRIASGOITI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LIZOAINIBAR_ARRIASGOITI_IVAP_SEARCH,
  LIZOAIN_ARRIASGOITIKO_UDALA_IVAP_SEARCH,
  LIZOAINIBAR_ARRIASGOITIKO_UDALA_IVAP_SEARCH,
  UDALA_DE_LIZOAIN_IVAP_SEARCH,
  UDALA_DE_LIZOAIN_ARRIASGOITI_IVAP_SEARCH,
  LIZOAIN_ARRIASGOITI_LIZOAINIBAR_ARRIASGOITI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LIZOAIN_ARRIASGOITI_LIZOAINIBAR_ARRIASGOITI_IVAP_SEARCH,
  LIZOAIN_IVAP_SEARCHES,
  parseLizoainSearch,
  parseLizoainDetail,
  dedupeLizoainCalls,
  scrapeLizoainArriasgoiti,
} from '../scripts/scrapers/lizoain-arriasgoiti';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-lizoain/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/153/Anuncio-39/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/lizoain_aux_adm/es_def/adjuntos/Temario_Lizoain.pdf';
const municipalBasesHttp='http://www.izaga.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE LIZOAIN-ARRIASGOITI')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Lizoain-Arriasgoiti - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Lizoain-Arriasgoiti',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Lizoain-Arriasgoiti Ofertante: Ayuntamiento de Lizoain-Arriasgoiti (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE LIZOAIN-ARRIASGOITI / LIZOAINIBAR-ARRIASGOITI')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Lizoain-Arriasgoiti'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Lizoain-Arriasgoiti IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(LIZOAIN_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'LIZOAIN','LIZOAIN-ARRIASGOITI','LIZOAINIBAR-ARRIASGOITI',
    'AYUNTAMIENTO%20DE%20LIZOAIN','AYUNTAMIENTO%20DE%20LIZOAIN-ARRIASGOITI',
    'AYUNTAMIENTO%20DE%20LIZOAINIBAR-ARRIASGOITI','LIZOAIN-ARRIASGOITIKO%20UDALA',
    'LIZOAINIBAR-ARRIASGOITIKO%20UDALA','UDALA%20DE%20LIZOAIN','UDALA%20DE%20LIZOAIN-ARRIASGOITI',
    'LIZOAIN-ARRIASGOITI%20%2F%20LIZOAINIBAR-ARRIASGOITI',
    'AYUNTAMIENTO%20DE%20LIZOAIN-ARRIASGOITI%20%2F%20LIZOAINIBAR-ARRIASGOITI',
  ];
  const urls=[
    LIZOAIN_IVAP_SEARCH,LIZOAIN_ARRIASGOITI_IVAP_SEARCH,LIZOAINIBAR_ARRIASGOITI_IVAP_SEARCH,
    AYUNTAMIENTO_DE_LIZOAIN_IVAP_SEARCH,AYUNTAMIENTO_DE_LIZOAIN_ARRIASGOITI_IVAP_SEARCH,
    AYUNTAMIENTO_DE_LIZOAINIBAR_ARRIASGOITI_IVAP_SEARCH,LIZOAIN_ARRIASGOITIKO_UDALA_IVAP_SEARCH,
    LIZOAINIBAR_ARRIASGOITIKO_UDALA_IVAP_SEARCH,UDALA_DE_LIZOAIN_IVAP_SEARCH,
    UDALA_DE_LIZOAIN_ARRIASGOITI_IVAP_SEARCH,LIZOAIN_ARRIASGOITI_LIZOAINIBAR_ARRIASGOITI_IVAP_SEARCH,
    AYUNTAMIENTO_DE_LIZOAIN_ARRIASGOITI_LIZOAINIBAR_ARRIASGOITI_IVAP_SEARCH,
  ];
  assert.equal(LIZOAIN_IVAP_SEARCHES.length,12);
  assert.deepEqual([...LIZOAIN_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('lizoain-arriasgoiti'));
  const source=sources.find(item=>item.id==='lizoain-arriasgoiti');
  assert.equal(source?.url,LIZOAIN_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Administrativos de Izaga/);
  assert.match(source?.coverage??'',/LIZOAINIBAR-ARRIASGOITIKO UDALA/);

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
      officialDataCatalogSeparateRecords?:{year:number;title:string;sponsor:string;startDate:string;endDate:string;detailUrl:string;detailSha256:string;dataUrl:string;dataSha256:string;note:string}[];
      officialHistoricalCalls?:{year:number;title:string;detailUrl?:string;detailSha256?:string;dataUrl?:string;dataSha256?:string;bulletinUrl:string;bulletinSha256:string;noticeCode?:string;publishedAt?:string;startDate?:string;endDate?:string;note:string}[];
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;fullOrganizerLizoainArriasgoitiResults?:number;fullTextLizoainArriasgoitiResults?:number;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];municipalTitleNotices:unknown[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalHomepageOutcome?:string;municipalRobotsUrl?:string;municipalRobotsSha256?:string;municipalRobotsOutcome?:string;municipalEmploymentListingNote?:string;
      municipalNoticeBoardUrl?:string;municipalNoticeBoardSha256?:string;sharedEmploymentPageUrl?:string;sharedEmploymentPageSha256?:string;
      municipalSitemapIndexUrl?:string;municipalSitemapIndexSha256?:string;municipalPageSitemapUrl?:string;municipalPageSitemapSha256?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-156');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('lizoain-arriasgoiti'));
  assert.equal(entry?.officialEmploymentUrl,LIZOAIN_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  assert.match(entry?.note??'',/hamabi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2015eko Juez de Paz/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,LIZOAIN_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,LIZOAIN_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['lizoain-arriasgoiti']);
  assert.match(review?.priorReview??'',/2026-12-01T13:07:20Z/);
  assert.match(review?.priorReview??'',/no-municipal-call-verified/);
  assert.match(review?.priorReview??'',/http:\/\/www\.izaga\.es\/lizoain-arriasgoiti\/tablon\//);
  assert.match(review?.note??'',/twelve exact sponsor labels/);
  assert.match(review?.note??'',/Mancomunidad de Servicios Administrativos de Izaga/);
  assert.match(review?.note??'',/BON 2015\/153\/39/);
  assert.match(review?.note??'',/L1511093/);
  assert.match(review?.note??'',/No dedicated reusable municipal employment listing/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,LIZOAIN_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'6afdda9ce4f58bc21658620728d8490b2b91279d7ba2cfc45f59380a00668d1b');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.LIZOAIN;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'d305f155afe497fb923e3bf86ac4242d57f1d9a2fae23d4a035623354ea03819');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,12);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'LIZOAIN','LIZOAIN-ARRIASGOITI','LIZOAINIBAR-ARRIASGOITI',
    'AYUNTAMIENTO DE LIZOAIN','AYUNTAMIENTO DE LIZOAIN-ARRIASGOITI',
    'AYUNTAMIENTO DE LIZOAINIBAR-ARRIASGOITI','LIZOAIN-ARRIASGOITIKO UDALA',
    'LIZOAINIBAR-ARRIASGOITIKO UDALA','UDALA DE LIZOAIN','UDALA DE LIZOAIN-ARRIASGOITI',
    'LIZOAIN-ARRIASGOITI / LIZOAINIBAR-ARRIASGOITI',
    'AYUNTAMIENTO DE LIZOAIN-ARRIASGOITI / LIZOAINIBAR-ARRIASGOITI',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'07757a62ee68f815ed1c7bed7f6bd0cf018ea585ffe792083e2b1ef0b0ca475a');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'28a0b9a91ed203ca0c529a3802fa530c96eadbb1c686d731f8eba62fcfe108cf');
  assert.equal(review?.ivapSearchVariants?.[6]?.activeSearchUrl,LIZOAIN_ARRIASGOITIKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[6]?.activeSearchSha256,'110f762609af1c4c1a1dbc1bff56d3121f15ccbe8f286c4f18a6290b2caa71f9');
  assert.equal(review?.ivapSearchVariants?.[6]?.allTimeSearchSha256,'53a3d39f9355fa88f6e72f60877bc8c9b29266167c62b54a75986646f65dc570');
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchUrl,AYUNTAMIENTO_DE_LIZOAIN_ARRIASGOITI_LIZOAINIBAR_ARRIASGOITI_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchSha256,'8b735090a1b1e017a2fb76d67408eca39881d4594c5ec60ccb6dd78e28b5f558');
  assert.equal(review?.ivapSearchVariants?.[11]?.allTimeSearchSha256,'103e3d6533a02c08ed7b5a8e74b3fa2ecc60297166120f3cff262950fbcd1df4');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'b7e8a63065657ff779258a83e2db8fa11849ed8f66fe5d2ffe8ae6d9af23f5c4');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,3);
  assert.equal(review?.officialDataCatalogSeparateRecords?.length,3);
  assert.match(review?.officialDataCatalogSeparateRecords?.[0]?.sponsor??'',/Mancomunidad de Servicios Administrativos de Izaga/);
  assert.equal(review?.officialDataCatalogSeparateRecords?.[0]?.endDate,'2024-01-18');
  assert.equal(review?.officialDataCatalogSeparateRecords?.[1]?.detailSha256,'3bd299872837e83b502d57f13c13cf409b9bceda29e40f606b2c4ef3d7366b2c');
  assert.equal(review?.officialDataCatalogSeparateRecords?.[2]?.endDate,'2026-08-01');
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2015);
  assert.equal(historical[0]?.title,'Vacante de Juez de Paz titular y sustituto en Lizoain-Arriasgoiti');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/vacante-de-juez-de-paz-titular-y-sustituto-en-lizoain-arriasgoiti/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'db8ededcb4fddd65212378788f4d26360d94ac4717fe0e4ea2997584ff1ef6da');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/lizoainarriazgoiti_juez/es_def/data/es_r01dtpd14f070c6ec81b33aed1e381486f6985e7ca');
  assert.equal(historical[0]?.dataSha256,'282ebc32f30ce6aa8d028b67d459d117fb8396a997dec45351bb95eeb9d52cac');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2015/153/39');
  assert.equal(historical[0]?.bulletinSha256,'f2e65dc183c06d9eab3553d84acbb3674fdc41283408de150aca74e8aaac35c9');
  assert.equal(historical[0]?.noticeCode,'L1511093');
  assert.equal(historical[0]?.publishedAt,'2015-08-07');
  assert.equal(historical[0]?.startDate,'2015-08-08');
  assert.equal(historical[0]?.endDate,'2015-08-26');
  assert.match(historical[0]?.note??'',/fifteen business days/);
  assert.match(historical[0]?.note??'',/Amaia Ekisoain Gorriz/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,4);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'c1fcb674b889d94a8918bd49e80bb3e07afd2f2d2a0216f57992771ad7c2228d');
  assert.equal(bon?.titleSearchSha256,'f34b74f680838e0658f0e74bf7fe95f0e60d354f64e80d3fca008946e1bcbe4d');
  assert.equal(bon?.fullOrganizerLizoainArriasgoitiResults,0);
  assert.equal(bon?.fullTextLizoainArriasgoitiResults,10);
  assert.equal(bon?.municipalOrganoNotices.length,4);
  assert.equal(bon?.municipalTitleNotices.length,0);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),[
    'L0816251','L0806936','L0800131','L0707812',
  ]);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2008/140/46');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'451f7b8b371ea37661afabaa0c566019cdc2b155f444c2e33d7351c0b2d5cc49');
  assert.match(bon?.note??'',/no current municipal selection call/i);
  assert.match(bon?.note??'',/2015\/153\/39/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1560000');
  assert.equal(review?.directorySha256,'28750b8ea0494b8b0613cd6e15bc54ada2bbc2a9239e5ef5cec8cf5304552227');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'http://www.izaga.es/lizoain-arriasgoiti/');
  assert.equal(review?.municipalHomepageOutcome,'http-200-https-connection-reset');
  assert.equal(review?.municipalHomepageSha256,'0edc52e9f74d2b620d33b0c01bd7212614f93c3b9bd9eddfee15a34a5af973bd');
  assert.equal(review?.municipalRobotsUrl,'http://www.izaga.es/robots.txt');
  assert.equal(review?.municipalRobotsOutcome,'allowed-all');
  assert.equal(review?.municipalRobotsSha256,'2355f4148ddc15537e854fa9818d49d71e0f38f561e316f4bd9e0ef49f8df4c4');
  assert.equal(review?.municipalSitemapIndexUrl,'http://www.izaga.es/sitemap_index.xml');
  assert.equal(review?.municipalSitemapIndexSha256,'89f4e4393806342931c16ca8f880921e4d6901cc7b35c2170950ee371ed1b520');
  assert.equal(review?.municipalPageSitemapUrl,'http://www.izaga.es/page-sitemap.xml');
  assert.equal(review?.municipalPageSitemapSha256,'150f5f926418804529fb0cac2caa52549b4e51a1c9f5d9326efa668be21db9fb');
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable municipal employment listing was verified/);
  assert.equal(review?.municipalNoticeBoardUrl,'http://www.izaga.es/actualidad/tablon-de-lizoain-arriasgoiti/');
  assert.equal(review?.municipalNoticeBoardSha256,'81a7d91772052e9eb21b0f0a7d9603c22c07dae377786922fa80557b9eea0dd8');
  assert.equal(review?.sharedEmploymentPageUrl,'http://www.izaga.es/mancomunidad/empleo-publico-mancomunidad/');
  assert.equal(review?.sharedEmploymentPageSha256,'e64a5326025af1bf0f7c6b044239dd50febef76d5cf0dc7e14059485bb36959f');
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.lizoain.es/');
  assert.equal(review?.electronicOfficeOutcome,'board-disallowed-by-robots');
  assert.equal(review?.electronicOfficeSha256,'6f614e22f351483196fa792a4030bc338d5088887f8678f129a46140a738bb44');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.lizoain.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.match(review?.electronicOfficeRobotsNote??'',/tablondeanuncios/);
});

test('Lizoain-Arriasgoiti accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseLizoainSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseLizoainSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseLizoainSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseLizoainSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'LIZOAIN',
    'LIZOAIN-ARRIASGOITI',
    'LIZOAINIBAR-ARRIASGOITI',
    'LIZOAIN / LIZOAINIBAR-ARRIASGOITI',
    'LIZOAIN-ARRIASGOITI / LIZOAINIBAR-ARRIASGOITI',
    'AYUNTAMIENTO DE LIZOAIN',
    'AYUNTAMIENTO DE LIZOAIN-ARRIASGOITI',
    'AYUNTAMIENTO DE LIZOAINIBAR-ARRIASGOITI',
    'AYUNTAMIENTO DE LIZOAIN-ARRIASGOITI / LIZOAINIBAR-ARRIASGOITI',
    'LIZOAIN-ARRIASGOITIKO UDALA',
    'LIZOAINIBAR-ARRIASGOITIKO UDALA',
    'UDALA DE LIZOAIN',
    'UDALA DE LIZOAIN-ARRIASGOITI',
    'Ayuntamiento de Lizoain-Arriasgoiti',
    'Lizoáin-Arriasgoiti (Navarra)',
    'Ayuntamiento de Lizoain-Arriasgoiti / Lizoainibar-Arriasgoiti (Navarra)',
    'Lizoain-Arriasgoitiko Udala',
    'Lizoainibar-Arriasgoitiko Udala',
    'Ayuntamiento de la Villa de Lizoain',
  ])
    assert.equal(parseLizoainSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Servicios Administrativos de Izaga',
    'Mancomunidad de Servicios Sociales -Izaga-',
    'Mancomunidad de la Comarca de Pamplona',
    'Concejo de Lizoain',
    'Ayuntamiento de Urroz-Villa',
    'Ayuntamiento de Izagaondoa',
    'Ayuntamiento de Ibargoiti',
    'Ayuntamiento de Monreal',
    'Ayuntamiento de Unciti',
    'Ayuntamiento de Arriasgoiti',
    'Lizoain del Campo',
    'Ayuntamiento de Lizoain de Otro',
    'Lizoain / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseLizoainSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Lizoain-Arriasgoiti maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseLizoainSearch(cardAdmin())[0];
  const call=parseLizoainDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'lizoain-arriasgoiti');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Lizoain-Arriasgoiti / Lizoainibar-Arriasgoiti');
  assert.equal(call.location,'Lizoain-Arriasgoiti / Lizoainibar-Arriasgoiti');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/153/Anuncio-39/','bases'],
    ['https://www.izaga.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseLizoainDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseLizoainDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'AYUNTAMIENTO DE LIZOAIN-ARRIASGOITI',
    'AYUNTAMIENTO DE LIZOAINIBAR-ARRIASGOITI',
    'Ayuntamiento de Lizoain-Arriasgoiti',
    'Lizoain-Arriasgoitiko Udala',
    'Lizoainibar-Arriasgoitiko Udala',
  ])
    assert.equal(parseLizoainDetail(detailStructured(offerer),listing,now).organization,'Ayuntamiento de Lizoain-Arriasgoiti / Lizoainibar-Arriasgoiti',offerer);
  for(const offerer of [
    'Mancomunidad de Servicios Administrativos de Izaga',
    'Mancomunidad de Servicios Sociales -Izaga-',
    'Concejo de Lizoain',
    'Ayuntamiento de Urroz-Villa',
    'Ayuntamiento de Lizoain de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseLizoainDetail(detailStructured(offerer),listing,now),offerer);
});

test('Lizoain-Arriasgoiti keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseLizoainSearch(cardLegacy())[0];
  const mismatched=parseLizoainDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Lizoain-Arriasgoiti'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Lizoain-Arriasgoiti');
  assert.equal(mismatched.organization,'Ayuntamiento de Lizoain-Arriasgoiti / Lizoainibar-Arriasgoiti');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseLizoainDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Lizoain-Arriasgoiti',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseLizoainDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Lizoain-Arriasgoiti'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseLizoainSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE LIZOAIN-ARRIASGOITI (Lizoain - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseLizoainDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseLizoainDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Lizoain-Arriasgoiti',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeLizoainCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeLizoainCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Lizoain-Arriasgoiti rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeLizoainArriasgoiti(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Lizoain-Arriasgoiti accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(LIZOAIN_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeLizoainArriasgoiti(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [LIZOAIN_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...LIZOAIN_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeLizoainArriasgoiti(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
