import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ETAYO_IVAP_SEARCH,
  ETAIU_IVAP_SEARCH,
  ETAYO_ETAIU_IVAP_SEARCH,
  ETAYO_ETAIU_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ETAYO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ETAIU_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ETAYO_ETAIU_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ETAYO_ETAIU_UNSPACED_IVAP_SEARCH,
  ETAYOKO_UDALA_IVAP_SEARCH,
  ETAIUKO_UDALA_IVAP_SEARCH,
  UDALA_DE_ETAYO_IVAP_SEARCH,
  UDALA_DE_ETAIU_IVAP_SEARCH,
  ETAYO_IVAP_SEARCHES,
  parseEtayoSearch,
  parseEtayoDetail,
  dedupeEtayoCalls,
  scrapeEtayo,
} from '../scripts/scrapers/etayo';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-etayo/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/etayo_aux_adm/es_def/adjuntos/Temario_Etayo.pdf';
const municipalBasesHttp='http://etayo.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE ETAYO')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Etayo - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Etayo',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Etayo Ofertante: Ayuntamiento de Etayo (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE ETAYO')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Etayo'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Etayo IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ETAYO_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ETAYO_IVAP_SEARCH,/rrhhSponsor\.EQ\.ETAYO,rrhhEndDate/);
  assert.match(ETAIU_IVAP_SEARCH,/rrhhSponsor\.EQ\.ETAIU,rrhhEndDate/);
  assert.match(ETAYO_ETAIU_IVAP_SEARCH,/rrhhSponsor\.EQ\.ETAYO%20%2F%20ETAIU,rrhhEndDate/);
  assert.match(ETAYO_ETAIU_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.ETAYO%2FETAIU,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ETAYO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ETAYO,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ETAIU_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ETAIU,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ETAYO_ETAIU_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ETAYO%20%2F%20ETAIU,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ETAYO_ETAIU_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ETAYO%2FETAIU,rrhhEndDate/);
  assert.match(ETAYOKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ETAYOKO%20UDALA,rrhhEndDate/);
  assert.match(ETAIUKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ETAIUKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_ETAYO_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20ETAYO,rrhhEndDate/);
  assert.match(UDALA_DE_ETAIU_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20ETAIU,rrhhEndDate/);
  assert.equal(ETAYO_IVAP_SEARCHES.length,12);
  assert.ok(recurringSourceIds.includes('etayo'));
  const source=sources.find(item=>item.id==='etayo');
  assert.equal(source?.url,ETAYO_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/mankomunitateak, concejoak/i);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      note?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-099');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('etayo'));
  assert.equal(entry?.officialEmploymentUrl,ETAYO_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,ETAYO_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,ETAYO_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['etayo']);
  assert.match(review?.priorReview??'',/2026-12-20T22:55:36Z/);
  assert.match(review?.priorReview??'',/no-municipal-call-verified-notice-board-robots-disallowed/);
  assert.match(review?.priorReview??'',/2024\/58\/49/);
  assert.match(review?.priorReview??'',/2026\/239\/5/);
  assert.match(review?.note??'',/12 exact sponsor labels/);
  assert.match(review?.note??'',/mancomunidades, concejos/i);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,ETAYO_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'13b4382dc872d6326f7d52f6fdca2f5c3e33e6089e088235351ee12171cd636f');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.ETAYO;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'d2a22ea5752f75b741f8d17cbf4c3f3ad9b9577b51c93db05b578fa92d05a854');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,12);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'ETAYO','ETAIU','ETAYO / ETAIU','ETAYO/ETAIU',
    'AYUNTAMIENTO DE ETAYO','AYUNTAMIENTO DE ETAIU','AYUNTAMIENTO DE ETAYO / ETAIU','AYUNTAMIENTO DE ETAYO/ETAIU',
    'ETAYOKO UDALA','ETAIUKO UDALA','UDALA DE ETAYO','UDALA DE ETAIU',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'e976b7093235471c2ffc5f44ef34a9cba1c925281ef690b27fc0ed299e1ab823');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'1f9fba3d554e36587f94f8709f1bb4840160bfb3f34f02a53621a40150e661c0');
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchSha256,'5f38f18d7f540a0395b63a81ddc788234799357b983c329fd71a76ec0241d7ab');
  assert.equal(review?.ivapSearchVariants?.[11]?.allTimeSearchSha256,'6c28d87b8cf3a4675c24bb8c08cd9260f4561f94a3e0b1821ef83085d60e8318');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,0);
});

test('Etayo accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseEtayoSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseEtayoSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseEtayoSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseEtayoSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'ETAYO',
    'ETAIU',
    'ETAYO / ETAIU',
    'ETAYO/ETAIU',
    'AYUNTAMIENTO DE ETAYO',
    'AYUNTAMIENTO DE ETAIU',
    'AYUNTAMIENTO DE ETAYO / ETAIU',
    'AYUNTAMIENTO DE ETAYO/ETAIU',
    'ETAYOKO UDALA',
    'ETAIUKO UDALA',
    'UDALA DE ETAYO',
    'UDALA DE ETAIU',
    'Ayuntamiento de Etayo',
    'Ayuntamiento de Etaiu',
    'Ayuntamiento Villa de Etayo',
    'Ayuntamiento de la Villa de Etayo',
    'Etayo (Navarra)',
    'Etaiu (Navarra)',
    'Ayuntamiento de Etayo (Navarra)',
    'Etayoko Udala',
    'Etaiuko Udala',
  ])
    assert.equal(parseEtayoSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Etaio',
    'Ayuntamiento de Etaio',
    'Mancomunidad de Servicios Sociales de Base',
    'Mancomunidad de Valdizarbe',
    'Concejo de Etayo',
    'Junta General',
    'Ayuntamiento de Etayo de Otro',
    'Etayo / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseEtayoSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Etayo maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseEtayoSearch(cardAdmin())[0];
  const call=parseEtayoDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'etayo');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Etayo');
  assert.equal(call.location,'Etayo');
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
    ['https://etayo.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseEtayoDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseEtayoDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Etayo','Mancomunidad de Servicios Sociales de Base','Mancomunidad de Valdizarbe','Ayuntamiento de Etayo de Otro','Ayuntamiento de Otro'])
    assert.throws(()=>parseEtayoDetail(detailStructured(offerer),listing,now),offerer);
});

test('Etayo keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseEtayoSearch(cardLegacy())[0];
  const mismatched=parseEtayoDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Etayo'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Etayo');
  assert.equal(mismatched.organization,'Ayuntamiento de Etayo');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseEtayoDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Etayo',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseEtayoDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Etayo'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseEtayoSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE ETAYO (Etayo - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseEtayoDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseEtayoDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Etayo',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeEtayoCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeEtayoCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Etayo rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeEtayo(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Etayo accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ETAYO_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeEtayo(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ETAYO_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...ETAYO_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeEtayo(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
