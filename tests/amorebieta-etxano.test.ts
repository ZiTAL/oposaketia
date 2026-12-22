import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AMOREBIETA_ETXANO_IVAP_SEARCH,parseAmorebietaEtxanoSearch,parseAmorebietaEtxanoDetail,dedupeAmorebietaEtxanoCalls} from '../scripts/scrapers/amorebieta-etxano';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-22T00:00:00Z';
const genericUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1761809022130/es_def/index.shtml';
const structuredUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/amorebi_etxano_ofiziala_bob232/es_def/index.shtml';
const bobUrl='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2024/12/02/II-6744_cas.pdf?hash=3bd2322757e63d22875abb33377693bf';
const generalBasesUrl='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2024/07/01/II-3478_cas.pdf?hash=bc6253315ccaaa4a4f9d54f9340ffe51';
const boeUrl='https://www.boe.es/boe/dias/2025/10/30/pdfs/BOE-A-2025-21855.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const listingHtml=(state='cerrado')=>card(
  structuredUrl,
  'Oficial de Oficios',
  `Oficial de Oficios Ofertante: Ayuntamiento de Amorebieta-Etxano (Amorebieta - Bizkaia) Nº Plazas: 2 Tipo de contrato: Funcionaria/o ${state==='cerrado'?'Plazo de inscripción cerrado (15/12/2025 - 14/01/2026)':'Plazo sin comenzar (07/01/2027 - 03/02/2027)'} BASES`,
  `<div class="r01srItemMetaData"><a href="${bobUrl}">BASES</a></div>`,
);

const structuredDetailHtml=(offerer='Ayuntamiento de Amorebieta-Etxano',title='Oficial de Oficios')=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">¿Quién oferta?:</span><span class="r01gContentSeccionTexto">${offerer}</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Plaza:</span><span class="r01gContentSeccionTexto">${title}</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Nº Plazas:</span><span class="r01gContentSeccionTexto">2</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Titulación:</span><span class="r01gContentSeccionTexto">Graduado en Educación Secundaria Obligatoria.</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Perfil lingüístico:</span><span class="r01gContentSeccionTexto">Perfil Lingüístico 2 preceptivo.</span></div>`+
  `<a href="${bobUrl}">BASES</a>`;

const legacyDetailHtml=(title='1 plaza de encargado de almacén',deadline='13/02/2026',basesUrl=bobUrl)=>
  `<div id="divContenido"><h3>${title}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca: </div><div class="info">Ayuntamiento de Amorebieta-Etxano</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">Estar en posesión del título de Bachiller o Técnico. Acreditar el perfil Lingüístico III.</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info"><p>${deadline}</p></div></div>`+
  `<div class="bloqueAttach"><div class="cabecera">Enlaces de Interés:</div><div class="info"><a href="${basesUrl}">Bases</a><a href="https://www.boe.es/boe/dias/2026/01/17/pdfs/BOE-A-2026-1027.pdf">Epea/Plazo</a></div></div></div>`;

test('Amorebieta-Etxano discovery reads only municipal calls from the official IVAP search',()=>{
  assert.equal(new URL(AMOREBIETA_ETXANO_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(decodeURIComponent(AMOREBIETA_ETXANO_IVAP_SEARCH),/Ayuntamiento de Amorebieta-Etxano/);
  const listings=parseAmorebietaEtxanoSearch(listingHtml());
  assert.equal(listings.length,1);
  assert.equal(listings[0].deadline,'2026-01-14');
  assert.equal(listings[0].startDate,'2025-12-15');
  assert.equal(listings[0].places,2);
  assert.equal(listings[0].documents[0].url,bobUrl);

  const other=card(genericUrl,'Otro','Ofertante: Ayuntamiento de Otro Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)');
  assert.throws(()=>parseAmorebietaEtxanoSearch(other));
});

test('Amorebieta-Etxano accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseAmorebietaEtxanoSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseAmorebietaEtxanoSearch('<body>Menú de empleo</body>'));
});

test('Amorebieta-Etxano maps structured records and rejects another municipality',()=>{
  const listing=parseAmorebietaEtxanoSearch(listingHtml())[0];
  const call=parseAmorebietaEtxanoDetail(structuredDetailHtml(),listing,now);
  assert.equal(call.sourceId,'amorebieta-etxano');
  assert.equal(call.organization,'Ayuntamiento de Amorebieta-Etxano');
  assert.equal(call.location,'Amorebieta-Etxano');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'Oficial de Oficios');
  assert.equal(call.places,2);
  assert.equal(call.deadline,'2026-01-14');
  assert.equal(call.status,'Cerrada');
  assert.match(call.requirements.join(' '),/Educación Secundaria Obligatoria/i);
  assert.match(call.requirements.join(' '),/Perfil Lingüístico 2/i);
  assert.equal(call.documents.some(document=>document.url===bobUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===listing.url),false);
  assert.throws(()=>parseAmorebietaEtxanoDetail(structuredDetailHtml('Ayuntamiento de Otro'),listing,now));
});

test('Amorebieta-Etxano marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseAmorebietaEtxanoSearch(listingHtml('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-02-03');
  assert.equal(listing.startDate,'2027-01-07');
  assert.equal(parseAmorebietaEtxanoDetail(structuredDetailHtml(),listing,now).status,'Próximamente');
  assert.equal(parseAmorebietaEtxanoDetail(structuredDetailHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseAmorebietaEtxanoDetail(structuredDetailHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Amorebieta-Etxano reads the legacy detail heading, requirements and detail deadline despite stale card metadata',()=>{
  const listing=parseAmorebietaEtxanoSearch(card(
    genericUrl,
    '1 plaza de oficial/oficiala de oficios (turno libre) en el Ayuntamiento de Amorebieta-Etxano',
    'Ofertante: Ayuntamiento de Amorebieta-Etxano Nº Plazas: 0 Plazo de inscripción cerrado (12/12/2025 - 14/01/2026)',
  ))[0];
  const html=legacyDetailHtml('10 plazas de Administrativos','27/11/2025',generalBasesUrl)
    .replace('Bachiller o Técnico. Acreditar el perfil Lingüístico III.','Bachiller o Técnico. Acreditar el perfil Lingüístico 3 o equivalente.');
  const call=parseAmorebietaEtxanoDetail(html,listing,now);
  assert.equal(call.title,'10 plazas de Administrativos');
  assert.equal(call.places,10);
  assert.equal(call.deadline,'2025-11-27');
  assert.equal(call.status,'Cerrada');
  assert.match(call.requirements.join(' '),/Bachiller o Técnico/i);
  assert.match(call.requirements.join(' '),/Perfil Lingüístico 3/i);
  assert.equal(call.documents.some(document=>document.url===generalBasesUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.title==='Epea/Plazo'),false);

  const one=parseAmorebietaEtxanoSearch(card(
    genericUrl,
    '2 plazas de oficial de oficios',
    'Ofertante: Ayuntamiento de Amorebieta-Etxano Nº Plazas: 0 Plazo de inscripción cerrado (17/01/2026 - 13/02/2026)',
  ))[0];
  const encargado=parseAmorebietaEtxanoDetail(legacyDetailHtml(),one,now);
  assert.equal(encargado.title,'1 plaza de encargado de almacén');
  assert.equal(encargado.places,1);
  assert.equal(encargado.deadline,'2026-02-13');
});

test('Amorebieta-Etxano dedupes a legacy duplicate only when it shares an official document or deadline and title stem',()=>{
  const structuredListing=parseAmorebietaEtxanoSearch(listingHtml())[0];
  const structured=parseAmorebietaEtxanoDetail(structuredDetailHtml(),structuredListing,now);
  const legacyListing=parseAmorebietaEtxanoSearch(card(
    genericUrl,
    '10 plazas de Administrativos',
    'Ofertante: Ayuntamiento de Amorebieta-Etxano Nº Plazas: 0 Plazo de inscripción cerrado (12/12/2025 - 14/01/2026)',
  ))[0];
  const legacyHtml=legacyDetailHtml('2 plazas de oficial de oficios','14/01/2026',generalBasesUrl)
    .replace(`href="${generalBasesUrl}">Bases</a>`,'href="'+bobUrl+'">Convocatoria</a><a href="'+generalBasesUrl+'">Bases</a>');
  const legacy=parseAmorebietaEtxanoDetail(legacyHtml,legacyListing,now);
  assert.deepEqual(dedupeAmorebietaEtxanoCalls([legacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeAmorebietaEtxanoCalls([structured,legacy]).map(call=>call.id),[structured.id]);

  const sameDeadlineA=parseAmorebietaEtxanoDetail(structuredDetailHtml('Ayuntamiento de Amorebieta-Etxano','Oficial albañil/a'),structuredListing,now);
  const otherListing={...structuredListing,url:structuredListing.url.replace('amorebi_etxano_ofiziala_bob232','amorebie_administrari'),documents:[]};
  const sameDeadlineB=parseAmorebietaEtxanoDetail(structuredDetailHtml('Ayuntamiento de Amorebieta-Etxano','Administrativo/a')
    .replace(bobUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/amorebie_administrari/es_def/adjuntos/Bases_amoreb_administrari.pdf'),otherListing,now);
  assert.equal(dedupeAmorebietaEtxanoCalls([sameDeadlineA,sameDeadlineB]).length,2);
});

test('Amorebieta-Etxano scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('amorebieta-etxano'));
  assert.equal(sources.find(source=>source.id==='amorebieta-etxano')?.url,AMOREBIETA_ETXANO_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];employmentPageReview?:{sourceIds?:string[]}}>;
  const entry=entries.find(item=>item.id==='municipality-amorebieta-etxano');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('amorebieta-etxano'));
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['amorebieta-etxano']);
});
