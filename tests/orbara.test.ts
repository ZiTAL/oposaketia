import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ORBARA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ORBARA_IVAP_SEARCH,
  ORBARAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_ORBARA_IVAP_SEARCH,
  ORBARA_ORBARA_IVAP_SEARCH,
  ORBARA_ORBARA_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ORBARA_ORBARA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ORBARA_ORBARA_UNSPACED_IVAP_SEARCH,
  ORBARA_IVAP_SEARCHES,
  parseOrbaraSearch,
  parseOrbaraDetail,
  dedupeOrbaraCalls,
  scrapeOrbara,
} from '../scripts/scrapers/orbara';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-orbara/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2015/14/45';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/14/Anuncio-45/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/orbara_peon/es_def/adjuntos/Temario_Orbara.pdf';
const municipalBasesHttp='http://sedeelectronica.orbara.eus/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE ORBARA')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Orbara - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Orbara',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Orbara Ofertante: Ayuntamiento de Orbara (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE ORBARA')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Orbara'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Orbara IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ORBARA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'ORBARA','AYUNTAMIENTO%20DE%20ORBARA',
    'ORBARAKO%20UDALA','UDALA%20DE%20ORBARA',
    'ORBARA%20%2F%20ORBARA','ORBARA%2FORBARA',
    'AYUNTAMIENTO%20DE%20ORBARA%20%2F%20ORBARA','AYUNTAMIENTO%20DE%20ORBARA%2FORBARA',
  ];
  const urls=[
    ORBARA_IVAP_SEARCH,AYUNTAMIENTO_DE_ORBARA_IVAP_SEARCH,
    ORBARAKO_UDALA_IVAP_SEARCH,UDALA_DE_ORBARA_IVAP_SEARCH,
    ORBARA_ORBARA_IVAP_SEARCH,ORBARA_ORBARA_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_ORBARA_ORBARA_IVAP_SEARCH,AYUNTAMIENTO_DE_ORBARA_ORBARA_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(ORBARA_IVAP_SEARCHES.length,8);
  assert.deepEqual([...ORBARA_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('orbara'));
  const source=sources.find(item=>item.id==='orbara');
  assert.equal(source?.url,ORBARA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Junta General del Valle de Aezkoa/);
  assert.match(source?.coverage??'',/ORBARAKO UDALA/);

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
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;organizerQueries?:{query:string;results:number;sha256:string}[];titleQueries?:{query:string;results:number;sha256:string}[];municipalOrganoNotices:unknown[];municipalTitleNotices:unknown[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageOutcome?:string;municipalEmploymentListingNote?:string;
      electronicOfficeUrl?:string;electronicOfficeSha256?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-196');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('orbara'));
  assert.equal(entry?.officialEmploymentUrl,ORBARA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/zortzi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2015eko Juez de Paz/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,ORBARA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,ORBARA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['orbara']);
  assert.match(review?.priorReview??'',/2026-12-21T09:50:56Z/);
  assert.match(review?.priorReview??'',/unavailable/);
  assert.match(review?.priorReview??'',/tablondeanuncios/);
  assert.match(review?.note??'',/eight exact sponsor labels/);
  assert.match(review?.note??'',/Junta General del Valle de Aezkoa/);
  assert.match(review?.note??'',/BON 2015\/14\/45/);
  assert.match(review?.note??'',/L1500396/);
  assert.match(review?.note??'',/Gorka Beunza González/);
  assert.match(review?.note??'',/not a municipal staff selection call/);
  assert.match(review?.note??'',/0 results for organizer ORBARA/);
  assert.match(review?.note??'',/dynamic tokens/);
  assert.match(review?.note??'',/www\.orbara\.eus/);
  assert.match(review?.note??'',/connected-partial/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,ORBARA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'e0cbfc0ce672e28f65574d33994f7a549e53286477b3d0f16280a8df13046a36');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.ORBARA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'edce6521d3d99f9aa6da56b4a8cde0988f058299d92bba1df4cdb92148c35665');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,8);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'ORBARA','AYUNTAMIENTO DE ORBARA','ORBARAKO UDALA','UDALA DE ORBARA',
    'ORBARA / ORBARA','ORBARA/ORBARA','AYUNTAMIENTO DE ORBARA / ORBARA','AYUNTAMIENTO DE ORBARA/ORBARA',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchUrl,AYUNTAMIENTO_DE_ORBARA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'076f84a484654681284a1af27183cc925ac0f776c2468a93e35757ca20502439');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'c1900193ce4521349fb3a83d8f26c56b6b0c09b6966c9abb5cd2f0d576bc2d11');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchUrl,ORBARAKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'cd890d959e77afcf3bd679f2b4add1224c7682ecc235100d1b8180f0905c8698');
  assert.equal(review?.ivapSearchVariants?.[2]?.allTimeSearchSha256,'ac184f027342a1dcb68baeed3a39bd4e5f14d0d191e99698b5d56dcd002f2987');
  assert.equal(review?.ivapSearchVariants?.[3]?.activeSearchUrl,UDALA_DE_ORBARA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchUrl,ORBARA_ORBARA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchUrl,ORBARA_ORBARA_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'47f0980f72d508d17b9410ec708dbd5a46ed3c33b3b61c1ae6882aec8b802db2');
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchUrl,AYUNTAMIENTO_DE_ORBARA_ORBARA_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchSha256,'e939db7623f6f9bc59ef9d8c477deb1f413a3bffb92158bb5ba72a0e6a0cee36');
  assert.equal(review?.ivapSearchVariants?.[7]?.allTimeSearchSha256,'8be7d1304d7a01f6440b1d6f5269bcaf463a5b517a612eccbb017ffcfe0e06d3');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2015);
  assert.equal(historical[0]?.title,'Vacante de Juez de Paz de Orbara.');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/vacante-de-juez-de-paz-de-orbara/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'33ce82d9cdc47384ef05e35b01d5e6899b56df65afce5b15cfec454dfba93e7c');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/orbara_juez/es_def/data/es_r01d0pd14b1112dd0b19d0c498d14b90348f5a38c1');
  assert.equal(historical[0]?.dataSha256,'5d01c1797ee5f07dad1ce61a9ae0943c196f9a915f663b4a2ba5897a10f766c2');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2015/14/45');
  assert.equal(historical[0]?.bulletinSha256,'fb82669845d0aeb75a51732f58b0fc7e0c5f367968ef01d26f12393b6fbe19af');
  assert.equal(historical[0]?.noticeCode,'L1500396');
  assert.equal(historical[0]?.publishedAt,'2015-01-22');
  assert.equal(historical[0]?.startDate,'2015-01-23');
  assert.equal(historical[0]?.endDate,'2015-02-09');
  assert.match(historical[0]?.note??'',/not a municipal staff selection call/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,0);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'fde4b94c4f4f1b762075c1bc0eaab6d4faa4077aeb27e6f5cf28b2311e841462');
  assert.equal(bon?.titleSearchSha256,'20e6dc3d34d8478611f9adede8f539d191c2ce6415fceb5ba063d88805cd5cd2');
  assert.deepEqual(bon?.organizerQueries?.map(row=>[row.query,row.results]),[['ORBARA',0]]);
  assert.deepEqual(bon?.titleQueries?.map(row=>[row.query,row.results]),[['ORBARA',0]]);
  assert.equal(bon?.municipalOrganoNotices.length,0);
  assert.equal(bon?.municipalTitleNotices.length,0);
  assert.match(bon?.note??'',/dynamic tokens/);
  assert.match(bon?.note??'',/2015 Juez de Paz notice/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1960000');
  assert.equal(review?.directorySha256,'8b86ad8b1a12fff4f9f432e59d69d12c0253207b4e9930e64a446199efac1799');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'http://www.orbara.eus/');
  assert.match(review?.municipalHomepageOutcome??'',/http-200/);
  assert.match(review?.municipalEmploymentListingNote??'',/No municipal-website scraper is added/);
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.orbara.eus/');
  assert.equal(review?.electronicOfficeSha256,'f206a39edab926c7b94f6814c14047ff9cde98c2cdca735318d01151a024ebd0');
  assert.match(review?.electronicOfficeOutcome??'',/board-disallowed-by-robots/);
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.orbara.eus/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.match(review?.electronicOfficeRobotsNote??'',/tablondeanuncios/);
});

test('Orbara accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseOrbaraSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseOrbaraSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseOrbaraSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseOrbaraSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'ORBARA',
    'ORBARA / ORBARA',
    'ORBARA/ORBARA',
    'AYUNTAMIENTO DE ORBARA',
    'AYUNTAMIENTO DE ORBARA / ORBARA',
    'AYUNTAMIENTO DE ORBARA/ORBARA',
    'ORBARAKO UDALA',
    'UDALA DE ORBARA',
    'Ayuntamiento de Orbara',
    'Orbara (Navarra)',
    'Ayuntamiento de Orbara (Navarra)',
    'Orbarako Udala',
    'Udala de Orbara',
    'Ayuntamiento de la Villa de Orbara',
  ])
    assert.equal(parseOrbaraSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Junta General del Valle de Aezkoa',
    'Mancomunidad de Residuos Sólidos Urbanos Bidausi',
    'Mancomunidad de Servicios Sociales Auñamendi',
    'Ayuntamiento de Orbaizeta',
    'Orbaizeta',
    'Concejo de Orbara',
    'Aribe',
    'Abaurregaina',
    'Agrupación de Ayuntamientos de Aezkoa',
    'Orbara de Otro',
    'Orbara / Otro',
    'Ayuntamiento de Otro',
    'Orbaran',
  ])
    assert.throws(()=>parseOrbaraSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Orbara maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseOrbaraSearch(cardAdmin())[0];
  const call=parseOrbaraDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'orbara');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Orbara');
  assert.equal(call.location,'Orbara');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/14/Anuncio-45/','bases'],
    ['https://sedeelectronica.orbara.eus/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseOrbaraDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseOrbaraDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Junta General del Valle de Aezkoa',
    'Mancomunidad de Residuos Sólidos Urbanos Bidausi',
    'Mancomunidad de Servicios Sociales Auñamendi',
    'Ayuntamiento de Orbaizeta',
    'Concejo de Orbara',
    'Orbara de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseOrbaraDetail(detailStructured(offerer),listing,now),offerer);
});

test('Orbara keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseOrbaraSearch(cardLegacy())[0];
  const mismatched=parseOrbaraDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Orbara'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Orbara');
  assert.equal(mismatched.organization,'Ayuntamiento de Orbara');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseOrbaraDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Orbara',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseOrbaraDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Orbara'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseOrbaraSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE ORBARA (Orbara - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseOrbaraDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseOrbaraDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Orbara',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeOrbaraCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeOrbaraCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Orbara rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeOrbara(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Orbara accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ORBARA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeOrbara(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ORBARA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...ORBARA_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeOrbara(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
