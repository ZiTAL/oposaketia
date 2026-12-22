import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AMOROTO_IVAP_SEARCH,parseAmorotoSearch,parseAmorotoDetail,dedupeAmorotoCalls} from '../scripts/scrapers/amoroto';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-22T00:00:00Z';
const structuredUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/copia_berastegi_limpia/es_def/index.shtml';
const genericUrlA='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1742800401016/es_def/index.shtml';
const genericUrlB='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1741941028525/es_def/index.shtml';
const municipalBasesUrl='https://www.amoroto.eus/es-ES/Ayuntamiento/Ofertastrabajo/puestodelimpiadora2025/01-convocatoria-cas.pdf';
const rawMunicipalBasesUrl='https://www.amoroto.net/es-ES/Ayuntamiento/Ofertastrabajo/puestodelimpiadora2025/01-convocatoria-cas.pdf';
const bobUrl='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2025/03/03/II-1118_cas.pdf?hash=d3efd0dc56696e31e448f63c5a98df85';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const listingHtml=(state='cerrado')=>card(
  structuredUrl,
  'Limpiador/a',
  `Limpiador/a Ofertante: Ayuntamiento de Amoroto (Bizkaia) Nº Plazas: 1 Tipo de contrato: Funcionaria/o ${state==='cerrado'?'Plazo de inscripción cerrado (19/04/2025 - 13/05/2025)':'Plazo sin comenzar (07/01/2027 - 03/02/2027)'} BASES`,
  `<div class="r01srItemMetaData"><a href="${rawMunicipalBasesUrl}">BASES</a></div>`,
);

const genericListingHtml=(url=genericUrlA,title='1 plaza de limpiador/a en el Ayuntamiento de Amoroto')=>card(
  url,
  title,
  'Ofertante: Ayuntamiento de Amoroto (Amoroto - Comunidad Autónoma del País Vasco) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (14/03/2025 - 24/03/2025)',
);

const structuredDetailHtml=(offerer='Ayuntamiento de Amoroto',title='Limpiador/a')=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">¿Quién oferta?:</span><span class="r01gContentSeccionTexto">${offerer}</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Plaza:</span><span class="r01gContentSeccionTexto">${title}</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Puesto:</span><span class="r01gContentSeccionTexto">${title}</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Nº Plazas:</span><span class="r01gContentSeccionTexto">1</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Titulación:</span><span class="r01gContentSeccionTexto">Certificado de escolaridad</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Perfil lingüístico:</span><span class="r01gContentSeccionTexto">1. Fecha de preceptividad vencida.</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Bases:</span><span class="r01gContentSeccionTexto"><a href="${rawMunicipalBasesUrl}">BASES</a></span></div>`;

const genericDetailHtml=(organization='Ayuntamiento de Amoroto',deadline='24/03/2025',basesUrl=bobUrl)=>
  `<div id="divContenido"><h3>1 plaza de limpiador/a en el Ayuntamiento de Amoroto</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca: </div><div class="info">${organization}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">Certificado de escolaridad. Euskera: PL1.</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">Cobertura en propiedad de una plaza de limpiador/a mediante concurso-oposición por turno libre.</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info"><p>${deadline}</p></div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Fuente:</div><div class="info">Boletín Oficial de Bizkaia 42 de 3-03-2025.</div></div>`+
  `<a class="enlaces" href="${basesUrl}">Convocatoria</a></div>`;

test('Amoroto discovery reads only Amoroto calls from the official IVAP search',()=>{
  assert.equal(new URL(AMOROTO_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(AMOROTO_IVAP_SEARCH,/Ayuntamiento%20de%20Amoroto/);
  const listings=parseAmorotoSearch(listingHtml());
  assert.equal(listings.length,1);
  assert.equal(listings[0].deadline,'2025-05-13');
  assert.equal(listings[0].startDate,'2025-04-19');
  assert.equal(listings[0].places,1);
  assert.equal(listings[0].documents[0].url,rawMunicipalBasesUrl);

  const other=card(genericUrlA,'Otro','Ofertante: Ayuntamiento de Otro Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)');
  assert.throws(()=>parseAmorotoSearch(other));
});

test('Amoroto accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseAmorotoSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseAmorotoSearch('<body>Menú de empleo</body>'));
});

test('Amoroto maps structured records, keeps requirements and uses the working municipal host for bases',()=>{
  const listing=parseAmorotoSearch(listingHtml())[0];
  const call=parseAmorotoDetail(structuredDetailHtml(),listing,now);
  assert.equal(call.sourceId,'amoroto');
  assert.equal(call.organization,'Ayuntamiento de Amoroto');
  assert.equal(call.location,'Amoroto');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'Limpiador/a');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2025-05-13');
  assert.equal(call.status,'Cerrada');
  assert.match(call.requirements.join(' '),/Certificado de escolaridad/i);
  assert.match(call.requirements.join(' '),/preceptividad vencida/i);
  assert.equal(call.documents.some(document=>document.url===municipalBasesUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url.includes('amoroto.net')),false);
  assert.equal(call.documents.some(document=>document.url===listing.url),false);
  assert.throws(()=>parseAmorotoDetail(structuredDetailHtml('Ayuntamiento de Otro'),listing,now));
});

test('Amoroto marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseAmorotoSearch(listingHtml('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-02-03');
  assert.equal(listing.startDate,'2027-01-07');
  assert.equal(parseAmorotoDetail(structuredDetailHtml(),listing,now).status,'Próximamente');
  assert.equal(parseAmorotoDetail(structuredDetailHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseAmorotoDetail(structuredDetailHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Amoroto reads legacy detail headings, places, requirements, detail deadlines and BOB links',()=>{
  const listing=parseAmorotoSearch(genericListingHtml())[0];
  const call=parseAmorotoDetail(genericDetailHtml(),listing,now);
  assert.equal(call.title,'1 plaza de limpiador/a en el Ayuntamiento de Amoroto');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2025-03-24');
  assert.equal(call.status,'Cerrada');
  assert.match(call.requirements.join(' '),/Certificado de escolaridad/i);
  assert.match(call.requirements.join(' '),/PL1/i);
  assert.equal(call.documents.some(document=>document.url===bobUrl&&document.kind==='bases'),true);
  assert.throws(()=>parseAmorotoDetail(genericDetailHtml('Ayuntamiento de Otro'),listing,now));
});

test('Amoroto keeps the structured record when generic IVAP duplicates share the call or differ only in the advertised window',()=>{
  const structuredListing=parseAmorotoSearch(listingHtml())[0];
  const structured=parseAmorotoDetail(structuredDetailHtml(),structuredListing,now);
  const genericListingA=parseAmorotoSearch(genericListingHtml(genericUrlA))[0];
  const genericA=parseAmorotoDetail(genericDetailHtml(),genericListingA,now);
  const genericListingB=parseAmorotoSearch(genericListingHtml(genericUrlB))[0];
  const genericB=parseAmorotoDetail(genericDetailHtml(),genericListingB,now);
  assert.deepEqual(dedupeAmorotoCalls([genericA,genericB,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeAmorotoCalls([structured,genericA,genericB]).map(call=>call.id),[structured.id]);

  const laterListing=parseAmorotoSearch(genericListingHtml(genericUrlB))[0];
  const later=parseAmorotoDetail(genericDetailHtml('Ayuntamiento de Amoroto','24/03/2026'),laterListing,now);
  assert.equal(dedupeAmorotoCalls([structured,later]).length,2);
});

test('Amoroto scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('amoroto'));
  assert.equal(sources.find(source=>source.id==='amoroto')?.url,AMOROTO_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];employmentPageReview?:{sourceIds?:string[]}}>;
  const entry=entries.find(item=>item.id==='municipality-amoroto');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('amoroto'));
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['amoroto']);
});
