import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BEDIA_IVAP_SEARCH,parseBediaSearch,parseBediaDetail,dedupeBediaCalls,scrapeBedia} from '../scripts/scrapers/bedia';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const admin2023Url='https://www.ivap.euskadi.eus/empleo_publico/administrativa/bedia/webivap00-a3lanesk/es/';
const legacy2024Url='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1714640725188/es_def/index.shtml';
const admin2021Url='https://www.ivap.euskadi.eus/empleo_publico/bedia_administrativoa/webivap00-a3lanesk/es/';
const legacy2021aUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1629153358062/es_def/index.shtml';
const legacy2021bUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1628242151036/es_def/index.shtml';
const maintenance2016Url='https://www.ivap.euskadi.eus/empleo_publico/bolsa-de-trabajo-de-servicio-de-mantenimiento-y-obras-en-bedia/webivap00-a3lanesk/es/';
const judge2015Url='https://www.ivap.euskadi.eus/empleo_publico/solicitudes-para-ocupar-la-plaza-de-juez-de-paz-titular-en-bedia/webivap00-a3lanesk/es/';
const bases2022='https://www.ivap.euskadi.eus/contenidos/empleo_publico/bedia_adm/es_def/adjuntos/Bases_Bedia_Adm.pdf';
const temario2021='https://www.ivap.euskadi.eus/contenidos/empleo_publico/bedia_adm/es_def/adjuntos/Temario_Bedia_Adm.pdf';
const bases2023General='https://www.ivap.euskadi.eus/contenidos/empleo_publico/beida_lehiaketa/es_def/adjuntos/Bedia.pdf';
const bases2023Specific='https://www.ivap.euskadi.eus/contenidos/empleo_publico/beida_lehiaketa/es_def/adjuntos/Bedia_Adm.pdf';
const bob2021='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2021/08/05/II-3005_cas.pdf';
const bob2024='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2024/04/24/II-1946_cas.pdf?hash=37bd0b01ee6ba5932a566cef717b04c5';
const bob2016='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2016/04/20160401a061.pdf';
const bob2015='https://www.bizkaia.net/lehendakaritza/Bao_bob/2015/09/20150928a186.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdm2023=()=>card(
  admin2023Url,
  'Administrativa',
  'Administrativa Ofertante: Ayuntamiento de Bedia (Bizkaia) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (12/12/2023 - 10/01/2024) BASES (PDF, 1 MB) BASES ESPECIFICAS (PDF, 236 KB)',
  `<div class="r01srItemMetaData"><a href="/contenidos/empleo_publico/beida_lehiaketa/es_def/adjuntos/Bedia.pdf">BASES (PDF, 1 MB)</a><a href="/contenidos/empleo_publico/beida_lehiaketa/es_def/adjuntos/Bedia_Adm.pdf">BASES ESPECIFICAS (PDF, 236 KB)</a></div>`,
);

const cardLegacy2024=()=>card(
  legacy2024Url,
  'Bolsa de empleo: peón / peona: Ayuntamiento de Bedia',
  'Bolsa de empleo: peón / peona: Ayuntamiento de Bedia Ofertante: Ayuntamiento de Bedia (Bedia - Comunidad Autónoma del País Vasco) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (02/05/2024 - 14/05/2024)',
);

const cardAdm2021=(window='17/08/2021 - 05/09/2021')=>card(
  admin2021Url,
  'Administrativo/a',
  `Administrativo/a Ofertante: Ayuntamiento de Bedia (Bizkaia) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción cerrado (${window}) BASES (PDF, 508 KB)`,
  `<div class="r01srItemMetaData"><a href="/contenidos/empleo_publico/bedia_adm/es_def/adjuntos/Bases_Bedia_Adm.pdf">BASES (PDF, 508 KB)</a></div>`,
);

const cardLegacy2021a=()=>card(
  legacy2021aUrl,
  'empleo_publico_1629153358062',
  'empleo_publico_1629153358062 Ofertante: Ayuntamiento de Bedia (Bedia - Comunidad Autónoma del País Vasco) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (17/08/2021 - 05/09/2021)',
);

const cardLegacy2021b=()=>card(
  legacy2021bUrl,
  'Administrativo/a en el Ayuntamiento de Bedia',
  'Administrativo/a en el Ayuntamiento de Bedia Ofertante: Ayuntamiento de Bedia (Bedia - Comunidad Autónoma del País Vasco) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (06/08/2021 - 25/08/2021)',
);

const cardMaintenance2016=()=>card(
  maintenance2016Url,
  'Bolsa de trabajo de servicio de mantenimiento y obras en Bedia',
  'Bolsa de trabajo de servicio de mantenimiento y obras en Bedia Ofertante: AYUNTAMIENTO DE BEDIA (Bizkaia) Nº Plazas: Bolsa de trabajo Tipo de contrato: Laboral temporal Plazo de inscripción cerrado (02/04/2016 - 21/04/2016) BASES',
  `<div class="r01srItemMetaData"><a href="http://www.bizkaia.eus/lehendakaritza/Bao_bob/2016/04/20160401a061.pdf#page=85">BASES</a></div>`,
);

const cardJudge2015=()=>card(
  judge2015Url,
  'Solicitudes para ocupar la plaza de Juez de Paz, titular en Bedia.',
  'Solicitudes para ocupar la plaza de Juez de Paz, titular en Bedia. Ofertante: AYUNTAMIENTO DE BEDIA (Bizkaia) Nº Plazas: 2 Tipo de contrato: Plazo de inscripción cerrado (29/09/2015 - 18/10/2015) BASES',
  `<div class="r01srItemMetaData"><a href="http://www.bizkaia.net/lehendakaritza/Bao_bob/2015/09/20150928a186.pdf#page=36">BASES</a></div>`,
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const legacyField=(label:string,value:string)=>
  `<div class="bloqueInfo"><div class="cabecera">${label}:</div><div class="info">${value}</div></div>`;

const detailAdm2023=(offerer='Ayuntamiento de Bedia')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Administrativa')+
  field('Titulación','Bachiller Superior, Formación Profesional de Segundo Grado o equivalente')+
  field('Perfil lingüístico','P.L 2 Sin fecha de preceptividad')+
  field('Presencial','En la oficina de registro y atención ciudadana del Ayuntamiento, sita en Agirre Lehendakaria enparantza 1 de Bedia.')+
  field('Bases',`<a href="${bases2023General}">BASES (PDF, 1 MB)</a> <a href="${bases2023Specific}">BASES ESPECIFICAS (PDF, 236 KB)</a>`)+
  '<a href="#body_convocatoria">Convocatoria</a><a href="https://example.com/falsa-bases.pdf">Bases</a>';

const detailAdm2021=()=>
  field('¿Quién oferta?','Ayuntamiento de Bedia')+
  field('Plaza','Administrativo/a')+
  field('Puesto','Administrativo/a')+
  field('Nº Plazas','1')+
  field('Clase','Funcionaria/o')+
  field('Grupo','C')+
  field('Titulación','Estar en posesión o en condiciones de obtener el título de Bachiller, Formación profesional de segundo grado o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico 2.')+
  field('Otros requisitos','Tener la nacionalidad española.')+
  field('Presencial','Se presentarán en el Registro de entrada del Ayuntamiento de Bedia.')+
  field('Bases',`<a href="${bases2022}">BASES (PDF, 508 KB)</a>`)+
  field('Temarios',`<a href="${temario2021}">TEMARIO (PDF, 33 KB)</a>`)+
  '<a href="https://example.com/falsa-bases.pdf">Bases</a>';

const detailMaintenance2016=()=>
  field('¿Quién oferta?','AYUNTAMIENTO DE BEDIA')+
  field('Plaza','Bolsa de trabajo de servicio de mantenimiento y obras en Bedia')+
  field('Puesto','Servicio de mantenimiento y obras - Bolsa de trabajo')+
  field('Nº Plazas','Bolsa de trabajo')+
  field('Clase','Laboral temporal')+
  field('Titulación','Poseer la titulación exigida (Graduado Escolar, certificado de escolaridad o equivalente).')+
  field('Otros requisitos','Estar en posesión del carnet de conducir clase B.')+
  field('Presencial','Las solicitudes se presentarán en el Registro de Entrada de este Ayuntamiento.')+
  field('Bases','<a href="http://www.bizkaia.eus/lehendakaritza/Bao_bob/2016/04/20160401a061.pdf#page=85">BASES</a>')+
  '<a href="#body_convocatoria">Convocatoria</a>';

const detailJudge2015=()=>
  field('¿Quién oferta?','AYUNTAMIENTO DE BEDIA')+
  field('Plaza','Solicitudes para ocupar la plaza de Juez de Paz, titular en Bedia.')+
  field('Puesto','Juez de Paz.')+
  field('Nº Plazas','2')+
  field('Presencial','Se abre un período de 20 días naturales desde la publicación en el Boletín Oficial de Bizkaia.')+
  field('Bases','<a href="http://www.bizkaia.net/lehendakaritza/Bao_bob/2015/09/20150928a186.pdf#page=36">BASES</a>');

const detailLegacy=(options:{heading?:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;linkTitle?:string;link?:string})=>
  `<div id="divContenido"><h3>${options.heading??'Bolsa de empleo: peón / peona: Ayuntamiento de Bedia'}</h3>`+
  legacyField('Convoca',options.offerer??'Ayuntamiento de Bedia')+
  legacyField('Requisitos',options.requisitos??'Graduado Escolar, certificado de escolaridad o equivalente.')+
  legacyField('Contenido',options.contenido??'El personal seleccionado suscribirá contrato laboral temporal con el Ayuntamiento de Bedia.')+
  legacyField('Plazo',options.plazo??'14/05/2024')+
  `<div class="bloqueAttach"><a href="${options.link??bob2024}">${options.linkTitle??'Bases'}</a> <a href="https://example.com/falsa-bases.pdf">Bases</a></div></div>`;

test('Bedia discovery reads only Bedia calls from the official IVAP search',()=>{
  assert.equal(new URL(BEDIA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(BEDIA_IVAP_SEARCH,/Ayuntamiento%20de%20Bedia/);
  const listings=parseBediaSearch(cardAdm2023());
  assert.equal(listings.length,1);
  assert.deepEqual(listings.map(listing=>[listing.title,listing.places,listing.startDate,listing.deadline]),[
    ['Administrativa',null,'2023-12-12','2024-01-10'],
  ]);
  const legacy=parseBediaSearch(cardLegacy2024())[0];
  assert.deepEqual([legacy.title,legacy.startDate,legacy.deadline],['Bolsa de empleo: peón / peona: Ayuntamiento de Bedia','2024-05-02','2024-05-14']);

  const basque=card(
    legacy2024Url,
    'Enplegu bolsa: peoia / peoia',
    'Enplegu bolsa: peoia / peoia Ofertante: Bediako Udala (Bedia - Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES',
  );
  assert.equal(parseBediaSearch(basque).length,1);

  const other=card(
    legacy2024Url,
    '1 plaza de peón',
    '1 plaza de peón Ofertante: Ayuntamiento de Bediako (Bedia - Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES',
  );
  assert.throws(()=>parseBediaSearch(other));
});

test('Bedia accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseBediaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseBediaSearch('<body>Menú de empleo</body>'));
});

test('Bedia maps the 2023 Administrativa call with its two official bases and Presencial requirements',()=>{
  const listing=parseBediaSearch(cardAdm2023())[0];
  const call=parseBediaDetail(detailAdm2023(),listing,now);
  assert.equal(call.sourceId,'bedia');
  assert.equal(call.organization,'Ayuntamiento de Bedia');
  assert.equal(call.location,'Bedia');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'Administrativa');
  assert.equal(call.places,null);
  assert.equal(call.deadline,'2024-01-10');
  assert.equal(call.status,'Cerrada');
  assert.match(call.educationText,/Bachiller Superior/i);
  assert.match(call.requirements.join(' '),/oficina de registro/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[[bases2023General,'bases'],[bases2023Specific,'bases']]);
  assert.equal(call.documents.some(doc=>doc.url===admin2023Url||doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')),false);
  assert.throws(()=>parseBediaDetail(detailAdm2023('Ayuntamiento de Otro'),listing,now));
});

test('Bedia reads the 2024 legacy peon-pool record and its BOB bases',()=>{
  const listing=parseBediaSearch(cardLegacy2024())[0];
  const call=parseBediaDetail(detailLegacy({}),listing,now);
  assert.equal(call.organization,'Ayuntamiento de Bedia');
  assert.equal(call.title,'Bolsa de empleo: peón / peona: Ayuntamiento de Bedia');
  assert.equal(call.places,null);
  assert.equal(call.deadline,'2024-05-14');
  assert.equal(call.status,'Cerrada');
  assert.match(call.educationText,/Graduado Escolar/i);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.match(call.requirements.join(' '),/contrato laboral temporal/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[[bob2024,'bases']]);
  assert.equal(call.documents.some(doc=>doc.url.includes('example.com')),false);
  assert.equal(call.sourceUrl,legacy2024Url);
});

test('Bedia upgrades old HTTP BOB links, strips fragments and reads legacy headings',()=>{
  const maintenance=parseBediaDetail(detailMaintenance2016(),parseBediaSearch(cardMaintenance2016())[0],now);
  assert.equal(maintenance.places,null);
  assert.equal(maintenance.deadline,'2016-04-21');
  assert.deepEqual(maintenance.acceptedQualifications,['eso']);
  assert.match(maintenance.requirements.join(' '),/carnet de conducir clase B/i);
  assert.deepEqual(maintenance.documents.map(doc=>[doc.url,doc.kind]),[[bob2016,'bases']]);
  assert.equal(maintenance.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')),false);

  const judge=parseBediaDetail(detailJudge2015(),parseBediaSearch(cardJudge2015())[0],now);
  assert.equal(judge.places,2);
  assert.equal(judge.deadline,'2015-10-18');
  assert.equal(judge.status,'Cerrada');
  assert.deepEqual(judge.documents.map(doc=>[doc.url,doc.kind]),[[bob2015,'bases']]);
  assert.equal(judge.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')),false);

  const legacyBase=parseBediaDetail(detailLegacy({
    heading:'Una plaza de administrativo/a en el Ayuntamiento de Bedia',
    requisitos:'- Título: Bachiller superior, Formación Profesional de segundo grado o equivalente. - Perfil Lingüístico: 2. - IT txartela.',
    contenido:'Es objeto de las presentes bases la provisión en propiedad de una plaza de administrativo/a en el Ayuntamiento de Bedia mediante concurso-oposición.',
    plazo:'05/09/2021',
    linkTitle:'Convocatoria',
    link:bob2021,
  }),parseBediaSearch(cardLegacy2021a())[0],now);
  assert.equal(legacyBase.title,'Una plaza de administrativo/a en el Ayuntamiento de Bedia');
  assert.equal(legacyBase.places,1);
  assert.equal(legacyBase.deadline,'2021-09-05');
  assert.match(legacyBase.educationText,/Bachiller/i);
  assert.deepEqual(legacyBase.documents.map(doc=>[doc.url,doc.kind]),[[bob2021,'bases']]);
  assert.equal(legacyBase.documents.some(doc=>doc.url.includes('example.com')),false);
  assert.throws(()=>parseBediaDetail(detailLegacy({offerer:'Ayuntamiento de Otro'}),parseBediaSearch(cardLegacy2024())[0],now));
});

test('Bedia dedupes its three 2021 Administrativo records into the structured call without merging distinct processes',()=>{
  const structured=parseBediaDetail(detailAdm2021(),parseBediaSearch(cardAdm2021())[0],now);
  const legacyA=parseBediaDetail(detailLegacy({
    heading:'Una plaza de administrativo/a en el Ayuntamiento de Bedia',
    requisitos:'- Título: Bachiller superior, Formación Profesional de segundo grado o equivalente. - Perfil Lingüístico: 2. - IT txartela.',
    contenido:'Es objeto de las presentes bases la provisión en propiedad de una plaza de administrativo/a en el Ayuntamiento de Bedia mediante concurso-oposición.',
    plazo:'05/09/2021',
    linkTitle:'Convocatoria',
    link:bob2021,
  }),parseBediaSearch(cardLegacy2021a())[0],now);
  const legacyB=parseBediaDetail(detailLegacy({
    heading:'Administrativo/a en el Ayuntamiento de Bedia',
    requisitos:'- Título de Bachiller, Formación profesional de segundo grado o equivalente. - Perfil Lingüístico 2.',
    contenido:'Es objeto de las presentes bases la provisión en propiedad de la plaza de administrativo/a en el Ayuntamiento de Bedia.',
    plazo:'25/08/2021',
    linkTitle:'Bases',
    link:bob2021,
  }),parseBediaSearch(cardLegacy2021b())[0],now);
  assert.equal(structured.places,1);
  assert.equal(structured.deadline,'2021-09-05');
  assert.deepEqual(structured.documents.map(doc=>[doc.url,doc.kind]),[[bases2022,'bases'],[temario2021,'temario']]);
  assert.equal(legacyA.places,1);
  assert.equal(legacyB.places,null);
  assert.equal(legacyB.deadline,'2021-08-25');
  assert.deepEqual(dedupeBediaCalls([legacyA,legacyB,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeBediaCalls([structured,legacyA,legacyB]).map(call=>call.id),[structured.id]);

  const adm2023=parseBediaDetail(detailAdm2023(),parseBediaSearch(cardAdm2023())[0],now);
  const legacy2024=parseBediaDetail(detailLegacy({}),parseBediaSearch(cardLegacy2024())[0],now);
  assert.equal(dedupeBediaCalls([structured,adm2023,legacy2024]).length,3);
});

test('Bedia marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseBediaSearch(cardAdm2021('04/01/2027 - 31/01/2027'))[0];
  assert.equal(listing.deadline,'2027-01-31');
  assert.equal(listing.startDate,'2027-01-04');
  assert.equal(parseBediaDetail(detailAdm2021(),listing,now).status,'Próximamente');
  assert.equal(parseBediaDetail(detailAdm2021(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseBediaDetail(detailAdm2021(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Bedia scraper accepts IVAP explicit empty results without detail requests',async()=>{
  const pages=new Map<string,string>([
    [BEDIA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeBedia(client,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);
});

test('Bedia scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('bedia'));
  assert.equal(sources.find(source=>source.id==='bedia')?.url,BEDIA_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-bedia');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('bedia'));
  assert.equal(entry?.officialEmploymentUrl,BEDIA_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['bedia']);
});
