import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ADIOS_IVAP_SEARCH,
  ADIOS_IVAP_UNACCENTED_SEARCH,
  ADIOS_IVAP_AYUNTAMIENTO_SEARCH,
  ADIOS_IVAP_AYUNTAMIENTO_UNACCENTED_SEARCH,
  ADIOS_IVAP_SEARCHES,
  parseAdiosSearch,
  parseAdiosDetail,
  dedupeAdiosCalls,
  scrapeAdios,
} from '../scripts/scrapers/adios';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/vacante-juez-de-paz-en-adios/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bonHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2014/113/Anuncio-21/';
const bonHttps='https://www.navarra.es/home_es/Actualidad/BON/Boletines/2014/113/Anuncio-21/';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/adios_juezpaz/es_def/adjuntos/Bases_Adios.pdf';
const basesHttp='http://www.ivap.euskadi.eus/contenidos/empleo_publico/adios_juezpaz/es_def/adjuntos/Bases_Adios.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardJudge=(state='cerrado',window='11/06/2014 - 26/06/2014',offerer='AYUNTAMIENTO DE ADIOS')=>card(
  callUrl,
  'Vacante Juez de Paz en Adiós.',
  `Vacante Juez de Paz en Adiós. Ofertante: ${offerer} (Adiós - Navarra) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción ${state} (${window})`,
  `<div class="r01srItemMetaData"><a href="${bonHttp}">BASES</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Juez de Paz titular y sustituto en el Ayuntamiento de Adiós',
  '1 plaza de Juez de Paz titular y sustituto en el Ayuntamiento de Adiós Ofertante: Ayuntamiento de Adiós (Navarra) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (11/06/2014 - 26/06/2014)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailJudge=(offerer='AYUNTAMIENTO DE ADIOS')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Vacante Juez de Paz en Adiós.')+
  field('Puesto','Juez de paz titular y sustituto')+
  field('Presencial','Las personas interesadas pueden presentar su solicitud en las oficinas municipales.')+
  field('Bases',`<p>BASES <a href="${bonHttp}">${bonHttp}</a></p>`)+
  `<a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Adiós'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Mayor de edad y vecino del municipio.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Juez de Paz titular y sustituto.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'26/06/2014'}</div></div>`+
  (options.links??`<a href="${bonHttp}">BASES</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Adiós IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ADIOS_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ADIOS_IVAP_SEARCH,/rrhhSponsor\.EQ\.ADI%C3%93S/);
  assert.match(ADIOS_IVAP_UNACCENTED_SEARCH,/rrhhSponsor\.EQ\.ADIOS/);
  assert.match(ADIOS_IVAP_AYUNTAMIENTO_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ADI%C3%93S/);
  assert.match(ADIOS_IVAP_AYUNTAMIENTO_UNACCENTED_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ADIOS/);
  assert.equal(ADIOS_IVAP_SEARCHES.length,4);
  assert.ok(recurringSourceIds.includes('adios'));
  const source=sources.find(item=>item.id==='adios');
  assert.equal(source?.url,ADIOS_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{
      outcome?:string;sourceIds?:string[];
      ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;
      ivapAllTimePaginationPresent?:boolean;ivapRobotsSha256?:string;
      ivapSearchVariants?:{label:string;activeSearchSha256:string;allTimeSearchSha256:string;activeRecordCount:number;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      officialHistoricalCallSha256?:string;officialHistoricalNoticeUrl?:string;
      electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-007');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('adios'));
  assert.equal(entry?.officialEmploymentUrl,ADIOS_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['adios']);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'8b00dea8d8dc7ff8baab148b9ce5b76db78644e5ca96801af61914c6aba7f41e');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'e9ed41ce6c5621e0079b775ee40f3330f349c0b70cf2dde3ad381806a82121eb');
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimePaginationPresent,false);
  assert.equal(entry?.employmentPageReview?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.length,4);
  assert.deepEqual(entry?.employmentPageReview?.ivapSearchVariants?.map(row=>row.label),['ADIÓS','ADIOS','AYUNTAMIENTO DE ADIÓS','AYUNTAMIENTO DE ADIOS']);
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[3]?.allTimeFirstPageRecordCount,1);
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[3]?.allTimeSearchSha256,'4f4c82656cbd280887eae43ae314ebe3954dd6d219e3c315936f24d3a7ca8553');
  assert.ok(entry?.employmentPageReview?.ivapSearchVariants?.slice(0,3).every(row=>row.activeRecordCount===0&&row.allTimeFirstPageRecordCount===0&&row.allTimePaginationPresent===false));
  assert.equal(entry?.employmentPageReview?.officialHistoricalCallSha256,'ac7894b6d48bc43f1831c0fdeb88990ac4d7f3a6680897e07f6f1bd200f5891b');
  assert.equal(entry?.employmentPageReview?.officialHistoricalNoticeUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/113/21');
  assert.equal(entry?.employmentPageReview?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
});

test('Adiós accepts the explicit empty IVAP result and reads only target records',()=>{
  assert.deepEqual(parseAdiosSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseAdiosSearch('<body>Menú de empleo</body>'));
  const listings=parseAdiosSearch(cardJudge());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Vacante Juez de Paz en Adiós.',null,'2014-06-11','2014-06-26']);
  assert.equal(parseAdiosSearch(cardJudge('abierto','04/01/2027 - 31/01/2027','AYUNTAMIENTO DE ADIÓS')).length,1);
  assert.equal(parseAdiosSearch(cardJudge('abierto','04/01/2027 - 31/01/2027','Adiosko Udala')).length,1);
  const other=card(callUrl,'Vacante Juez de Paz en Adiós.','Vacante Juez de Paz en Adiós. Ofertante: Ayuntamiento de Adiós de Otro (Navarra) Nº Plazas: 0 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseAdiosSearch(other));
  const concejo=card(callUrl,'Vacante Juez de Paz en Adiós.','Vacante Juez de Paz en Adiós. Ofertante: Concejo de Adiós (Navarra) Nº Plazas: 0 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseAdiosSearch(concejo));
});

test('Adiós maps historical IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseAdiosSearch(cardJudge())[0];
  const call=parseAdiosDetail(detailJudge(),listing,now);
  assert.equal(call.sourceId,'adios');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Adiós');
  assert.equal(call.location,'Adiós');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Vacante Juez de Paz en Adiós.');
  assert.equal(call.places,null);
  assert.equal(call.deadline,'2014-06-26');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.group,'Sin clasificar');
  assert.match(call.requirements.join(' '),/oficinas municipales/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [bonHttps,'bases'],
    [bases,'bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseAdiosDetail(detailJudge(),parseAdiosSearch(cardJudge('abierto','04/01/2027 - 31/01/2027'))[0],now).status,'Próximamente');
  assert.throws(()=>parseAdiosDetail(detailJudge('Concejo de Adiós'),listing,now));
  assert.throws(()=>parseAdiosDetail(detailJudge('Ayuntamiento de Otro'),listing,now));
});

test('Adiós keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseAdiosSearch(cardLegacy())[0];
  const mismatched=parseAdiosDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Adiós'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Juez de Paz titular y sustituto en el Ayuntamiento de Adiós');
  assert.equal(mismatched.organization,'Ayuntamiento de Adiós');
  assert.equal(mismatched.deadline,'2014-06-26');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseAdiosDetail(legacyDetail({heading:'1 plaza de Juez de Paz titular y sustituto en el Ayuntamiento de Adiós',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseAdiosDetail(legacyDetail({heading:'1 plaza de Juez de Paz titular y sustituto en el Ayuntamiento de Adiós'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Mayor de edad/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bonHttps]);

  const sameStructured=parseAdiosDetail(detailJudge(),parseAdiosSearch(cardJudge('cerrado','11/06/2014 - 26/06/2014'))[0],now);
  const matchingWithBases=parseAdiosDetail(legacyDetail({heading:'1 plaza de Juez de Paz titular y sustituto en el Ayuntamiento de Adiós',links:`<a href="${bonHttp}">BASES</a>`}),legacyListing,now);
  assert.deepEqual(dedupeAdiosCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeAdiosCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Adiós accepts the explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ADIOS_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeAdios(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ADIOS_IVAP_SEARCH,cardJudge()+'<a href="?r01kPgCmd=2">2</a>'],
    [ADIOS_IVAP_UNACCENTED_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ADIOS_IVAP_AYUNTAMIENTO_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ADIOS_IVAP_AYUNTAMIENTO_UNACCENTED_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailJudge()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeAdios(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Vacante Juez de Paz en Adiós.',null,'Cerrada']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
