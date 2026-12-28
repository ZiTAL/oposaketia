import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  SADA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SADA_IVAP_SEARCH,
  SADAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_SADA_IVAP_SEARCH,
  SADA_SADA_IVAP_SEARCH,
  SADA_SADA_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SADA_SADA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SADA_SADA_UNSPACED_IVAP_SEARCH,
  SADA_IVAP_SEARCHES,
  parseSadaSearch,
  parseSadaDetail,
  dedupeSadaCalls,
  scrapeSada,
} from '../scripts/scrapers/sada';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-sada/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2027/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/239/Anuncio-27/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/sada_peon/es_def/adjuntos/Temario_Sada.pdf';
const municipalBasesHttp='http://www.villadesada.es/wp-content/uploads/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE SADA')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Sada - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Sada',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Sada Ofertante: Ayuntamiento de Sada (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE SADA')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Sada'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Sada IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(SADA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'SADA','AYUNTAMIENTO%20DE%20SADA','SADAKO%20UDALA','UDALA%20DE%20SADA',
    'SADA%20%2F%20SADA','SADA%2FSADA',
    'AYUNTAMIENTO%20DE%20SADA%20%2F%20SADA','AYUNTAMIENTO%20DE%20SADA%2FSADA',
  ];
  const urls=[
    SADA_IVAP_SEARCH,AYUNTAMIENTO_DE_SADA_IVAP_SEARCH,SADAKO_UDALA_IVAP_SEARCH,UDALA_DE_SADA_IVAP_SEARCH,
    SADA_SADA_IVAP_SEARCH,SADA_SADA_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_SADA_SADA_IVAP_SEARCH,AYUNTAMIENTO_DE_SADA_SADA_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(SADA_IVAP_SEARCHES.length,8);
  assert.deepEqual([...SADA_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('sada'));
  const source=sources.find(item=>item.id==='sada');
  assert.equal(source?.url,SADA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Eslava, Ezprogui eta Lerga/);
  assert.match(source?.coverage??'',/SADAKO UDALA/);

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
      officialHistoricalCalls?:unknown[];
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];municipalTitleNotices:unknown[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalHomepageOutcome?:string;municipalRobotsUrl?:string;municipalRobotsSha256?:string;municipalRobotsOutcome?:string;municipalBasesUrl?:string;municipalBasesSha256?:string;municipalBasesNote?:string;municipalEmploymentListingNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-212');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('sada'));
  assert.equal(entry?.officialEmploymentUrl,SADA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/zortzi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2022ko egonkortze-prozesuko/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,SADA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,SADA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['sada']);
  assert.match(review?.priorReview??'',/2026-12-02T11:57:37Z/);
  assert.match(review?.priorReview??'',/official-site-empty-response/);
  assert.match(review?.note??'',/eight exact sponsor labels/);
  assert.match(review?.note??'',/Eslava, Ezprogui and Lerga/);
  assert.match(review?.note??'',/BON 2022\/106\/20/);
  assert.match(review?.note??'',/L2207656/);
  assert.match(review?.note??'',/2004-2009 plantilla orgánica/);
  assert.match(review?.note??'',/BASES_CONVOCATORIA_ESTABILIZACION_Sada\.docx/);
  assert.match(review?.note??'',/connected-partial/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,SADA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'1ee9d3c7ad78ed3611b806c6b9b75fde0aa4986c2107daad8bfa8580a4acc4ef');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.SADA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'f0a9ee26b2e9a450c90364d1777db677b164c0590ddf3aaaad6eb3b0270122b4');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,8);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'SADA','AYUNTAMIENTO DE SADA','SADAKO UDALA','UDALA DE SADA',
    'SADA / SADA','SADA/SADA','AYUNTAMIENTO DE SADA / SADA','AYUNTAMIENTO DE SADA/SADA',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'5b97296aab1e8a4d4a10a22274884e63ee8c5f47209032bca8af060eacebf315');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'3e6e3c5cde187a94de3f51fb95f6c445a6272e43e75d6a12f77e2708108adc06');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchUrl,SADAKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'bdf7dba6aa9450e636cefe211c98cd0ea6693bab8e4485ecef85190610404227');
  assert.equal(review?.ivapSearchVariants?.[2]?.allTimeSearchSha256,'45951f22c03f9668bdbae72658a890db8c2b95dfb2ea9c2ea5cc14745b77aa4c');
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchUrl,AYUNTAMIENTO_DE_SADA_SADA_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchSha256,'34256edb4fb8804d80ca811a5a87c2c8647ae664fb55366d2eb1b45e9c272356');
  assert.equal(review?.ivapSearchVariants?.[7]?.allTimeSearchSha256,'7d77d603aa16bbdf20c0ba7b2cc1de443ff9c7165502adfbfef1c623ba677ed3');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  assert.deepEqual(review?.officialHistoricalCalls,[]);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,8);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'5a69cf48e2cba0ff9efcfbde71673466618d18097b42d6cb17e120a09a290883');
  assert.equal(bon?.titleSearchSha256,'74dcf09b745acd4a3250daf01afa961a22814b0b9a899e274e961526e6dd1420');
  assert.equal(bon?.municipalOrganoNotices.length,8);
  assert.deepEqual(bon?.municipalTitleNotices,[]);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),[
    'L2207656','L0910124','L0808383','L0801414','L0701259','L0601939','L0501233','L0400892',
  ]);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2022/106/20');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'af788203f3178b9131ee6761ee4f0c455e9499adeb568a3ce5ca8a7ac9ac46ce');
  assert.match(bon?.municipalOrganoNotices[0]?.note??'',/part-time 40%/);
  assert.match(bon?.municipalOrganoNotices[7]?.note??'',/staffing notice, not a selection call/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2120000');
  assert.equal(review?.directorySha256,'c7c4b77cbd6539d6e418fec26385827bb43eaacdccd85602c120836f0dccb0f1');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'https://www.villadesada.es/');
  assert.equal(review?.municipalHomepageSha256,'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(review?.municipalHomepageOutcome,'http-200-zero-byte');
  assert.equal(review?.municipalRobotsUrl,'https://www.villadesada.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'3cc7c0a3e033b1c2cc47a88ba5e4bb6ca6baf04801c72cdfddb1962167914d11');
  assert.equal(review?.municipalBasesUrl,'https://www.villadesada.es/wp-content/uploads/2023/01/BASES_CONVOCATORIA_ESTABILIZACION_Sada.docx');
  assert.equal(review?.municipalBasesSha256,'6d6ebd77ea482cab55c08f57f9b19dc0244a2bb21d2eca924795cb625cbfb3f8');
  assert.match(review?.municipalBasesNote??'',/historical closed process/);
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable Sada municipal employment listing/);
  assert.equal(review?.electronicOfficeUrl,'https://villadesada.sedelectronica.es/info.0');
  assert.equal(review?.electronicOfficeOutcome,'generic-indeterminate-sede');
  assert.equal(review?.electronicOfficeSha256,'d97aad9cf0d17e362084a4c8d98efcc8da81ce323e30ca7ab7561e0a3e2c926f');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://villadesada.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.match(review?.electronicOfficeRobotsNote??'',/Sede Electrónica Indeterminada/);
});

test('Sada accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseSadaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseSadaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseSadaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseSadaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'SADA',
    'SADA / SADA',
    'SADA/SADA',
    'AYUNTAMIENTO DE SADA',
    'AYUNTAMIENTO DE SADA / SADA',
    'AYUNTAMIENTO DE SADA/SADA',
    'SADAKO UDALA',
    'UDALA DE SADA',
    'Ayuntamiento de Sada',
    'Sada (Navarra)',
    'Ayuntamiento de Sada (Navarra)',
    'Sadako Udala',
    'Ayuntamiento de la Villa de Sada',
  ])
    assert.equal(parseSadaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Ayuntamiento de Eslava',
    'Ayuntamiento de Ezprogui',
    'Ayuntamiento de Lerga',
    'Mancomunidad de Servicios Sociales de Base de la Zona de Sangüesa',
    'Ayuntamiento de Sangüesa / Zangoza',
    'Concejo de Sada',
    'Agrupación de Ayuntamientos de Eslava, Ezprogui, Lerga y Sada',
    'Sada del Campo',
    'Ayuntamiento de Sada de Otro',
    'Sada / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseSadaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Sada maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseSadaSearch(cardAdmin())[0];
  const call=parseSadaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'sada');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Sada');
  assert.equal(call.location,'Sada');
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
    ['https://www.villadesada.es/wp-content/uploads/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseSadaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseSadaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Ayuntamiento de Eslava',
    'Ayuntamiento de Ezprogui',
    'Ayuntamiento de Lerga',
    'Mancomunidad de Servicios Sociales de Base de la Zona de Sangüesa',
    'Concejo de Sada',
    'Ayuntamiento de Sada de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseSadaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Sada keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseSadaSearch(cardLegacy())[0];
  const mismatched=parseSadaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Sada'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Sada');
  assert.equal(mismatched.organization,'Ayuntamiento de Sada');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseSadaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Sada',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseSadaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Sada'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseSadaSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE SADA (Sada - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseSadaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseSadaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Sada',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeSadaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeSadaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Sada rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeSada(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Sada accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(SADA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeSada(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [SADA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...SADA_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeSada(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
