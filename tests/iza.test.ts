import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  IZA_IVAP_SEARCH,
  ITZA_IVAP_SEARCH,
  IZA_ITZA_IVAP_SEARCH,
  IZA_ITZA_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_IZA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ITZA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_IZA_ITZA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_IZA_ITZA_UNSPACED_IVAP_SEARCH,
  IZAKO_UDALA_IVAP_SEARCH,
  ITZAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_IZA_IVAP_SEARCH,
  UDALA_DE_ITZA_IVAP_SEARCH,
  IZA_IVAP_SEARCHES,
  parseIzaSearch,
  parseIzaDetail,
  dedupeIzaCalls,
  scrapeIza,
} from '../scripts/scrapers/iza';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/empleado-servicios-multiples-iza/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/64/28';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/193/Anuncio-8/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/iza_aux_adm/es_def/adjuntos/Temario_Iza.pdf';
const municipalBasesHttp='http://www.municipiodeiza.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE IZA')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Iza - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Iza',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Iza Ofertante: Ayuntamiento de Iza (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE IZA / ITZA')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Iza'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Iza / Itza IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(IZA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(IZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.IZA,rrhhEndDate/);
  assert.match(ITZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ITZA,rrhhEndDate/);
  assert.match(IZA_ITZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.IZA%20%2F%20ITZA,rrhhEndDate/);
  assert.match(IZA_ITZA_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.IZA%2FITZA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_IZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20IZA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ITZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ITZA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_IZA_ITZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20IZA%20%2F%20ITZA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_IZA_ITZA_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20IZA%2FITZA,rrhhEndDate/);
  assert.match(IZAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.IZAKO%20UDALA,rrhhEndDate/);
  assert.match(ITZAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ITZAKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_IZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20IZA,rrhhEndDate/);
  assert.match(UDALA_DE_ITZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20ITZA,rrhhEndDate/);
  assert.equal(IZA_IVAP_SEARCHES.length,12);
  assert.ok(recurringSourceIds.includes('iza'));
  const source=sources.find(item=>item.id==='iza');
  assert.equal(source?.url,IZA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Sociales de Base de Ansoáin/);
  assert.match(source?.coverage??'',/IZAKO UDALA/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;note?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;officialDataCatalogSeparateMatches?:number;
      officialHistoricalCalls?:{year:number;title:string;detailUrl?:string;detailSha256:string;dataUrl?:string;dataSha256:string;bulletinUrl:string;bulletinSha256:string;startDate?:string;endDate?:string;note?:string}[];
      registrationCsvUrl?:string;registrationCsvSha256?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;
      municipalHomepageSha256?:string;municipalTransparencySha256?:string;municipalStabilizationPageUrl?:string;municipalStabilizationPageSha256?:string;municipalRobotsSha256?:string;municipalSitemapIndexSha256?:string;
      bulletinUrl?:string;bulletinSha256?:string;otherEmployerUrl?:string;otherEmployerSha256?:string;
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchRawResults?:number;titleSearchRawResults?:number;organoSearchSha256?:string;titleSearchSha256?:string;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];municipalTitleNotices?:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];note:string};
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-131');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('iza'));
  assert.equal(entry?.officialEmploymentUrl,IZA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,IZA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,IZA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['iza']);
  assert.match(review?.priorReview??'',/2026-12-01T05:06:08Z/);
  assert.match(review?.priorReview??'',/municipal-offer-verified-selection-call-unverified/);
  assert.match(review?.priorReview??'',/transparencia\/informacion-institucional/);
  assert.match(review?.note??'',/twelve exact sponsor labels/);
  assert.match(review?.note??'',/Mancomunidad de Servicios Sociales de Base/);
  assert.match(review?.note??'',/2024\/106\/20/);
  assert.match(review?.note??'',/2008\/24\/51/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,IZA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'879ee99c50c9cd8ae3148f896ac2154f6302c76931f7d1b8c7bb4423d6bd7c28');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.IZA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'566826a0a91d1fb402ede07aaabe2bf7fa042714f29eb91e0b89e9f819faf815');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,12);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'IZA','ITZA','IZA / ITZA','IZA/ITZA','AYUNTAMIENTO DE IZA','AYUNTAMIENTO DE ITZA',
    'AYUNTAMIENTO DE IZA / ITZA','AYUNTAMIENTO DE IZA/ITZA','IZAKO UDALA','ITZAKO UDALA','UDALA DE IZA','UDALA DE ITZA',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'f491c1b1a7d1de7c1d582bd161bb5de6f1a27777954e1477a2552be8ec162986');
  assert.equal(review?.ivapSearchVariants?.[7]?.allTimeSearchSha256,'d45e8756db380457b060fa6a7bb10e2456d77620aac0ed86b1c5449d36b275c0');
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchSha256,'000d2b503f972f35633f0850cec03a5ca0d047606f97dbe7fb30181676087a46');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,6);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2015);
  assert.equal(historical[0]?.title,'Vacante de Juez de Paz titular de Iza');
  assert.equal(historical[0]?.detailSha256,'9cd4a0eb39c14cace56f979d03a1a32541185e0e854f5b016e142bf1fd05270d');
  assert.equal(historical[0]?.dataSha256,'7e9e88411e5e8e146dbe54bf727ee3a9350c89bd38b92a30f892b1a4c5a535af');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2015/193/8');
  assert.equal(historical[0]?.bulletinSha256,'769bd5bfa0faab7a815de30393091d1543b3a6ba24fbb7a59dce1cfabb52270a');
  assert.equal(historical[0]?.startDate,'2015-09-29');
  assert.equal(historical[0]?.endDate,'2015-10-16');
  assert.match(historical[0]?.note??'',/L1513111/);
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  const bonSearch=review?.bonSearch;
  assert.equal(bonSearch?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bonSearch?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bonSearch?.municipalOrganoResults,18);
  assert.equal(bonSearch?.municipalTitleResults,3);
  assert.equal(bonSearch?.organoSearchRawResults,84);
  assert.equal(bonSearch?.titleSearchRawResults,13);
  assert.equal(bonSearch?.organoSearchSha256,'43497f1e67f9c54366c80504daa5103cf268cc549865181ec2ecd73d197086bc');
  assert.equal(bonSearch?.titleSearchSha256,'aafa4008229ca441a8c2d466404677a6f7f98b9c068b32f3f9e12e0cd1808202');
  assert.equal(bonSearch?.municipalOrganoNotices?.length,18);
  assert.deepEqual(bonSearch?.municipalOrganoNotices?.map(row=>row.noticeCode),[
    'L2604185','L2411909','L2410432','L2407252','L2403821','L2304195','L2214593','L2206117','L0912800',
    'L0814387','L0813566','L0808498','L0805957','L0801981','L0719465','L0711241','L0607158','L0515619',
  ]);
  assert.equal(bonSearch?.municipalOrganoNotices?.[3]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2024/106/20');
  assert.equal(bonSearch?.municipalOrganoNotices?.[3]?.sha256,'e7b2a6acde6d3cccc3d3024663abfb8c759b0fe9269f1b33c985655dbdfac6ab');
  assert.match(bonSearch?.municipalOrganoNotices?.[3]?.note??'',/restricted internal-promotion/);
  assert.equal(bonSearch?.municipalTitleNotices?.length,3);
  assert.deepEqual(bonSearch?.municipalTitleNotices?.map(row=>row.noticeCode),['L0808498','L0805957','L0801981']);
  assert.match(bonSearch?.note??'',/separate Mancomunidad/);
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.municipiodeiza.es/');
  assert.equal(review?.electronicOfficeOutcome,'homepage-http-200-dynamic-tokens-notice-board-disallowed');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.municipiodeiza.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.equal(review?.municipalHomepageSha256,'fc3f2f3ab606eba2b5b6db8828e43ac0c0c94bcb3883b7364dce1aec8d0a257b');
  assert.equal(review?.municipalTransparencySha256,'99a587f9d50834d41f4bb5f514d958a86e6fa397fd225f74c8e33361cd8a6af9');
  assert.equal(review?.municipalStabilizationPageUrl,'https://www.municipiodeiza.es/proceso-extraordinario-de-estabilizacion-y-consolidacion-de-empleo-temporal/');
  assert.equal(review?.municipalStabilizationPageSha256,'b93108146d5fb124eba6ccccbc469e3cc8c01a837b3c4de0a2924a9c2e569499');
  assert.equal(review?.municipalRobotsSha256,'df2899dde08a178699c829bb194cfe1a661eb709afb6df9eb51e559a96009e21');
  assert.equal(review?.municipalSitemapIndexSha256,'0d2378361c0c27cd399f10bcc1e27c00bac13a7cd6290d22876b8bece24ffcbf');
  assert.equal(review?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2026/64/28');
  assert.equal(review?.bulletinSha256,'a24176abf33e09d1934392611cba1119ef961cb073f544a8ba944d1df382da7a');
  assert.equal(review?.otherEmployerUrl,'https://bon.navarra.es/es/anuncio/-/texto/2026/224/21');
  assert.equal(review?.otherEmployerSha256,'12c73236fb6850d8774597790fa88bee237e88f17d78a709542fa65ba288f57e');
});

test('Iza / Itza accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseIzaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseIzaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseIzaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseIzaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'IZA',
    'ITZA',
    'IZA / ITZA',
    'IZA/ITZA',
    'AYUNTAMIENTO DE IZA',
    'AYUNTAMIENTO DE ITZA',
    'AYUNTAMIENTO DE IZA / ITZA',
    'AYUNTAMIENTO DE IZA/ITZA',
    'IZAKO UDALA',
    'ITZAKO UDALA',
    'UDALA DE IZA',
    'UDALA DE ITZA',
    'Ayuntamiento de Iza / Itza',
    'Iza / Itza (Navarra)',
    'Ayuntamiento de Iza / Itza (Navarra)',
    'Izako Udala',
    'Itzako Udala',
  ])
    assert.equal(parseIzaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'MANCOMUNIDAD DE SERVICIOS SOCIALES DE BASE DE ANSOÁIN, BERRIOPLANO, BERRIOZAR, IZA Y JUSLAPEÑA',
    'Mancomunidad de Servicios Sociales de Base de los Ayuntamientos de Ansoáin, Berrioplano, Berriozar, Iza y Juslapeña',
    'Mancomunidad de la Comarca de Pamplona',
    'Mancomunidad de Valdizarbe-Izarbeibarko Mankomunitatea',
    'Agrupación de Servicios Administrativos Valdemañeru',
    'Concejo de Iza',
    'Concejo de Erice',
    'Concejo de Aguinaga de Iza',
    'Erice de Iza',
    'Itza del Campo',
    'Iza del Campo',
    'Ayuntamiento de Izalzu',
    'Ayuntamiento de Iza de Otro',
    'Itza / Otro',
    'Doneztebe / Iza',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseIzaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Iza / Itza maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseIzaSearch(cardAdmin())[0];
  const call=parseIzaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'iza');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Iza / Itza');
  assert.equal(call.location,'Iza / Itza');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/193/Anuncio-8/','bases'],
    ['https://www.municipiodeiza.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseIzaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseIzaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Mancomunidad de Servicios Sociales de Base de Ansoáin, Berrioplano, Berriozar, Iza y Juslapeña',
    'Mancomunidad de la Comarca de Pamplona',
    'Concejo de Iza',
    'Ayuntamiento de Iza de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseIzaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Iza / Itza keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseIzaSearch(cardLegacy())[0];
  const mismatched=parseIzaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Iza'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Iza');
  assert.equal(mismatched.organization,'Ayuntamiento de Iza / Itza');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseIzaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Iza',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseIzaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Iza'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseIzaSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE IZA (Iza - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseIzaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseIzaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Iza',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeIzaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeIzaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Iza / Itza rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeIza(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Iza / Itza accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(IZA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeIza(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [IZA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...IZA_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeIza(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
