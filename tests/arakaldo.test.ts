import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ARAKALDO_IVAP_SEARCH,parseArakaldoSearch,parseArakaldoDetail} from '../scripts/scrapers/arakaldo';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-22T00:00:00Z';
const adminUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/_arakaldo_administrativa/es_def/index.shtml';
const alguacilUrl='https://www.ivap.euskadi.eus/empleo_publico/alguacil/webivap00-a3lanesk/es/';
const juezUrl='https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-suplente-en-arakaldo/webivap00-a3lanesk/es/';
const basesUrl='https://www.ivap.euskadi.eus/contenidos/empleo_publico/arakaldo_alguacil/es_def/adjuntos/ARAKALDOBASES20220105-bob-anuncio-01.pdf';
const bobBasesUrl='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2016/12/20161220a240.pdf';
const rawBobBasesUrl='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2016/12/20161220a240.pdf#page=84';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const adminListing=(state='cerrado')=>card(
  adminUrl,
  'Administrativa',
  `Administrativa Ofertante: AYUNTAMIENTO DE ARAKALDO (Arakaldo - Bizkaia) Nº Plazas: 1 Tipo de contrato: Funcionaria/o ${state==='cerrado'?'Plazo de inscripción cerrado (21/04/2023 - 22/05/2023)':'Plazo sin comenzar (07/01/2027 - 03/02/2027)'} BASES`,
  `<div class="r01srItemMetaData"><a href="${basesUrl}">BASES</a></div>`,
);

const alguacilListing=()=>card(
  alguacilUrl,
  'Alguacil',
  'Alguacil Ofertante: AYUNTAMIENTO DE ARAKALDO (Arakaldo - Bizkaia) Nº Plazas: 1 Tipo de contrato: Plazo de inscripción cerrado (21/04/2023 - 22/05/2023) BASES',
  `<div class="r01srItemMetaData"><a href="${basesUrl}">BASES</a></div>`,
);

const juezListing=()=>card(
  juezUrl,
  'Juez de Paz titular y suplente en Arakaldo',
  'Juez de Paz titular y suplente en Arakaldo Ofertante: AYUNTAMIENTO DE ARAKALDO (Arakaldo - Bizkaia) Nº Plazas: 2 Plazo de inscripción cerrado (21/12/2016 - 11/01/2017) BASES',
  `<div class="r01srItemMetaData"><a href="${rawBobBasesUrl}">BASES</a></div>`,
);

const detailHtml=(title='Administrativa',offerer='AYUNTAMIENTO DE ARAKALDO',bases=rawBobBasesUrl,plazas='1')=>
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">¿Quién oferta?:</div><div class="r01gContentSeccionTexto">${offerer}</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Plaza:</div><div class="r01gContentSeccionTexto">${title}</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Nº Plazas:</div><div class="r01gContentSeccionTexto">${plazas}</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Grupo:</div><div class="r01gContentSeccionTexto">C1</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Titulación:</div><div class="r01gContentSeccionTexto">Título de bachiller, técnico o equivalente.</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Perfil lingüístico:</div><div class="r01gContentSeccionTexto">PL2 Preceptivo.</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Bases:</div><div class="r01gContentSeccionTexto"><a href="${bases}">BASES</a></div></div>`+
  `<a href="#body_convocatoria">Convocatoria</a>`;

test('Arakaldo discovery reads only Arakaldo calls from the official IVAP search',()=>{
  assert.equal(new URL(ARAKALDO_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(decodeURIComponent(ARAKALDO_IVAP_SEARCH),/Ayuntamiento de Arakaldo/);
  const listings=parseArakaldoSearch(adminListing()+alguacilListing()+juezListing());
  assert.equal(listings.length,3);
  assert.equal(listings[0].deadline,'2023-05-22');
  assert.equal(listings[0].startDate,'2023-04-21');
  assert.equal(listings[0].places,1);
  assert.equal(listings[2].deadline,'2017-01-11');
  assert.equal(listings[2].startDate,'2016-12-21');
  assert.equal(listings[2].places,2);

  const other=card(adminUrl.replace('_arakaldo_administrativa','other'),'Otro','Ofertante: Ayuntamiento de Otro Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)');
  assert.throws(()=>parseArakaldoSearch(other));
});

test('Arakaldo accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseArakaldoSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseArakaldoSearch('<body>Menú de empleo</body>'));
});

test('Arakaldo maps IVAP records, keeps historical calls closed and preserves both posts sharing the same bases',()=>{
  const [adminListingParsed,alguacilListingParsed]=parseArakaldoSearch(adminListing()+alguacilListing());
  const admin=parseArakaldoDetail(detailHtml('Administrativa',undefined,basesUrl,'1'),adminListingParsed,now);
  const alguacil=parseArakaldoDetail(detailHtml('Alguacil',undefined,basesUrl,'1'),alguacilListingParsed,now);
  assert.equal(admin.sourceId,'arakaldo');
  assert.equal(admin.organization,'Ayuntamiento de Arakaldo');
  assert.equal(admin.location,'Arakaldo');
  assert.equal(admin.province,'Bizkaia');
  assert.equal(admin.deadline,'2023-05-22');
  assert.equal(admin.status,'Cerrada');
  assert.equal(admin.places,1);
  assert.deepEqual(admin.acceptedQualifications,['bachiller']);
  assert.match(admin.requirements.join(' '),/PL2 Preceptivo/i);
  assert.equal(admin.documents.some(document=>document.url===basesUrl&&document.kind==='bases'),true);
  assert.equal(admin.documents.some(document=>document.url===adminUrl),false);
  assert.equal(alguacil.title,'Alguacil');
  assert.notEqual(admin.id,alguacil.id);
  assert.equal(alguacil.documents.some(document=>document.url===basesUrl),true);
  assert.throws(()=>parseArakaldoDetail(detailHtml('Administrativa','AYUNTAMIENTO DE OTRO',basesUrl),adminListingParsed,now));
});

test('Arakaldo upgrades the historical BOB bases link from HTTP to HTTPS',()=>{
  const listing=parseArakaldoSearch(juezListing())[0];
  const call=parseArakaldoDetail(detailHtml('Juez de Paz titular y suplente en Arakaldo',undefined,rawBobBasesUrl,'2'),listing,now);
  assert.equal(call.places,2);
  assert.equal(call.deadline,'2017-01-11');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.documents.some(document=>document.url===bobBasesUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===juezUrl),false);
});

test('Arakaldo marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseArakaldoSearch(adminListing('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-02-03');
  assert.equal(listing.startDate,'2027-01-07');
  assert.equal(parseArakaldoDetail(detailHtml('Administrativa',undefined,basesUrl),listing,now).status,'Próximamente');
  assert.equal(parseArakaldoDetail(detailHtml('Administrativa',undefined,basesUrl),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseArakaldoDetail(detailHtml('Administrativa',undefined,basesUrl),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Arakaldo scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('arakaldo'));
  assert.equal(sources.find(source=>source.id==='arakaldo')?.url,ARAKALDO_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];employmentPageReview?:{sourceIds?:string[]}}>;
  const entry=entries.find(item=>item.id==='municipality-arakaldo');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('arakaldo'));
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['arakaldo']);
});
