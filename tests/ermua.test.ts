import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ERMUA_IVAP_SEARCH,parseErmuaSearch,parseErmuaDetail,dedupeErmuaCalls} from '../scripts/scrapers/ermua';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-22T00:00:00Z';
const structuredUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/ermua_admin_bob4/es_def/index.shtml';
const multiUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/varias_plazas_bob_5/es_def/index.shtml';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1772091319618/es_def/index.shtml';
const matchedLegacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1732882093484/es_def/index.shtml';
const adminBasesUrl='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/01/08/II-7683_cas.pdf';
const culturaBasesUrl='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/01/09/II-7769_cas.pdf';
const igualdadBasesUrl='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/01/09/II-7783_cas.pdf';
const officialesBasesUrl='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2024/10/29/II-5685_cas.pdf?hash=115edd2087b07a9484797335d67a2d0f';
const officialesBoeUrl='https://www.boe.es/boe/dias/2024/11/28/pdfs/BOE-A-2024-24787.pdf';
const rawOfficialesBasesUrl='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2024/10/29/II-5685_cas.pdf?hash=115edd2087b07a9484797335d67a2d0f#page=2';
const orphanAttachment='/contenidos/empleo_publico/ermua_admin_bob4/es_def/adjuntos/Bases_Ermua_Tecnico_Innovacion.PDF';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const listingHtml=(state='cerrado')=>card(
  structuredUrl,
  'Administrativo/a',
  `Administrativo/a Ofertante: Ayuntamiento de Ermua (Ermua - Bizkaia) Nº Plazas: 7 Tipo de contrato: Funcionaria/o ${state==='cerrado'?'Plazo de inscripción cerrado (26/02/2026 - 26/03/2026)':'Plazo sin comenzar (07/01/2027 - 03/02/2027)'} BASES`,
  `<div class="r01srItemMetaData"><a href="${adminBasesUrl}">BASES</a></div>`,
);

const detailHtml=(offerer='Ayuntamiento de Ermua',title='Administrativo/a',plazas='7',links=`<a href="${adminBasesUrl}">BASES</a><a href="${orphanAttachment}"></a>`)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">¿Quién oferta?:</span><span class="r01gContentSeccionTexto">${offerer}</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Plaza:</span><span class="r01gContentSeccionTexto">${title}</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Nº Plazas:</span><span class="r01gContentSeccionTexto">${plazas}</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Grupo:</span><span class="r01gContentSeccionTexto">C1</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Titulación:</span><span class="r01gContentSeccionTexto">Título de Bachiller, Formación profesional de segundo grado o equivalente.</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Perfil lingüístico:</span><span class="r01gContentSeccionTexto">Perfil Lingüístico: 2 - B2</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Bases:</span><span class="r01gContentSeccionTexto">${links}</span></div>`+
  `<a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetailHtml=(heading:string,offerer='Ayuntamiento de Ermua',links=`<a href="${igualdadBasesUrl}">Bases</a>`,requisitos='Estar en posesión del título de Diplomatura o Grado Universitario.',plazo='26/03/2026')=>
  `<div id="divContenido"><h3>${heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${offerer}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${requisitos}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${plazo}</div></div>`+
  `<div class="bloqueAttach"><div class="cabecera">Enlaces de Interés:</div><div class="info">${links}</div></div></div>`;

test('Ermua discovery reads only Ermua calls from the official IVAP search',()=>{
  assert.equal(new URL(ERMUA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ERMUA_IVAP_SEARCH,/Ayuntamiento%20de%20Ermua/);
  const listings=parseErmuaSearch(listingHtml());
  assert.equal(listings.length,1);
  assert.equal(listings[0].deadline,'2026-03-26');
  assert.equal(listings[0].startDate,'2026-02-26');
  assert.equal(listings[0].places,7);

  const basque=card(
    structuredUrl,
    'Administratzailea',
    'Administratzailea Ofertante: Ermuko Udala (Ermua - Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)',
  );
  assert.equal(parseErmuaSearch(basque).length,1);

  const other=card(structuredUrl,'Otro','Otro Ofertante: Ayuntamiento de Otro Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)');
  assert.throws(()=>parseErmuaSearch(other));
});

test('Ermua accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseErmuaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseErmuaSearch('<body>Menú de empleo</body>'));
});

test('Ermua maps the structured IVAP record, its BOB bases and places while rejecting other sponsors',()=>{
  const listing=parseErmuaSearch(listingHtml())[0];
  const call=parseErmuaDetail(detailHtml(),listing,now);
  assert.equal(call.sourceId,'ermua');
  assert.equal(call.organization,'Ayuntamiento de Ermua');
  assert.equal(call.location,'Ermua');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'Administrativo/a');
  assert.equal(call.deadline,'2026-03-26');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,7);
  assert.equal(call.group,'C1');
  assert.deepEqual(call.acceptedQualifications,['bachiller','fp-superior']);
  assert.match(call.requirements.join(' '),/Perfil Lingüístico: 2 - B2/i);
  assert.equal(call.documents.some(document=>document.url===adminBasesUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===listing.url),false);
  assert.equal(call.documents.some(document=>document.url.includes('Bases_Ermua_Tecnico_Innovacion')),false);
  assert.throws(()=>parseErmuaDetail(detailHtml('AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Ermua keeps both official BOB PDFs from a multi-call record',()=>{
  const listing=parseErmuaSearch(card(
    multiUrl,
    'Varias Plazas',
    'Varias Plazas Ofertante: Ayuntamiento de Ermua (Bizkaia) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (27/02/2026 - 27/03/2026) Técnico/a auxiliar de cultura Técnica/o de Igualdad',
  ))[0];
  const call=parseErmuaDetail(detailHtml(undefined,'Varias Plazas','0',`<a href="${culturaBasesUrl}">Técnico/a auxiliar de cultura</a><a href="${igualdadBasesUrl}">Técnica/o de Igualdad</a>`),listing,now);
  assert.equal(call.title,'Varias Plazas');
  assert.equal(call.deadline,'2026-03-27');
  assert.equal(call.places,null);
  assert.deepEqual(call.documents.map(document=>document.url),[culturaBasesUrl,igualdadBasesUrl]);
  assert.equal(call.documents.every(document=>document.kind==='bases'),true);
});

test('Ermua keeps a matching legacy record, reads its requirements and upgrades HTTP bases to HTTPS',()=>{
  const listing=parseErmuaSearch(card(
    matchedLegacyUrl,
    '3 plazas de oficial/a de servicios múltiples en el Ayuntamiento de Ermua',
    '3 plazas de oficial/a de servicios múltiples en el Ayuntamiento de Ermua Ofertante: Ayuntamiento de Ermua (Ermua - Comunidad Autónoma del País Vasco) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (29/11/2024 - 30/12/2024)',
  ))[0];
  const call=parseErmuaDetail(legacyDetailHtml(
    '3 plazas de oficial/a de servicios múltiples en el Ayuntamiento de Ermua',
    'Ayuntamiento de Ermua',
    `<a href="${rawOfficialesBasesUrl}">Convocatoria</a><a href="${officialesBoeUrl}">Plazo</a>`,
    'Graduado Escolar, ESO, Formación Profesional de primer grado o equivalente. Carnet de conducir tipo B.',
    '30/12/2024',
  ),listing,now);
  assert.equal(call.title,'3 plazas de oficial/a de servicios múltiples en el Ayuntamiento de Ermua');
  assert.equal(call.places,3);
  assert.equal(call.deadline,'2024-12-30');
  assert.match(call.requirements.join(' '),/Graduado Escolar/i);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.equal(call.documents.some(document=>document.url===officialesBasesUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===officialesBoeUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url.includes('II-5685_cas.pdf#page=2')||document.url.startsWith('http:')),false);
});

test('Ermua keeps card data and omits mismatched legacy detail and documents',()=>{
  const legacyListing=parseErmuaSearch(card(
    legacyUrl,
    '7 plazas de Administrativo/a en el Ayuntamiento de Ermua',
    '7 plazas de Administrativo/a en el Ayuntamiento de Ermua Ofertante: Ayuntamiento de Ermua (Ermua - Comunidad Autónoma del País Vasco) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (26/02/2026 - 26/03/2026)',
  ))[0];
  const mismatched=parseErmuaDetail(legacyDetailHtml('1 plaza de Técnica/o de Igualdad en el Ayuntamiento de Ermua'),legacyListing,now);
  assert.equal(mismatched.title,'7 plazas de Administrativo/a en el Ayuntamiento de Ermua');
  assert.equal(mismatched.deadline,'2026-03-26');
  assert.equal(mismatched.places,null);
  assert.deepEqual(mismatched.documents,[]);
  assert.equal(mismatched.requirements.length,1);
  assert.equal(mismatched.acceptedQualifications.length,0);
  assert.equal(mismatched.topics.length,0);
  assert.throws(()=>parseErmuaDetail(legacyDetailHtml('1 plaza de Técnica/o de Igualdad en el Ayuntamiento de Ermua','Ayuntamiento de Otro'),legacyListing,now));
});

test('Ermua removes a legacy duplicate in favour of the structured record for the same process',()=>{
  const structured=parseErmuaDetail(detailHtml(),parseErmuaSearch(listingHtml())[0],now);
  const legacyListing=parseErmuaSearch(card(
    legacyUrl,
    '7 plazas de Administrativo/a en el Ayuntamiento de Ermua',
    '7 plazas de Administrativo/a en el Ayuntamiento de Ermua Ofertante: Ayuntamiento de Ermua (Ermua - Bizkaia) Nº Plazas: 0 Plazo de inscripción cerrado (26/02/2026 - 26/03/2026)',
  ))[0];
  const legacy=parseErmuaDetail(legacyDetailHtml('1 plaza de Técnica/o de Igualdad en el Ayuntamiento de Ermua'),legacyListing,now);
  assert.deepEqual(dedupeErmuaCalls([legacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeErmuaCalls([structured,legacy]).map(call=>call.id),[structured.id]);
});

test('Ermua marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseErmuaSearch(listingHtml('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-02-03');
  assert.equal(listing.startDate,'2027-01-07');
  assert.equal(parseErmuaDetail(detailHtml(),listing,now).status,'Próximamente');
  assert.equal(parseErmuaDetail(detailHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseErmuaDetail(detailHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Ermua scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('ermua'));
  assert.equal(sources.find(source=>source.id==='ermua')?.url,ERMUA_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-ermua');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('ermua'));
  assert.equal(entry?.officialEmploymentUrl,ERMUA_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['ermua']);
});
