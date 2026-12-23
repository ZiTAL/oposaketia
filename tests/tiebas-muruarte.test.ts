import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  TIEBAS_MURUARTE_IVAP_SEARCH,
  TIEBAS_MURUARTE_IVAP_AYUNTAMIENTO_SEARCH,
  TIEBAS_MURUARTE_IVAP_SEARCHES,
  parseTiebasMuruarteSearch,
  parseTiebasMuruarteDetail,
  dedupeTiebasMuruarteCalls,
  scrapeTiebasMuruarte,
} from '../scripts/scrapers/tiebas-muruarte';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/oficial-administrativo-tiebas-muruarte/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/tiebas_muruarte_oficial/es_def/adjuntos/Bases_Tiebas.pdf';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2017/219/Anuncio-7/#page=2';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/tiebas_muruarte_oficial/es_def/adjuntos/Temario_Tiebas.pdf';
const municipalBasesHttp='http://www.tiebas-muruarte.es/wp-content/uploads/2027/01/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE TIEBAS-MURUARTE DE RETA')=>card(
  callUrl,
  'Oficial Administrativo/a',
  `Oficial Administrativo/a Ofertante: ${offerer} (Tiebas - Navarra) Nº Plazas: 1 Tipo de contrato: Laboral temporal Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Peón/a de Servicios Múltiples en el Ayuntamiento de Tiebas-Muruarte de Reta',
  '1 plaza de Peón/a de Servicios Múltiples en el Ayuntamiento de Tiebas-Muruarte de Reta Ofertante: Ayuntamiento de Tiebas-Muruarte de Reta (Navarra) Nº Plazas: 0 Tipo de contrato: Laboral temporal Plazo de inscripción cerrado (02/05/2023 - 29/05/2023)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE TIEBAS-MURUARTE DE RETA')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Oficial Administrativo/a')+
  field('Puesto','Oficial Administrativo/a')+
  field('Nº Plazas','1')+
  field('Clase','Laboral temporal')+
  field('Tipo de contrato','Laboral temporal')+
  field('Grupo','C')+
  field('Titulación','Hallarse en posesión, como mínimo, del título de Bachillerato, Formación Profesional de 2.º Grado o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico: no preceptivo.')+
  field('Otros requisitos','Tener carnet de conducir A-1 o B-1')+
  field('Presencial','Las instancias se presentarán en el Registro municipal durante 15 días naturales desde la publicación en el BON.')+
  field('Plazo','31/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="${basesHttp}">BASES</a><a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Tiebas-Muruarte de Reta'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Certificado de Escolaridad o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'29/05/2023'}</div></div>`+
  (options.links??`<a href="${basesHttp}">BASES</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Tiebas-Muruarte IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(TIEBAS_MURUARTE_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(TIEBAS_MURUARTE_IVAP_SEARCH,/rrhhSponsor\.EQ\.TIEBAS-MURUARTE%20DE%20RETA/);
  assert.match(TIEBAS_MURUARTE_IVAP_AYUNTAMIENTO_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20TIEBAS-MURUARTE%20DE%20RETA/);
  assert.equal(TIEBAS_MURUARTE_IVAP_SEARCHES.length,2);
  assert.ok(recurringSourceIds.includes('tiebas-muruarte'));
  const source=sources.find(item=>item.id==='tiebas-muruarte');
  assert.equal(source?.url,TIEBAS_MURUARTE_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{
      outcome?:string;sourceIds?:string[];
      ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;
      ivapAyuntamientoActiveSearchSha256?:string;ivapAyuntamientoAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;
      ivapAyuntamientoActiveRecordCount?:number;ivapAyuntamientoAllTimeFirstPageRecordCount?:number;
      ivapRobotsSha256?:string;officialHistoricalCallUrl?:string;officialHistoricalCallSha256?:string;
      officialHistoricalNoticeUrl?:string;officialHistoricalJudgeCallUrl?:string;
      officialHistoricalJudgeCallSha256?:string;officialHistoricalJudgeNoticeUrl?:string;
      electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-228');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('tiebas-muruarte'));
  assert.equal(entry?.officialEmploymentUrl,TIEBAS_MURUARTE_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['tiebas-muruarte']);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'b01c39d439fbf2f784b14ca0af4b32d803d8a4655187aa6a5ffd3ae35d2c1144');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'baad6b80099b7be93c00fb7f39a29a2fb6451a28e7c1767eb236bec8b5c07ecc');
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,1);
  assert.equal(entry?.employmentPageReview?.ivapAyuntamientoActiveSearchSha256,'e75037e459367f825cda252b95dbd8fd559ba94afce676a041716a55bf645e5a');
  assert.equal(entry?.employmentPageReview?.ivapAyuntamientoAllTimeSearchSha256,'ae18b023193e1ff64f51577d30cdd79ca55dffcb585a17da75ad4afadc65ba40');
  assert.equal(entry?.employmentPageReview?.ivapAyuntamientoActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAyuntamientoAllTimeFirstPageRecordCount,1);
  assert.equal(entry?.employmentPageReview?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(entry?.employmentPageReview?.officialHistoricalCallUrl,'https://www.ivap.euskadi.eus/empleo_publico/lista-de-oficiales-administrativos/webivap00-a3lanesk/es/');
  assert.equal(entry?.employmentPageReview?.officialHistoricalCallSha256,'e14526756d48be775d694b34143e2f8e7b96854132ad6203b559102eeb9b9896');
  assert.equal(entry?.employmentPageReview?.officialHistoricalNoticeUrl,'https://bon.navarra.es/es/anuncio/-/texto/2017/219/7');
  assert.equal(entry?.employmentPageReview?.officialHistoricalJudgeCallUrl,'https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-sustituto-en-tiebas-muruarte-de-reta/webivap00-a3lanesk/es/');
  assert.equal(entry?.employmentPageReview?.officialHistoricalJudgeCallSha256,'769653b2429c01f6e30c7fc7a779d8ee5042470c4af074dab67ac0e4957df46c');
  assert.equal(entry?.employmentPageReview?.officialHistoricalJudgeNoticeUrl,'https://bon.navarra.es/es/anuncio/-/texto/2016/141/32');
  assert.equal(entry?.employmentPageReview?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
});

test('Tiebas-Muruarte accepts the explicit empty IVAP result and reads only target records with future windows',()=>{
  assert.deepEqual(parseTiebasMuruarteSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseTiebasMuruarteSearch('<body>Menú de empleo</body>'));
  const listings=parseTiebasMuruarteSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Oficial Administrativo/a',1,'2027-01-04','2027-01-31']);
  const short=card(callUrl,'Oficial Administrativo/a','Oficial Administrativo/a Ofertante: TIEBAS-MURUARTE DE RETA (Tiebas - Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.equal(parseTiebasMuruarteSearch(short).length,1);
  const basque=card(callUrl,'Oficial Administrativo/a','Oficial Administrativo/a Ofertante: Tiebas-Muruarteko Udala (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.equal(parseTiebasMuruarteSearch(basque).length,1);
  const shortMunicipal=card(callUrl,'Oficial Administrativo/a','Oficial Administrativo/a Ofertante: Ayuntamiento de Tiebas-Muruarte (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.equal(parseTiebasMuruarteSearch(shortMunicipal).length,1);
  const concejo=card(callUrl,'1 plaza de servicios múltiples','1 plaza de servicios múltiples Ofertante: Concejo de Tiebas (Tiebas-Muruarte de Reta - Comunidad Foral de Navarra) Nº Plazas: 0 Plazo de inscripción cerrado (16/04/2026 - 05/05/2026)');
  assert.throws(()=>parseTiebasMuruarteSearch(concejo));
  const other=card(callUrl,'Oficial Administrativo/a','Oficial Administrativo/a Ofertante: Ayuntamiento de Tiebas-Muruarte de Otro (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseTiebasMuruarteSearch(other));
});

test('Tiebas-Muruarte maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseTiebasMuruarteSearch(cardAdmin())[0];
  const call=parseTiebasMuruarteDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'tiebas-muruarte');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Tiebas-Muruarte de Reta');
  assert.equal(call.location,'Tiebas-Muruarte de Reta');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Oficial Administrativo/a');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.equal(call.group,'C');
  assert.match(call.educationText,/Bachillerato/i);
  assert.match(call.requirements.join(' '),/Perfil lingüístico: no preceptivo/i);
  assert.match(call.requirements.join(' '),/carnet de conducir A-1 o B-1/i);
  assert.match(call.requirements.join(' '),/Registro municipal/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [bases,'bases'],
    [temario,'temario'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2017/219/Anuncio-7/','bases'],
    ['https://www.tiebas-muruarte.es/wp-content/uploads/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseTiebasMuruarteDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseTiebasMuruarteDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  assert.throws(()=>parseTiebasMuruarteDetail(detailStructured('Concejo de Tiebas'),listing,now));
  assert.throws(()=>parseTiebasMuruarteDetail(detailStructured('Ayuntamiento de Otro'),listing,now));
});

test('Tiebas-Muruarte keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseTiebasMuruarteSearch(cardLegacy())[0];
  const mismatched=parseTiebasMuruarteDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Tiebas-Muruarte de Reta'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Peón/a de Servicios Múltiples en el Ayuntamiento de Tiebas-Muruarte de Reta');
  assert.equal(mismatched.organization,'Ayuntamiento de Tiebas-Muruarte de Reta');
  assert.equal(mismatched.deadline,'2023-05-29');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseTiebasMuruarteDetail(legacyDetail({heading:'1 plaza de Peón/a de Servicios Múltiples en el Ayuntamiento de Tiebas-Muruarte de Reta',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseTiebasMuruarteDetail(legacyDetail({heading:'1 plaza de Peón/a de Servicios Múltiples en el Ayuntamiento de Tiebas-Muruarte de Reta'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Certificado de Escolaridad/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2017/219/Anuncio-7/']);

  const sameStructured=parseTiebasMuruarteDetail(detailStructured(),parseTiebasMuruarteSearch(cardAdmin('cerrado','02/05/2023 - 29/05/2023'))[0],now);
  const matchingWithBases=parseTiebasMuruarteDetail(legacyDetail({heading:'1 plaza de Peón/a de Servicios Múltiples en el Ayuntamiento de Tiebas-Muruarte de Reta',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeTiebasMuruarteCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeTiebasMuruarteCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Tiebas-Muruarte accepts the explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(TIEBAS_MURUARTE_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeTiebasMuruarte(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [TIEBAS_MURUARTE_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [TIEBAS_MURUARTE_IVAP_AYUNTAMIENTO_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeTiebasMuruarte(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Oficial Administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
