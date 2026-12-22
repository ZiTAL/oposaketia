import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GAMIZ_FIKA_IVAP_SEARCH,parseGamizFikaSearch,parseGamizFikaDetail,dedupeGamizFikaCalls} from '../scripts/scrapers/gamiz-fika';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-22T00:00:00Z';
const adminUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/gamiz_adm_laguntz/es_def/index.shtml';
const serviciosUrl='https://www.ivap.euskadi.eus/empleo_publico/empleadoa-de-servicios-multiples/webivap00-a3lanesk/es/';
const limpiadorUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/gamiz_garbiketa/es_def/index.shtml';
const juezUrl='https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-suplente-en-gamiz-fika/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1650000000000/es_def/index.shtml';
const basesAdmin='https://www.ivap.euskadi.eus/contenidos/empleo_publico/gamiz_adm_laguntz/es_def/adjuntos/Bases_Gamiz.pdf';
const basesServ='https://www.ivap.euskadi.eus/contenidos/empleo_publico/gamiz_zerbitz_langile/es_def/adjuntos/Bases_Gamiz.pdf';
const basesLimp='https://www.ivap.euskadi.eus/contenidos/empleo_publico/gamiz_garbiketa/es_def/adjuntos/Bases_Gamiz.pdf';
const rawJuezBases='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2017/07/11/II-3248_cas.pdf#page=1';
const juezBases='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2017/07/11/II-3248_cas.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const adminCard=()=>card(
  adminUrl,
  'Auxiliar administrativo/a',
  'Auxiliar administrativo/a Ofertante: Ayuntamiento de Gamiz-Fika (Bizkaia) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Pendiente de convocatoria BASES (PDF, 1 MB)',
  `<div class="r01srItemMetaData"><a href="${basesAdmin}">BASES (PDF, 1 MB)</a></div>`,
);

const serviciosCard=(state='cerrado')=>card(
  serviciosUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: Ayuntamiento de Gamiz-Fika (Bizkaia) Nº Plazas: 2 Tipo de contrato: Laboral fijo ${state==='cerrado'?'Plazo de inscripción cerrado (17/05/2023 - 13/06/2023)':state==='abierto'?'Plazo de inscripción abierto (17/05/2023 - 13/06/2023)':'Plazo sin comenzar (07/01/2027 - 03/02/2027)'} BASES (PDF, 1 MB)`,
  `<div class="r01srItemMetaData"><a href="${basesServ}">BASES (PDF, 1 MB)</a></div>`,
);

const limpiadorCard=()=>card(
  limpiadorUrl,
  'Limpiador/a',
  'Limpiador/a Ofertante: Ayuntamiento de Gamiz-Fika (Bizkaia) Nº Plazas: 1 Tipo de contrato: Laboral fijo Plazo de inscripción cerrado (17/05/2023 - 13/06/2023) BASES (PDF, 1 MB)',
  `<div class="r01srItemMetaData"><a href="${basesLimp}">BASES (PDF, 1 MB)</a></div>`,
);

const juezCard=()=>card(
  juezUrl,
  'Juez de Paz titular y suplente en Gamiz-fika',
  'Juez de Paz titular y suplente en Gamiz-fika Ofertante: AYUNTAMIENTO DE GAMIZ-FIKA (Bizkaia) Nº Plazas: 2 Tipo de contrato: Plazo de inscripción cerrado (12/07/2017 - 03/08/2017) BASES',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailHtml=(options:{title:string;offerer?:string;plazas?:string;grupo?:string;titulacion?:string;linguistico?:string;otros?:string;basesHref?:string;basesTitle?:string})=>
  field('¿Quién oferta?',options.offerer??'Ayuntamiento de Gamiz-Fika')+
  field('Plaza',options.title)+
  field('Nº Plazas',options.plazas??'1')+
  (options.grupo?field('Grupo',options.grupo):'')+
  (options.titulacion?field('Titulación',options.titulacion):'')+
  (options.linguistico?field('Perfil lingüístico',options.linguistico):'')+
  (options.otros?field('Otros requisitos',options.otros):'')+
  (options.basesHref?field('Bases',`<a href="${options.basesHref}">${options.basesTitle??'BASES (PDF, 1 MB)'}</a>`):'')+
  '<a href="#body_convocatoria">Convocatoria</a>';

const adminDetail=()=>detailHtml({
  title:'Auxiliar administrativo/a',
  grupo:'C2',
  titulacion:'Título de bachiller o Técnico, o equivalente.',
  linguistico:'Perfil lingüístico 3 Fecha de preceptividad 18/05/2000',
  otros:'Tener la nacionalidad española o de un Estado miembro de la Unión Europea.',
  basesHref:basesAdmin,
});

const serviciosDetail=(bases=basesServ)=>detailHtml({
  title:'Empleado/a de servicios múltiples',
  plazas:'2',
  grupo:'C2/AP',
  titulacion:'Titulación de certificado de escolaridad o equivalente',
  linguistico:'Perfil lingüístico 1 Fecha de preceptividad sin fecha de preceptividad',
  otros:'Tener cumplidos dieciséis años y no exceder de la edad máxima de jubilación forzosa.',
  basesHref:bases,
});

const limpiadorDetail=()=>detailHtml({
  title:'Limpiador/a',
  grupo:'agrupaciones profesionales',
  titulacion:'Graduado escolar o equivalente',
  linguistico:'Perfil lingüístico 1 Fecha de preceptividad sin fecha de preceptividad',
  otros:'No hallarse incurso/a en causa legal de incapacidad o incompatibilidad.',
  basesHref:basesLimp,
});

const juezDetail=()=>detailHtml({
  title:'Juez de Paz titular y suplente en Gamiz-fika',
  offerer:'AYUNTAMIENTO DE GAMIZ-FIKA',
  plazas:'2',
  linguistico:'— Conocimientos de euskera: PL 2 o equivalente.',
  basesHref:rawJuezBases,
  basesTitle:'BASES',
});

const legacyDetailHtml=()=>
  `<div id="divContenido"><h3>2 plazas de empleado/a de servicios múltiples</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">Ayuntamiento de Gamiz-Fika</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">Certificado de escolaridad o equivalente. Perfil Lingüístico 1 de euskera.</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">13/06/2023</div></div>`+
  `<div class="bloqueAttach"><div class="cabecera">Enlaces de Interés:</div><div class="info"><a href="${basesServ}">Bases</a></div></div></div>`;

test('Gamiz-Fika discovery reads only Gamiz-Fika calls from the official IVAP search',()=>{
  assert.equal(new URL(GAMIZ_FIKA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(decodeURIComponent(GAMIZ_FIKA_IVAP_SEARCH),/Ayuntamiento de Gamiz-Fika/);
  const listings=parseGamizFikaSearch(adminCard()+serviciosCard()+limpiadorCard()+juezCard());
  assert.equal(listings.length,4);
  assert.deepEqual(listings.map(listing=>[listing.title,listing.places,listing.startDate,listing.deadline]),[
    ['Auxiliar administrativo/a',1,null,null],
    ['Empleado/a de servicios múltiples',2,'2023-05-17','2023-06-13'],
    ['Limpiador/a',1,'2023-05-17','2023-06-13'],
    ['Juez de Paz titular y suplente en Gamiz-fika',2,'2017-07-12','2017-08-03'],
  ]);
  assert.equal(listings[0].documents[0].url,basesAdmin);
  assert.equal(listings[1].documents[0].url,basesServ);
  assert.equal(listings[2].documents[0].url,basesLimp);

  const basque=card(limpiadorUrl,'Limpiador/a','Limpiador/a Ofertante: Gamiz-Fikako Udala (Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES');
  assert.equal(parseGamizFikaSearch(basque).length,1);

  const other=card(limpiadorUrl,'Limpiador/a','Limpiador/a Ofertante: Ayuntamiento de Otro (Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES');
  assert.throws(()=>parseGamizFikaSearch(other));
});

test('Gamiz-Fika accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseGamizFikaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseGamizFikaSearch('<body>Menú de empleo</body>'));
});

test('Gamiz-Fika maps the pending Auxiliar administrativo/a record without inventing a deadline',()=>{
  const listing=parseGamizFikaSearch(adminCard())[0];
  const call=parseGamizFikaDetail(adminDetail(),listing,now);
  assert.equal(call.sourceId,'gamiz-fika');
  assert.equal(call.organization,'Ayuntamiento de Gamiz-Fika');
  assert.equal(call.location,'Gamiz-Fika');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'Auxiliar administrativo/a');
  assert.equal(call.category,'Administración');
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Pendiente de confirmar');
  assert.equal(call.places,1);
  assert.equal(call.group,'C2');
  assert.deepEqual(call.acceptedQualifications,['bachiller']);
  assert.match(call.requirements.join(' '),/Perfil lingüístico 3/i);
  assert.match(call.requirements.join(' '),/18\/05\/2000/);
  assert.match(call.requirements.join(' '),/nacionalidad española/i);
  assert.equal(call.documents.some(document=>document.url===basesAdmin&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===adminUrl),false);
  assert.throws(()=>parseGamizFikaDetail(adminDetail().replace('Ayuntamiento de Gamiz-Fika','Ayuntamiento de Otro'),listing,now));
});

test('Gamiz-Fika maps the 2023 multiple-services post and keeps its shared bases document',()=>{
  const listing=parseGamizFikaSearch(serviciosCard())[0];
  const call=parseGamizFikaDetail(serviciosDetail(),listing,now);
  assert.equal(call.organization,'Ayuntamiento de Gamiz-Fika');
  assert.equal(call.title,'Empleado/a de servicios múltiples');
  assert.equal(call.deadline,'2023-06-13');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,2);
  assert.equal(call.group,'C2/AP');
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.match(call.requirements.join(' '),/certificado de escolaridad/i);
  assert.match(call.requirements.join(' '),/Perfil lingüístico 1/i);
  assert.equal(call.documents.some(document=>document.url===basesServ&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===serviciosUrl),false);
});

test('Gamiz-Fika maps the 2023 cleaner post with its shared bases and ESO equivalence',()=>{
  const listing=parseGamizFikaSearch(limpiadorCard())[0];
  const call=parseGamizFikaDetail(limpiadorDetail(),listing,now);
  assert.equal(call.organization,'Ayuntamiento de Gamiz-Fika');
  assert.equal(call.title,'Limpiador/a');
  assert.equal(call.deadline,'2023-06-13');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.equal(call.group,'agrupaciones profesionales');
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.match(call.requirements.join(' '),/Graduado escolar/i);
  assert.match(call.requirements.join(' '),/Perfil lingüístico 1/i);
  assert.equal(call.documents.some(document=>document.url===basesLimp&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===limpiadorUrl),false);
});

test('Gamiz-Fika maps the 2017 Juez de Paz call and upgrades its HTTP BOB bases link',()=>{
  const listing=parseGamizFikaSearch(juezCard())[0];
  const call=parseGamizFikaDetail(juezDetail(),listing,now);
  assert.equal(call.organization,'Ayuntamiento de Gamiz-Fika');
  assert.equal(call.title,'Juez de Paz titular y suplente en Gamiz-fika');
  assert.equal(call.deadline,'2017-08-03');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,2);
  assert.match(call.requirements.join(' '),/PL 2 o equivalente/i);
  assert.equal(call.documents.some(document=>document.url===juezBases&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url.startsWith('http:')),false);
  assert.equal(call.documents.some(document=>document.url===juezUrl),false);
  assert.throws(()=>parseGamizFikaDetail(juezDetail().replace('AYUNTAMIENTO DE GAMIZ-FIKA','AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Gamiz-Fika reads a legacy generic record and dedupes it against the structured record without merging distinct posts',()=>{
  const legacyListing=parseGamizFikaSearch(card(
    legacyUrl,
    '2 plazas de empleado/a de servicios múltiples',
    '2 plazas de empleado/a de servicios múltiples Ofertante: Ayuntamiento de Gamiz-Fika (Bizkaia) Nº Plazas: 0 Tipo de contrato: Laboral fijo Plazo de inscripción cerrado (17/05/2023 - 13/06/2023) BASES',
  ))[0];
  const legacy=parseGamizFikaDetail(legacyDetailHtml(),legacyListing,now);
  assert.equal(legacy.title,'2 plazas de empleado/a de servicios múltiples');
  assert.equal(legacy.deadline,'2023-06-13');
  assert.equal(legacy.status,'Cerrada');
  assert.equal(legacy.places,2);
  assert.match(legacy.requirements.join(' '),/Certificado de escolaridad/i);
  assert.equal(legacy.documents.some(document=>document.url===basesServ&&document.kind==='bases'),true);

  const structured=parseGamizFikaDetail(serviciosDetail(),parseGamizFikaSearch(serviciosCard())[0],now);
  assert.deepEqual(dedupeGamizFikaCalls([legacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeGamizFikaCalls([structured,legacy]).map(call=>call.id),[structured.id]);

  const admin=parseGamizFikaDetail(adminDetail(),parseGamizFikaSearch(adminCard())[0],now);
  const shared=parseGamizFikaDetail(serviciosDetail(basesAdmin),parseGamizFikaSearch(serviciosCard())[0],now);
  assert.equal(dedupeGamizFikaCalls([admin,shared]).length,2);
});

test('Gamiz-Fika marks a future IVAP window as upcoming and an open one as open',()=>{
  const future=parseGamizFikaSearch(serviciosCard('sin comenzar'))[0];
  assert.equal(future.deadline,'2027-02-03');
  assert.equal(future.startDate,'2027-01-07');
  assert.equal(parseGamizFikaDetail(serviciosDetail(),future,now).status,'Próximamente');
  assert.equal(parseGamizFikaDetail(serviciosDetail(),future,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseGamizFikaDetail(serviciosDetail(),future,'2027-02-04T00:00:00Z').status,'Cerrada');

  const open=parseGamizFikaSearch(serviciosCard('abierto'))[0];
  assert.equal(parseGamizFikaDetail(serviciosDetail(),open,'2023-05-20T00:00:00Z').status,'Abierta');
});

test('Gamiz-Fika scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('gamiz-fika'));
  assert.equal(sources.find(source=>source.id==='gamiz-fika')?.url,GAMIZ_FIKA_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-gamiz-fika');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('gamiz-fika'));
  assert.equal(entry?.officialEmploymentUrl,GAMIZ_FIKA_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['gamiz-fika']);
});
