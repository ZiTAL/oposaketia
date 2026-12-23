import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  CORELLA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_CORELLA_IVAP_SEARCH,
  CORELLAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_CORELLA_IVAP_SEARCH,
  CORELLA_CORELLA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_CORELLA_CORELLA_IVAP_SEARCH,
  CORELLA_IVAP_SEARCHES,
  parseCorellaSearch,
  parseCorellaDetail,
  dedupeCorellaCalls,
  scrapeCorella,
} from '../scripts/scrapers/corella';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-corella/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/corella_aux_adm/es_def/adjuntos/Temario_Corella.pdf';
const municipalBasesHttp='http://www.corella.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE CORELLA')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Corella - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Corella',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Corella Ofertante: Ayuntamiento de Corella (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE CORELLA')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Empleado/a de servicios múltiples')+
  field('Puesto','Empleado/a de servicios múltiples')+
  field('Nº Plazas','1')+
  field('Clase','Funcionaria/o')+
  field('Tipo de contrato','Funcionaria/o')+
  field('Grupo','D')+
  field('Titulación','Título de Graduado Escolar, Formación Profesional de primer grado o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico: 2, preceptivo.')+
  field('Otros requisitos','Carnet de conducir clase B.')+
  field('Presencial','Las instancias se presentarán en el Registro General durante 30 días naturales desde la publicación en el BON.')+
  field('Plazo','31/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Corella'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Corella IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(CORELLA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(CORELLA_IVAP_SEARCH,/rrhhSponsor\.EQ\.CORELLA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_CORELLA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20CORELLA,rrhhEndDate/);
  assert.match(CORELLAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.CORELLAKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_CORELLA_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20CORELLA,rrhhEndDate/);
  assert.match(CORELLA_CORELLA_IVAP_SEARCH,/rrhhSponsor\.EQ\.CORELLA%20%2F%20CORELLA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_CORELLA_CORELLA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20CORELLA%20%2F%20CORELLA,rrhhEndDate/);
  assert.equal(CORELLA_IVAP_SEARCHES.length,6);
  assert.ok(recurringSourceIds.includes('corella'));
  const source=sources.find(item=>item.id==='corella');
  assert.equal(source?.url,CORELLA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/mankomunitateak, concejoak, Organismo Autónomo Hogar de San José de Corella eta beste entitate bereiziak/i);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;
      officialHistoricalCalls?:{year:number;title:string;detailUrl?:string;detailSha256?:string;dataUrl?:string;dataSha256?:string;bulletinUrl:string;bulletinSha256:string;bulletinDate?:string;municipalNoticeUrl?:string;municipalNoticeSha256?:string;startDate?:string;endDate?:string;note:string}[];
      municipalNewsUrl?:string;municipalNewsSha256?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      municipalSedeUrl?:string;municipalSedeRobotsUrl?:string;municipalSedeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-077');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('corella'));
  assert.equal(entry?.officialEmploymentUrl,CORELLA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-23');
  assert.equal(review?.url,CORELLA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,CORELLA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['corella']);
  assert.match(review?.priorReview??'',/2026-12-20T18:31:28Z/);
  assert.match(review?.priorReview??'',/municipal-notices-and-signed-bases-verified-automated-document-access-disallowed/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,CORELLA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'d1bf54c9334a1827276a29b5cf08cfdce169bfc06522d965b3f51f806faf3191');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.CORELLA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'9c50eebb50c43dcd02643ca0d1c2047d5e7bd36295b9787cc82b20e8d77f48a5');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,6);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'CORELLA','AYUNTAMIENTO DE CORELLA','CORELLAKO UDALA',
    'UDALA DE CORELLA','CORELLA / CORELLA','AYUNTAMIENTO DE CORELLA / CORELLA',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'d2d633d4c713f9d603aff77c8ea9e833160a4ef2f5ee2aebda2e685f3eb641ca');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'a0b3dfc57e28df078abc29ec8a5acc36527402819cfd58452602da52ec4c7e0a');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'c54647f5f8506ad0d1231e611eb132e7b25cd0e0df04668fff17ce66d2c9b184');
  assert.equal(review?.ivapSearchVariants?.[5]?.allTimeSearchSha256,'afe35d19bd72bb2304b6b73a5c5436906b502092c57c2fcccdd42056722fb480');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');

  const historical=review?.officialHistoricalCalls??[];
  assert.deepEqual(historical.map(row=>row.year),[2013,2013,2014,2014,2017,2021,2026,2026,2026]);
  assert.equal(historical[0]?.detailSha256,'ac0213533097b208cf627e3740f9bef0edf64e7ba5dd19ef10944cae1f77d4d8');
  assert.equal(historical[0]?.dataSha256,'ef1355b3870ea3ffff9110b015716037eb3b398a133dbe843362b6cf85644c0e');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2013/229/2');
  assert.equal(historical[0]?.bulletinSha256,'1329c7b084d6be7d9533909855e8dff8c4bf3bc749e0731f0d9598d6c9e9e410');
  assert.equal(historical[0]?.startDate,'2013-11-28');
  assert.equal(historical[0]?.endDate,'2013-12-17');
  assert.equal(historical[1]?.detailSha256,'c2fdd08380d2856b0f778af0991c20a22a7925e4e64e77925b84b13e8049df2b');
  assert.equal(historical[1]?.dataSha256,'27a28a96401fe93e6c1aadf9d4292e5b37d9255c11f6b98a22cb2773d325d20b');
  assert.equal(historical[1]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2013/229/1');
  assert.equal(historical[2]?.detailSha256,'b179ea73b09ef5d00b021f9556fd57caa93c8aaf269708b0f8322ca3854d0a87');
  assert.equal(historical[2]?.dataSha256,'dfe935b17b1c09c4a8b6b1c7d4f2e82e0f32e0171f393b638ae452655520440a');
  assert.equal(historical[2]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/39/7');
  assert.equal(historical[3]?.detailSha256,'3f94daf195f2498db91311c3684f8b27d6a82638720e65c64e27bd3e32ccc146');
  assert.equal(historical[3]?.dataSha256,'4816fe112a8dad530f2a52d9025703e1009af97a2195d3b07dd17cd3de82bdd1');
  assert.equal(historical[3]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/214/22');
  assert.equal(historical[3]?.bulletinSha256,'fcaaf371d1e36300c4173579d8cb75cdf0b095736da3c441e2b4fe00e8d867f6');
  assert.equal(historical[4]?.detailSha256,'a26ad36d3e6e51f3aa7998cbeb7eeabf746a2b2c5ba3517ebcd56202498de1e6');
  assert.equal(historical[4]?.dataSha256,'7bef95889ef6f6a00fc63c951937571c6dadf084b91d1f6049883d189011c907');
  assert.equal(historical[4]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2017/222/14');
  assert.equal(historical[5]?.detailSha256,'d1b5452c3fa8c0ae8c0b47699ab821b8d96269723251334056aa48777527d1c2');
  assert.equal(historical[5]?.dataSha256,'2b46d981211f1fcdcb2acb108f7c1c22f0754633c524356a7ce3c5e66fe46def');
  assert.equal(historical[5]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2021/235/10');
  assert.equal(historical[5]?.bulletinSha256,'0089c15d9c40015c75fa262fd404779c4ff9d68148d906a016f6233e91a1e63c');
  assert.equal(historical[6]?.detailSha256,'2e8be1d689d4ecd34213d346f69cab72bdc38d93db24a13f7fb328230c6cc5e4');
  assert.equal(historical[6]?.dataSha256,'a640669ef0a3d1467286d745de1680377cdde4e9550a02c5db7e7be86b6f1af8');
  assert.equal(historical[6]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2026/188/10');
  assert.equal(historical[6]?.bulletinSha256,'566f3794e7c0a8a77aed25021b96cd86df9fd9734211508d4844b6cd3e598f73');
  assert.match(historical[6]?.title??'',/familiar/i);
  assert.match(historical[6]?.note??'',/policía/i);
  assert.equal(historical[6]?.startDate,'2026-09-22');
  assert.equal(historical[6]?.endDate,'2026-10-12');
  assert.equal(historical[7]?.detailSha256,'40185b22887e3f25c72c301adfbb179bececfbb15950a4a09e72679ad95a933a');
  assert.equal(historical[7]?.dataSha256,'65b79907db930f8a8f4438ff5cb9d0fa7526a4e22d70352a456d8a50f7e5fdf9');
  assert.equal(historical[7]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2026/188/11');
  assert.equal(historical[7]?.bulletinSha256,'2f2b374ca3a7cb21e7f5fc3d5513675d418d454885db3ca95060ba8ca666d43d');
  assert.match(historical[7]?.title??'',/social/i);
  assert.equal(historical[8]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2026/188/12');
  assert.equal(historical[8]?.bulletinSha256,'5df780b24a5a77a23681127505f0cfb7c0d75511d63ac219e9dcf846270be19e');
  assert.match(historical[8]?.title??'',/conserje/i);
  assert.equal(historical[8]?.municipalNoticeSha256,'e7feadb2d24562ecb940b6d255b6b983a1a0955ca631a790ba81843cee352d43');

  assert.equal(review?.municipalNewsUrl,'https://www.corella.es/noticias/');
  assert.equal(review?.municipalNewsSha256,'6997973d40cdd42b7dcb25339f386ddf075970edb13c913c7a9eecaba0f20813');
  assert.equal(review?.municipalRobotsUrl,'https://www.corella.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'6f8cd1bde9788d836cbfdc7644dd27684af71ab285ce02ac0c204d6cf0a662ae');
  assert.equal(review?.municipalSedeUrl,'https://sedeelectronica.corella.es/');
  assert.equal(review?.municipalSedeRobotsUrl,'https://sedeelectronica.corella.es/robots.txt');
  assert.equal(review?.municipalSedeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
});

test('Corella accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseCorellaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseCorellaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseCorellaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseCorellaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'CORELLA',
    'AYUNTAMIENTO DE CORELLA',
    'CORELLAKO UDALA',
    'UDALA DE CORELLA',
    'CORELLA / CORELLA',
    'AYUNTAMIENTO DE CORELLA / CORELLA',
    'Ayuntamiento de Corella',
    'Corella (Navarra)',
    'Ayuntamiento de Corella (Navarra)',
    'Corellako Udala',
  ])
    assert.equal(parseCorellaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Servicios Sociales de Base zona Corella',
    'Concejo de Corella',
    'Organismo Autónomo Hogar de San José de Corella',
    'Corella del Campo',
    'Ayuntamiento de Corella de Otro',
    'Corella / Otro',
  ])
    assert.throws(()=>parseCorellaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Corella maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseCorellaSearch(cardAdmin())[0];
  const call=parseCorellaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'corella');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Corella');
  assert.equal(call.location,'Corella');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Empleado/a de servicios múltiples');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.equal(call.group,'D');
  assert.match(call.educationText,/Graduado Escolar/i);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.match(call.requirements.join(' '),/Perfil lingüístico: 2/i);
  assert.match(call.requirements.join(' '),/Registro General/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [temario,'temario'],
    [bases,'bases'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/','bases'],
    ['https://www.corella.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseCorellaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseCorellaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Corella','Mancomunidad de Servicios Sociales de Base zona Corella','Organismo Autónomo Hogar de San José de Corella','Ayuntamiento de Corella de Otro','Ayuntamiento de Otro'])
    assert.throws(()=>parseCorellaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Corella keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseCorellaSearch(cardLegacy())[0];
  const mismatched=parseCorellaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Corella'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Corella');
  assert.equal(mismatched.organization,'Ayuntamiento de Corella');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseCorellaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Corella',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseCorellaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Corella'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseCorellaSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE CORELLA (Corella - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseCorellaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseCorellaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Corella',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeCorellaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeCorellaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Corella rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeCorella(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Corella accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(CORELLA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeCorella(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [CORELLA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [AYUNTAMIENTO_DE_CORELLA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [CORELLAKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_CORELLA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [CORELLA_CORELLA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_CORELLA_CORELLA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeCorella(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
