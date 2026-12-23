import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CIRAUQUI_IVAP_SEARCH,parseCirauquiSearch,parseCirauquiDetail,dedupeCirauquiCalls,scrapeCirauqui} from '../scripts/scrapers/cirauqui';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-cirauqui/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/cirauqui_peon/es_def/adjuntos/Bases_Cirauqui.pdf';
const basesHttp='http://www.ivap.euskadi.eus/contenidos/empleo_publico/cirauqui_peon/es_def/adjuntos/Bases_Cirauqui.pdf#page=2';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/cirauqui_peon/es_def/adjuntos/Temario_Cirauqui.pdf';
const municipalBasesHttp='http://www.zirauki.eus/wp-content/uploads/sites/78/2027/01/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027')=>card(
  callUrl,
  'Peón/a de servicios múltiples',
  `Peón/a de servicios múltiples Ofertante: Ayuntamiento de Cirauqui / Zirauki (Cirauqui - Navarra) Nº Plazas: 1 Tipo de contrato: Laboral temporal Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Peón/a de Servicios Múltiples en el Ayuntamiento de Cirauqui',
  '1 plaza de Peón/a de Servicios Múltiples en el Ayuntamiento de Cirauqui Ofertante: Ayuntamiento de Cirauqui (Navarra) Nº Plazas: 0 Tipo de contrato: Laboral temporal Plazo de inscripción cerrado (02/05/2023 - 29/05/2023)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='Ayuntamiento de Cirauqui / Zirauki')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Peón/a de servicios múltiples')+
  field('Puesto','Peón/a de servicios múltiples')+
  field('Nº Plazas','1')+
  field('Clase','Laboral temporal')+
  field('Tipo de contrato','Laboral temporal')+
  field('Grupo','AP')+
  field('Titulación','Certificado de Escolaridad o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico: no preceptivo.')+
  field('Otros requisitos','Indicados en las bases de la convocatoria.')+
  field('Presencial','Las instancias se presentarán en el Registro General durante 20 días hábiles desde la publicación en el BON.')+
  field('Plazo','31/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Cirauqui'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Certificado de Escolaridad o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'29/05/2023'}</div></div>`+
  (options.links??`<a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`)+
  '</div>';

test('Cirauqui IVAP search is registered as a recurring official source and inventory records the follow-up',()=>{
  assert.equal(new URL(CIRAUQUI_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(CIRAUQUI_IVAP_SEARCH,/Ayuntamiento%20de%20Cirauqui/);
  assert.ok(recurringSourceIds.includes('cirauqui'));
  const source=sources.find(item=>item.id==='cirauqui');
  assert.equal(source?.url,CIRAUQUI_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{outcome?:string;sourceIds?:string[];ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;municipalEmploymentSearchRecordCount?:number;municipalAllPostsFeedRecordCount?:number;municipalHistoricalNoticeSha256?:string;electronicOfficeRobotsSha256?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-074');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('cirauqui'));
  assert.equal(entry?.officialEmploymentUrl,CIRAUQUI_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['cirauqui']);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'3f106f55e6d802dd61e6105cc88e12cd4bb1900d5115a685aca5a540ab6a26a4');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'dc0b87f924d01abbd287f94d03cf17e6c50a91b6b52e1217911f1f6cb1e4ee2c');
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(entry?.employmentPageReview?.municipalEmploymentSearchRecordCount,26);
  assert.equal(entry?.employmentPageReview?.municipalAllPostsFeedRecordCount,100);
  assert.equal(entry?.employmentPageReview?.municipalHistoricalNoticeSha256,'410cbbc6dddfb34297020050946364b954591d386e378c1d53e789ca2bb4f700');
  assert.equal(entry?.employmentPageReview?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
});

test('Cirauqui accepts the explicit empty IVAP result and reads only target records with future windows',()=>{
  assert.deepEqual(parseCirauquiSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseCirauquiSearch('<body>Menú de empleo</body>'));
  const listings=parseCirauquiSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  const basque=card(callUrl,'Peón/a de servicios múltiples','Peón/a de servicios múltiples Ofertante: Ziraukiko Udala (Cirauqui - Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.equal(parseCirauquiSearch(basque).length,1);
  const alternate=card(callUrl,'Peón/a de servicios múltiples','Peón/a de servicios múltiples Ofertante: Ayuntamiento de Zirauki (Cirauqui - Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.equal(parseCirauquiSearch(alternate).length,1);
  const other=card(callUrl,'Peón/a de servicios múltiples','Peón/a de servicios múltiples Ofertante: Ayuntamiento de Cirauqui de Otro (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseCirauquiSearch(other));
  const otherZirauki=card(callUrl,'Peón/a de servicios múltiples','Peón/a de servicios múltiples Ofertante: Ayuntamiento de Zirauki de Otro (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseCirauquiSearch(otherZirauki));
});

test('Cirauqui maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseCirauquiSearch(cardAdmin())[0];
  const call=parseCirauquiDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'cirauqui');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Cirauqui / Zirauki');
  assert.equal(call.location,'Cirauqui / Zirauki');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Peón/a de servicios múltiples');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.equal(call.group,'AP');
  assert.match(call.educationText,/Certificado de Escolaridad/i);
  assert.match(call.requirements.join(' '),/Perfil lingüístico: no preceptivo/i);
  assert.match(call.requirements.join(' '),/Registro General/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [bases,'bases'],
    [temario,'temario'],
    ['https://www.zirauki.eus/wp-content/uploads/sites/78/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseCirauquiDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseCirauquiDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  assert.throws(()=>parseCirauquiDetail(detailStructured('Ayuntamiento de Otro'),listing,now));
});

test('Cirauqui keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseCirauquiSearch(cardLegacy())[0];
  const mismatched=parseCirauquiDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Cirauqui'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Peón/a de Servicios Múltiples en el Ayuntamiento de Cirauqui');
  assert.equal(mismatched.organization,'Ayuntamiento de Cirauqui / Zirauki');
  assert.equal(mismatched.deadline,'2023-05-29');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseCirauquiDetail(legacyDetail({heading:'1 plaza de Peón/a de Servicios Múltiples en el Ayuntamiento de Cirauqui',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseCirauquiDetail(legacyDetail({heading:'1 plaza de Peón/a de Servicios Múltiples en el Ayuntamiento de Cirauqui'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Certificado de Escolaridad/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const sameStructured=parseCirauquiDetail(detailStructured(),parseCirauquiSearch(cardAdmin('cerrado','02/05/2023 - 29/05/2023'))[0],now);
  const matchingWithBases=parseCirauquiDetail(legacyDetail({heading:'1 plaza de Peón/a de Servicios Múltiples en el Ayuntamiento de Cirauqui',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeCirauquiCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeCirauquiCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Cirauqui accepts the explicit empty active result without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(url!==CIRAUQUI_IVAP_SEARCH)throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeCirauqui(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [CIRAUQUI_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeCirauqui(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
