import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  CASCANTE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_CASCANTE_IVAP_SEARCH,
  CASCANTEKO_UDALA_IVAP_SEARCH,
  UDALA_DE_CASCANTE_IVAP_SEARCH,
  CASCANTE_CASCANTE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_CASCANTE_CASCANTE_IVAP_SEARCH,
  CASCANTE_IVAP_SEARCHES,
  parseCascanteSearch,
  parseCascanteDetail,
  dedupeCascanteCalls,
  scrapeCascante,
} from '../scripts/scrapers/cascante';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-cascante/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/cascante_aux_adm/es_def/adjuntos/Temario_Cascante.pdf';
const municipalBasesHttp='http://www.cascante.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE CASCANTE')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Cascante - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Cascante',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Cascante Ofertante: Ayuntamiento de Cascante (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE CASCANTE')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Cascante'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Cascante IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(CASCANTE_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(CASCANTE_IVAP_SEARCH,/rrhhSponsor\.EQ\.CASCANTE,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_CASCANTE_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20CASCANTE,rrhhEndDate/);
  assert.match(CASCANTEKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.CASCANTEKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_CASCANTE_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20CASCANTE,rrhhEndDate/);
  assert.match(CASCANTE_CASCANTE_IVAP_SEARCH,/rrhhSponsor\.EQ\.CASCANTE%20%2F%20CASCANTE,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_CASCANTE_CASCANTE_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20CASCANTE%20%2F%20CASCANTE,rrhhEndDate/);
  assert.equal(CASCANTE_IVAP_SEARCHES.length,6);
  assert.ok(recurringSourceIds.includes('cascante'));
  const source=sources.find(item=>item.id==='cascante');
  assert.equal(source?.url,CASCANTE_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/mankomunitateak, concejoak eta beste entitate bereiziak/i);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;
      officialHistoricalCalls?:{year:number;title:string;detailUrl?:string;detailSha256?:string;dataUrl?:string;dataSha256?:string;bulletinUrl:string;bulletinSha256:string;bulletinDate?:string;municipalNoticeUrl?:string;municipalNoticeSha256?:string;municipalBasesUrl?:string;municipalBasesSha256?:string;startDate?:string;endDate?:string;note:string}[];
      municipalCallUrl?:string;municipalCallSha256?:string;municipalBasesUrl?:string;municipalBasesSha256?:string;
      additionalMunicipalCallUrl?:string;additionalMunicipalCallSha256?:string;additionalMunicipalBasesUrl?:string;additionalMunicipalBasesSha256?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      municipalSedeUrl?:string;municipalSedeRobotsUrl?:string;municipalSedeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-068');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('cascante'));
  assert.equal(entry?.officialEmploymentUrl,CASCANTE_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-23');
  assert.equal(review?.url,CASCANTE_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,CASCANTE_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['cascante']);
  assert.match(review?.priorReview??'',/2026-11-30T14:31:25Z/);
  assert.match(review?.priorReview??'',/municipal-calls-verified-notice-board-robots-disallowed/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,CASCANTE_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'1e446866f27728e6fae867c56377856bd11dc8fdded7153c49b06b97a5de6f74');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.CASCANTE;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'25cc4e754801f55238eb948bb82febb321f4e2763f077f5b6fdc9647562b25cb');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,6);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'CASCANTE','AYUNTAMIENTO DE CASCANTE','CASCANTEKO UDALA',
    'UDALA DE CASCANTE','CASCANTE / CASCANTE','AYUNTAMIENTO DE CASCANTE / CASCANTE',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'861cbba5aafc4b04c8f0f3449eba52cd0a137c8f10ac597dde8e719adf3c8320');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'0a883716aced1c5faa9ec2c7f9a247dd5981d89752a692cde71d0133f1cb5a24');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'d4b600b74aa287e2caeeedd46e1b011f57659d457f368184a95006390266345a');
  assert.equal(review?.ivapSearchVariants?.[5]?.allTimeSearchSha256,'f27e7a9ef1b6ba962825381f97541c8ee631f332713ebbc6e2ae7d0be288398a');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');

  const historical=review?.officialHistoricalCalls??[];
  assert.deepEqual(historical.map(row=>row.year),[2014,2016,2026,2026]);
  assert.equal(historical[0]?.detailSha256,'4ee3201a2997d9d0f23858eb62c3e20188220e033c592a510298083432fe9600');
  assert.equal(historical[0]?.dataSha256,'8963508515268b38f7c48166771e875ff87dd512d6adb902571c435fe4131be4');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/182/0');
  assert.equal(historical[0]?.startDate,'2014-09-18');
  assert.equal(historical[0]?.endDate,'2014-10-17');
  assert.equal(historical[1]?.detailSha256,'6e5349e5dbfaa59112e807321224bcecc60f35a780f4644eb54521f3ab5f48f3');
  assert.equal(historical[1]?.dataSha256,'dd46fba8fadce10fd808bd4f92656071632b51026ee68ee0e2857799d2b45d97');
  assert.equal(historical[1]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2016/202/2');
  assert.equal(historical[1]?.startDate,'2016-10-20');
  assert.equal(historical[1]?.endDate,'2016-11-24');
  assert.equal(historical[2]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2026/36/14');
  assert.equal(historical[2]?.bulletinSha256,'df8aa128ad13952256a31cab29bbfce24197b9753d202cef77a45621053d63e3');
  assert.equal(historical[2]?.municipalBasesSha256,'6186591970dbfec01a07c1b148c952ae7deb8ad8ffe89e21383f8c82e1fbbd2c');
  assert.match(historical[2]?.title??'',/enterrador/i);
  assert.equal(historical[3]?.detailSha256,'2c1ab4b23c0bde38b5be04ab3ba64b0e0339b48298320c9dbc79abd72a88da70');
  assert.equal(historical[3]?.dataSha256,'13528f213310f4501be851e94419deda1046364176012279a98779be06c4f17a');
  assert.equal(historical[3]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2026/52/20');
  assert.match(historical[3]?.title??'',/mantenimiento/i);
  assert.match(historical[3]?.note??'',/enterrador/i);
  assert.equal(historical[3]?.startDate,'2026-03-12');
  assert.equal(historical[3]?.endDate,'2026-04-01');

  assert.equal(review?.municipalCallUrl,'https://cascante.es/noticias/convocada-oposicion-de-una-plaza-de-oficial-de-mantenimiento-de-edificios-e-instalaciones-municipales/');
  assert.equal(review?.municipalCallSha256,'b430332a60f8e3f551829202484a180e2366fade52983bbd7c50852a330d0991');
  assert.equal(review?.municipalBasesUrl,'https://cascante.es/wp-content/uploads/BON-52-26031220312-OPOSICION-OFICIAL-MANTENIMIENTO.pdf');
  assert.equal(review?.municipalBasesSha256,'f532c36ea1b2883e2c34c4a23fa0e7d8018fcf1848e71774d7a5fee355c9cec3');
  assert.equal(review?.additionalMunicipalCallUrl,'https://cascante.es/noticias/convocada-plaza-de-empleado-de-servicios-multiples-con-funciones-de-enterrador/');
  assert.equal(review?.additionalMunicipalCallSha256,'481552c7281162b8922ca9be04286976f9c7f6aff14d2e3abfa3ee03b45a32d2');
  assert.equal(review?.additionalMunicipalBasesUrl,'https://cascante.es/wp-content/uploads/BON-CONVOCATORIA-PLAZA-EMPLEADO-SERVICIOS-MULTIPLES-FUNCIONES-ENTERRADOR-1.pdf');
  assert.equal(review?.additionalMunicipalBasesSha256,'6186591970dbfec01a07c1b148c952ae7deb8ad8ffe89e21383f8c82e1fbbd2c');
  assert.equal(review?.municipalRobotsUrl,'https://cascante.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'40fc0ff64cec2187a5030b713917750766e72984e6216be07d5e8f629485b060');
  assert.equal(review?.municipalSedeUrl,'https://cascante.sedelectronica.es/');
  assert.equal(review?.municipalSedeRobotsUrl,'https://cascante.sedelectronica.es/robots.txt');
  assert.equal(review?.municipalSedeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
});

test('Cascante accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseCascanteSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseCascanteSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseCascanteSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseCascanteSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'CASCANTE',
    'AYUNTAMIENTO DE CASCANTE',
    'CASCANTEKO UDALA',
    'UDALA DE CASCANTE',
    'CASCANTE / CASCANTE',
    'AYUNTAMIENTO DE CASCANTE / CASCANTE',
    'Ayuntamiento de Cascante',
    'Cascante (Navarra)',
    'Ayuntamiento de Cascante (Navarra)',
    'Cascanteko Udala',
  ])
    assert.equal(parseCascanteSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Servicios Sociales de Base zona Cascante',
    'Concejo de Cascante',
    'Cascante del Campo',
    'Ayuntamiento de Cascante de Otro',
    'Cascante / Otro',
  ])
    assert.throws(()=>parseCascanteSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Cascante maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseCascanteSearch(cardAdmin())[0];
  const call=parseCascanteDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'cascante');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Cascante');
  assert.equal(call.location,'Cascante');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/','bases'],
    ['https://www.cascante.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseCascanteDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseCascanteDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Cascante','Mancomunidad de Servicios Sociales de Base zona Cascante','Ayuntamiento de Cascante de Otro','Ayuntamiento de Otro'])
    assert.throws(()=>parseCascanteDetail(detailStructured(offerer),listing,now),offerer);
});

test('Cascante keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseCascanteSearch(cardLegacy())[0];
  const mismatched=parseCascanteDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Cascante'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Cascante');
  assert.equal(mismatched.organization,'Ayuntamiento de Cascante');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseCascanteDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Cascante',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseCascanteDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Cascante'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseCascanteSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE CASCANTE (Cascante - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseCascanteDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseCascanteDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Cascante',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeCascanteCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeCascanteCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Cascante rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeCascante(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Cascante accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(CASCANTE_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeCascante(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [CASCANTE_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [AYUNTAMIENTO_DE_CASCANTE_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [CASCANTEKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_CASCANTE_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [CASCANTE_CASCANTE_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_CASCANTE_CASCANTE_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeCascante(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
