import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {OROZKO_IVAP_SEARCH,parseOrozkoSearch,parseOrozkoDetail,dedupeOrozkoCalls} from '../scripts/scrapers/orozko';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const call2026Url='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/orozko_adm_bob248/es_def/index.shtml';
const call2023Url='https://www.ivap.euskadi.eus/empleo_publico/administrativoa/orozko/webivap00-a3lanesk/es/';
const call2019Url='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/orozko_adminis/es_def/index.shtml';
const call2016Url='https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-suplente-en-orozko/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1600000000000/es_def/index.shtml';
const bob2022='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2022/12/30/II-6261_cas.pdf';
const bases2023='https://www.ivap.euskadi.eus/contenidos/empleo_publico/orozko_adm/es_def/adjuntos/Orozko_Adm.pdf';
const bases2019='https://www.ivap.euskadi.eus/contenidos/empleo_publico/orozko_adminis/es_def/Bases_Orozko_administrativo.pdf';
const rawBob2016='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2016/11/20161122a222.pdf#page=36';
const bob2016='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2016/11/20161122a222.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const card2026=()=>card(
  call2026Url,
  'Administrativo/a',
  'Administrativo/a Ofertante: Ayuntamiento de Orozko (Bizkaia) Nº Plazas: 2 Tipo de contrato: Plazo de inscripción cerrado (07/05/2026 - 04/06/2026) BASES',
  `<div class="r01srItemMetaData"><a href="${bob2022}">BASES</a></div>`,
);

const card2023=()=>card(
  call2023Url,
  'Administrativo/a',
  'Administrativo/a Ofertante: Ayuntamiento de Orozko (Bizkaia) Nº Plazas: 1 Tipo de contrato: Plazo de inscripción cerrado (15/12/2023 - 15/01/2024) BASES (PDF, 7 MB)',
  '<div class="r01srItemMetaData"><a href="/contenidos/empleo_publico/orozko_adm/es_def/adjuntos/Orozko_Adm.pdf">BASES (PDF, 7 MB)</a></div>',
);

const card2019=()=>card(
  call2019Url,
  'Administrativo/a',
  'Administrativo/a Ofertante: Ayuntamiento de Orozko (Bizkaia) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción cerrado (05/02/2019 - 04/03/2019) BASES (PDF, 512 KB)',
  '<div class="r01srItemMetaData"><a href="/contenidos/empleo_publico/orozko_adminis/es_def/Bases_Orozko_administrativo.pdf">BASES (PDF, 512 KB)</a></div>',
);

const card2016=()=>card(
  call2016Url,
  'Juez de Paz titular y suplente en Orozko',
  'Juez de Paz titular y suplente en Orozko Ofertante: AYUNTAMIENTO DE OROZKO (Bizkaia) Nº Plazas: 2 Tipo de contrato: Plazo de inscripción cerrado (23/11/2016 - 07/12/2016) BASES',
  `<div class="r01srItemMetaData"><a href="${rawBob2016}">BASES</a></div>`,
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detail2026Html=(offerer='Ayuntamiento de Orozko',bases=bob2022)=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Administrativo/a')+
  field('Puesto','Administrativo/a')+
  field('Nº Plazas','2')+
  field('Distribución de plazas','Administrativo/a , 2 plazas, perfil lingüístico 2.')+
  field('Grupo','C1')+
  field('Titulación','Bachiller - FP2')+
  field('Perfil lingüístico','Perfil lingüístico 2')+
  field('Presencial','En la oficina de registro y atención ciudadana del Ayuntamiento, sita en Zubiaur Plaza 3, 48410 Orozko, Bizkaia.')+
  field('Bases',`<a href="${bases}">BASES</a>`)+
  '<a href="#body_convocatoria">Convocatoria</a>'+
  '<a href="https://example.com/falsa-bases.pdf">Bases</a>';

const detail2023Html=()=>
  field('¿Quién oferta?','Ayuntamiento de Orozko')+
  field('Plaza','Administrativo/a')+
  field('Puesto','Administrativo/a')+
  field('Nº Plazas','1')+
  field('Grupo','C1')+
  field('Titulación','Bachiller - FP2')+
  field('Perfil lingüístico','Perfil lingüístico 2')+
  field('Presencial','En la oficina de registro y atención ciudadana del Ayuntamiento, sita en Zubiaur Plaza 3, 48410 Orozko, Bizkaia.')+
  field('Bases','<a href="/contenidos/empleo_publico/orozko_adm/es_def/adjuntos/Orozko_Adm.pdf">BASES (PDF, 7 MB)</a>');

const detail2019Html=()=>
  field('¿Quién oferta?','Ayuntamiento de Orozko')+
  field('Plaza','Administrativo/a')+
  field('Puesto','Administrativo/a.')+
  field('Nº Plazas','1')+
  field('Clase','Funcionaria/o')+
  field('Tipo de contrato','Funcionaria/o')+
  field('Grupo','C1')+
  field('Titulación','Estar en posesión o haber abonado los derechos para obtener titulación académica, de Bachiller, Formación Profesional de 2.º grado o equivalente.')+
  field('Perfil lingüístico','Perfil Lingüístico 2')+
  field('Otros requisitos','Tener la nacionalidad de alguno de los Estados Miembros de la Unión Europea.')+
  field('Presencial','Las instancias se presentarán debidamente cumplimentadas en el Registro General del Ayuntamiento de Orozko, dentro de un plazo máximo de veinte (20) días hábiles contados a partir del día siguiente al de la publicación del anuncio de la convocatoria en el Boletín Oficial del Estado.')+
  field('Bases','<a href="/contenidos/empleo_publico/orozko_adminis/es_def/Bases_Orozko_administrativo.pdf">BASES (PDF, 512 KB)</a>');

const detail2016Html=()=>
  field('¿Quién oferta?','AYUNTAMIENTO DE OROZKO')+
  field('Plaza','Juez de Paz titular y suplente en Orozko')+
  field('Puesto','Juez de Paz: Titular y suplente')+
  field('Nº Plazas','2')+
  field('Presencial','Los interesados tendrán de plazo 10 días hábiles desde el día siguiente a la publicación del anuncio de la convocatoria en el «Boletín Oficial de Bizkaia» para la presentación de instancias ante el Registro General de la Corporación en horario de atención al público.')+
  field('Bases',`<a href="${rawBob2016}">BASES</a>`)+
  '<a href="https://example.com/falsa-bases.pdf">Bases</a>';

const legacyDetailHtml=()=>
  '<div id="divContenido"><h3>2 plazas de Juez de Paz titular y suplente en Orozko.</h3>'+
  '<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">AYUNTAMIENTO DE OROZKO</div></div>'+
  '<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">Ser español y mayor de edad.</div></div>'+
  '<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">07/12/2016</div></div>'+
  '<div class="bloqueAttach"><div class="info"><a href="'+rawBob2016+'">BASES</a></div></div></div>';

test('Orozko discovery reads only Orozko calls from the official IVAP search',()=>{
  assert.equal(new URL(OROZKO_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(OROZKO_IVAP_SEARCH,/Ayuntamiento%20de%20Orozko/);
  const listings=parseOrozkoSearch(card2026()+card2023()+card2019()+card2016());
  assert.equal(listings.length,4);
  assert.deepEqual(listings.map(listing=>[listing.title,listing.places,listing.startDate,listing.deadline]),[
    ['Administrativo/a',2,'2026-05-07','2026-06-04'],
    ['Administrativo/a',1,'2023-12-15','2024-01-15'],
    ['Administrativo/a',1,'2019-02-05','2019-03-04'],
    ['Juez de Paz titular y suplente en Orozko',2,'2016-11-23','2016-12-07'],
  ]);
  const basque=card(
    call2016Url,
    'Bake Epaile titularra eta ordezkoa Orozkon',
    'Bake Epaile titularra eta ordezkoa Orozkon Ofertante: Orozkoko Udala (Bizkaia) Nº Plazas: 2 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)',
  );
  assert.equal(parseOrozkoSearch(basque).length,1);
  const other=card(
    call2016Url,
    'Juez de Paz titular y suplente en Orozko',
    'Juez de Paz titular y suplente en Orozko Ofertante: Ayuntamiento de Orozkoondo (Bizkaia) Nº Plazas: 2 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)',
  );
  assert.throws(()=>parseOrozkoSearch(other));
});

test('Orozko accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseOrozkoSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseOrozkoSearch('<body>Menú de empleo</body>'));
});

test('Orozko maps the 2026 administrative call and keeps its official BOB bases link',()=>{
  const listing=parseOrozkoSearch(card2026())[0];
  const call=parseOrozkoDetail(detail2026Html(),listing,now);
  assert.equal(call.sourceId,'orozko');
  assert.equal(call.organization,'Ayuntamiento de Orozko');
  assert.equal(call.location,'Orozko');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'Administrativo/a');
  assert.equal(call.places,2);
  assert.equal(call.deadline,'2026-06-04');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.group,'C1');
  assert.deepEqual(call.acceptedQualifications,['bachiller','fp-superior']);
  assert.match(call.educationText,/Bachiller/);
  assert.match(call.requirements.join(' '),/oficina de registro/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[[bob2022,'bases']]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')),false);
  assert.throws(()=>parseOrozkoDetail(detail2026Html('AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Orozko maps the 2023 and 2019 administrative calls and keeps distinct processes separate',()=>{
  const call2023=parseOrozkoDetail(detail2023Html(),parseOrozkoSearch(card2023())[0],now);
  assert.equal(call2023.places,1);
  assert.equal(call2023.deadline,'2024-01-15');
  assert.equal(call2023.status,'Cerrada');
  assert.deepEqual(call2023.documents.map(doc=>doc.url),[bases2023]);

  const call2019=parseOrozkoDetail(detail2019Html(),parseOrozkoSearch(card2019())[0],now);
  assert.equal(call2019.places,1);
  assert.equal(call2019.deadline,'2019-03-04');
  assert.equal(call2019.status,'Cerrada');
  assert.deepEqual(call2019.acceptedQualifications,['bachiller']);
  assert.match(call2019.educationText,/Formación Profesional de 2/);
  assert.match(call2019.requirements.join(' '),/veinte \(20\) días hábiles/i);
  assert.equal(call2019.requirements.some(text=>/nacionalidad/i.test(text)),true);
  assert.deepEqual(call2019.documents.map(doc=>doc.url),[bases2019]);

  const call2026=parseOrozkoDetail(detail2026Html(),parseOrozkoSearch(card2026())[0],now);
  const call2016=parseOrozkoDetail(detail2016Html(),parseOrozkoSearch(card2016())[0],now);
  assert.deepEqual(dedupeOrozkoCalls([call2026,call2023,call2019,call2016]).map(call=>call.id),[
    call2026.id,call2023.id,call2019.id,call2016.id,
  ]);
});

test('Orozko maps the 2016 Juez de Paz call, upgrades its HTTP BOB link and skips nonofficial PDFs',()=>{
  const listing=parseOrozkoSearch(card2016())[0];
  const call=parseOrozkoDetail(detail2016Html(),listing,now);
  assert.equal(call.organization,'Ayuntamiento de Orozko');
  assert.equal(call.title,'Juez de Paz titular y suplente en Orozko');
  assert.equal(call.places,2);
  assert.equal(call.deadline,'2016-12-07');
  assert.equal(call.status,'Cerrada');
  assert.match(call.requirements.join(' '),/10 días hábiles/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[[bob2016,'bases']]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')),false);
});

test('Orozko reads legacy generic records and dedupes a matching structured record',()=>{
  const legacyListing=parseOrozkoSearch(card(
    legacyUrl,
    'empleo_publico_1600000000000',
    'empleo_publico_1600000000000 Ofertante: Ayuntamiento de Orozko (Bizkaia) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (23/11/2016 - 07/12/2016)',
  ))[0];
  const legacy=parseOrozkoDetail(legacyDetailHtml(),legacyListing,now);
  assert.equal(legacy.title,'2 plazas de Juez de Paz titular y suplente en Orozko.');
  assert.equal(legacy.deadline,'2016-12-07');
  assert.equal(legacy.status,'Cerrada');
  assert.equal(legacy.places,2);
  assert.match(legacy.educationText,/Ser español/);
  const structured=parseOrozkoDetail(detail2016Html(),parseOrozkoSearch(card2016())[0],now);
  assert.deepEqual(dedupeOrozkoCalls([legacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeOrozkoCalls([structured,legacy]).map(call=>call.id),[structured.id]);
});

test('Orozko marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseOrozkoSearch(card(
    call2026Url,
    'Administrativo/a',
    'Administrativo/a Ofertante: Ayuntamiento de Orozko (Bizkaia) Nº Plazas: 2 Plazo sin comenzar (04/01/2027 - 31/01/2027) BASES',
    `<div class="r01srItemMetaData"><a href="${bob2022}">BASES</a></div>`,
  ))[0];
  assert.equal(listing.deadline,'2027-01-31');
  assert.equal(listing.startDate,'2027-01-04');
  assert.equal(parseOrozkoDetail(detail2026Html(),listing,now).status,'Próximamente');
  assert.equal(parseOrozkoDetail(detail2026Html(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseOrozkoDetail(detail2026Html(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Orozko scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('orozko'));
  assert.equal(sources.find(source=>source.id==='orozko')?.url,OROZKO_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-orozko');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('orozko'));
  assert.equal(entry?.officialEmploymentUrl,OROZKO_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['orozko']);
});
