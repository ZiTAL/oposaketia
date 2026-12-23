import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ARANTZA_IVAP_SEARCH,
  ARANTZA_IVAP_AYUNTAMIENTO_SEARCH,
  ARANTZA_IVAP_ARANTZAKO_UDALA_SEARCH,
  ARANTZA_IVAP_UDALA_DE_ARANTZA_SEARCH,
  ARANTZA_IVAP_COMBINED_SEARCH,
  ARANTZA_IVAP_AYUNTAMIENTO_COMBINED_SEARCH,
  ARANTZA_IVAP_SEARCHES,
  parseArantzaSearch,
  parseArantzaDetail,
  dedupeArantzaCalls,
  scrapeArantza,
} from '../scripts/scrapers/arantza';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-suplente-en-arantza/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bonHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2017/12/Anuncio-3/';
const bonHttps='https://www.navarra.es/home_es/Actualidad/BON/Boletines/2017/12/Anuncio-3/';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/arantza_juezpaz/es_def/adjuntos/Bases_Arantza.pdf';
const basesHttp='http://www.ivap.euskadi.eus/contenidos/empleo_publico/arantza_juezpaz/es_def/adjuntos/Bases_Arantza.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardJudge=(state='cerrado',window='19/01/2017 - 08/02/2017',offerer='AYUNTAMIENTO DE ARANTZA')=>card(
  callUrl,
  'Juez de Paz titular y suplente en Arantza',
  `Juez de Paz titular y suplente en Arantza Ofertante: ${offerer} (Arantza - Navarra) Nº Plazas: 2 Tipo de contrato: Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bonHttp}">BASES</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Juez de Paz titular y suplente en el Ayuntamiento de Arantza',
  '1 plaza de Juez de Paz titular y suplente en el Ayuntamiento de Arantza Ofertante: Ayuntamiento de Arantza (Navarra) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (19/01/2017 - 08/02/2017)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailJudge=(offerer='AYUNTAMIENTO DE ARANTZA')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Juez de Paz titular y suplente en Arantza')+
  field('Puesto','Juez de Paz: Titular y suplente')+
  field('Nº Plazas','2')+
  field('Presencial','Se abre un plazo de quince días hábiles, a contar desde el día siguiente a la publicación de este anuncio en el Boletín Oficial de Navarra, para que todos los interesados que reúnan las condiciones de capacidad y compatibilidad exigidas, presenten la solicitud correspondiente en las oficinas municipales para optar al puesto de Juez de Paz Sustituto.')+
  field('Bases',`<p><a href="${bonHttp}">BASES</a></p>`)+
  `<a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Arantza'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Mayor de edad y vecino del municipio.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Juez de Paz titular y suplente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'08/02/2017'}</div></div>`+
  (options.links??`<a href="${bonHttp}">BASES</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

const expectedVariants=[
  ['ARANTZA','62036d8072f31b60783b5516e8a1f60fc49d38863d5fb1d6c2b902b365f9bfc5','e482af48cbcd7c9a97de33c665a2db38f5fda89387af6a619b8dca83f6602121',0],
  ['AYUNTAMIENTO DE ARANTZA','631df9967b7d37531377653a3819dd33d627b480ce1963b02d2097e10400de5c','544fcdcbe6d364d3939777b5eb9e515441484592f4e3d3ce3fb50ff33c1564da',1],
  ['ARANTZAKO UDALA','c30c9f5d9faa1b63a264b83c45b572c3c19056a3692b546c36ba6f9213e3f14e','c3627c7f6dda4feb9a0c2327388e9f7edcda2dfcfd0d6cd1611c51eb8e9996f2',0],
  ['UDALA DE ARANTZA','c9c28a9b003af3aa6aacb3a8fa5d1a4d2c19b71b1574ec1bc9460c909c0d3153','d99c9c7992c7f4a24fc9ff958a8554e490517980f2dc8c267d24c83619bc619d',0],
  ['ARANTZA / ARANTZA','ed4603ddd95c356b6316786af754536b5192af302c300a276cb51e3ec4cb3514','1c3630e78a63b186a9cc8d26e14a39baba35adf76b9a62de98bdd7b3f4ae3ba9',0],
  ['AYUNTAMIENTO DE ARANTZA / ARANTZA','390d85678306c55e5fd98c1f07d2f9b0f07da01f1bf9cf9e2fc46b14f28721c5','e8084e2e73b622d095eed6a783c8d2fb2111485621fbd3815cd555e954cca965',0],
] as const;

test('Arantza IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ARANTZA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ARANTZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ARANTZA,rrhhEndDate/);
  assert.match(ARANTZA_IVAP_AYUNTAMIENTO_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ARANTZA,rrhhEndDate/);
  assert.match(ARANTZA_IVAP_ARANTZAKO_UDALA_SEARCH,/rrhhSponsor\.EQ\.ARANTZAKO%20UDALA,rrhhEndDate/);
  assert.match(ARANTZA_IVAP_UDALA_DE_ARANTZA_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20ARANTZA,rrhhEndDate/);
  assert.match(ARANTZA_IVAP_COMBINED_SEARCH,/rrhhSponsor\.EQ\.ARANTZA%20%2F%20ARANTZA,rrhhEndDate/);
  assert.match(ARANTZA_IVAP_AYUNTAMIENTO_COMBINED_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ARANTZA%20%2F%20ARANTZA,rrhhEndDate/);
  assert.equal(ARANTZA_IVAP_SEARCHES.length,6);
  assert.ok(recurringSourceIds.includes('arantza'));
  const source=sources.find(item=>item.id==='arantza');
  assert.equal(source?.url,ARANTZA_IVAP_SEARCH);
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
      officialHistoricalNoticeUrl?:string;municipalEmploymentPageSha256?:string;
      municipalRobotsSha256?:string;electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-022');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('arantza'));
  assert.equal(entry?.officialEmploymentUrl,ARANTZA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['arantza']);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'62036d8072f31b60783b5516e8a1f60fc49d38863d5fb1d6c2b902b365f9bfc5');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'e482af48cbcd7c9a97de33c665a2db38f5fda89387af6a619b8dca83f6602121');
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,0);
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
  assert.equal(entry?.employmentPageReview?.officialHistoricalCallUrl,'https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-suplente-en-arantza/webivap00-a3lanesk/es/');
  assert.equal(entry?.employmentPageReview?.officialHistoricalCallSha256,'2ae7ab2e7311cfd70fa2b567264f97ecd50d7103adebc8650d00c5c78dc33550');
  assert.equal(entry?.employmentPageReview?.officialHistoricalNoticeUrl,'https://bon.navarra.es/es/anuncio/-/texto/2017/12/3');
  assert.equal(entry?.employmentPageReview?.municipalEmploymentPageSha256,'2ea1e25c1ff1169998f7652c5e598ac7a59822155d3971d3c7f41f8839f1ff48');
  assert.equal(entry?.employmentPageReview?.municipalRobotsSha256,'9dcf1ffb3d822ed384dbbc71814ea3d1d3e283457e8d2d975a9786b3db3e96f7');
  assert.equal(entry?.employmentPageReview?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
});

test('Arantza accepts the explicit empty IVAP result and reads only target municipality records',()=>{
  assert.deepEqual(parseArantzaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseArantzaSearch('<body>Menú de empleo</body>'));
  const listings=parseArantzaSearch(cardJudge());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Juez de Paz titular y suplente en Arantza',2,'2017-01-19','2017-02-08']);
  for(const offerer of ['ARANTZA','AYUNTAMIENTO DE ARANTZA','ARANTZAKO UDALA','UDALA DE ARANTZA','ARANTZA / ARANTZA','AYUNTAMIENTO DE ARANTZA / ARANTZA','Arantzako Udala']){
    assert.equal(parseArantzaSearch(cardJudge('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  }
  const other=card(callUrl,'Juez de Paz titular y suplente en Arantza','Juez de Paz titular y suplente en Arantza Ofertante: Ayuntamiento de Arantza de Otro (Navarra) Nº Plazas: 2 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseArantzaSearch(other));
  const concejo=card(callUrl,'Juez de Paz titular y suplente en Arantza','Juez de Paz titular y suplente en Arantza Ofertante: Concejo de Arantza (Navarra) Nº Plazas: 2 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseArantzaSearch(concejo));
  const otherTown=card(callUrl,'Juez de Paz titular y suplente en Arantza','Juez de Paz titular y suplente en Arantza Ofertante: Ayuntamiento de Arantzazu (Navarra) Nº Plazas: 2 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseArantzaSearch(otherTown));
});

test('Arantza maps historical IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseArantzaSearch(cardJudge())[0];
  const call=parseArantzaDetail(detailJudge(),listing,now);
  assert.equal(call.sourceId,'arantza');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Arantza');
  assert.equal(call.location,'Arantza');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Juez de Paz titular y suplente en Arantza');
  assert.equal(call.places,2);
  assert.equal(call.deadline,'2017-02-08');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.group,'Sin clasificar');
  assert.match(call.requirements.join(' '),/quince días hábiles/i);
  assert.match(call.requirements.join(' '),/oficinas municipales/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [bonHttps,'bases'],
    [bases,'bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseArantzaDetail(detailJudge(),parseArantzaSearch(cardJudge('abierto','04/01/2027 - 31/01/2027'))[0],now).status,'Próximamente');
  assert.throws(()=>parseArantzaDetail(detailJudge('Concejo de Arantza'),listing,now));
  assert.throws(()=>parseArantzaDetail(detailJudge('Ayuntamiento de Arantzazu'),listing,now));
  assert.throws(()=>parseArantzaDetail(detailJudge('Ayuntamiento de Otro'),listing,now));
});

test('Arantza keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseArantzaSearch(cardLegacy())[0];
  const mismatched=parseArantzaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Arantza'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Juez de Paz titular y suplente en el Ayuntamiento de Arantza');
  assert.equal(mismatched.organization,'Ayuntamiento de Arantza');
  assert.equal(mismatched.deadline,'2017-02-08');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseArantzaDetail(legacyDetail({heading:'1 plaza de Juez de Paz titular y suplente en el Ayuntamiento de Arantza',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseArantzaDetail(legacyDetail({heading:'1 plaza de Juez de Paz titular y suplente en el Ayuntamiento de Arantza'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Mayor de edad/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bonHttps]);

  const sameStructured=parseArantzaDetail(detailJudge(),parseArantzaSearch(cardJudge())[0],now);
  const matchingWithBases=parseArantzaDetail(legacyDetail({heading:'1 plaza de Juez de Paz titular y suplente en el Ayuntamiento de Arantza',links:`<a href="${bonHttp}">BASES</a>`}),legacyListing,now);
  assert.deepEqual(dedupeArantzaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeArantzaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Arantza accepts the explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ARANTZA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeArantza(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ARANTZA_IVAP_SEARCH,cardJudge()+'<a href="?r01kPgCmd=2">2</a>'],
    [ARANTZA_IVAP_AYUNTAMIENTO_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ARANTZA_IVAP_ARANTZAKO_UDALA_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ARANTZA_IVAP_UDALA_DE_ARANTZA_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ARANTZA_IVAP_COMBINED_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ARANTZA_IVAP_AYUNTAMIENTO_COMBINED_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailJudge()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeArantza(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Juez de Paz titular y suplente en Arantza',2,'Cerrada']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
