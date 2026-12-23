import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ARANARACHE_IVAP_SEARCH,
  ARANARATXE_IVAP_SEARCH,
  ARANARACHE_ARANARATXE_IVAP_SEARCH,
  ARANARACHE_AYUNTAMIENTO_IVAP_SEARCH,
  ARANARATXE_AYUNTAMIENTO_IVAP_SEARCH,
  ARANARACHE_ARANARATXE_AYUNTAMIENTO_IVAP_SEARCH,
  ARANARACHEKO_UDALA_IVAP_SEARCH,
  ARANARATXEKO_UDALA_IVAP_SEARCH,
  ARANARACHE_IVAP_SEARCHES,
  parseAranaracheSearch,
  parseAranaracheDetail,
  dedupeAranaracheCalls,
  scrapeAranarache,
} from '../scripts/scrapers/aranarache';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/convocatoria-de-juez-de-paz-y-sustituto-en-aranarache/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bonHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/92/Anuncio-25/';
const bonHttps='https://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/92/Anuncio-25/';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/aranarache_juezpaz/es_def/adjuntos/Bases_Aranarache.pdf';
const basesHttp='http://www.ivap.euskadi.eus/contenidos/empleo_publico/aranarache_juezpaz/es_def/adjuntos/Bases_Aranarache.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardJudge=(state='cerrado',window='15/05/2015 - 01/06/2015',offerer='ARANARACHE')=>card(
  callUrl,
  'Convocatoria de Juez de Paz y sustituto en Aranarache.',
  `Convocatoria de Juez de Paz y sustituto en Aranarache. Ofertante: ${offerer} (Aranarache/Aranaratxe - Navarra) Nº Plazas: 2 Tipo de contrato: Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bonHttp}">BASES</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Juez de Paz sustituto en el Ayuntamiento de Aranarache',
  '1 plaza de Juez de Paz sustituto en el Ayuntamiento de Aranarache Ofertante: Ayuntamiento de Aranarache (Navarra) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (15/05/2015 - 01/06/2015)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailJudge=(offerer='ARANARACHE')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Convocatoria de Juez de Paz y sustituto en Aranarache.')+
  field('Puesto','Juez de Paz')+
  field('Nº Plazas','2')+
  field('Presencial','En cumplimiento de la Ley Orgánica del Poder Judicial se abre el plazo de quince días hábiles desde la publicación para solicitar en las oficinas municipales la elección como Juez de Paz y sustituto.')+
  field('Bases',`<a href="${bonHttp}">BASES</a>`)+
  `<a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Aranarache'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Mayor de edad y vecino del municipio.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Juez de Paz sustituto.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'01/06/2015'}</div></div>`+
  (options.links??`<a href="${bonHttp}">BASES</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`)+
  '</div>';

const expectedVariants=[
  ['ARANARACHE','351b366563de30784af9f9bed4c3543cfe0457da6b4526062a4b4bd1fa216b25','5798ad7cf2e5e830d6197cc9c405f6b76595962f9e40565ba43a6d6b09dc638e',1],
  ['ARANARATXE','825e574c58b42700fe9dbe9e044e02d0531f04f184b2d8f3718ad48ba52dd65e','f5befd0e2a61259b9ca6fd4d2ec8501c7b8fa6e6bef5bce90149c7a1ae63c7a5',0],
  ['ARANARACHE / ARANARATXE','6e442b8aaa7276a0536487bf4c963a670e2bdf34d2c9cdae4050931f78433750','e8c79b45afb39ee98fc9734a77e905f0eb888b781694f4d09c5fb2ffe16046a9',0],
  ['AYUNTAMIENTO DE ARANARACHE','9c4e845269a7af6bcafbd15f88a3c480512d79addc3474e019b024e4f96676ea','9ac5bff5c7853e006d334717978df28d728cc9c58de12afcc527896c14102928',0],
  ['AYUNTAMIENTO DE ARANARATXE','e984515bcc69a3daf8e85a1d8d9ff49dbfa8977c6ee1c94b80688355469a3d23','70666ab3188027a734f93937302968a7a13944b2d3ebca5c6b5a33dba689f653',0],
  ['AYUNTAMIENTO DE ARANARACHE / ARANARATXE','90f9cb8b2436350d04672823ec5cf1aa6cde50ad0601775bd603486d4323d4df','be407909d3751e04598548f2ac49e4d905d5962b8a075794fb4dd222bbcd2116',0],
  ['ARANARACHEKO UDALA','f0fb1533338261cc795fb142a089f920fed0f9511e4b3829fedcd277d5e6855d','38ed93ac64111849a6f43b3e99d796f23a35d39a677040f04f073f433065a706',0],
  ['ARANARATXEKO UDALA','1e794dd9ece0a64e595176a073672fa49d1bde42aeb71ffd8ef731b518b518e2','fe337f3bd45bce7829e272743151369d411d4f337506c609f2a7a1e251063048',0],
] as const;

test('Aranarache IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ARANARACHE_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ARANARACHE_IVAP_SEARCH,/rrhhSponsor\.EQ\.ARANARACHE,rrhhEndDate/);
  assert.match(ARANARATXE_IVAP_SEARCH,/rrhhSponsor\.EQ\.ARANARATXE,rrhhEndDate/);
  assert.match(ARANARACHE_ARANARATXE_IVAP_SEARCH,/rrhhSponsor\.EQ\.ARANARACHE%20%2F%20ARANARATXE,rrhhEndDate/);
  assert.match(ARANARACHE_AYUNTAMIENTO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ARANARACHE,rrhhEndDate/);
  assert.match(ARANARATXE_AYUNTAMIENTO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ARANARATXE,rrhhEndDate/);
  assert.match(ARANARACHE_ARANARATXE_AYUNTAMIENTO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ARANARACHE%20%2F%20ARANARATXE,rrhhEndDate/);
  assert.match(ARANARACHEKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ARANARACHEKO%20UDALA,rrhhEndDate/);
  assert.match(ARANARATXEKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ARANARATXEKO%20UDALA,rrhhEndDate/);
  assert.equal(ARANARACHE_IVAP_SEARCHES.length,8);
  assert.ok(recurringSourceIds.includes('aranarache'));
  const source=sources.find(item=>item.id==='aranarache');
  assert.equal(source?.url,ARANARACHE_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      outcome?:string;sourceIds?:string[];
      ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;
      ivapAllTimePaginationPresent?:boolean;ivapRobotsSha256?:string;
      ivapSearchVariants?:{label:string;activeSearchSha256:string;allTimeSearchSha256:string;activeRecordCount:number;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      officialHistoricalCallUrl?:string;officialHistoricalCallSha256?:string;
      officialHistoricalNoticeUrl?:string;electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-021');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('aranarache'));
  assert.equal(entry?.officialEmploymentUrl,ARANARACHE_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['aranarache']);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'351b366563de30784af9f9bed4c3543cfe0457da6b4526062a4b4bd1fa216b25');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'5798ad7cf2e5e830d6197cc9c405f6b76595962f9e40565ba43a6d6b09dc638e');
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,1);
  assert.equal(entry?.employmentPageReview?.ivapAllTimePaginationPresent,false);
  assert.equal(entry?.employmentPageReview?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.length,expectedVariants.length);
  assert.deepEqual(entry?.employmentPageReview?.ivapSearchVariants?.map(row=>row.label),expectedVariants.map(row=>row[0]));
  for(const [index,[label,activeSha,allTimeSha,allTimeCount]] of expectedVariants.entries()){
    const row:{label:string;activeSearchSha256:string;allTimeSearchSha256:string;activeRecordCount:number;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}|undefined=entry?.employmentPageReview?.ivapSearchVariants?.[index];
    assert.equal(row?.label,label);
    assert.equal(row?.activeSearchSha256,activeSha);
    assert.equal(row?.allTimeSearchSha256,allTimeSha);
    assert.equal(row?.activeRecordCount,0);
    assert.equal(row?.allTimeFirstPageRecordCount,allTimeCount);
    assert.equal(row?.allTimePaginationPresent,false);
  }
  assert.equal(entry?.employmentPageReview?.officialHistoricalCallUrl,'https://www.ivap.euskadi.eus/empleo_publico/convocatoria-de-juez-de-paz-y-sustituto-en-aranarache/webivap00-a3lanesk/es/');
  assert.equal(entry?.employmentPageReview?.officialHistoricalCallSha256,'d338a6466595fc4703009b67125da8a2111808d7734ae1c08d86ad7d55466596');
  assert.equal(entry?.employmentPageReview?.officialHistoricalNoticeUrl,'https://bon.navarra.es/es/anuncio/-/texto/2015/92/25');
  assert.equal(entry?.employmentPageReview?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
});

test('Aranarache accepts the explicit empty IVAP result and reads only target municipality records',()=>{
  assert.deepEqual(parseAranaracheSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseAranaracheSearch('<body>Menú de empleo</body>'));
  const listings=parseAranaracheSearch(cardJudge());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Convocatoria de Juez de Paz y sustituto en Aranarache.',2,'2015-05-15','2015-06-01']);
  for(const offerer of ['ARANARACHE','ARANARATXE','ARANARACHE / ARANARATXE','AYUNTAMIENTO DE ARANARACHE','AYUNTAMIENTO DE ARANARACHE / ARANARATXE','Aranaratxeko Udala','Aranaracheko Udala']){
    assert.equal(parseAranaracheSearch(cardJudge('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  }
  const other=card(callUrl,'Convocatoria de Juez de Paz y sustituto en Aranarache.','Convocatoria de Juez de Paz y sustituto en Aranarache. Ofertante: Ayuntamiento de Aranarache de Otro (Navarra) Nº Plazas: 2 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseAranaracheSearch(other));
  const concejo=card(callUrl,'Convocatoria de Juez de Paz y sustituto en Aranarache.','Convocatoria de Juez de Paz y sustituto en Aranarache. Ofertante: Concejo de Aranarache (Navarra) Nº Plazas: 2 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseAranaracheSearch(concejo));
  const junta=card(callUrl,'Técnico de apoyo a la secretaría','Técnico de apoyo a la secretaría Ofertante: Junta del Monte de Limitaciones de las Améscoas (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseAranaracheSearch(junta));
});

test('Aranarache maps historical IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseAranaracheSearch(cardJudge())[0];
  const call=parseAranaracheDetail(detailJudge(),listing,now);
  assert.equal(call.sourceId,'aranarache');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Aranarache / Aranaratxe');
  assert.equal(call.location,'Aranarache / Aranaratxe');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Convocatoria de Juez de Paz y sustituto en Aranarache.');
  assert.equal(call.places,2);
  assert.equal(call.deadline,'2015-06-01');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.group,'Sin clasificar');
  assert.match(call.requirements.join(' '),/quince días hábiles/i);
  assert.match(call.requirements.join(' '),/oficinas municipales/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [bonHttps,'bases'],
    [bases,'bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseAranaracheDetail(detailJudge(),parseAranaracheSearch(cardJudge('abierto','04/01/2027 - 31/01/2027'))[0],now).status,'Próximamente');
  assert.throws(()=>parseAranaracheDetail(detailJudge('Concejo de Aranarache'),listing,now));
  assert.throws(()=>parseAranaracheDetail(detailJudge('Ayuntamiento de Otro'),listing,now));
});

test('Aranarache keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseAranaracheSearch(cardLegacy())[0];
  const mismatched=parseAranaracheDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Aranarache'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Juez de Paz sustituto en el Ayuntamiento de Aranarache');
  assert.equal(mismatched.organization,'Ayuntamiento de Aranarache / Aranaratxe');
  assert.equal(mismatched.deadline,'2015-06-01');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseAranaracheDetail(legacyDetail({heading:'1 plaza de Juez de Paz sustituto en el Ayuntamiento de Aranarache',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseAranaracheDetail(legacyDetail({heading:'1 plaza de Juez de Paz sustituto en el Ayuntamiento de Aranarache'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Mayor de edad/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bonHttps]);

  const sameStructured=parseAranaracheDetail(detailJudge(),parseAranaracheSearch(cardJudge())[0],now);
  const matchingWithBases=parseAranaracheDetail(legacyDetail({heading:'1 plaza de Juez de Paz sustituto en el Ayuntamiento de Aranarache',links:`<a href="${bonHttp}">BASES</a>`}),legacyListing,now);
  assert.deepEqual(dedupeAranaracheCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeAranaracheCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Aranarache accepts the explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ARANARACHE_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeAranarache(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ARANARACHE_IVAP_SEARCH,cardJudge()+'<a href="?r01kPgCmd=2">2</a>'],
    [ARANARATXE_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ARANARACHE_ARANARATXE_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ARANARACHE_AYUNTAMIENTO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ARANARATXE_AYUNTAMIENTO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ARANARACHE_ARANARATXE_AYUNTAMIENTO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ARANARACHEKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ARANARATXEKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailJudge()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeAranarache(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Convocatoria de Juez de Paz y sustituto en Aranarache.',2,'Cerrada']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
