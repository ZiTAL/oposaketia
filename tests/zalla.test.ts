import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ZALLA_IVAP_SEARCH,parseZallaSearch,parseZallaDetail,dedupeZallaCalls,scrapeZalla} from '../scripts/scrapers/zalla';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const currentUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1797923037305/es_def/index.shtml';
const oldLegacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1787122102768/es_def/index.shtml';
const structuredUrl='https://www.ivap.euskadi.eus/empleo_publico/ayuntamiento-de-zalla-tecnicoa-de-deporte/webivap00-a3lanesk/es/';
const bobCurrentLinked='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/12/15/II-6504_cas.pdf';
const bobCurrentBases='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/12/15/II-6520_cas.pdf';
const boeCurrent='https://www.boe.es/boe/dias/2026/12/22/pdfs/BOE-A-2026-26826.pdf';
const bobStructured='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/08/12/II-4325_cas.pdf';
const rawBob2025='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2025/02/14/II-727_cas.pdf#page=2';
const bob2025='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2025/02/14/II-727_cas.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardCurrent=(state='abierto',window='22/12/2026 - 22/01/2027')=>card(
  currentUrl,
  '1 plaza de Técnica/o de Deporte, en el Ayuntamiento de Zalla',
  `1 plaza de Técnica/o de Deporte, en el Ayuntamiento de Zalla Ofertante: Ayuntamiento de Zalla (Zalla - Comunidad Autónoma del País Vasco) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción ${state} (${window})`,
);

const cardOldLegacy=()=>card(
  oldLegacyUrl,
  '1 plaza de arquitecto/a técnico/a en el Ayuntamiento de Zalla',
  '1 plaza de arquitecto/a técnico/a en el Ayuntamiento de Zalla Ofertante: Ayuntamiento de Zalla (Zalla - Comunidad Autónoma del País Vasco) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (19/08/2026 - 16/09/2026)',
);

const cardStructured=(state='cerrado',window='20/07/2026 - 17/09/2026')=>card(
  structuredUrl,
  'Técnico/a de deporte',
  `Técnico/a de deporte Ofertante: Ayuntamiento de Zalla (Bizkaia) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bobStructured}">BASES (PDF, 1 MB)</a></div>`,
);

const cardMatchingLegacy=()=>card(
  oldLegacyUrl,
  '1 plaza de arquitecto/a técnico/a en el Ayuntamiento de Zalla',
  '1 plaza de arquitecto/a técnico/a en el Ayuntamiento de Zalla Ofertante: Ayuntamiento de Zalla (Bizkaia) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (12/03/2025 - 27/03/2025)',
);

const legacyField=(label:string,value:string)=>
  `<div class='bloqueInfo'><div class='cabecera'>${label}:</div><div class='info'>${value}</div></div>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id='divContenido'><h3>${options.heading}</h3>`+
  legacyField('Convoca',options.offerer??'Ayuntamiento de Zalla')+
  legacyField('Requisitos',options.requisitos??'Bachiller, técnico F.P.2 o equivalente. Tener acreditado el perfil lingüístico número 2 de euskara, con carácter preceptivo.')+
  legacyField('Contenido',options.contenido??'Una plaza de Auxiliar Administrativo/a, perteneciente a la escala de Administración General, subescala Administrativa/Auxiliar y clase Auxiliar, por el sistema de oposición, en turno libre. Tasas: 14 €.')+
  legacyField('Plazo',options.plazo??'22/01/2027')+
  (options.links??`<a href="${bobCurrentLinked}">Convocatoria/Bases</a> <a href="${boeCurrent}">Epea/Plazo</a> <a href="https://example.com/falsa-bases.pdf">Bases</a>`)+
  '</div>';

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='Ayuntamiento de Zalla')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Técnico/a de deporte')+
  field('Puesto','Técnico/a de deporte')+
  field('Nº Plazas','1')+
  field('Distribución de plazas','Técnico/a de deporte, 1 plaza. PL: PL3, preceptividad 31/12/2022')+
  field('Tipo de contrato','Funcionaria/o')+
  field('Grupo','A2')+
  field('Titulación','Grado universitario, Diplomatura o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico: PL3, preceptividad 31/12/2022.')+
  field('Presencial','Físicamente en los servicios de atención ciudadana del Ayuntamiento de Zalla, sitos en la calle Kosme Bibanko, 2.')+
  field('Bases',`<a href="${bobStructured}">BASES</a>`)+
  '<a href="#body_convocatoria">Convocatoria</a><a href="https://example.com/falsa-bases.pdf">Bases</a>';

test('Zalla discovery reads only Zalla calls from the official IVAP search',()=>{
  assert.equal(new URL(ZALLA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ZALLA_IVAP_SEARCH,/Ayuntamiento%20de%20Zalla/);
  const listings=parseZallaSearch(cardCurrent());
  assert.equal(listings.length,1);
  assert.deepEqual(listings.map(listing=>[listing.title,listing.places,listing.startDate,listing.deadline]),[
    ['1 plaza de Técnica/o de Deporte, en el Ayuntamiento de Zalla',null,'2026-12-22','2027-01-22'],
  ]);

  const basque=card(
    currentUrl,
    '1 plaza de Auxiliar Administrativo/a',
    '1 plaza de Auxiliar Administrativo/a Ofertante: Zallako Udala (Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (22/12/2026 - 22/01/2027)',
  );
  assert.equal(parseZallaSearch(basque).length,1);

  const other=card(
    currentUrl,
    '1 plaza de peón',
    '1 plaza de peón Ofertante: Ayuntamiento de Zallako (Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (22/12/2026 - 22/01/2027)',
  );
  assert.throws(()=>parseZallaSearch(other));
});

test('Zalla accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseZallaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseZallaSearch('<body>Menú de empleo</body>'));
});

test('Zalla uses the detail heading for the open Auxiliar call but drops mismatched legacy requirements and documents',()=>{
  const listing=parseZallaSearch(cardCurrent())[0];
  const call=parseZallaDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a, en el Ayuntamiento de Zalla'}),listing,now);
  assert.equal(call.sourceId,'zalla');
  assert.equal(call.organization,'Ayuntamiento de Zalla');
  assert.equal(call.location,'Zalla');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'1 plaza de Auxiliar Administrativo/a, en el Ayuntamiento de Zalla');
  assert.equal(call.category,'Administración');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-22');
  assert.equal(call.status,'Abierta');
  assert.doesNotMatch(call.educationText,/Bachiller/i);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.requirements,['Consulta las bases específicas de la convocatoria para confirmar los requisitos de acceso.']);
  assert.deepEqual(call.documents,[]);
  assert.equal(call.language,null);
  assert.throws(()=>parseZallaDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a, en el Ayuntamiento de Zalla',offerer:'Ayuntamiento de Otro'}),listing,now));
});

test('Zalla reads a matching legacy record, upgrades HTTP bases and strips fragments',()=>{
  const listing=parseZallaSearch(cardMatchingLegacy())[0];
  const call=parseZallaDetail(legacyDetail({
    heading:'1 plaza de arquitecto/a técnico/a en el Ayuntamiento de Zalla',
    requisitos:'Título de Arquitectura Técnica o equivalente. Euskera: PL3.',
    contenido:'Tasas: 18 €.',
    plazo:'27/03/2025',
    links:`<a href="${rawBob2025}">Bases</a> <a href="https://example.com/falsa-bases.pdf">Bases</a>`,
  }),listing,now);
  assert.equal(call.title,'1 plaza de arquitecto/a técnico/a en el Ayuntamiento de Zalla');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2025-03-27');
  assert.equal(call.status,'Cerrada');
  assert.match(call.educationText,/Arquitectura Técnica/i);
  assert.match(call.requirements.join(' '),/Tasas: 18/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[[bob2025,'bases']]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')),false);
});

test('Zalla maps structured IVAP calls, requirements and official bases',()=>{
  const listing=parseZallaSearch(cardStructured())[0];
  const call=parseZallaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'zalla');
  assert.equal(call.organization,'Ayuntamiento de Zalla');
  assert.equal(call.title,'Técnico/a de deporte');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2026-09-17');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.group,'A2');
  assert.match(call.educationText,/Grado universitario/i);
  assert.match(call.requirements.join(' '),/PL3/i);
  assert.match(call.requirements.join(' '),/atención ciudadana/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[[bobStructured,'bases']]);
  assert.equal(call.documents.some(doc=>doc.url===structuredUrl||doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')),false);
  assert.throws(()=>parseZallaDetail(detailStructured('Ayuntamiento de Otro'),listing,now));
});

test('Zalla dedupes a legacy and structured record for the same process without merging the open Auxiliar call',()=>{
  const current=parseZallaDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a, en el Ayuntamiento de Zalla'}),parseZallaSearch(cardCurrent())[0],now);
  const oldLegacy=parseZallaDetail(legacyDetail({
    heading:'1 plaza de Técnica/o de Deporte, en el Ayuntamiento de Zalla',
    requisitos:'Grado universitario, Diplomatura o equivalente. Perfil lingüístico número 3 de Euskara o equivalente, con carácter preceptivo.',
    contenido:'Una plaza de Técnico/a de deporte, por el sistema de concurso-oposición, en turno libre.',
    plazo:'16/09/2026',
    links:`<a href="${bobStructured}">Convocatoria/Bases</a>`,
  }),parseZallaSearch(cardOldLegacy())[0],now);
  const structured=parseZallaDetail(detailStructured(),parseZallaSearch(cardStructured())[0],now);
  assert.equal(oldLegacy.title,'1 plaza de Técnica/o de Deporte, en el Ayuntamiento de Zalla');
  assert.deepEqual(oldLegacy.documents,[]);
  assert.deepEqual(dedupeZallaCalls([oldLegacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeZallaCalls([structured,oldLegacy]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeZallaCalls([current,oldLegacy,structured]).map(call=>call.id),[current.id,structured.id]);
});

test('Zalla marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseZallaSearch(cardStructured('sin comenzar','04/01/2027 - 31/01/2027'))[0];
  assert.equal(listing.deadline,'2027-01-31');
  assert.equal(listing.startDate,'2027-01-04');
  assert.equal(parseZallaDetail(detailStructured(),listing,now).status,'Próximamente');
  assert.equal(parseZallaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseZallaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Zalla scraper accepts IVAP explicit empty results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(url!==ZALLA_IVAP_SEARCH)throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeZalla(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ZALLA_IVAP_SEARCH,cardCurrent()+'<a href="?r01kPgCmd=2">2</a>'],
    [currentUrl,legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a, en el Ayuntamiento de Zalla'})],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeZalla(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[
    ['1 plaza de Auxiliar Administrativo/a, en el Ayuntamiento de Zalla',1,'Abierta'],
  ]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});

test('Zalla scraper is registered as a recurring official source and inventory reflects the connected search',()=>{
  assert.ok(recurringSourceIds.includes('zalla'));
  assert.equal(sources.find(source=>source.id==='zalla')?.url,ZALLA_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string;boeCurrentCallUrl?:string;bobCurrentCallBasesUrl?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-zalla');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('zalla'));
  assert.equal(entry?.officialEmploymentUrl,ZALLA_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['zalla']);
  assert.equal(entry?.employmentPageReview?.boeCurrentCallUrl,boeCurrent);
  assert.equal(entry?.employmentPageReview?.bobCurrentCallBasesUrl,bobCurrentBases);
});
