import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  SANSOL_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SANSOL_IVAP_SEARCH,
  SANSOLGO_UDALA_IVAP_SEARCH,
  UDALA_DE_SANSOL_IVAP_SEARCH,
  SANSOL_SANSOL_IVAP_SEARCH,
  SANSOL_SANSOL_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SANSOL_SANSOL_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SANSOL_SANSOL_UNSPACED_IVAP_SEARCH,
  SANSOL_IVAP_SEARCHES,
  parseSansolSearch,
  parseSansolDetail,
  dedupeSansolCalls,
  scrapeSansol,
} from '../scripts/scrapers/sansol';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-sansol/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2027/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/239/Anuncio-27/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/sansol_peon/es_def/adjuntos/Temario_Sansol.pdf';
const municipalBasesHttp='http://www.sansol.es/wp-content/uploads/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE SANSOL')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Sansol - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Sansol',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Sansol Ofertante: Ayuntamiento de Sansol (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE SANSOL')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Sansol'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Sansol IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(SANSOL_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'SANSOL','AYUNTAMIENTO%20DE%20SANSOL','SANSOLGO%20UDALA','UDALA%20DE%20SANSOL',
    'SANSOL%20%2F%20SANSOL','SANSOL%2FSANSOL',
    'AYUNTAMIENTO%20DE%20SANSOL%20%2F%20SANSOL','AYUNTAMIENTO%20DE%20SANSOL%2FSANSOL',
  ];
  const urls=[
    SANSOL_IVAP_SEARCH,AYUNTAMIENTO_DE_SANSOL_IVAP_SEARCH,SANSOLGO_UDALA_IVAP_SEARCH,UDALA_DE_SANSOL_IVAP_SEARCH,
    SANSOL_SANSOL_IVAP_SEARCH,SANSOL_SANSOL_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_SANSOL_SANSOL_IVAP_SEARCH,AYUNTAMIENTO_DE_SANSOL_SANSOL_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(SANSOL_IVAP_SEARCHES.length,8);
  assert.deepEqual([...SANSOL_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('sansol'));
  const source=sources.find(item=>item.id==='sansol');
  assert.equal(source?.url,SANSOL_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Montejurra/);
  assert.match(source?.coverage??'',/SANSOLGO UDALA/);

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
      officialHistoricalCalls?:{year:number;title:string;detailUrl?:string;detailSha256:string;dataUrl?:string;dataSha256:string;bulletinUrl:string;bulletinSha256:string;startDate?:string;endDate?:string;note?:string}[];
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];municipalTitleNotices:unknown[];historicalJuezDePazNotices?:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];allAnnouncementOrganoResults?:number;allAnnouncementOrganoSearchSha256?:string;historicalJuezDePazSearchSha256?:string;note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;navarraEntityRegistryUrl?:string;navarraEntityRegistrySha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalHomepageOutcome?:string;municipalRobotsUrl?:string;municipalRobotsSha256?:string;municipalRobotsOutcome?:string;municipalSitemapIndexUrl?:string;municipalSitemapIndexSha256?:string;municipalPageSitemapUrl?:string;municipalPageSitemapSha256?:string;municipalEmploymentListingNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-219');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('sansol'));
  assert.equal(entry?.officialEmploymentUrl,SANSOL_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/zortzi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2014ko Bake Epaileen/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,SANSOL_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,SANSOL_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['sansol']);
  assert.match(review?.priorReview??'',/2026-12-02T12:46:51Z/);
  assert.match(review?.priorReview??'',/municipal-site-unavailable-notice-board-robots-disallowed/);
  assert.match(review?.note??'',/eight exact sponsor labels/);
  assert.match(review?.note??'',/Mancomunidad de Montejurra/);
  assert.match(review?.note??'',/BON 2014\/118\/5/);
  assert.match(review?.note??'',/L1408473/);
  assert.match(review?.note??'',/L0916162/);
  assert.match(review?.note??'',/HTTP-only/);
  assert.match(review?.note??'',/connected-partial/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,SANSOL_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'bb29410a05a425bff81225cfadc07fad945460a1a025a3d33fe1ddf9f6c2b037');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.SANSOL;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'914079e16abf094a308d9ee41263c7e62bfa66995d0e3e7cd173aed006f30e10');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,8);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'SANSOL','AYUNTAMIENTO DE SANSOL','SANSOLGO UDALA','UDALA DE SANSOL',
    'SANSOL / SANSOL','SANSOL/SANSOL','AYUNTAMIENTO DE SANSOL / SANSOL','AYUNTAMIENTO DE SANSOL/SANSOL',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'e03d0d7672788a915b1cff33a8a24cebf9928b9cc63d3f064008bcc7a986e378');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'8e490f7d81afd7fd05d3c7e29c19310284e041ef69df9717493f4c405d97ab00');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchUrl,SANSOLGO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchUrl,AYUNTAMIENTO_DE_SANSOL_SANSOL_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchSha256,'427f1970c3c16393dc23fed35da04cebe7b8a20aefecd9d8c3f44d1e72b1880e');
  assert.equal(review?.ivapSearchVariants?.[7]?.allTimeSearchSha256,'1096393f15d85de078cef0d36bb3c08a4a85990a2ab1e6af2babdb9d6198a528');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.deepEqual([historical[0]?.year,historical[0]?.title,historical[0]?.startDate,historical[0]?.endDate],[2014,'Vacante Juez de Paz y sustituto.','2014-06-19','2014-07-05']);
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/vacante-juez-de-paz-y-sustituto/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'8125388996eea6ab285a16081ce48fce7fd07a43faa0fd2a85494f74b87a76de');
  assert.equal(historical[0]?.dataSha256,'1786b7bf8a49ddc1f4e6bb1917d494f9dcff02f5b7c9b81017b4165d3361de90');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/118/5');
  assert.equal(historical[0]?.bulletinSha256,'c23420ef2df97b070000ca4044d5ff83bcb4bb88bb766f02c8c9307c93b94a5a');
  assert.match(historical[0]?.note??'',/L1408473/);
  assert.match(historical[0]?.note??'',/no selection syllabus/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,10);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'72c07fa6cc749d8fb22d3e0bfc88096c0c92867b75156a97266bebee9ba7f8d9');
  assert.equal(bon?.titleSearchSha256,'964dd2c4b9a1e7a2f5a2dda642834729e843ee92a205f36980dae3f91660e951');
  assert.equal(bon?.municipalOrganoNotices.length,10);
  assert.deepEqual(bon?.municipalTitleNotices,[]);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),[
    'L0916162','L0911787','L0809794','L0806699','L0709732','L0704244','L0704456','L0611249','L0608040','L0514764',
  ]);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2009/72/72');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'dadf972c7b1e0c42005c22d9ffbd8d8dbefc067aea6b5aa7629887bd4ce5a4b0');
  assert.match(bon?.municipalOrganoNotices[0]?.note??'',/not a selection call/);
  assert.equal(bon?.municipalOrganoNotices[9]?.noticeCode,'L0514764');
  assert.equal(bon?.allAnnouncementOrganoResults,200);
  assert.equal(bon?.allAnnouncementOrganoSearchSha256,'303cc6506c04144019844cd9278de87e3e7ee09dcce61969920920f4e4df7e91');
  assert.equal(bon?.historicalJuezDePazSearchSha256,'f9d3e2d9277852faa45bf63b60a81664fb2069424ba341f230b293f41a96d8f3');
  assert.deepEqual(bon?.historicalJuezDePazNotices?.map(row=>row.noticeCode),[
    'L1908030','L2409041','L2313677','L0929066','L1408473','L0522519',
  ]);
  assert.match(bon?.note??'',/dynamic tokens/);
  assert.match(bon?.note??'',/Juez de Paz/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2190000');
  assert.equal(review?.directorySha256,'836f7b330ea18f3d9590489c3c0a6afe756ba5a55673d25a744962b44aab701c');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.navarraEntityRegistryUrl,'https://www.navarra.es/es/buscador-de-entidades-locales/-/detalle/2690');
  assert.equal(review?.navarraEntityRegistrySha256,'c3ed2e746bcbb76319e83d8edbf172881c3f768e75fb0abf6c62f910f502cd5f');
  assert.equal(review?.municipalHomepageUrl,'http://www.sansol.es/');
  assert.equal(review?.municipalHomepageSha256,'8681f3a18c1ca53e0443a02424f9468103341afd06a643ff93b892a63b755ca3');
  assert.equal(review?.municipalHomepageOutcome,'http-200-https-reset');
  assert.equal(review?.municipalRobotsUrl,'http://www.sansol.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'9c59602bb825d391c387f097a7d002c6ea7c036bc2fe4a3cec0db2ee59275dd0');
  assert.equal(review?.municipalRobotsOutcome,'http-200');
  assert.equal(review?.municipalSitemapIndexUrl,'http://www.sansol.es/sitemap_index.xml');
  assert.equal(review?.municipalSitemapIndexSha256,'b4a7b13f2c13db354f67136e67b9665fe4c415bb2ddca7d72ea2883c70eee836');
  assert.equal(review?.municipalPageSitemapUrl,'http://www.sansol.es/page-sitemap.xml');
  assert.equal(review?.municipalPageSitemapSha256,'f96550cc63118e1de59a289e41f587a3e269141c7b26f1d9073804ab55ed850c');
  assert.match(review?.municipalEmploymentListingNote??'',/HTTP-only/);
  assert.match(review?.municipalEmploymentListingNote??'',/No municipal-site scraper is added/);
  assert.equal(review?.electronicOfficeUrl,'https://sansol.sedipualba.es/');
  assert.equal(review?.electronicOfficeOutcome,'municipal-sede-identifies-sansol-tablon-disallowed');
  assert.equal(review?.electronicOfficeSha256,'6e90ce710689bd3a73820a456cd7bb73d70a15d07c09b1d512e58b168b5cf1c0');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sansol.sedipualba.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.match(review?.electronicOfficeRobotsNote??'',/tablondeanuncios/);
});

test('Sansol accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseSansolSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseSansolSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseSansolSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseSansolSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'SANSOL',
    'SANSOL / SANSOL',
    'SANSOL/SANSOL',
    'AYUNTAMIENTO DE SANSOL',
    'AYUNTAMIENTO DE SANSOL / SANSOL',
    'AYUNTAMIENTO DE SANSOL/SANSOL',
    'SANSOLGO UDALA',
    'UDALA DE SANSOL',
    'Ayuntamiento de Sansol',
    'Sansol (Navarra)',
    'Ayuntamiento de Sansol (Navarra)',
    'Sansolgo Udala',
    'Ayuntamiento de la Villa de Sansol',
  ])
    assert.equal(parseSansolSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Montejurra',
    'Estella / Lizarra',
    'Ayuntamiento de Estella / Lizarra',
    'Concejo de Sansol',
    'Agrupación de Ayuntamientos de Sansol y Otro',
    'Sansol del Campo',
    'Ayuntamiento de Sansol de Otro',
    'Sansol / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseSansolSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Sansol maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseSansolSearch(cardAdmin())[0];
  const call=parseSansolDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'sansol');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Sansol');
  assert.equal(call.location,'Sansol');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/239/Anuncio-27/','bases'],
    ['https://www.sansol.es/wp-content/uploads/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.match(call.description,/Mancomunidad de Montejurra/);
  assert.equal(parseSansolDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseSansolDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Mancomunidad de Montejurra',
    'Estella / Lizarra',
    'Concejo de Sansol',
    'Ayuntamiento de Sansol de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseSansolDetail(detailStructured(offerer),listing,now),offerer);
});

test('Sansol keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseSansolSearch(cardLegacy())[0];
  const mismatched=parseSansolDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Sansol'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Sansol');
  assert.equal(mismatched.organization,'Ayuntamiento de Sansol');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseSansolDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Sansol',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseSansolDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Sansol'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseSansolSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE SANSOL (Sansol - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseSansolDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseSansolDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Sansol',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeSansolCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeSansolCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Sansol rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeSansol(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Sansol accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(SANSOL_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeSansol(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [SANSOL_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...SANSOL_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeSansol(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
