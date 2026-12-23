import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  CIRIZA_IVAP_SEARCH,
  ZIRITZA_IVAP_SEARCH,
  CIRIZA_ZIRITZA_IVAP_SEARCH,
  CIRIZA_ZIRITZA_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_CIRIZA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ZIRITZA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_CIRIZA_ZIRITZA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_CIRIZA_ZIRITZA_UNSPACED_IVAP_SEARCH,
  ZIRITZAKO_UDALA_IVAP_SEARCH,
  CIRIZAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_CIRIZA_IVAP_SEARCH,
  UDALA_DE_ZIRITZA_IVAP_SEARCH,
  CIRIZA_IVAP_SEARCHES,
  parseCirizaSearch,
  parseCirizaDetail,
  dedupeCirizaCalls,
  scrapeCiriza,
} from '../scripts/scrapers/ciriza';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-administrativo-ciriza/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/ciriza_aux_adm/es_def/adjuntos/Temario_Ciriza.pdf';
const municipalBasesHttp='http://www.ciriza.es/wp-content/uploads/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE CIRIZA / ZIRITZA')=>card(
  callUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: ${offerer} (Ciriza - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Ciriza / Ziritza',
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Ciriza / Ziritza Ofertante: Ayuntamiento de Ciriza / Ziritza (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE CIRIZA / ZIRITZA')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Auxiliar administrativo/a')+
  field('Puesto','Auxiliar administrativo/a')+
  field('Nº Plazas','1')+
  field('Clase','Funcionaria/o')+
  field('Tipo de contrato','Funcionaria/o')+
  field('Grupo','C2')+
  field('Titulación','Título de Graduado en ESO, Graduado Escolar, FP1 o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico: 2, preceptivo.')+
  field('Otros requisitos','Indicados en las bases de la convocatoria.')+
  field('Presencial','Las instancias se presentarán en el Registro General durante 20 días hábiles desde la publicación en el BON.')+
  field('Plazo','31/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Ciriza / Ziritza'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado en ESO, Graduado Escolar o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Auxiliar Administrativo/a por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Ciriza / Ziritza IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(CIRIZA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(CIRIZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.CIRIZA,rrhhEndDate/);
  assert.match(ZIRITZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ZIRITZA,rrhhEndDate/);
  assert.match(CIRIZA_ZIRITZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.CIRIZA%20%2F%20ZIRITZA,rrhhEndDate/);
  assert.match(CIRIZA_ZIRITZA_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.CIRIZA%2FZIRITZA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_CIRIZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20CIRIZA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ZIRITZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ZIRITZA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_CIRIZA_ZIRITZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20CIRIZA%20%2F%20ZIRITZA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_CIRIZA_ZIRITZA_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20CIRIZA%2FZIRITZA,rrhhEndDate/);
  assert.match(ZIRITZAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ZIRITZAKO%20UDALA,rrhhEndDate/);
  assert.match(CIRIZAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.CIRIZAKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_CIRIZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20CIRIZA,rrhhEndDate/);
  assert.match(UDALA_DE_ZIRITZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20ZIRITZA,rrhhEndDate/);
  assert.equal(CIRIZA_IVAP_SEARCHES.length,12);
  assert.ok(recurringSourceIds.includes('ciriza'));
  const source=sources.find(item=>item.id==='ciriza');
  assert.equal(source?.url,CIRIZA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/concejoak, mankomunitateak eta beste entitate bereiziak/i);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapRobotsSha256?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      ivapSearchVariants?:{label:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      officialHistoricalCallUrl?:string;officialHistoricalCallSha256?:string;
      officialHistoricalDataUrl?:string;officialHistoricalDataSha256?:string;
      officialHistoricalNoticeUrl?:string;officialHistoricalNoticeSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      municipalSitemapUrl?:string;municipalSitemapSha256?:string;
      municipalStabilizationPageUrl?:string;municipalStabilizationPageSha256?:string;
      municipalTransparencyPersonnelUrl?:string;municipalTransparencyPersonnelSha256?:string;
      municipalEmploymentSearchSha256?:string;municipalEmploymentSearchRecordCount?:number;
      electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;municipalHttpsError?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-075');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('ciriza'));
  assert.equal(entry?.officialEmploymentUrl,CIRIZA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-23');
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['ciriza']);
  assert.match(review?.priorReview??'',/2026-12-01T13:34:52Z/);
  assert.match(review?.priorReview??'',/\/tablondeanuncios/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,CIRIZA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'5bffc81cc6dfd05c0f0b29af85348178386eb7291628a70b9a205ca7f0c7fc81');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.CIRIZA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'4b70b2df8421f5036480e14677c35a5351d17f4cd7fced0e858f21ab39354b79');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialHistoricalCallUrl,'https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-suplente-en-el-ayuntamiento-de-ciriza/webivap00-a2enpleg/es/');
  assert.equal(review?.officialHistoricalCallSha256,'98128dab1af6f9b779f48c428539c18215c85b5931825d1134742ba0c2dbd5b1');
  assert.equal(review?.officialHistoricalDataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/ziritza_juez_paz/es_def/data/es_r01dtpd15124bb655618cb6ea25c1ad14a569734a7');
  assert.equal(review?.officialHistoricalDataSha256,'7eaf9c3874624047693c8245fc0ecbaccbc71b67c6514256f38b67e787e3ba50');
  assert.equal(review?.officialHistoricalNoticeUrl,'https://bon.navarra.es/es/anuncio/-/texto/2015/233/51');
  assert.equal(review?.officialHistoricalNoticeSha256,'05e004a087f22defb3fdc10ddbec3437bb8a16eeb49be4cea10e96837d46bd76');
  assert.equal(review?.municipalHomepageUrl,'http://www.ciriza.es/');
  assert.equal(review?.municipalHomepageSha256,'fd4c31ff1d5e2b31afcf76210c0c477f16326e5b412c56224fa9d5ec49483632');
  assert.equal(review?.municipalRobotsUrl,'http://www.ciriza.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'737b814b3a472ddffa0af7e77b32db48242027edc6dcf7913a652c2f048c563d');
  assert.equal(review?.municipalSitemapUrl,'http://www.ciriza.es/page-sitemap.xml');
  assert.equal(review?.municipalSitemapSha256,'a4363e632148cef7bd5ca91e0cb61e0cc56295066a08b5a0c52714cd5b70cedc');
  assert.equal(review?.municipalStabilizationPageUrl,'http://www.ciriza.es/proceso-extraordinario-de-estabilizacion-y-consolidacion-de-empleo-temporal/');
  assert.equal(review?.municipalStabilizationPageSha256,'68569d05e355a448530038569e928ee4e051c87e0ab81004ccc9532f5d0e7db7');
  assert.equal(review?.municipalTransparencyPersonnelUrl,'http://www.ciriza.es/general/transparencia/informacion-institucional-cargos-electos-y-personal-del-ayuntamiento/');
  assert.equal(review?.municipalTransparencyPersonnelSha256,'542b3b3df8bc4dc2231d11fbff48317fd7095d7b07da7cfabe00013354cdbfe3');
  assert.equal(review?.municipalEmploymentSearchSha256,'4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945');
  assert.equal(review?.municipalEmploymentSearchRecordCount,0);
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.ciriza.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.equal(review?.municipalHttpsError,'TLS connection reset');
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'CIRIZA','ZIRITZA','CIRIZA / ZIRITZA','CIRIZA/ZIRITZA',
    'AYUNTAMIENTO DE CIRIZA','AYUNTAMIENTO DE ZIRITZA',
    'AYUNTAMIENTO DE CIRIZA / ZIRITZA','AYUNTAMIENTO DE CIRIZA/ZIRITZA',
    'ZIRITZAKO UDALA','CIRIZAKO UDALA','UDALA DE CIRIZA','UDALA DE ZIRITZA',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'9f27abcb2e337bf77a7563b2a94647292f0069e7809ddc01a28bb32731b68199');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'4e7ffb1c6a7924cb60b7f737d3bc98c9a826d2c71f02efb4c2b3ecd8abf1ba9e');
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchSha256,'c2eca7f3716ee3b9e1b3f5566a2e03c46a735792aaaffdc0fe192ed01dd3bc9c');
  assert.equal(review?.ivapSearchVariants?.[11]?.allTimeSearchSha256,'d4152d99f5f7c2a55ebb5a7ddd6de516175d29d37014460dabb4273c2ed7c186');
});

test('Ciriza / Ziritza accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseCirizaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseCirizaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseCirizaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseCirizaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Auxiliar administrativo/a',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'CIRIZA',
    'ZIRITZA',
    'CIRIZA / ZIRITZA',
    'CIRIZA/ZIRITZA',
    'AYUNTAMIENTO DE CIRIZA',
    'AYUNTAMIENTO DE ZIRITZA',
    'AYUNTAMIENTO DE CIRIZA / ZIRITZA',
    'AYUNTAMIENTO DE CIRIZA/ZIRITZA',
    'ZIRITZAKO UDALA',
    'CIRIZAKO UDALA',
    'UDALA DE CIRIZA',
    'UDALA DE ZIRITZA',
    'Ciriza / Ziritza (Navarra)',
    'Ayuntamiento de Ciriza / Ziritza',
    'Ziritzako Udala',
  ])
    assert.equal(parseCirizaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Concejo de Ciriza',
    'Mancomunidad de Ciriza',
    'Ciriza del Campo',
    'Ayuntamiento de Ciriza de Otro',
    'Ciriza / Otro',
    'Ayuntamiento de Ziritza de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseCirizaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Ciriza / Ziritza maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseCirizaSearch(cardAdmin())[0];
  const call=parseCirizaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'ciriza');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Ciriza / Ziritza');
  assert.equal(call.location,'Ciriza / Ziritza');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Auxiliar administrativo/a');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.equal(call.group,'C2');
  assert.match(call.educationText,/Graduado en ESO/i);
  assert.deepEqual(call.acceptedQualifications,['eso','fp-medio']);
  assert.match(call.requirements.join(' '),/Perfil lingüístico: 2/i);
  assert.match(call.requirements.join(' '),/Registro General/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [temario,'temario'],
    [bases,'bases'],
    ['https://www.ciriza.es/wp-content/uploads/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseCirizaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseCirizaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Concejo de Ciriza',
    'Mancomunidad de Ciriza',
    'Ayuntamiento de Ciriza de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseCirizaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Ciriza / Ziritza keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseCirizaSearch(cardLegacy())[0];
  const mismatched=parseCirizaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Ciriza / Ziritza'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Ciriza / Ziritza');
  assert.equal(mismatched.organization,'Ayuntamiento de Ciriza / Ziritza');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseCirizaDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Ciriza / Ziritza',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseCirizaDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Ciriza / Ziritza'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado en ESO/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseCirizaSearch(card(
    callUrl,
    'Auxiliar administrativo/a',
    'Auxiliar administrativo/a Ofertante: AYUNTAMIENTO DE CIRIZA / ZIRITZA (Ciriza - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseCirizaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseCirizaDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Ciriza / Ziritza',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeCirizaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeCirizaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Ciriza / Ziritza rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeCiriza(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Ciriza / Ziritza accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(CIRIZA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeCiriza(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [CIRIZA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [ZIRITZA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [CIRIZA_ZIRITZA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [CIRIZA_ZIRITZA_UNSPACED_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_CIRIZA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_ZIRITZA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_CIRIZA_ZIRITZA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_CIRIZA_ZIRITZA_UNSPACED_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ZIRITZAKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [CIRIZAKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_CIRIZA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_ZIRITZA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeCiriza(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Auxiliar administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
