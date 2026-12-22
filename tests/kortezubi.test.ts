import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {KORTEZUBI_IVAP_SEARCH,parseKortezubiSearch,parseKortezubiDetail,dedupeKortezubiCalls} from '../scripts/scrapers/kortezubi';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-22T00:00:00Z';
const genericUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1773211180895/es_def/index.shtml';
const structuredUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/kortezubi_op_serv/es_def/index.shtml';
const basesUrl='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/02/26/II-972_cas.pdf';

const card=(href:string,title:string,summary:string)=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div></li></ul>`;

const listingHtml=(state='cerrado',places='0')=>card(
  genericUrl,
  'empleo_publico_1773211180895',
  `Ofertante: Ayuntamiento de Kortezubi (Kortezubi - Comunidad Autónoma del País Vasco) Nº Plazas: ${places} Tipo de contrato: ${state==='cerrado'?'Plazo de inscripción cerrado (11/03/2026 - 08/04/2026)':'Plazo sin comenzar (07/01/2027 - 03/02/2027)'}`,
);

const detailHtml=(organization='Ayuntamiento de Kortezubi')=>
  `<h3>1 plaza de Operario de Servicios Múltiples en el ${organization}</h3>`+
  `<div class='bloqueInfo'><div class='cabecera'>Convoca: </div><div class='info'>${organization}</div></div>`+
  `<div class='bloqueInfo'><div class='cabecera'>Requisitos:</div><div class='info'><ul><li>Estar en posesión o haber abonado los derechos de obtención del título de certificado de escolaridad</li><li>Estar en posesión del carné de conducir tipo B</li><li>Estar en posesión del PL 1 o equivalente (de euskera)</li></ul></div></div>`+
  `<div class='bloqueInfo'><div class='cabecera'>Contenido:</div><div class='info'><p>Una plaza de Operario de Servicios Múltiples de la plantilla de personal laboral fijo, por el sistema de concurso-oposición, en turno libre</p></div></div>`+
  `<div class='bloqueInfo'><div class='cabecera'>Plazo:</div><div class='info'><p>08/04/2026</p></div></div>`+
  `<a class='enlaces' href='https://www.boe.es/boe/dias/2026/03/11/pdfs/BOE-A-2026-5676.pdf'>Epea/Plazo</a>`+
  `<a class='enlaces' href='${basesUrl}'>Bases</a>`;

test('Kortezubi discovery reads only Kortezubi calls from the official IVAP search',()=>{
  assert.equal(new URL(KORTEZUBI_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(KORTEZUBI_IVAP_SEARCH,/Ayuntamiento%20de%20Kortezubi/);
  const listings=parseKortezubiSearch(listingHtml());
  assert.equal(listings.length,1);
  assert.equal(listings[0].deadline,'2026-04-08');
  assert.equal(listings[0].startDate,'2026-03-11');
  assert.equal(listings[0].places,null);

  const other=card(genericUrl,'Otro','Ofertante: Ayuntamiento de Otro Nº Plazas: 1 Plazo de inscripción abierta (01/12/2026 - 31/12/2026)');
  assert.throws(()=>parseKortezubiSearch(other));
});

test('Kortezubi accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseKortezubiSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseKortezubiSearch('<body>Menú de empleo</body>'));
});

test('Kortezubi maps the legacy IVAP announcement to the municipality and links official bases',()=>{
  const listing=parseKortezubiSearch(listingHtml())[0];
  const call=parseKortezubiDetail(detailHtml(),listing,now);
  assert.equal(call.sourceId,'kortezubi');
  assert.equal(call.title,'1 plaza de Operario de Servicios Múltiples en el Ayuntamiento de Kortezubi');
  assert.equal(call.organization,'Ayuntamiento de Kortezubi');
  assert.equal(call.location,'Kortezubi');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.deadline,'2026-04-08');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.match(call.requirements.join(' '),/certificado de escolaridad/i);
  assert.match(call.requirements.join(' '),/PL 1/i);
  assert.equal(call.documents.some(document=>document.url===basesUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===listing.url),false);
  assert.throws(()=>parseKortezubiDetail(detailHtml('Ayuntamiento de Otro'),listing,now));
});

test('Kortezubi marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseKortezubiSearch(listingHtml('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-02-03');
  assert.equal(listing.startDate,'2027-01-07');
  assert.equal(parseKortezubiDetail(detailHtml(),listing,now).status,'Próximamente');
  assert.equal(parseKortezubiDetail(detailHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseKortezubiDetail(detailHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Kortezubi keeps the structured call when a generic IVAP announcement links the same official bases',()=>{
  const genericListing=parseKortezubiSearch(listingHtml())[0];
  const generic=parseKortezubiDetail(detailHtml(),genericListing,now);
  const structuredListing={...genericListing,url:structuredUrl,title:'Oficial de Servicios Múltiples',places:1,documents:[]};
  const structured=parseKortezubiDetail(detailHtml(),structuredListing,now);
  assert.deepEqual(dedupeKortezubiCalls([generic,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeKortezubiCalls([structured,generic]).map(call=>call.id),[structured.id]);
});

test('Kortezubi scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('kortezubi'));
  assert.equal(sources.find(source=>source.id==='kortezubi')?.url,KORTEZUBI_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];employmentPageReview?:{sourceIds?:string[]}}>;
  const entry=entries.find(item=>item.id==='municipality-kortezubi');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('kortezubi'));
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['kortezubi']);
});
