import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BALMASEDA_IVAP_SEARCH,parseBalmasedaSearch,parseBalmasedaDetail,dedupeBalmasedaCalls,scrapeBalmaseda} from '../scripts/scrapers/balmaseda';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const peonUrl='https://www.ivap.euskadi.eus/empleo_publico/peona-operarioa/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1796626994819/es_def/index.shtml';
const rawBob='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/12/01/II-6209_cas.pdf#page=2';
const bobBases='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/12/01/II-6209_cas.pdf';
const boePdf='https://www.boe.es/boe/dias/2026/12/07/pdfs/BOE-A-2026-25685.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardPeon=(state='abierto')=>card(
  peonUrl,
  'peón/a operario/a',
  `peón/a operario/a Ofertante: Ayuntamiento de Balmaseda (Balmaseda - Bizkaia) Nº Plazas: 2 Tipo de contrato: Laboral fijo ${state==='abierto'?'Plazo de inscripción abierto (08/12/2026 - 08/01/2027)':'Plazo sin comenzar (04/01/2027 - 31/01/2027)'} Bases`,
  `<div class="r01srItemMetaData"><a href="${rawBob}">Bases</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Técnico/a de Administración General, en el Ayuntamiento de Balmaseda',
  '1 plaza de Técnico/a de Administración General, en el Ayuntamiento de Balmaseda Ofertante: Ayuntamiento de Balmaseda (Balmaseda - Comunidad Autónoma del País Vasco) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción abierto (07/12/2026 - 08/01/2027)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailPeonHtml=(offerer='Ayuntamiento de Balmaseda',bases=rawBob)=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','peón/a operario/a')+
  field('Puesto','peón/a operario/a')+
  field('Nº Plazas','2')+
  field('Clase','Laboral fijo')+
  field('Tipo de contrato','Laboral fijo')+
  field('Titulación','Estar en posesión del certificado de escolaridad.')+
  field('Perfil lingüístico','Perfil lingüístico 1 sin fecha de preceptividad.')+
  field('Otros requisitos','Estar en posesión del permiso de conducción de la clase B en vigor.')+
  field('Presencial','Las instancias se presentarán en el Registro General dentro del plazo de 20 días hábiles, contados a partir del siguiente de la publicación de la convocatoria en el «Boletín Oficial del Estado».')+
  field('Bases',`<a href="${bases}">Bases</a>`)+
  '<a href="#body_convocatoria">Convocatoria</a>'+
  '<a href="https://example.com/falsa-bases.pdf">Bases</a>';

const legacyDetailHtml=(heading='2 plazas de Peón/a-Operario/a, en el Ayuntamiento de Balmaseda',offerer='Ayuntamiento de Balmaseda',bob=rawBob)=>
  `<div id="divContenido"><h3>${heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${offerer}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">Estar en posesión del certificado de escolaridad.</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">Dos plazas de Peón/a-Operario/a de la plantilla de personal laboral fijo, por el sistema de concurso-oposición, en turno libre/estabilización Tasas 20 €</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">08/01/2027</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Enlaces de Interés:</div><div class="info"><a href="${bob}">Convocatoria</a> <a href="${boePdf}">Epea/Plazo</a></div></div></div>`;

test('Balmaseda discovery reads only Balmaseda calls from the official IVAP search',()=>{
  assert.equal(new URL(BALMASEDA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(BALMASEDA_IVAP_SEARCH,/Ayuntamiento%20de%20Balmaseda/);
  const listings=parseBalmasedaSearch(cardPeon());
  assert.equal(listings.length,1);
  assert.deepEqual(listings.map(listing=>[listing.title,listing.places,listing.startDate,listing.deadline]),[
    ['peón/a operario/a',2,'2026-12-08','2027-01-08'],
  ]);

  const basque=card(
    peonUrl,
    'Peoi langilea',
    'Peoi langilea Ofertante: Balmasedako Udala (Bizkaia) Nº Plazas: 2 Plazo de inscripción abierto (08/12/2026 - 08/01/2027) Bases',
  );
  assert.equal(parseBalmasedaSearch(basque).length,1);

  const other=card(
    peonUrl,
    'peón/a operario/a',
    'peón/a operario/a Ofertante: Ayuntamiento de Balmasedaondo (Bizkaia) Nº Plazas: 2 Plazo de inscripción abierto (08/12/2026 - 08/01/2027)',
  );
  assert.throws(()=>parseBalmasedaSearch(other));
});

test('Balmaseda accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseBalmasedaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseBalmasedaSearch('<body>Menú de empleo</body>'));
});

test('Balmaseda maps the open Peón/a-Operario/a call, requirements and official BOB bases',()=>{
  const listing=parseBalmasedaSearch(cardPeon())[0];
  const call=parseBalmasedaDetail(detailPeonHtml(),listing,now);
  assert.equal(call.sourceId,'balmaseda');
  assert.equal(call.organization,'Ayuntamiento de Balmaseda');
  assert.equal(call.location,'Balmaseda');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'peón/a operario/a');
  assert.equal(call.places,2);
  assert.equal(call.deadline,'2027-01-08');
  assert.equal(call.status,'Abierta');
  assert.match(call.educationText,/certificado de escolaridad/i);
  assert.match(call.requirements.join(' '),/Perfil lingüístico 1/i);
  assert.match(call.requirements.join(' '),/clase B/i);
  assert.match(call.requirements.join(' '),/20 días hábiles/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[[bobBases,'bases']]);
  assert.equal(call.documents.some(doc=>doc.url===peonUrl||doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')),false);
  assert.throws(()=>parseBalmasedaDetail(detailPeonHtml('Ayuntamiento de Otro'),listing,now));
});

test('Balmaseda keeps card data and omits mismatched legacy detail and documents',()=>{
  const legacyListing=parseBalmasedaSearch(cardLegacy())[0];
  const mismatched=parseBalmasedaDetail(legacyDetailHtml(),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Técnico/a de Administración General, en el Ayuntamiento de Balmaseda');
  assert.equal(mismatched.deadline,'2027-01-08');
  assert.equal(mismatched.status,'Abierta');
  assert.equal(mismatched.places,null);
  assert.deepEqual(mismatched.documents,[]);
  assert.equal(mismatched.requirements.length,1);
  assert.equal(mismatched.acceptedQualifications.length,0);
  assert.equal(mismatched.topics.length,0);
  assert.throws(()=>parseBalmasedaDetail(legacyDetailHtml(undefined,'Ayuntamiento de Otro'),legacyListing,now));
});

test('Balmaseda keeps a matching legacy record, reads requirements and upgrades HTTP bases to HTTPS',()=>{
  const legacyListing=parseBalmasedaSearch(card(
    legacyUrl,
    '2 plazas de Peón/a-Operario/a, en el Ayuntamiento de Balmaseda',
    '2 plazas de Peón/a-Operario/a, en el Ayuntamiento de Balmaseda Ofertante: Ayuntamiento de Balmaseda (Balmaseda - Comunidad Autónoma del País Vasco) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (07/12/2026 - 08/01/2027)',
  ))[0];
  const legacy=parseBalmasedaDetail(legacyDetailHtml(),legacyListing,now);
  assert.equal(legacy.title,'2 plazas de Peón/a-Operario/a, en el Ayuntamiento de Balmaseda');
  assert.equal(legacy.deadline,'2027-01-08');
  assert.equal(legacy.places,2);
  assert.match(legacy.educationText,/certificado de escolaridad/i);
  assert.deepEqual(legacy.documents.map(doc=>[doc.url,doc.kind]),[[bobBases,'bases'],[boePdf,'bases']]);
  assert.equal(legacy.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')),false);
  const structured=parseBalmasedaDetail(detailPeonHtml(),parseBalmasedaSearch(cardPeon())[0],now);
  assert.deepEqual(dedupeBalmasedaCalls([legacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeBalmasedaCalls([structured,legacy]).map(call=>call.id),[structured.id]);
});

test('Balmaseda scraper drops a mislabelled legacy duplicate backed by the same official documents',async()=>{
  const pages=new Map<string,string>([
    [BALMASEDA_IVAP_SEARCH,cardPeon()+cardLegacy()],
    [peonUrl,detailPeonHtml()],
    [legacyUrl,legacyDetailHtml()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  const calls=await scrapeBalmaseda(client,now,message=>warnings.push(message));
  assert.deepEqual(calls.map(call=>[call.sourceUrl,call.title]),[[peonUrl,'peón/a operario/a']]);
  assert.equal(calls[0].title,'peón/a operario/a');
  assert.equal(calls[0].places,2);
  assert.deepEqual(calls[0].documents.map(doc=>doc.url),[bobBases]);
  assert.deepEqual(warnings,[]);
});

test('Balmaseda marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseBalmasedaSearch(cardPeon('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-01-31');
  assert.equal(listing.startDate,'2027-01-04');
  assert.equal(parseBalmasedaDetail(detailPeonHtml(),listing,now).status,'Próximamente');
  assert.equal(parseBalmasedaDetail(detailPeonHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseBalmasedaDetail(detailPeonHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Balmaseda scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('balmaseda'));
  assert.equal(sources.find(source=>source.id==='balmaseda')?.url,BALMASEDA_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-balmaseda');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('balmaseda'));
  assert.equal(entry?.officialEmploymentUrl,BALMASEDA_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['balmaseda']);
});
