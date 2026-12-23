import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DONEMILIAGA_IVAP_SEARCH,parseDonemiliagaSearch,parseDonemiliagaDetail,dedupeDonemiliagaCalls,scrapeDonemiliaga} from '../scripts/scrapers/donemiliaga';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const currentUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-administrativoa-san-millan/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/sanmillan_aux_adm/es_def/adjuntos/Bases_Sanmillan.pdf';
const basesHttp='http://www.ivap.euskadi.eus/contenidos/empleo_publico/sanmillan_aux_adm/es_def/adjuntos/Bases_Sanmillan.pdf#page=2';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/sanmillan_aux_adm/es_def/adjuntos/Temario_Sanmillan.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027')=>card(
  currentUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: Ayuntamiento de San Millán (Zuazo de San Millán/Zuhatzu Donemiliaga - Álava) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de San Millán',
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de San Millán Ofertante: Ayuntamiento de San Millán (Álava) Nº Plazas: 0 Tipo de contrato: Funcionaria/o Plazo de inscripción cerrado (02/05/2023 - 29/05/2023)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='Ayuntamiento de San Millán')=>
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
  field('Presencial','Las instancias se presentarán en el Registro General durante 20 días hábiles desde la publicación en el BOE.')+
  field('Plazo','31/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de San Millán'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado en ESO, Graduado Escolar o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Auxiliar Administrativo/a por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'29/05/2023'}</div></div>`+
  (options.links??`<a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`)+
  '</div>';

test('San Millán/Donemiliaga IVAP search is registered as a recurring official source and inventory records the follow-up',()=>{
  assert.equal(new URL(DONEMILIAGA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(DONEMILIAGA_IVAP_SEARCH,/Ayuntamiento%20de%20San%20Mill%C3%A1n/);
  assert.ok(recurringSourceIds.includes('donemiliaga'));
  const source=sources.find(item=>item.id==='donemiliaga');
  assert.equal(source?.url,DONEMILIAGA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{outcome?:string;sourceIds?:string[];ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;ivapAllTimeFirstPageRecordCount?:number;officialIVAPHistoricalBasesSha256?:string;edictBoardActiveRecordCount?:number;electronicOfficeRobotsError?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-san-millan-donemiliaga');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('donemiliaga'));
  assert.equal(entry?.officialEmploymentUrl,DONEMILIAGA_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['donemiliaga']);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'c652810dbd9e177de0fd53c5a84e571fca6d5e19ec42420870bae629355da608');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'d099ba1e58b95a4e37f73366a63f412477d4a55f10bc62becf36685524359187');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,4);
  assert.equal(entry?.employmentPageReview?.officialIVAPHistoricalBasesSha256,'36df35b36b01a712d3b057a8e6ae1bc9d390e7bf2db4efe31aeb1d3448b83267');
  assert.equal(entry?.employmentPageReview?.edictBoardActiveRecordCount,3);
  assert.match(entry?.employmentPageReview?.electronicOfficeRobotsError??'',/connection reset/);
});

test('San Millán accepts the explicit empty IVAP result and reads only target records with future windows',()=>{
  assert.deepEqual(parseDonemiliagaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseDonemiliagaSearch('<body>Menú de empleo</body>'));
  const listings=parseDonemiliagaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Auxiliar administrativo/a',1,'2027-01-04','2027-01-31']);
  const basque=card(currentUrl,'Auxiliar administrativo/a','Auxiliar administrativo/a Ofertante: Donemiliagako Udala (Álava) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.equal(parseDonemiliagaSearch(basque).length,1);
  const other=card(currentUrl,'Auxiliar administrativo/a','Auxiliar administrativo/a Ofertante: Ayuntamiento de San Millán de la Cogolla (La Rioja) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseDonemiliagaSearch(other));
});

test('San Millán maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseDonemiliagaSearch(cardAdmin())[0];
  const call=parseDonemiliagaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'donemiliaga');
  assert.equal(call.organization,'Ayuntamiento de San Millán/Donemiliaga');
  assert.equal(call.location,'San Millán/Donemiliaga');
  assert.equal(call.province,'Araba / Álava');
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
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===currentUrl),false);
  assert.equal(parseDonemiliagaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseDonemiliagaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  assert.throws(()=>parseDonemiliagaDetail(detailStructured('Ayuntamiento de Otro'),listing,now));
});

test('San Millán keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseDonemiliagaSearch(cardLegacy())[0];
  const mismatched=parseDonemiliagaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de San Millán'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de San Millán');
  assert.equal(mismatched.organization,'Ayuntamiento de San Millán/Donemiliaga');
  assert.equal(mismatched.deadline,'2023-05-29');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseDonemiliagaDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de San Millán',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseDonemiliagaDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de San Millán'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado en ESO/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const sameStructured=parseDonemiliagaDetail(detailStructured(),parseDonemiliagaSearch(cardAdmin('cerrado','02/05/2023 - 29/05/2023'))[0],now);
  const matchingWithBases=parseDonemiliagaDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de San Millán',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeDonemiliagaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeDonemiliagaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('San Millán accepts the explicit empty active result without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(url!==DONEMILIAGA_IVAP_SEARCH)throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeDonemiliaga(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [DONEMILIAGA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [currentUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeDonemiliaga(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Auxiliar administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
