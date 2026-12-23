import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ANUE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ANUE_IVAP_SEARCH,
  ANUEKO_UDALA_IVAP_SEARCH,
  ANUE_ANUE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ANUE_ANUE_IVAP_SEARCH,
  VALLE_DE_ANUE_IVAP_SEARCH,
  UDALA_DE_ANUE_IVAP_SEARCH,
  ANUE_IVAP_SEARCHES,
  parseAnueSearch,
  parseAnueDetail,
  dedupeAnueCalls,
  scrapeAnue,
} from '../scripts/scrapers/anue';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-administrativo-anue/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/anue_aux_adm/es_def/adjuntos/Bases_Anue.pdf';
const basesHttp='http://www.ivap.euskadi.eus/contenidos/empleo_publico/anue_aux_adm/es_def/adjuntos/Bases_Anue.pdf#page=2';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/anue_aux_adm/es_def/adjuntos/Temario_Anue.pdf';
const municipalBasesHttp='http://www.anue.es/wp-content/uploads/2027/01/bases.pdf';
const bonBases='https://bon.navarra.es/es/anuncio/-/texto/2027/1/2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE ANUE')=>card(
  callUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: ${offerer} (Comunidad Foral de Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Anue',
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Anue Ofertante: Ayuntamiento de Anue (Comunidad Foral de Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (02/05/2023 - 29/05/2023)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE ANUE')=>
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
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="${bonBases}">Convocatoria/Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Anue'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Título de Graduado en ESO, Graduado Escolar o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Auxiliar Administrativo/a por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'29/05/2023'}</div></div>`+
  (options.links??`<a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`)+
  '</div>';

test('Anue IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ANUE_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ANUE_IVAP_SEARCH,/rrhhSponsor\.EQ\.ANUE,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ANUE_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ANUE,rrhhEndDate/);
  assert.match(ANUEKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ANUEKO%20UDALA,rrhhEndDate/);
  assert.match(ANUE_ANUE_IVAP_SEARCH,/rrhhSponsor\.EQ\.ANUE%20%2F%20ANUE,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ANUE_ANUE_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ANUE%20%2F%20ANUE,rrhhEndDate/);
  assert.match(VALLE_DE_ANUE_IVAP_SEARCH,/rrhhSponsor\.EQ\.VALLE%20DE%20ANUE,rrhhEndDate/);
  assert.match(UDALA_DE_ANUE_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20ANUE,rrhhEndDate/);
  assert.equal(ANUE_IVAP_SEARCHES.length,7);
  assert.ok(recurringSourceIds.includes('anue'));
  const source=sources.find(item=>item.id==='anue');
  assert.equal(source?.url,ANUE_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      outcome?:string;sourceIds?:string[];
      ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;
      ivapAllTimePaginationPresent?:boolean;ivapRobotsSha256?:string;
      ivapSearchVariants?:{label:string;activeSearchSha256:string;allTimeSearchSha256:string;activeRecordCount:number;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      municipalConvocatoriasUrl?:string;municipalConvocatoriasSha256?:string;
      officialHistoricalCallUrl?:string;officialHistoricalCallSha256?:string;
      municipalHistoricalCallPdfUrl?:string;municipalHistoricalCallPdfSha256?:string;
      municipalHistoricalAppointmentUrl?:string;municipalHistoricalAppointmentSha256?:string;
      electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-017');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('anue'));
  assert.equal(entry?.officialEmploymentUrl,ANUE_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['anue']);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'05fb1735526cd5cb1d48bd1e665f929a4afdb79c43599637154b71ce7deceb09');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'eece0d6b140ae2099ef99e162f1960c3b1a527159ae10896d42aae8a9fb1c8ee');
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimePaginationPresent,false);
  assert.equal(entry?.employmentPageReview?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.length,7);
  assert.deepEqual(entry?.employmentPageReview?.ivapSearchVariants?.map(row=>row.label),[
    'ANUE','AYUNTAMIENTO DE ANUE','ANUEKO UDALA','ANUE / ANUE','AYUNTAMIENTO DE ANUE / ANUE','VALLE DE ANUE','UDALA DE ANUE',
  ]);
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[2]?.activeSearchSha256,'0bab070c46407b6e0a1ec9a87236af183606a9bb164dd117fafebeaec1e51197');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[4]?.allTimeSearchSha256,'11a4faf24348e28b7e6e18586cd08f29746d5b1b1d43dd31e0316aeaa7a6bb0c');
  assert.ok(entry?.employmentPageReview?.ivapSearchVariants?.every(row=>row.activeRecordCount===0&&row.allTimeFirstPageRecordCount===0&&row.allTimePaginationPresent===false));
  assert.equal(entry?.employmentPageReview?.municipalHomepageUrl,'http://anue.es/');
  assert.equal(entry?.employmentPageReview?.municipalHomepageSha256,'d189ddd3e3cd0f40d853b5a0c43aba893f9fa50ca39ce9aeb9ac8a620badb9ad');
  assert.equal(entry?.employmentPageReview?.municipalRobotsUrl,'http://anue.es/robots.txt');
  assert.equal(entry?.employmentPageReview?.municipalRobotsSha256,'8cf0c50ffb9a36b5baabfa1f0c0fd69e0b33246896885dae6d6fa18ed51314eb');
  assert.equal(entry?.employmentPageReview?.municipalConvocatoriasUrl,'http://anue.es/ayuntamiento/convocatorias-y-avisos/');
  assert.equal(entry?.employmentPageReview?.municipalConvocatoriasSha256,'ce0ec2f9aecb73cc02c5ee8f5ec9551000729ffebda7fc7ea8bee6f233802366');
  assert.equal(entry?.employmentPageReview?.officialHistoricalCallUrl,'https://bon.navarra.es/es/anuncio/-/texto/2022/225/0');
  assert.equal(entry?.employmentPageReview?.officialHistoricalCallSha256,'6e8185e87b0b9f1fde16d8149c71854f3834f51ad995270a50e1b8e3bfd2dcfa');
  assert.equal(entry?.employmentPageReview?.municipalHistoricalCallPdfUrl,'http://anue.es/wp-content/uploads/2023/01/CONVOCATORIA_PROVISION_VACANTES.pdf');
  assert.equal(entry?.employmentPageReview?.municipalHistoricalCallPdfSha256,'360cccfd825f4bc0824c5c217b565b9c94baf7db1a29aa8aaae778d9d014a5bb');
  assert.equal(entry?.employmentPageReview?.municipalHistoricalAppointmentUrl,'http://anue.es/wp-content/uploads/2023/02/NOMBRAMIENTO-DE-EMPLEADAS-DEL-AYUNTAMIENTO-DE-ANUE-CONFORME-A-LA-CONVOCATORIA-EXTRAORDINARIA-PARA-LA-REDUCCI%C3%93N-DE-LA-TEMPORALIDAD-.docx');
  assert.equal(entry?.employmentPageReview?.municipalHistoricalAppointmentSha256,'b753c98aa7670cf51b70bf64cf04a416267710363a34fa28dd506b06a6b75155');
  assert.equal(entry?.employmentPageReview?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
});

test('Anue accepts the explicit empty IVAP result and reads only target municipality records',()=>{
  assert.deepEqual(parseAnueSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseAnueSearch('<body>Menú de empleo</body>'));
  const listings=parseAnueSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Auxiliar administrativo/a',1,'2027-01-04','2027-01-31']);
  for(const offerer of ['ANUE','AYUNTAMIENTO DE ANUE','ANUEKO UDALA','ANUE / ANUE','AYUNTAMIENTO DE ANUE / ANUE','VALLE DE ANUE','UDALA DE ANUE','Anue']){
    assert.equal(parseAnueSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  }
  const other=card(callUrl,'Auxiliar administrativo/a','Auxiliar administrativo/a Ofertante: Ayuntamiento de Anue de Otro (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseAnueSearch(other));
  const concejo=card(callUrl,'Auxiliar administrativo/a','Auxiliar administrativo/a Ofertante: Concejo de Anue (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseAnueSearch(concejo));
  const mancomunidad=card(callUrl,'Auxiliar administrativo/a','Auxiliar administrativo/a Ofertante: Mancomunidad de Servicios Sociales de Anue (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseAnueSearch(mancomunidad));
});

test('Anue maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseAnueSearch(cardAdmin())[0];
  const call=parseAnueDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'anue');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Anue');
  assert.equal(call.location,'Anue');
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
    [bases,'bases'],
    [temario,'temario'],
    ['https://www.anue.es/wp-content/uploads/2027/01/bases.pdf','bases'],
    [bonBases,'bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseAnueDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseAnueDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  assert.throws(()=>parseAnueDetail(detailStructured('Concejo de Anue'),listing,now));
  assert.throws(()=>parseAnueDetail(detailStructured('Mancomunidad de Servicios Sociales de Anue'),listing,now));
  assert.throws(()=>parseAnueDetail(detailStructured('Ayuntamiento de Anue de Otro'),listing,now));
});

test('Anue keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseAnueSearch(cardLegacy())[0];
  const mismatched=parseAnueDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Anue'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Anue');
  assert.equal(mismatched.organization,'Ayuntamiento de Anue');
  assert.equal(mismatched.deadline,'2023-05-29');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseAnueDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Anue',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseAnueDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Anue'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado en ESO/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const sameStructured=parseAnueDetail(detailStructured(),parseAnueSearch(cardAdmin('cerrado','02/05/2023 - 29/05/2023'))[0],now);
  const matchingWithBases=parseAnueDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Anue',links:`<a href="${basesHttp}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeAnueCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeAnueCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Anue accepts the explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ANUE_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeAnue(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ANUE_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [AYUNTAMIENTO_DE_ANUE_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ANUEKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ANUE_ANUE_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_ANUE_ANUE_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [VALLE_DE_ANUE_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_ANUE_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeAnue(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Auxiliar administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
