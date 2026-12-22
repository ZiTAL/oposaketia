import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FRUIZ_IVAP_SEARCH,parseFruizSearch,parseFruizDetail,dedupeFruizCalls} from '../scripts/scrapers/fruiz';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-22T00:00:00Z';
const bolsaUrl='https://www.ivap.euskadi.eus/empleo_publico/bolsa-de-trabajo-de-peon-enterrador-operario-de-servicios-multiples/webivap00-a3lanesk/es/';
const juezUrl='https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-sustituto-en-fruiz/webivap00-a3lanesk/es/';
const secretarioUrl='https://www.ivap.euskadi.eus/empleo_publico/una-plaza-de-funcionarioa-interinoa-para-cubrir-la-vacante-de-secretario-interventor/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1514500000000/es_def/index.shtml';
const rawBolsaBases='http://www.bizkaia.net/lehendakaritza/Bao_bob/2015/20151229a249.pdf#page=132';
const bolsaBases='https://www.bizkaia.net/lehendakaritza/Bao_bob/2015/20151229a249.pdf';
const rawSecretarioBases='http://www.bizkaia.net/lehendakaritza/Bao_bob/2013/20131024a205.pdf#page=56';
const secretarioBases='https://www.bizkaia.net/lehendakaritza/Bao_bob/2013/20131024a205.pdf';
const juezBases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/fruiz_juez/es_def/adjuntos/Bake%20Epailea%20Fruiz.pdf';
const relativeJuezBases='/contenidos/empleo_publico/fruiz_juez/es_def/adjuntos/Bake Epailea Fruiz.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const bolsaCard=(state='cerrado')=>card(
  bolsaUrl,
  'Bolsa de trabajo de peón-enterrador-operario de servicios múltiples.',
  `Bolsa de trabajo de peón-enterrador-operario de servicios múltiples. Ofertante: AYUNTAMIENTO DE FRUIZ (Bizkaia) Nº Plazas: Bolsa de trabajo Tipo de contrato: Funcionaria/o interina/o ${state==='cerrado'?'Plazo de inscripción cerrado (30/12/2015 - 08/01/2016)':'Plazo sin comenzar (07/01/2027 - 03/02/2027)'} BASES`,
  `<div class="r01srItemMetaData"><a href="${rawBolsaBases}">BASES</a></div>`,
);

const juezCard=()=>card(
  juezUrl,
  'Juez de Paz titular y sustituto en Fruiz.',
  'Juez de Paz titular y sustituto en Fruiz. Ofertante: AYUNTAMIENTO DE FRUIZ (Bizkaia) Nº Plazas: 1 Tipo de contrato: Plazo de inscripción cerrado (12/11/2015 - 13/12/2015) BASES (PDF, 54 KB)',
  `<div class="r01srItemMetaData"><a href="${relativeJuezBases}">BASES (PDF, 54 KB)</a></div>`,
);

const secretarioCard=()=>card(
  secretarioUrl,
  'Una plaza de funcionario/a interino/a para cubrir la vacante de secretario-interventor.',
  'Una plaza de funcionario/a interino/a para cubrir la vacante de secretario-interventor. Ofertante: AYUNTAMIENTO DE FRUIZ (Bizkaia) Nº Plazas: 1 Tipo de contrato: Funcionaria/o interina/o Plazo de inscripción cerrado (26/10/2013 - 19/11/2013) BASES',
  `<div class="r01srItemMetaData"><a href="${rawSecretarioBases}">BASES</a></div>`,
);

const bolsaDetailHtml=(offerer='AYUNTAMIENTO DE FRUIZ',bases=rawBolsaBases)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">¿Quién oferta?:</span><span class="r01gContentSeccionTexto">${offerer}</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Plaza:</span><span class="r01gContentSeccionTexto">Bolsa de trabajo de peón-enterrador-operario de servicios múltiples.</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Puesto:</span><span class="r01gContentSeccionTexto">Peón-enterrador</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Nº Plazas:</span><span class="r01gContentSeccionTexto">Bolsa de trabajo</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Grupo:</span><span class="r01gContentSeccionTexto">E</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Titulación:</span><span class="r01gContentSeccionTexto">Estar en posesión de certificado de escolaridad o equivalente.</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Perfil lingüístico:</span><span class="r01gContentSeccionTexto">Euskera: Perfil lingüístico 2 de Euskara.</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Bases:</span><span class="r01gContentSeccionTexto"><a href="${bases}">BASES</a></span></div>`;

const juezDetailHtml=(offerer='AYUNTAMIENTO DE FRUIZ',bases=relativeJuezBases)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">¿Quién oferta?:</span><span class="r01gContentSeccionTexto">${offerer}</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Plaza:</span><span class="r01gContentSeccionTexto">Juez de Paz titular y sustituto en Fruiz.</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Puesto:</span><span class="r01gContentSeccionTexto">Juez de Paz.</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Nº Plazas:</span><span class="r01gContentSeccionTexto">1</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Otros requisitos:</span><span class="r01gContentSeccionTexto">Requisitos a cumplir: Tener la nacionalidad española. Ser mayor de 18 años.</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Presencial:</span><span class="r01gContentSeccionTexto">Se abre un plazo de un mes a contar desde el día siguiente a la publicación del anuncio en el BOB.</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Bases:</span><span class="r01gContentSeccionTexto"><a href="${bases}">BASES (PDF, 54 KB)</a></span></div>`;

const secretarioDetailHtml=(offerer='AYUNTAMIENTO DE FRUIZ',bases=rawSecretarioBases)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">¿Quién oferta?:</span><span class="r01gContentSeccionTexto">${offerer}</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Plaza:</span><span class="r01gContentSeccionTexto">Una plaza de funcionario/a interino/a para cubrir la vacante de secretario-interventor.</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Puesto:</span><span class="r01gContentSeccionTexto">Secretario-interventor.</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Nº Plazas:</span><span class="r01gContentSeccionTexto">1</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Grupo:</span><span class="r01gContentSeccionTexto">A1</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Titulación:</span><span class="r01gContentSeccionTexto">Estar en posesión de titulación académica como mínimo de Licenciado o Grado en Derecho, Licenciado en Económicas o en Ciencias Políticas y de la Administración.</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Perfil lingüístico:</span><span class="r01gContentSeccionTexto">La plaza convocada tiene asignado un perfil lingüístico de euskara de nivel 4, con carácter preceptivo.</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Bases:</span><span class="r01gContentSeccionTexto"><a href="${bases}">BASES</a></span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Temarios:</span><span class="r01gContentSeccionTexto"><a href="${bases}">ANEXO II</a></span></div>`+
  `<a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetailHtml=(heading='Bolsa de trabajo de peón-enterrador-operario de servicios múltiples.',offerer='AYUNTAMIENTO DE FRUIZ',bases=rawBolsaBases)=>
  `<div id="divContenido"><h3>${heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${offerer}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">Estar en posesión de certificado de escolaridad o equivalente. Perfil Lingüístico 2 de euskera.</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">08/01/2016</div></div>`+
  `<div class="bloqueAttach"><div class="cabecera">Enlaces de Interés:</div><div class="info"><a href="${bases}">Convocatoria</a></div></div></div>`;

test('Fruiz discovery reads only Fruiz calls from the official IVAP search',()=>{
  assert.equal(new URL(FRUIZ_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(FRUIZ_IVAP_SEARCH,/Ayuntamiento%20de%20Fruiz/);
  const listings=parseFruizSearch(bolsaCard()+juezCard()+secretarioCard());
  assert.equal(listings.length,3);
  assert.equal(listings[0].title,'Bolsa de trabajo de peón-enterrador-operario de servicios múltiples.');
  assert.equal(listings[0].deadline,'2016-01-08');
  assert.equal(listings[0].startDate,'2015-12-30');
  assert.equal(listings[0].places,null);
  assert.equal(listings[1].deadline,'2015-12-13');
  assert.equal(listings[1].startDate,'2015-11-12');
  assert.equal(listings[1].places,1);
  assert.equal(listings[1].documents[0].url,juezBases);
  assert.equal(listings[2].deadline,'2013-11-19');
  assert.equal(listings[2].startDate,'2013-10-26');
  assert.equal(listings[2].places,1);

  const basque=card(
    secretarioUrl,
    'Idazkari-kontuhartzailea',
    'Idazkari-kontuhartzailea Ofertante: Fruizko Udala (Fruiz - Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)',
  );
  assert.equal(parseFruizSearch(basque).length,1);

  const other=card(secretarioUrl,'Otro','Otro Ofertante: Ayuntamiento de Otro Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)');
  assert.throws(()=>parseFruizSearch(other));
});

test('Fruiz accepts the explicit empty active IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseFruizSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseFruizSearch('<body>Menú de empleo</body>'));
});

test('Fruiz maps the 2015 work-pool call and upgrades its approved HTTP BOB bases link',()=>{
  const listing=parseFruizSearch(bolsaCard())[0];
  const call=parseFruizDetail(bolsaDetailHtml(),listing,now);
  assert.equal(call.sourceId,'fruiz');
  assert.equal(call.organization,'Ayuntamiento de Fruiz');
  assert.equal(call.location,'Fruiz');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'Bolsa de trabajo de peón-enterrador-operario de servicios múltiples.');
  assert.equal(call.deadline,'2016-01-08');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,null);
  assert.equal(call.group,'E');
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.match(call.requirements.join(' '),/certificado de escolaridad/i);
  assert.match(call.requirements.join(' '),/Perfil lingüístico 2/i);
  assert.equal(call.documents.some(document=>document.url===bolsaBases&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===bolsaUrl||document.url.startsWith('http:')),false);
  assert.throws(()=>parseFruizDetail(bolsaDetailHtml('AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Fruiz maps the 2015 Juez de Paz call and resolves its IVAP-hosted bases PDF',()=>{
  const listing=parseFruizSearch(juezCard())[0];
  const call=parseFruizDetail(juezDetailHtml(),listing,now);
  assert.equal(call.organization,'Ayuntamiento de Fruiz');
  assert.equal(call.title,'Juez de Paz titular y sustituto en Fruiz.');
  assert.equal(call.deadline,'2015-12-13');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.match(call.requirements.join(' '),/nacionalidad española/i);
  assert.match(call.requirements.join(' '),/mayor de 18/i);
  assert.equal(call.documents.some(document=>document.url===juezBases&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===juezUrl),false);
  assert.throws(()=>parseFruizDetail(juezDetailHtml('AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Fruiz maps the 2013 interim secretary-interventor call with its BOB bases and qualification',()=>{
  const listing=parseFruizSearch(secretarioCard())[0];
  const call=parseFruizDetail(secretarioDetailHtml(),listing,now);
  assert.equal(call.organization,'Ayuntamiento de Fruiz');
  assert.equal(call.title,'Una plaza de funcionario/a interino/a para cubrir la vacante de secretario-interventor.');
  assert.equal(call.deadline,'2013-11-19');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.equal(call.group,'A1');
  assert.equal(call.acceptedQualifications.includes('derecho'),true);
  assert.match(call.requirements.join(' '),/perfil lingüístico de euskara de nivel 4/i);
  assert.equal(call.documents.some(document=>document.url===secretarioBases&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===secretarioUrl||document.url.startsWith('http:')),false);
  assert.throws(()=>parseFruizDetail(secretarioDetailHtml('AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Fruiz reads legacy generic headings and removes a duplicate in favour of the structured record',()=>{
  const legacyListing=parseFruizSearch(card(
    legacyUrl,
    'empleo_publico_1514500000000',
    'empleo_publico_1514500000000 Ofertante: Ayuntamiento de Fruiz (Fruiz - Comunidad Autónoma del País Vasco) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (30/12/2015 - 08/01/2016)',
  ))[0];
  const legacy=parseFruizDetail(legacyDetailHtml(),legacyListing,now);
  assert.equal(legacy.title,'Bolsa de trabajo de peón-enterrador-operario de servicios múltiples.');
  assert.equal(legacy.deadline,'2016-01-08');
  assert.equal(legacy.status,'Cerrada');
  assert.match(legacy.requirements.join(' '),/certificado de escolaridad/i);
  assert.equal(legacy.documents.some(document=>document.url===bolsaBases&&document.kind==='bases'),true);

  const structured=parseFruizDetail(bolsaDetailHtml(),parseFruizSearch(bolsaCard())[0],now);
  assert.deepEqual(dedupeFruizCalls([legacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeFruizCalls([structured,legacy]).map(call=>call.id),[structured.id]);
});

test('Fruiz marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseFruizSearch(bolsaCard('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-02-03');
  assert.equal(listing.startDate,'2027-01-07');
  assert.equal(parseFruizDetail(bolsaDetailHtml(),listing,now).status,'Próximamente');
  assert.equal(parseFruizDetail(bolsaDetailHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseFruizDetail(bolsaDetailHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Fruiz scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('fruiz'));
  assert.equal(sources.find(source=>source.id==='fruiz')?.url,FRUIZ_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-fruiz');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('fruiz'));
  assert.equal(entry?.officialEmploymentUrl,FRUIZ_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['fruiz']);
});
