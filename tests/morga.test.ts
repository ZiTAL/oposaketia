import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MORGA_IVAP_SEARCH,parseMorgaSearch,parseMorgaDetail,dedupeMorgaCalls} from '../scripts/scrapers/morga';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const juez2017Url='https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-sustituto-en-morga/webivap00-a3lanesk/es/';
const sec2017Url='https://www.ivap.euskadi.eus/empleo_publico/secretario-interventor-del-ayuntamiento-de-morga/webivap00-a3lanesk/es/';
const sust2013Url='https://www.ivap.euskadi.eus/empleo_publico/sustitucion-juez-de-paz-titular-y-sustituto/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1500000000000/es_def/index.shtml';
const rawJuez2017Bases='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2017/10/09/II-4540_cas.pdf?hash=555da5cc9c41f051ab45f1f705fae4c0';
const juez2017Bases='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2017/10/09/II-4540_cas.pdf?hash=555da5cc9c41f051ab45f1f705fae4c0';
const rawSec2017Bases='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2017/06/21/II-2778_cas.pdf?redirigido=1';
const sec2017Bases='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2017/06/21/II-2778_cas.pdf?redirigido=1';
const rawSust2013Bases='http://www.bizkaia.net/lehendakaritza/Bao_bob/2013/06/20130610a110.pdf#page=47';
const sust2013Bases='https://www.bizkaia.net/lehendakaritza/Bao_bob/2013/06/20130610a110.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const juez2017Card=(state='cerrado')=>card(
  juez2017Url,
  'Juez de Paz titular y sustituto en Morga.',
  `Juez de Paz titular y sustituto en Morga. Ofertante: AYUNTAMIENTO DE MORGA (Bizkaia) Nº Plazas: 2 Tipo de contrato: ${state==='cerrado'?'Plazo de inscripción cerrado (10/10/2017 - 31/10/2017)':'Plazo sin comenzar (04/01/2027 - 31/01/2027)'} BASES`,
  `<div class="r01srItemMetaData"><a href="${rawJuez2017Bases}">BASES</a></div>`,
);

const sec2017Card=()=>card(
  sec2017Url,
  'Secretario-Interventor del Ayuntamiento de Morga.',
  'Secretario-Interventor del Ayuntamiento de Morga. Ofertante: AYUNTAMIENTO DE MORGA (Morgaondo | Diseminado - Bizkaia) Nº Plazas: 1 Tipo de contrato: Plazo de inscripción cerrado (22/06/2017 - 19/07/2017) BASES',
  `<div class="r01srItemMetaData"><a href="${rawSec2017Bases}">BASES</a></div>`,
);

const sust2013Card=()=>card(
  sust2013Url,
  'Sustitución Juez de Paz titular y sustituto.',
  'Sustitución Juez de Paz titular y sustituto. Ofertante: AYUNTAMIENTO DE MORGA (Bizkaia) Nº Plazas: 2 Tipo de contrato: Plazo de inscripción cerrado (10/06/2013 - 26/06/2013) BASES',
  `<div class="r01srItemMetaData"><a href="${rawSust2013Bases}">BASES</a></div>`,
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const juez2017DetailHtml=(offerer='AYUNTAMIENTO DE MORGA',bases=rawJuez2017Bases)=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Juez de Paz titular y sustituto en Morga.')+
  field('Puesto','Juez de Paz.')+
  field('Nº Plazas','2')+
  field('Otros requisitos','No pertenecer a partidos políticos o sindicatos o tener empleo al servicio de los mismos ( artículo 23 del Reglamento 3/1995, de 7 de junio).')+
  field('Presencial','Instancia dirigida al Ayuntamiento de Morga, que se presentará en el registro del Ayuntamiento dentro del plazo de 15 días hábiles, a partir del siguiente al de la publicación en el “Boletín Oficial de Bizkaia”.')+
  field('Bases',`<a href="${bases}">BASES</a>`);

const sec2017DetailHtml=(offerer='AYUNTAMIENTO DE MORGA',bases=rawSec2017Bases)=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Secretario-Interventor del Ayuntamiento de Morga.')+
  field('Puesto','Secretario-Interventor.')+
  field('Nº Plazas','1')+
  field('Grupo','A1')+
  field('Titulación','Estar en posesión de titulación académica como mínimo de Licenciado en Derecho, Licenciado en Económicas o en Ciencias Políticas y de la Administración.')+
  field('Perfil lingüístico','La plaza convocada tiene asignado un perfil lingüístico de euskara de nivel 4 con carácter preceptivo. Sin embargo, si ninguna de las personas aspirantes que superen el proceso selectivo acredita este perfil, se podrá proponer para su nombramiento aquella persona aspirante que obtenga mejor puntuación en la fase de concurso-oposición y acredite el perfil lingüístico de nivel 3 o equivalente.')+
  field('Presencial','Las instancias se presentarán en el plazo de 20 días hábiles a contar a partir del día siguiente al anuncio de la convocatoria en el «Boletín Oficial de Bizkaia».')+
  field('Bases',`<a href="${bases}">BASES</a>`);

const sust2013DetailHtml=(offerer='AYUNTAMIENTO DE MORGA',bases=rawSust2013Bases)=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Sustitución Juez de Paz titular y sustituto.')+
  field('Puesto','Juez de Paz.')+
  field('Nº Plazas','2')+
  field('Otros requisitos','Ser Español. Mayor de edad y no estar incurso en ninguna de las causas de incapacidad que establece el artículo 303 de la Ley Orgánica del Poder Judicial.')+
  field('Presencial','Ante este Ayuntamiento dentro del plazo de quince días hábiles a partir de la publicación del presente anuncio en el «Boletín Oficial de Bizkaia».')+
  field('Bases',`<a href="${bases}">BASES</a>`);

const legacyDetailHtml=()=>
  '<div id="divContenido"><h3>Juez de Paz titular y sustituto en Morga.</h3>'+
  '<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">AYUNTAMIENTO DE MORGA</div></div>'+
  '<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">Ser español y mayor de edad.</div></div>'+
  '<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">31/10/2017</div></div>'+
  `<div class="bloqueAttach"><div class="info"><a href="${rawJuez2017Bases}">BASES</a></div></div></div>`;

test('Morga discovery reads only Morga calls from the official IVAP search',()=>{
  assert.equal(new URL(MORGA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(MORGA_IVAP_SEARCH,/Ayuntamiento%20de%20Morga/);
  const listings=parseMorgaSearch(juez2017Card()+sec2017Card()+sust2013Card());
  assert.equal(listings.length,3);
  assert.deepEqual(listings.map(listing=>[listing.title,listing.places,listing.startDate,listing.deadline]),[
    ['Juez de Paz titular y sustituto en Morga.',2,'2017-10-10','2017-10-31'],
    ['Secretario-Interventor del Ayuntamiento de Morga.',1,'2017-06-22','2017-07-19'],
    ['Sustitución Juez de Paz titular y sustituto.',2,'2013-06-10','2013-06-26'],
  ]);

  const basque=card(
    juez2017Url,
    'Juez de Paz titular y sustituto en Morga.',
    'Juez de Paz titular y sustituto en Morga. Ofertante: Morgako Udala (Bizkaia) Nº Plazas: 2 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES',
  );
  assert.equal(parseMorgaSearch(basque).length,1);

  const other=card(
    juez2017Url,
    'Juez de Paz titular y sustituto en Morga.',
    'Juez de Paz titular y sustituto en Morga. Ofertante: Ayuntamiento de Morgaondo (Bizkaia) Nº Plazas: 2 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES',
  );
  assert.throws(()=>parseMorgaSearch(other));
});

test('Morga accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseMorgaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseMorgaSearch('<body>Menú de empleo</body>'));
});

test('Morga maps the 2017 Juez de Paz call and upgrades its HTTP BOB bases link',()=>{
  const listing=parseMorgaSearch(juez2017Card())[0];
  const call=parseMorgaDetail(juez2017DetailHtml(),listing,now);
  assert.equal(call.sourceId,'morga');
  assert.equal(call.organization,'Ayuntamiento de Morga');
  assert.equal(call.location,'Morga');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'Juez de Paz titular y sustituto en Morga.');
  assert.equal(call.deadline,'2017-10-31');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,2);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.match(call.requirements.join(' '),/No pertenecer a partidos políticos o sindicatos/i);
  assert.deepEqual(call.documents.map(document=>[document.url,document.kind]),[[juez2017Bases,'bases']]);
  assert.equal(call.documents.some(document=>document.url===juez2017Url||document.url.startsWith('http:')),false);
  assert.throws(()=>parseMorgaDetail(juez2017DetailHtml('AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Morga maps the 2017 Secretario-Interventor call and preserves its A1 requirements',()=>{
  const listing=parseMorgaSearch(sec2017Card())[0];
  const call=parseMorgaDetail(sec2017DetailHtml(),listing,now);
  assert.equal(call.organization,'Ayuntamiento de Morga');
  assert.equal(call.title,'Secretario-Interventor del Ayuntamiento de Morga.');
  assert.equal(call.category,'Servicios');
  assert.equal(call.group,'A1');
  assert.equal(call.deadline,'2017-07-19');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.match(call.educationText,/Licenciado en Derecho/);
  assert.deepEqual(call.acceptedQualifications,['derecho','ciencias-politicas']);
  assert.match(call.requirements.join(' '),/nivel 4/i);
  assert.match(call.requirements.join(' '),/nivel 3 o equivalente/i);
  assert.deepEqual(call.documents.map(document=>[document.url,document.kind]),[[sec2017Bases,'bases']]);
  assert.equal(call.documents.some(document=>document.url===sec2017Url||document.url.startsWith('http:')),false);
  assert.throws(()=>parseMorgaDetail(sec2017DetailHtml('AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Morga maps the 2013 substitute Juez de Paz call and strips the BOB page fragment',()=>{
  const listing=parseMorgaSearch(sust2013Card())[0];
  const call=parseMorgaDetail(sust2013DetailHtml(),listing,now);
  assert.equal(call.organization,'Ayuntamiento de Morga');
  assert.equal(call.title,'Sustitución Juez de Paz titular y sustituto.');
  assert.equal(call.deadline,'2013-06-26');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,2);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.match(call.requirements.join(' '),/Ser Español/i);
  assert.deepEqual(call.documents.map(document=>[document.url,document.kind]),[[sust2013Bases,'bases']]);
  assert.equal(call.documents.some(document=>document.url===sust2013Url||document.url.startsWith('http:')||document.url.includes('#')),false);
  assert.throws(()=>parseMorgaDetail(sust2013DetailHtml('AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Morga reads legacy generic records and dedupes a matching structured record',()=>{
  const legacyListing=parseMorgaSearch(card(
    legacyUrl,
    'empleo_publico_1500000000000',
    'empleo_publico_1500000000000 Ofertante: Ayuntamiento de Morga (Bizkaia) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (10/10/2017 - 31/10/2017)',
  ))[0];
  const legacy=parseMorgaDetail(legacyDetailHtml(),legacyListing,now);
  assert.equal(legacy.title,'Juez de Paz titular y sustituto en Morga.');
  assert.equal(legacy.deadline,'2017-10-31');
  assert.equal(legacy.status,'Cerrada');
  assert.match(legacy.educationText,/Ser español/);
  const structured=parseMorgaDetail(juez2017DetailHtml(),parseMorgaSearch(juez2017Card())[0],now);
  assert.deepEqual(dedupeMorgaCalls([legacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeMorgaCalls([structured,legacy]).map(call=>call.id),[structured.id]);

  const sec=parseMorgaDetail(sec2017DetailHtml(),parseMorgaSearch(sec2017Card())[0],now);
  const sust=parseMorgaDetail(sust2013DetailHtml(),parseMorgaSearch(sust2013Card())[0],now);
  assert.deepEqual(dedupeMorgaCalls([structured,sec,sust]).map(call=>call.id),[structured.id,sec.id,sust.id]);
});

test('Morga marks a future IVAP window as upcoming and an open one as open',()=>{
  const future=parseMorgaSearch(juez2017Card('sin comenzar'))[0];
  assert.equal(future.deadline,'2027-01-31');
  assert.equal(future.startDate,'2027-01-04');
  assert.equal(parseMorgaDetail(juez2017DetailHtml(),future,now).status,'Próximamente');
  assert.equal(parseMorgaDetail(juez2017DetailHtml(),future,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseMorgaDetail(juez2017DetailHtml(),future,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Morga scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('morga'));
  assert.equal(sources.find(source=>source.id==='morga')?.url,MORGA_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-morga');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('morga'));
  assert.equal(entry?.officialEmploymentUrl,MORGA_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['morga']);
});
