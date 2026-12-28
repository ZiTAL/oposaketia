import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  TIRAPU_IVAP_SEARCH,
  AYUNTAMIENTO_DE_TIRAPU_IVAP_SEARCH,
  TIRAPUKO_UDALA_IVAP_SEARCH,
  UDALA_DE_TIRAPU_IVAP_SEARCH,
  TIRAPU_TIRAPU_IVAP_SEARCH,
  TIRAPU_TIRAPU_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_TIRAPU_TIRAPU_IVAP_SEARCH,
  AYUNTAMIENTO_DE_TIRAPU_TIRAPU_UNSPACED_IVAP_SEARCH,
  TIRAPU_IVAP_SEARCHES,
  parseTirapuSearch,
  parseTirapuDetail,
  dedupeTirapuCalls,
  scrapeTirapu,
} from '../scripts/scrapers/tirapu';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-tirapu/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2027/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/239/Anuncio-27/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/tirapu_peon/es_def/adjuntos/Temario_Tirapu.pdf';
const municipalBasesHttp='http://tirapu.sedelectronica.es/wp-content/uploads/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE TIRAPU')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Tirapu - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Tirapu',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Tirapu Ofertante: Ayuntamiento de Tirapu (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE TIRAPU')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Tirapu'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Tirapu IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(TIRAPU_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'TIRAPU','AYUNTAMIENTO%20DE%20TIRAPU','TIRAPUKO%20UDALA','UDALA%20DE%20TIRAPU',
    'TIRAPU%20%2F%20TIRAPU','TIRAPU%2FTIRAPU',
    'AYUNTAMIENTO%20DE%20TIRAPU%20%2F%20TIRAPU','AYUNTAMIENTO%20DE%20TIRAPU%2FTIRAPU',
  ];
  const urls=[
    TIRAPU_IVAP_SEARCH,AYUNTAMIENTO_DE_TIRAPU_IVAP_SEARCH,TIRAPUKO_UDALA_IVAP_SEARCH,UDALA_DE_TIRAPU_IVAP_SEARCH,
    TIRAPU_TIRAPU_IVAP_SEARCH,TIRAPU_TIRAPU_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_TIRAPU_TIRAPU_IVAP_SEARCH,AYUNTAMIENTO_DE_TIRAPU_TIRAPU_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(TIRAPU_IVAP_SEARCHES.length,8);
  assert.deepEqual([...TIRAPU_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('tirapu'));
  const source=sources.find(item=>item.id==='tirapu');
  assert.equal(source?.url,TIRAPU_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Administrativos de Valdizarbe/);
  assert.match(source?.coverage??'',/TIRAPUKO UDALA/);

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
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
      municipalEmploymentListingNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-229');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('tirapu'));
  assert.equal(entry?.officialEmploymentUrl,TIRAPU_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/zortzi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2015eko Bake Epaileen/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,TIRAPU_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,TIRAPU_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['tirapu']);
  assert.match(review?.priorReview??'',/2026-12-02/);
  assert.match(review?.priorReview??'',/municipal-employment-source-redirect-loop/);
  assert.match(review?.note??'',/eight exact sponsor labels/);
  assert.match(review?.note??'',/Mancomunidad de Servicios Administrativos de Valdizarbe/);
  assert.match(review?.note??'',/BON 2015\/15\/59/);
  assert.match(review?.note??'',/L1500550/);
  assert.match(review?.note??'',/L2616222/);
  assert.match(review?.note??'',/connected-partial/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,TIRAPU_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'e7ff4b252a982ad87b23f62544f99b628528fc7c63692aa15fa8f6d31e457f92');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.TIRAPU;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'fe4b369d58b4f2db19a89907984d54d7f84a90d84b2945b56c49d58ea5b868b9');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,8);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'TIRAPU','AYUNTAMIENTO DE TIRAPU','TIRAPUKO UDALA','UDALA DE TIRAPU',
    'TIRAPU / TIRAPU','TIRAPU/TIRAPU','AYUNTAMIENTO DE TIRAPU / TIRAPU','AYUNTAMIENTO DE TIRAPU/TIRAPU',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'57f83006dc432a06c5d42a25739e7e85fbfc204f46add717c222937ad73b0f0a');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'cc835a72e24ef108d0e2a08319be1668e21093caccc1dd036b2626fa2381761b');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchUrl,TIRAPUKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchUrl,AYUNTAMIENTO_DE_TIRAPU_TIRAPU_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchSha256,'8ebe62eecc1a4f0c883593f1c11eb23a1f03548bb46f2e03df6d79ba97db7c93');
  assert.equal(review?.ivapSearchVariants?.[7]?.allTimeSearchSha256,'71823aa0a263d789a51519b3a0d62c025fd784a3a690e26e483069586fd9cc49');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.deepEqual([historical[0]?.year,historical[0]?.title,historical[0]?.startDate,historical[0]?.endDate],[2015,'Convocatoria elección Juez Paz titular y sustituto en Tirapu','2015-01-24','2015-02-10']);
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/convocatoria-eleccion-juez-paz-titular-y-sustituto-en-tirapu/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'d8d4047cb6cc90b72992669c4860e2408231c4d2bf6570038084a3d16563f7a1');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/tirapu_juez/es_def/data/es_r01d0pd14b15e61321190bc61e614d8318e8a12371');
  assert.equal(historical[0]?.dataSha256,'6d49d812668314fedcef19d020c8c4ab647c3636e7ecba72bc0ec5061307761a');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2015/15/59');
  assert.equal(historical[0]?.bulletinSha256,'44fa74252cacb05a066df07678e35d0227a2cd7fc342c353bd7cc18829619710');
  assert.match(historical[0]?.note??'',/L1500550/);
  assert.match(historical[0]?.note??'',/no selection syllabus/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,10);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'01730bd41291edb0784b88ffbeeb358d65c6ce96d9ef1f9858654db40d3b0f0c');
  assert.equal(bon?.titleSearchSha256,'7a322194b48d0b83a200e7e44632bf2ef80bbfb85a95be76ba7afa8f48ed75d7');
  assert.equal(bon?.municipalOrganoNotices.length,10);
  assert.deepEqual(bon?.municipalTitleNotices,[]);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),[
    'L0900423','L0818309','L0801963','L0719820','L0703045','L0700250','L0603623','L0601388','L0511164','L0501920',
  ]);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2009/15/37');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'f3b3c4ab5a931d982909420139a7585354f8a56933d949df0171d9dab26f63e6');
  assert.match(bon?.municipalOrganoNotices[0]?.note??'',/not a selection call/);
  assert.equal(bon?.municipalOrganoNotices[9]?.noticeCode,'L0501920');
  assert.equal(bon?.allAnnouncementOrganoResults,200);
  assert.equal(bon?.allAnnouncementOrganoSearchSha256,'1c57989af4d52b132acb26d696b0a0ae53a6090d038aadbe05215ed4f1c1d742');
  assert.equal(bon?.historicalJuezDePazSearchSha256,'ab96340b51826b03fcd5bdd14384f6bd8091b5bcede80eabbc55ce3087417967');
  assert.deepEqual(bon?.historicalJuezDePazNotices?.map(row=>row.noticeCode),[
    'L0600357','L1018149','L1500550','L1903801','L2400299',
  ]);
  assert.match(bon?.note??'',/dynamic tokens/);
  assert.match(bon?.note??'',/Juez de Paz/);
  assert.match(bon?.note??'',/L2616222/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2290000');
  assert.equal(review?.directorySha256,'11fdbfaeeefaa604079f343abaf0080d46f00ed60eca0ff5934ba13638992e5a');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.electronicOfficeUrl,'https://tirapu.sedelectronica.es/info.0');
  assert.equal(review?.electronicOfficeOutcome,'http-302-self-redirect-loop');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://tirapu.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.match(review?.electronicOfficeRobotsNote??'',/\/, \/info and \/info\.0/);
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable Tirapu municipal employment listing/);
});

test('Tirapu accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseTirapuSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseTirapuSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseTirapuSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseTirapuSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'TIRAPU',
    'TIRAPU / TIRAPU',
    'TIRAPU/TIRAPU',
    'AYUNTAMIENTO DE TIRAPU',
    'AYUNTAMIENTO DE TIRAPU / TIRAPU',
    'AYUNTAMIENTO DE TIRAPU/TIRAPU',
    'TIRAPUKO UDALA',
    'UDALA DE TIRAPU',
    'Ayuntamiento de Tirapu',
    'Tirapu (Navarra)',
    'Ayuntamiento de Tirapu (Navarra)',
    'Tirapuko Udala',
    'Ayuntamiento de la Villa de Tirapu',
  ])
    assert.equal(parseTirapuSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Servicios Administrativos de Valdizarbe',
    'Mancomunidad de Valdizarbe / Izarbeibarko Mankomunitatea',
    'Servicios Arga Valdizarbe S.L. / Arga Izarbeibarko Zerbitzuak S.L.',
    'Mancomunidad de Servicios Sociales de Base y Deportes Valdizarbe',
    'Concejo de Tirapu',
    'Agrupación de Ayuntamientos de Tirapu y Otro',
    'Tirapu del Valle',
    'Ayuntamiento de Tirapu de Otro',
    'Tirapu / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseTirapuSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Tirapu maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseTirapuSearch(cardAdmin())[0];
  const call=parseTirapuDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'tirapu');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Tirapu');
  assert.equal(call.location,'Tirapu');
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
    ['https://tirapu.sedelectronica.es/wp-content/uploads/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.match(call.description,/Mancomunidad de Servicios Administrativos de Valdizarbe/);
  assert.equal(parseTirapuDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseTirapuDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Mancomunidad de Servicios Administrativos de Valdizarbe',
    'Mancomunidad de Valdizarbe / Izarbeibarko Mankomunitatea',
    'Servicios Arga Valdizarbe S.L.',
    'Concejo de Tirapu',
    'Ayuntamiento de Tirapu de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseTirapuDetail(detailStructured(offerer),listing,now),offerer);
});

test('Tirapu keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseTirapuSearch(cardLegacy())[0];
  const mismatched=parseTirapuDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Tirapu'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Tirapu');
  assert.equal(mismatched.organization,'Ayuntamiento de Tirapu');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseTirapuDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Tirapu',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseTirapuDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Tirapu'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseTirapuSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE TIRAPU (Tirapu - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseTirapuDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseTirapuDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Tirapu',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeTirapuCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeTirapuCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Tirapu rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeTirapu(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Tirapu accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(TIRAPU_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeTirapu(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [TIRAPU_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...TIRAPU_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeTirapu(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
