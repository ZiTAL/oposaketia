import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ELANTXOBE_IVAP_SEARCH,parseElantxobeSearch,parseElantxobeDetail,dedupeElantxobeCalls} from '../scripts/scrapers/elantxobe';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-22T00:00:00Z';
const structuredUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/elantxobe_aux_admin_bob87/es_def/index.shtml';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1779346328452/es_def/index.shtml';
const juezUrl='https://www.ivap.euskadi.eus/empleo_publico/eleccion-de-juez-de-paz-titular-y-sustituto/webivap00-a3lanesk/es/';
const bobBasesUrl='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/05/12/II-2379_cas.pdf';
const rawJuezBasesUrl='http://www.bizkaia.net/lehendakaritza/Bao_bob/2013/10/20131028a206.pdf#page=18';
const juezBasesUrl='https://www.bizkaia.net/lehendakaritza/Bao_bob/2013/10/20131028a206.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const structuredListing=(state='cerrado')=>card(
  structuredUrl,
  'Auxiliar Administrativo',
  `Auxiliar Administrativo Ofertante: Ayuntamiento de Elantxobe (Elantxobe - Bizkaia) Nº Plazas: 1 Tipo de contrato: Laboral fijo ${state==='cerrado'?'Plazo de inscripción cerrado (22/05/2026 - 18/06/2026)':'Plazo sin comenzar (07/01/2027 - 03/02/2027)'} BASES`,
  `<div class="r01srItemMetaData"><a href="${bobBasesUrl}">BASES</a></div>`,
);

const legacyListing=()=>card(
  legacyUrl,
  'empleo_publico_1779346328452',
  'empleo_publico_1779346328452 Ofertante: Ayuntamiento de Elantxobe (Elantxobe - Comunidad Autónoma del País Vasco) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (21/05/2026 - 19/06/2026)',
);

const juezListing=()=>card(
  juezUrl,
  'Elección de Juez de Paz titular y sustituto.',
  'Elección de Juez de Paz titular y sustituto. Ofertante: AYUNTAMIENTO DE ELANTXOBE (Elantxobe - Bizkaia) Nº Plazas: 2 Tipo de contrato: Plazo de inscripción cerrado (29/10/2013 - 15/11/2013) BASES',
  `<div class="r01srItemMetaData"><a href="${rawJuezBasesUrl}">BASES</a></div>`,
);

const structuredDetailHtml=(offerer='Ayuntamiento de Elantxobe',title='Auxiliar Administrativo',bases=bobBasesUrl,plazas='1')=>
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">¿Quién oferta?:</div><div class="r01gContentSeccionTexto">${offerer}</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Plaza:</div><div class="r01gContentSeccionTexto">${title}</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Puesto:</div><div class="r01gContentSeccionTexto">${title}</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Nº Plazas:</div><div class="r01gContentSeccionTexto">${plazas}</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Distribución de plazas:</div><div class="r01gContentSeccionTexto">1 plaza de personal laboral fijo, categoría Auxiliar Administrativo, mediante contrato de relevo por el sistema de concurso-oposición, perfil Lingüístico 2 de euskera preceptivo.</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Grupo:</div><div class="r01gContentSeccionTexto">C2</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Titulación:</div><div class="r01gContentSeccionTexto">Estar en posesión del título de Graduado en Educación Secundaria (ESO) Formación Profesional 1 o equivalente.</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Bases:</div><div class="r01gContentSeccionTexto"><a href="${bases}">BASES</a></div></div>`+
  `<a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetailHtml=(heading='1 puesto de Auxiliar administrativo en el Ayuntamiento de Elantxobe',offerer='Ayuntamiento de Elantxobe',bases=bobBasesUrl)=>
  `<div id="divContenido"><h3>${heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${offerer}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">Estar en posesión del título de Graduado en Educación Secundaria (ESO) Formación Profesional 1 o equivalente. Perfil Lingüístico 2 de euskera preceptivo.</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">Se convoca por el sistema de acceso libre, mediante Concurso-Oposición, para la provisión de un (1) puesto de Auxiliar administrativo en calidad de personal laboral, perteneciente al Grupo de Clasificación C2, con Perfil Lingüístico 2 de euskera preceptivo, vinculado a un contrato relevo.</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">19/06/2026</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Fuente:</div><div class="info">Boe 124 de 21/05/2026; Boletín Oficial de Bizkaia 87 de 12/05/2026</div></div>`+
  `<div class="bloqueAttach"><div class="cabecera">Enlaces de Interés:</div><div class="info"><a href="${bases}">Convocatoria/Bases</a></div></div></div>`;

const juezDetailHtml=(offerer='AYUNTAMIENTO DE ELANTXOBE',bases=rawJuezBasesUrl)=>
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">¿Quién oferta?:</div><div class="r01gContentSeccionTexto">${offerer}</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Plaza:</div><div class="r01gContentSeccionTexto">Elección de Juez de Paz titular y sustituto.</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Puesto:</div><div class="r01gContentSeccionTexto">Juez de Paz</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Nº Plazas:</div><div class="r01gContentSeccionTexto">2</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Presencial:</div><div class="r01gContentSeccionTexto">Se abre un plazo de admisión de solicitudes dentro del plazo de 15 días hábiles a contar desde el siguiente a la publicación del anuncio en el Boletín Oficial de Bizkaia.</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Bases:</div><div class="r01gContentSeccionTexto"><a href="${bases}">BASES</a></div></div>`;

test('Elantxobe discovery reads only Elantxobe calls from the official IVAP search',()=>{
  assert.equal(new URL(ELANTXOBE_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ELANTXOBE_IVAP_SEARCH,/Ayuntamiento%20de%20Elantxobe/);
  const listings=parseElantxobeSearch(structuredListing()+legacyListing()+juezListing());
  assert.equal(listings.length,3);
  assert.equal(listings[0].deadline,'2026-06-18');
  assert.equal(listings[0].startDate,'2026-05-22');
  assert.equal(listings[0].places,1);
  assert.equal(listings[1].deadline,'2026-06-19');
  assert.equal(listings[1].startDate,'2026-05-21');
  assert.equal(listings[1].places,null);
  assert.equal(listings[2].deadline,'2013-11-15');
  assert.equal(listings[2].startDate,'2013-10-29');
  assert.equal(listings[2].places,2);

  const other=card(juezUrl.replace('eleccion-de-juez-de-paz-titular-y-sustituto','otro'),'Otro','Ofertante: Ayuntamiento de Otro Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)');
  assert.throws(()=>parseElantxobeSearch(other));
});

test('Elantxobe accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseElantxobeSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseElantxobeSearch('<body>Menú de empleo</body>'));
});

test('Elantxobe maps the 2026 administrative assistant call and links its official BOB bases',()=>{
  const listing=parseElantxobeSearch(structuredListing())[0];
  const call=parseElantxobeDetail(structuredDetailHtml(),listing,now);
  assert.equal(call.sourceId,'elantxobe');
  assert.equal(call.organization,'Ayuntamiento de Elantxobe');
  assert.equal(call.location,'Elantxobe');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'Auxiliar Administrativo');
  assert.equal(call.deadline,'2026-06-18');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.equal(call.group,'C2');
  assert.equal(call.acceptedQualifications.includes('eso'),true);
  assert.equal(call.documents.some(document=>document.url===bobBasesUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===structuredUrl),false);
  assert.throws(()=>parseElantxobeDetail(structuredDetailHtml('Ayuntamiento de Otro'),listing,now));
});

test('Elantxobe maps the legacy generic record with detail heading, requirements, places and deadline',()=>{
  const listing=parseElantxobeSearch(legacyListing())[0];
  const call=parseElantxobeDetail(legacyDetailHtml(),listing,now);
  assert.equal(call.organization,'Ayuntamiento de Elantxobe');
  assert.equal(call.title,'1 puesto de Auxiliar administrativo en el Ayuntamiento de Elantxobe');
  assert.equal(call.deadline,'2026-06-19');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.match(call.requirements.join(' '),/Educación Secundaria/i);
  assert.match(call.requirements.join(' '),/Perfil Lingüístico 2/i);
  assert.equal(call.documents.some(document=>document.url===bobBasesUrl&&document.kind==='bases'),true);
  assert.throws(()=>parseElantxobeDetail(legacyDetailHtml(undefined,'Ayuntamiento de Otro'),listing,now));
});

test('Elantxobe maps the 2013 Juez de Paz call and upgrades its approved HTTP bases link to HTTPS',()=>{
  const listing=parseElantxobeSearch(juezListing())[0];
  const call=parseElantxobeDetail(juezDetailHtml(),listing,now);
  assert.equal(call.title,'Elección de Juez de Paz titular y sustituto.');
  assert.equal(call.deadline,'2013-11-15');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,2);
  assert.equal(call.documents.some(document=>document.url===juezBasesUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===rawJuezBasesUrl),false);
  assert.throws(()=>parseElantxobeDetail(juezDetailHtml('AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Elantxobe keeps the structured record when a legacy generic record describes the same process',()=>{
  const structuredListingItem=parseElantxobeSearch(structuredListing())[0];
  const structured=parseElantxobeDetail(structuredDetailHtml(),structuredListingItem,now);
  const legacyListingItem=parseElantxobeSearch(legacyListing())[0];
  const legacy=parseElantxobeDetail(legacyDetailHtml(),legacyListingItem,now);
  assert.equal(structured.deadline,'2026-06-18');
  assert.equal(legacy.deadline,'2026-06-19');
  assert.deepEqual(dedupeElantxobeCalls([legacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeElantxobeCalls([structured,legacy]).map(call=>call.id),[structured.id]);
});

test('Elantxobe marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseElantxobeSearch(structuredListing('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-02-03');
  assert.equal(listing.startDate,'2027-01-07');
  assert.equal(parseElantxobeDetail(structuredDetailHtml(),listing,now).status,'Próximamente');
  assert.equal(parseElantxobeDetail(structuredDetailHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseElantxobeDetail(structuredDetailHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Elantxobe scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('elantxobe'));
  assert.equal(sources.find(source=>source.id==='elantxobe')?.url,ELANTXOBE_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-elantxobe');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('elantxobe'));
  assert.equal(entry?.officialEmploymentUrl,ELANTXOBE_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['elantxobe']);
});
