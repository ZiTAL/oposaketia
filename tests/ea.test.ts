import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EA_IVAP_SEARCH,parseEaSearch,parseEaDetail} from '../scripts/scrapers/ea';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-22T00:00:00Z';
const variosUrl='https://www.ivap.euskadi.eus/empleo_publico/varios-procesos/webivap00-a3lanesk/es/';
const bolsaUrl='https://www.ivap.euskadi.eus/empleo_publico/bolsa-de-trabajo-de-auxiliar-administrativo-en-el-ayuntamiento-de-ea/webivap00-a3lanesk/es/';
const variosBasesUrl='https://www.ivap.euskadi.eus/contenidos/empleo_publico/ea_batzuk/es_def/adjuntos/Ea_varios_cas.pdf';
const rawBobBasesUrl='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2016/08/20160823a160.pdf#page=16';
const bobBasesUrl='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2016/08/20160823a160.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const variosListing=(state='cerrado')=>card(
  variosUrl,
  'Varios procesos',
  `Varios procesos Ofertante: Ayuntamiento de Ea (Ea - Bizkaia) Nº Plazas: 0 Tipo de contrato: Funcionaria/o ${state==='cerrado'?'Plazo de inscripción cerrado (04/12/2023 - 04/01/2024)':'Plazo sin comenzar (07/01/2027 - 03/02/2027)'}`,
  `<div class="r01srItemMetaData"><a href="/contenidos/empleo_publico/ea_batzuk/es_def/adjuntos/Ea_varios_cas.pdf">.bases(PDF, 848 KB)</a></div>`,
);

const bolsaListing=()=>card(
  bolsaUrl,
  'BOLSA DE TRABAJO DE AUXILIAR ADMINISTRATIVO EN EL AYUNTAMIENTO DE EA',
  'BOLSA DE TRABAJO DE AUXILIAR ADMINISTRATIVO EN EL AYUNTAMIENTO DE EA Ofertante: AYUNTAMIENTO DE EA (Ea - Bizkaia) Nº Plazas: Bolsa de trabajo Plazo de inscripción cerrado (24/08/2016 - 12/09/2016)',
  `<div class="r01srItemMetaData"><a href="${rawBobBasesUrl}">BASES</a></div>`,
);

const variosDetailHtml=(offerer='Ayuntamiento de Ea')=>
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">¿Quién oferta?:</div><div class="r01gContentSeccionTexto">${offerer}</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Plaza:</div><div class="r01gContentSeccionTexto">Varios procesos</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Puesto:</div><div class="r01gContentSeccionTexto">Varios procesos</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Distribución de plazas:</div><div class="r01gContentSeccionTexto">Peon de servicios múltiples 1 plaza bases (PDF, 848 KB) Escala administrativo 2 plazas bases (PDF, 848 KB) Limpieza 2 plazas bases (PDF, 848 KB)</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Bases:</div><div class="r01gContentSeccionTexto"><a href="${variosBasesUrl}">.bases(PDF, 848 KB)</a></div></div>`+
  `<a href="#body_convocatoria">Convocatoria</a>`;

const bolsaDetailHtml=(offerer='AYUNTAMIENTO DE EA',bases=rawBobBasesUrl)=>
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">¿Quién oferta?:</div><div class="r01gContentSeccionTexto">${offerer}</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Plaza:</div><div class="r01gContentSeccionTexto">BOLSA DE TRABAJO DE AUXILIAR ADMINISTRATIVO EN EL AYUNTAMIENTO DE EA</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Puesto:</div><div class="r01gContentSeccionTexto">Auxiliar administrativo</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Nº Plazas:</div><div class="r01gContentSeccionTexto">Bolsa de trabajo</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Grupo:</div><div class="r01gContentSeccionTexto">C.2.</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Titulación:</div><div class="r01gContentSeccionTexto">Estar en posesión del graduado escolar, titulación equivalente o superior.</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Perfil lingüístico:</div><div class="r01gContentSeccionTexto">P.L.3 preceptivo (fecha de preceptividad vencida).</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Bases:</div><div class="r01gContentSeccionTexto"><a href="${bases}">BASES</a></div></div>`;

test('Ea discovery reads only Ea calls from the official IVAP search',()=>{
  assert.equal(new URL(EA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(EA_IVAP_SEARCH,/Ayuntamiento%20de%20Ea/);
  const listings=parseEaSearch(variosListing()+bolsaListing());
  assert.equal(listings.length,2);
  assert.equal(listings[0].deadline,'2024-01-04');
  assert.equal(listings[0].startDate,'2023-12-04');
  assert.equal(listings[0].places,null);
  assert.equal(listings[1].deadline,'2016-09-12');
  assert.equal(listings[1].startDate,'2016-08-24');
  assert.equal(listings[1].places,null);

  const other=card(variosUrl.replace('varios-procesos','otro'),'Otro','Ofertante: Ayuntamiento de Eibar (Eibar - Gipuzkoa) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)');
  assert.throws(()=>parseEaSearch(other));
});

test('Ea accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseEaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseEaSearch('<body>Menú de empleo</body>'));
});

test('Ea maps the multi-process IVAP record with its official bases document',()=>{
  const listing=parseEaSearch(variosListing())[0];
  const call=parseEaDetail(variosDetailHtml(),listing,now);
  assert.equal(call.sourceId,'ea');
  assert.equal(call.organization,'Ayuntamiento de Ea');
  assert.equal(call.location,'Ea');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'Varios procesos');
  assert.equal(call.deadline,'2024-01-04');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,null);
  assert.equal(call.documents.some(document=>document.url===variosBasesUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===variosUrl),false);
  assert.throws(()=>parseEaDetail(variosDetailHtml('Ayuntamiento de Eibar'),listing,now));
});

test('Ea maps the 2016 administrative pool and upgrades its BOB bases link from HTTP to HTTPS',()=>{
  const listing=parseEaSearch(bolsaListing())[0];
  const call=parseEaDetail(bolsaDetailHtml(),listing,now);
  assert.equal(call.sourceId,'ea');
  assert.equal(call.organization,'Ayuntamiento de Ea');
  assert.equal(call.title,'BOLSA DE TRABAJO DE AUXILIAR ADMINISTRATIVO EN EL AYUNTAMIENTO DE EA');
  assert.equal(call.deadline,'2016-09-12');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.group,'C.2.');
  assert.equal(call.places,null);
  assert.match(call.requirements.join(' '),/graduado escolar/i);
  assert.match(call.requirements.join(' '),/P\.L\.3/i);
  assert.equal(call.documents.some(document=>document.url===bobBasesUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===bolsaUrl),false);
  assert.throws(()=>parseEaDetail(bolsaDetailHtml('AYUNTAMIENTO DE EIBAR'),listing,now));
});

test('Ea marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseEaSearch(variosListing('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-02-03');
  assert.equal(listing.startDate,'2027-01-07');
  assert.equal(parseEaDetail(variosDetailHtml(),listing,now).status,'Próximamente');
  assert.equal(parseEaDetail(variosDetailHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseEaDetail(variosDetailHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Ea scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('ea'));
  assert.equal(sources.find(source=>source.id==='ea')?.url,EA_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[]}}>;
  const entry=entries.find(item=>item.id==='municipality-ea');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('ea'));
  assert.equal(entry?.officialEmploymentUrl,EA_IVAP_SEARCH);
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['ea']);
});
