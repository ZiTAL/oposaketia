import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ARIBE_IVAP_SEARCH,
  ARIBE_IVAP_AYUNTAMIENTO_SEARCH,
  ARIBE_IVAP_SEARCHES,
  parseAribeSearch,
  parseAribeDetail,
  dedupeAribeCalls,
  scrapeAribe,
} from '../scripts/scrapers/aribe';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-suplente-en-aribe/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bonHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/20/Anuncio-6/';
const bonHttps='https://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/20/Anuncio-6/';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/aribe_juezpaz/es_def/adjuntos/Bases_Aribe.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardJudge=(state='cerrado',window='02/02/2016 - 18/02/2016',offerer='AYUNTAMIENTO DE ARIBE')=>card(
  callUrl,
  'Juez de Paz titular y suplente en Aribe',
  `Juez de Paz titular y suplente en Aribe Ofertante: ${offerer} (Aribe - Navarra) Nº Plazas: 2 Tipo de contrato: Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bonHttp}">BASES</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Juez de Paz titular y suplente en el Ayuntamiento de Aribe',
  '1 plaza de Juez de Paz titular y suplente en el Ayuntamiento de Aribe Ofertante: Ayuntamiento de Aribe (Navarra) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (02/02/2016 - 18/02/2016)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailJudge=(offerer='AYUNTAMIENTO DE ARIBE')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Juez de Paz titular y suplente en Aribe')+
  field('Puesto','Juez de Paz: Titular y Suplente')+
  field('Nº Plazas','2')+
  field('Presencial','Se abre un plazo de quince días hábiles a contar desde el siguiente al de la publicación de este anuncio en el Boletín Oficial de Navarra, a fin de que las personas que se consideren interesadas presenten sus solicitudes en Secretaría municipal.')+
  field('Bases',`<p><a href="${bonHttp}">BASES</a></p>`)+
  `<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a><a href="https://www.navarra.es/home_es/Actualidad/BON/">BON (Navarra)</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Aribe'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Mayor de edad y vecino del municipio.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Juez de Paz titular y suplente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'18/02/2016'}</div></div>`+
  (options.links??`<a href="${bonHttp}">BASES</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

const expectedVariants=[
  ['ARIBE','adf5670b3cc00c61e9bae7a4176591fc7404d4b4c9cc3750a544bb278ccc9200','14adec26aec13624344f683b1a586cb833cbe2d81dfc55bc1dd87c96cb8f5531',0],
  ['AYUNTAMIENTO DE ARIBE','1ba2de1e35be71f043b2aa88318226b5de2cb9ba09d59121cba6b0aa840b5121','ca9b6a1a924d6a08b8014d7befa12876040892b5a0e1e471d80a946415c004a5',1],
] as const;

test('Aribe IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ARIBE_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ARIBE_IVAP_SEARCH,/rrhhSponsor\.EQ\.ARIBE,rrhhEndDate/);
  assert.match(ARIBE_IVAP_AYUNTAMIENTO_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ARIBE,rrhhEndDate/);
  assert.equal(ARIBE_IVAP_SEARCHES.length,2);
  assert.ok(recurringSourceIds.includes('aribe'));
  const source=sources.find(item=>item.id==='aribe');
  assert.equal(source?.url,ARIBE_IVAP_SEARCH);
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
      officialHistoricalNoticeUrl?:string;officialHistoricalNoticeSha256?:string;
      municipalEmploymentPageSha256?:string;municipalHomepageSha256?:string;
      municipalRobotsSha256?:string;municipalSitemapSha256?:string;
      municipalPostSitemapSha256?:string;municipalPostSitemapUrlCount?:number;
      electronicOfficeRobotsSha256?:string;priorReview?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-034');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('aribe'));
  assert.equal(entry?.officialEmploymentUrl,ARIBE_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['aribe']);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'adf5670b3cc00c61e9bae7a4176591fc7404d4b4c9cc3750a544bb278ccc9200');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'14adec26aec13624344f683b1a586cb833cbe2d81dfc55bc1dd87c96cb8f5531');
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
  assert.equal(entry?.employmentPageReview?.officialHistoricalCallUrl,'https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-suplente-en-aribe/webivap00-a3lanesk/es/');
  assert.equal(entry?.employmentPageReview?.officialHistoricalCallSha256,'b69805664745875a6bcca7d0f1d8e5dc896f2f80d82fe862ed5735ee808a9f6f');
  assert.equal(entry?.employmentPageReview?.officialHistoricalNoticeUrl,'https://bon.navarra.es/es/anuncio/-/texto/2016/20/6');
  assert.equal(entry?.employmentPageReview?.officialHistoricalNoticeSha256,'e5bedcf20e99e1780ab90576fc67380e9a73c281836fb8dc21e702f2514bf1de');
  assert.equal(entry?.employmentPageReview?.municipalHomepageSha256,'c674d08e3a434fbad4d98cf9d33d04cb83cd326d04734bb16692a694d662a661');
  assert.equal(entry?.employmentPageReview?.municipalRobotsSha256,'f550d645f748c9ae26f9431b8f369831e3d2ded50f7e4d3bb44f029cfe65aa6e');
  assert.equal(entry?.employmentPageReview?.municipalSitemapSha256,'df51736b419fd8479fab6df03af7a4c707e60f43a2f9b0a0423f0c27910eb5a9');
  assert.equal(entry?.employmentPageReview?.municipalPostSitemapSha256,'1b972bdd0181029806157eb3e2589766d1c68f950ce69c086549f746d0ab02c1');
  assert.equal(entry?.employmentPageReview?.municipalPostSitemapUrlCount,8);
  assert.equal(entry?.employmentPageReview?.municipalEmploymentPageSha256,'35218b64cb9183d599004e3bc45554b95c5f6b32bdc58b0248c3dcc99827b14e');
  assert.equal(entry?.employmentPageReview?.electronicOfficeRobotsSha256,'3073d1e371afb3271c7666148766fedc5145f7d8440f7114062db79b7bd58add');
  assert.match(entry?.employmentPageReview?.priorReview??'',/Cloudflare/);
});

test('Aribe accepts the explicit empty IVAP result and reads only target municipality records',()=>{
  assert.deepEqual(parseAribeSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseAribeSearch('<body>Menú de empleo</body>'));
  const listings=parseAribeSearch(cardJudge());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Juez de Paz titular y suplente en Aribe',2,'2016-02-02','2016-02-18']);
  for(const offerer of ['ARIBE','AYUNTAMIENTO DE ARIBE','ARIBEKO UDALA','UDALA DE ARIBE','ARIBE / ARIBE','AYUNTAMIENTO DE ARIBE / ARIBE','Aribeko Udala']){
    assert.equal(parseAribeSearch(cardJudge('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  }
  const other=card(callUrl,'Juez de Paz titular y suplente en Aribe','Juez de Paz titular y suplente en Aribe Ofertante: Ayuntamiento de Aribe de Otro (Navarra) Nº Plazas: 2 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseAribeSearch(other));
  const concejo=card(callUrl,'Juez de Paz titular y suplente en Aribe','Juez de Paz titular y suplente en Aribe Ofertante: Concejo de Aribe (Navarra) Nº Plazas: 2 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseAribeSearch(concejo));
  const valley=card(callUrl,'Juez de Paz titular y suplente en Aribe','Juez de Paz titular y suplente en Aribe Ofertante: Junta General del Valle de Aezkoa (Navarra) Nº Plazas: 2 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseAribeSearch(valley));
});

test('Aribe maps historical IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseAribeSearch(cardJudge())[0];
  const call=parseAribeDetail(detailJudge(),listing,now);
  assert.equal(call.sourceId,'aribe');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Aribe');
  assert.equal(call.location,'Aribe');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Juez de Paz titular y suplente en Aribe');
  assert.equal(call.places,2);
  assert.equal(call.deadline,'2016-02-18');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.group,'Sin clasificar');
  assert.match(call.requirements.join(' '),/quince días hábiles/i);
  assert.match(call.requirements.join(' '),/Secretaría municipal/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [bases,'bases'],
    [bonHttps,'bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseAribeDetail(detailJudge(),parseAribeSearch(cardJudge('abierto','04/01/2027 - 31/01/2027'))[0],now).status,'Próximamente');
  assert.throws(()=>parseAribeDetail(detailJudge('Concejo de Aribe'),listing,now));
  assert.throws(()=>parseAribeDetail(detailJudge('Junta General del Valle de Aezkoa'),listing,now));
  assert.throws(()=>parseAribeDetail(detailJudge('Ayuntamiento de Otro'),listing,now));
});

test('Aribe keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseAribeSearch(cardLegacy())[0];
  const mismatched=parseAribeDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Aribe'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Juez de Paz titular y suplente en el Ayuntamiento de Aribe');
  assert.equal(mismatched.organization,'Ayuntamiento de Aribe');
  assert.equal(mismatched.deadline,'2016-02-18');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseAribeDetail(legacyDetail({heading:'1 plaza de Juez de Paz titular y suplente en el Ayuntamiento de Aribe',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseAribeDetail(legacyDetail({heading:'1 plaza de Juez de Paz titular y suplente en el Ayuntamiento de Aribe'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Mayor de edad/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bonHttps]);

  const sameStructured=parseAribeDetail(detailJudge(),parseAribeSearch(cardJudge())[0],now);
  const matchingWithBases=parseAribeDetail(legacyDetail({heading:'1 plaza de Juez de Paz titular y suplente en el Ayuntamiento de Aribe',links:`<a href="${bonHttp}">BASES</a>`}),legacyListing,now);
  assert.deepEqual(dedupeAribeCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeAribeCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Aribe accepts the explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ARIBE_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeAribe(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ARIBE_IVAP_SEARCH,cardJudge()+'<a href="?r01kPgCmd=2">2</a>'],
    [ARIBE_IVAP_AYUNTAMIENTO_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailJudge()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeAribe(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Juez de Paz titular y suplente en Aribe',2,'Cerrada']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
