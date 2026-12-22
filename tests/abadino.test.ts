import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ABADINO_IVAP_SEARCH,parseAbadinoSearch,parseAbadinoDetail,dedupeAbadinoCalls} from '../scripts/scrapers/abadino';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-22T00:00:00Z';
const genericUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1790231244178/es_def/index.shtml';
const structuredUrl='https://www.ivap.euskadi.eus/empleo_publico/operarioa-de-obras-y-servicios/webivap00-a3lanesk/es/';
const adminGenericUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1753514241440/es_def/index.shtml';
const adminStructuredUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/abadino_adm_bob135/es_def/index.shtml';
const bobUrl='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/09/16/II-4842_cas.pdf';
const boeUrl='https://www.boe.es/boe/dias/2026/09/24/pdfs/BOE-A-2026-19805.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const listingHtml=(state='cerrado')=>card(
  genericUrl,
  '1 plaza de Operario de Obras y Servicios (Especialista)',
  `Ofertante: Ayuntamiento de Abadiño (Abadiño - Comunidad Autónoma del País Vasco) Nº Plazas: 0 Tipo de contrato: ${state==='cerrado'?'Plazo de inscripción cerrado (24/09/2026 - 22/10/2026)':'Plazo sin comenzar (07/01/2027 - 03/02/2027)'}`,
);

const genericDetailHtml=(organization='Ayuntamiento de Abadiño')=>
  `<div id="divContenido"><h3>1 plaza de Conserje, en el Ayuntamiento de ${organization.replace(/^Ayuntamiento de /,'')}</h3>`+
  `<div class='bloqueInfo'><div class='cabecera'>Convoca: </div><div class='info'>${organization}</div></div>`+
  `<div class='bloqueInfo'><div class='cabecera'>Requisitos:</div><div class='info'>Estar en posesión del título en ESO obligatoria, título de formación profesional básica o formaciones equivalentes. Euskara: PL1. Acreditar dentro del proceso selectivo, estar en posesión del Perfil Lingüístico B2. Estar en posesión del permiso de conducir tipo B</div></div>`+
  `<div class='bloqueInfo'><div class='cabecera'>Plazo:</div><div class='info'><p>22/10/2026</p></div></div>`+
  `<a class='enlaces' href='${bobUrl}'>Convocatoria/Bases</a>`+
  `<a class='enlaces' href='${boeUrl}'>Epea/Plazo</a></div>`;

const structuredDetailHtml=(organization='Ayuntamiento de Abadiño',title='Operario/a de Obras y Servicios',deadline='22/10/2026')=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">¿Quién oferta?:</span><span class="r01gContentSeccionTexto">${organization}</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Plaza:</span><span class="r01gContentSeccionTexto">${title}</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Nº Plazas:</span><span class="r01gContentSeccionTexto">1</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Titulación:</span><span class="r01gContentSeccionTexto">Certificado de escolaridad o equivalente.</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Perfil lingüístico:</span><span class="r01gContentSeccionTexto">Perfil Lingüístico 1 de euskera preceptivo.</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Plazo:</span><span class="r01gContentSeccionTexto">${deadline}</span></div>`+
  `<a href="${bobUrl}">BASES</a>`;

test('Abadiño discovery reads only Abadiño calls from the official IVAP search',()=>{
  assert.equal(new URL(ABADINO_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(decodeURIComponent(ABADINO_IVAP_SEARCH),/Ayuntamiento de Abadiño/);
  const listings=parseAbadinoSearch(listingHtml());
  assert.equal(listings.length,1);
  assert.equal(listings[0].deadline,'2026-10-22');
  assert.equal(listings[0].startDate,'2026-09-24');
  assert.equal(listings[0].places,null);

  const other=card(genericUrl,'Otro','Ofertante: Ayuntamiento de Otro Nº Plazas: 1 Plazo de inscripción cerrado (01/12/2026 - 31/12/2026)');
  assert.throws(()=>parseAbadinoSearch(other));
});

test('Abadiño accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseAbadinoSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseAbadinoSearch('<body>Menú de empleo</body>'));
});

test('Abadiño uses the legacy detail heading, reads requirements and links the official bases',()=>{
  const listing=parseAbadinoSearch(listingHtml())[0];
  const call=parseAbadinoDetail(genericDetailHtml(),listing,now);
  assert.equal(call.sourceId,'abadino');
  assert.equal(call.title,'1 plaza de Conserje, en el Ayuntamiento de Abadiño');
  assert.equal(call.organization,'Ayuntamiento de Abadiño');
  assert.equal(call.location,'Abadiño');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.deadline,'2026-10-22');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.match(call.requirements.join(' '),/ESO obligatoria/i);
  assert.match(call.requirements.join(' '),/Perfil Lingüístico B2/i);
  assert.match(call.requirements.join(' '),/permiso de conducir tipo B/i);
  assert.equal(call.documents.some(document=>document.url===bobUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===listing.url),false);
  assert.throws(()=>parseAbadinoDetail(genericDetailHtml('Ayuntamiento de Otro'),listing,now));
});

test('Abadiño marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseAbadinoSearch(listingHtml('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-02-03');
  assert.equal(listing.startDate,'2027-01-07');
  const html=structuredDetailHtml('Ayuntamiento de Abadiño','Operario/a de Obras y Servicios','03/02/2027');
  assert.equal(parseAbadinoDetail(html,listing,now).status,'Próximamente');
  assert.equal(parseAbadinoDetail(html,listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseAbadinoDetail(html,listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Abadiño dedupes structured calls when legacy records share the bases or the deadline and title stem',()=>{
  const genericListing=parseAbadinoSearch(listingHtml())[0];
  const generic=parseAbadinoDetail(genericDetailHtml(),genericListing,now);
  const structuredListing=parseAbadinoSearch(card(
    structuredUrl,
    'Operario/a de Obras y Servicios',
    'Ofertante: Ayuntamiento de Abadiño (Zelaieta | Abadiño-Zelaieta - Bizkaia) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción cerrado (07/04/2026 - 05/05/2026) BASES',
    `<div class="r01srItemMetaData"><a href="${bobUrl}">BASES</a></div>`,
  ))[0];
  const structured=parseAbadinoDetail(structuredDetailHtml(),structuredListing,now);
  assert.equal(structured.places,1);
  assert.match(structured.requirements.join(' '),/Certificado de escolaridad/i);
  assert.equal(structured.deadline,'2026-05-05');
  assert.deepEqual(dedupeAbadinoCalls([generic,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeAbadinoCalls([structured,generic]).map(call=>call.id),[structured.id]);

  const adminGenericListing=parseAbadinoSearch(card(
    adminGenericUrl,
    '1 plaza de peón/peona especialista en el Ayuntamiento de Abadiño',
    'Ofertante: Ayuntamiento de Abadiño Nº Plazas: 0 Plazo de inscripción cerrado (26/07/2025 - 15/08/2025)',
  ))[0];
  const adminGenericHtml=genericDetailHtml()
    .replace('1 plaza de Conserje, en el Ayuntamiento de Abadiño','Dos plazas de Administrativo/a,')
    .replace('Estar en posesión del título en ESO obligatoria, título de formación profesional básica o formaciones equivalentes. Euskara: PL1. Acreditar dentro del proceso selectivo, estar en posesión del Perfil Lingüístico B2. Estar en posesión del permiso de conducir tipo B','Estar en posesión del título de Bachillerato, técnico o equivalente')
    .replace('22/10/2026','15/08/2025')
    .replace(bobUrl,'https://www.bizkaia.eus/lehendakaritza/Bao_bob/2025/07/16/II-4440_cas.pdf?hash=6c3476')
    .replace(`href='${boeUrl}'`,"href='https://www.ivap.euskadi.eus/contenidos/empleo_publico/empleo_publico_1753514241440/es_def/abadino_eus.pdf'");
  const adminGeneric=parseAbadinoDetail(adminGenericHtml,adminGenericListing,now);
  assert.equal(adminGeneric.places,2);
  const adminStructuredListing=parseAbadinoSearch(card(
    adminStructuredUrl,
    'Administrativo/a',
    'Ofertante: Ayuntamiento de Abadiño (Zelaieta | Abadiño-Zelaieta - Bizkaia) Nº Plazas: 2 Tipo de contrato: Funcionaria/o Plazo de inscripción cerrado (28/07/2025 - 15/08/2025) BASES',
    `<div class="r01srItemMetaData"><a href="https://www.bizkaia.eus/lehendakaritza/Bao_bob/2025/07/16/II-4440_cas.pdf?hash=fec3bc">BASES</a></div>`,
  ))[0];
  const adminStructuredHtml=structuredDetailHtml('Ayuntamiento de Abadiño','Administrativo/a','15/08/2025')
    .replace(bobUrl,'https://www.bizkaia.eus/lehendakaritza/Bao_bob/2025/07/16/II-4440_cas.pdf?hash=fec3bc');
  const adminStructured=parseAbadinoDetail(adminStructuredHtml,adminStructuredListing,now);
  assert.deepEqual(dedupeAbadinoCalls([adminGeneric,adminStructured]).map(call=>call.id),[adminStructured.id]);
  assert.deepEqual(dedupeAbadinoCalls([adminStructured,adminGeneric]).map(call=>call.id),[adminStructured.id]);
});

test('Abadiño scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('abadino'));
  assert.equal(sources.find(source=>source.id==='abadino')?.url,ABADINO_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];employmentPageReview?:{sourceIds?:string[]}}>;
  const entry=entries.find(item=>item.id==='municipality-abadino');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('abadino'));
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['abadino']);
});
