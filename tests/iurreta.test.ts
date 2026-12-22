import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {IURRETA_IVAP_SEARCH,parseIurretaSearch,parseIurretaDetail,dedupeIurretaCalls} from '../scripts/scrapers/iurreta';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-22T00:00:00Z';
const detailUrl='https://www.ivap.euskadi.eus/empleo_publico/operarioa-de-la-brigada-de-obras/webivap00-a3lanesk/es/';
const genericUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1621246287376/es_def/index.shtml';
const basesUrl='https://www.ivap.euskadi.eus/contenidos/empleo_publico/iurreta_operario/es_def/Bases_Iurreta_Langile.pdf';
const bobUrl='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2021/04/30/II-1509_cas.pdf';
const oldBobUrl='http://www.bizkaia.net/lehendakaritza/Bao_bob/2015/10/20151013a196.pdf#page=132';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const listingHtml=(state='cerrado')=>card(
  detailUrl,
  'Operario/a de la Brigada de Obras',
  `Operario/a de la Brigada de Obras Ofertante: Ayuntamiento de Iurreta (Iurreta - Bizkaia) Nº Plazas: 1 Tipo de contrato: Funcionaria/o ${state==='cerrado'?'Plazo de inscripción cerrado (18/05/2021 - 06/06/2021)':'Plazo sin comenzar (07/01/2027 - 03/02/2027)'} BASES`,
  `<div class="r01srItemMetaData"><a href="${basesUrl}">BASES (PDF, 751 KB)</a></div>`,
);

const detailHtml=(offerer='Ayuntamiento de Iurreta')=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">¿Quién oferta?:</span><span class="r01gContentSeccionTexto">${offerer}</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Plaza:</span><span class="r01gContentSeccionTexto">Operario/a de la Brigada de Obras</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Nº Plazas:</span><span class="r01gContentSeccionTexto">1</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Titulación:</span><span class="r01gContentSeccionTexto">Certificado de escolaridad.</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Perfil lingüístico:</span><span class="r01gContentSeccionTexto">Perfil Lingüístico 2.</span></div>`+
  `<a href="${basesUrl}">BASES (PDF, 751 KB)</a>`;

const legacyDetailHtml=(title='1 plaza de operario/a en el Ayuntamiento de Iurreta')=>
  `<div id="divContenido"><h3>${title}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca: </div><div class="info">Ayuntamiento de Iurreta</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info"><ul><li>Certificado de escolaridad.</li><li>Permiso de conducir B.</li><li>Perfil lingüístico 2 de euskera.</li></ul></div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info"><p>06/06/2021</p></div></div>`+
  `<div class="bloqueAttach"><div class="cabecera">Enlaces de Interés:</div><div class="info"><a href="${bobUrl}">Bases</a><a href="https://www.boe.es/boe/dias/2021/05/17/pdfs/BOE-A-2021-8129.pdf">Epea / Plazo</a></div></div></div>`;

test('Iurreta discovery reads only Iurreta calls from the official IVAP search',()=>{
  assert.equal(new URL(IURRETA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(IURRETA_IVAP_SEARCH,/Ayuntamiento%20de%20Iurreta/);
  const listings=parseIurretaSearch(listingHtml());
  assert.equal(listings.length,1);
  assert.equal(listings[0].deadline,'2021-06-06');
  assert.equal(listings[0].startDate,'2021-05-18');
  assert.equal(listings[0].places,1);
  assert.equal(listings[0].documents[0].url,basesUrl);

  const other=card(detailUrl.replace('operarioa-de-la-brigada-de-obras','otro'),'Otro','Ofertante: Ayuntamiento de Otro Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)');
  assert.throws(()=>parseIurretaSearch(other));
});

test('Iurreta accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseIurretaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseIurretaSearch('<body>Menú de empleo</body>'));
});

test('Iurreta maps IVAP records to the municipality, keeps historical calls closed and links official bases',()=>{
  const listing=parseIurretaSearch(listingHtml())[0];
  const call=parseIurretaDetail(detailHtml(),listing,now);
  assert.equal(call.sourceId,'iurreta');
  assert.equal(call.organization,'Ayuntamiento de Iurreta');
  assert.equal(call.location,'Iurreta');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.deadline,'2021-06-06');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.match(call.requirements.join(' '),/Certificado de escolaridad/i);
  assert.equal(call.documents.some(document=>document.url===basesUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===listing.url),false);
  assert.throws(()=>parseIurretaDetail(detailHtml('Ayuntamiento de Otro'),listing,now));
});

test('Iurreta marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseIurretaSearch(listingHtml('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-02-03');
  assert.equal(listing.startDate,'2027-01-07');
  assert.equal(parseIurretaDetail(detailHtml(),listing,now).status,'Próximamente');
  assert.equal(parseIurretaDetail(detailHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseIurretaDetail(detailHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Iurreta reads legacy generic records, upgrades old BOB links and dedupes them against structured calls',()=>{
  const structuredListing=parseIurretaSearch(listingHtml())[0];
  const structured=parseIurretaDetail(detailHtml(),structuredListing,now);
  const genericListing=parseIurretaSearch(card(
    genericUrl,
    '1 plaza de operario/a en el Ayuntamiento de Iurreta',
    'Ofertante: Ayuntamiento de Iurreta Nº Plazas: 0 Plazo de inscripción cerrado (17/05/2021 - 06/06/2021)',
  ))[0];
  const generic=parseIurretaDetail(legacyDetailHtml(),genericListing,now);
  assert.equal(generic.title,'1 plaza de operario/a en el Ayuntamiento de Iurreta');
  assert.equal(generic.places,1);
  assert.equal(generic.status,'Cerrada');
  assert.match(generic.requirements.join(' '),/Permiso de conducir B/i);
  assert.equal(generic.documents.some(document=>document.url===bobUrl&&document.kind==='bases'),true);
  assert.deepEqual(dedupeIurretaCalls([generic,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeIurretaCalls([structured,generic]).map(call=>call.id),[structured.id]);

  const juezListing=parseIurretaSearch(card(
    'https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-sustituto-en-iurreta/webivap00-a3lanesk/es/',
    'Juez de Paz titular y sustituto en Iurreta.',
    'Ofertante: AYUNTAMIENTO DE IURRETA (Iurreta - Bizkaia) Nº Plazas: 1 Plazo de inscripción cerrado (14/10/2015 - 28/10/2015) BASES',
  ))[0];
  const juezHtml=detailHtml('AYUNTAMIENTO DE IURRETA').replace(basesUrl,oldBobUrl).replace('<a href="'+oldBobUrl+'">BASES (PDF, 751 KB)</a>','<a href="'+oldBobUrl+'">BASES</a>');
  const juez=parseIurretaDetail(juezHtml,juezListing,now);
  assert.equal(juez.documents.some(document=>document.url==='https://www.bizkaia.net/lehendakaritza/Bao_bob/2015/10/20151013a196.pdf'&&document.kind==='bases'),true);
});

test('Iurreta reads a generic Convocatoria/Bases link and its structured requirements',()=>{
  const genericListing=parseIurretaSearch(card(
    genericUrl,
    '1 plaza de operario/a en el Ayuntamiento de Iurreta',
    'Ofertante: Ayuntamiento de Iurreta Nº Plazas: 0 Plazo de inscripción cerrado (13/05/2026 - 10/06/2026)',
  ))[0];
  const html=legacyDetailHtml('2 plazas de Técnico de Administración General en el Ayuntamiento de Iurreta')
    .replace('Certificado de escolaridad.','Grado o Licenciatura en Derecho.')
    .replace('<a href="'+bobUrl+'">Bases</a>','<a href="https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/03/26/II-1461_cas.pdf">Convocatoria/Bases</a>');
  const call=parseIurretaDetail(html,genericListing,now);
  assert.equal(call.title,'2 plazas de Técnico de Administración General en el Ayuntamiento de Iurreta');
  assert.equal(call.places,2);
  assert.match(call.requirements.join(' '),/Grado o Licenciatura en Derecho/i);
  assert.equal(call.documents.some(document=>document.url==='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/03/26/II-1461_cas.pdf'),true);
});

test('Iurreta scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('iurreta'));
  assert.equal(sources.find(source=>source.id==='iurreta')?.url,IURRETA_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];employmentPageReview?:{sourceIds?:string[]}}>;
  const entry=entries.find(item=>item.id==='municipality-iurreta');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('iurreta'));
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['iurreta']);
});
