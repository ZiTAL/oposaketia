import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ESPRONCEDA_HOME,
  ESPRONCEDA_POSTS,
  parseEsproncedaPosts,
  scrapeEspronceda,
} from '../scripts/scrapers/espronceda';
import {
  ESPRONCEDA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ESPRONCEDA_IVAP_SEARCH,
  ESPRONCEDAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_ESPRONCEDA_IVAP_SEARCH,
  ESPRONCEDA_ESPRONCEDA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ESPRONCEDA_ESPRONCEDA_IVAP_SEARCH,
  ESPRONCEDA_IVAP_SEARCHES,
  parseEsproncedaIvapSearch,
  parseEsproncedaIvapDetail,
  scrapeEsproncedaIvap,
} from '../scripts/scrapers/espronceda-ivap';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const post=(id:number,date:string,slug:string,title:string,body:string)=>({
  id,date,link:`${ESPRONCEDA_HOME}index.php/${slug}/`,title:{rendered:title},content:{rendered:body,protected:false},
});

test('Espronceda discovers municipal employment notices from the official WordPress feed',()=>{
  const now='2023-07-15T00:00:00Z';
  const lifeguards=post(5812,'2023-05-23T18:48:17','2023/05/23/convocatoria-para-la-contratacion-de-socorristas','Convocatoria para la contratación de socorristas',`
    <p>Convocatoria para la contratación, mediante concurso, de dos (2) socorristas acuaticos en las piscinas mancomunadas de Espronceda, Torralba del rio y Azuelo duranta la temporada estival 2023</p>
    <a href="https://aytoespronceda.es/wp-content/uploads/2023/05/BASES-CONTRATACION-SOCORRISTAS.pdf">BASES-CONTRATACION-SOCORRISTAS</a>`);
  const peon=post(5634,'2022-02-15T14:26:49','2022/02/15/bando-oferta-de-empleo-peon-de-servicios-multiples-espronceda','BANDO: OFERTA DE EMPLEO PEÓN DE SERVICIOS MULTIPLES ESPRONCEDA',`
    <p>OFERTA DE EMPLEO PEÓN DE SERVICIOS MULTIPLES ESPRONCEDA</p>
    <p>LIZHET JHOANA CERPA PAREDES, Alcaldesa-Presidenta del Ayuntamiento de Espronceda (Navarra)</p>
    <p>Que va a llevarse a cabo la contratación temporal en este Ayuntamiento, mediante régimen laboral, de una (1) plaza de peón de servicios múltiples con una duración determinada de 5 meses.</p>`);
  const future=post(6001,'2023-07-10T09:00:00','2023/07/10/oferta-conserje','Oferta de empleo: conserje municipal',`
    <p>El Ayuntamiento de Espronceda oferta una plaza temporal de conserje.</p>
    <p>PLAZO PARA PRESENTAR SOLICITUD/CURRICULUM:</p><p>Lunes, 31 de julio de 2023, 13:00 horas.</p>
    <a href="https://aytoespronceda.es/wp-content/uploads/2023/07/BASES-CONSERJE.pdf">Bases de la convocatoria</a>`);
  const skipped=[
    post(5848,'2023-10-31T12:41:36','2023/10/31/oferta-de-trabajo-peon-de-servicios-multiples','OFERTA DE TRABAJO PEÓN DE SERVICIOS MÚLTIPLES','<p>Ayuntamiento de Los Arcos. CONTRATO: Por obras e interés social. 1 PERSONAS a JORNADA COMPLETA.</p>'),
    post(5907,'2024-10-11T13:44:59','2024/10/11/plaza-de-secretaria-intervencion-ayuntamientos-de-torralba-del-rio-azuelo-yespronceda','PLAZA DE SECRETARÍA/INTERVENCIÓN AYUNTAMIENTOS DE TORRALBA DEL RÍO, AZUELO Y ESPRONCEDA','<p>CONDICIONADO PARA CUBRIR TEMPORALMENTE LA PLAZA DE SECRETARÍA/INTERVENCIÓN DE LA AGRUPACIÓN DE AYUNTAMIENTOS DE TORRALBA DEL RÍO, AZUELO Y ESPRONCEDA</p>'),
    post(5912,'2024-11-12T18:35:24','2024/11/12/acta-del-tribunal','ACTA DEL TRIBUNAL PLAZA SECRETARIA-INTERVENCIÓN DE LA AGRUPACIÓN DE AYUNTAMIENTOS DE TORRALBA DEL RÍO, AZUELO Y ESPRONCEDA','<p>Acta del tribunal.</p>'),
    post(5752,'2022-09-29T20:59:42','2022/09/29/bando-fiestas-san-miguel-2022','Bando Fiestas San Miguel 2022','<p>Se informa a todos los vecinos/as que queda prohibido el tráfico y estacionamiento de vehículos en la plaza municipal.</p>'),
    post(30001,'2021-01-01T09:00:00','2021/01/01/oferta-antigua','Oferta de empleo: peón de servicios múltiples','<p>El Ayuntamiento de Espronceda oferta una plaza.</p>'),
  ];
  const calls=parseEsproncedaPosts([lifeguards,peon,future,...skipped],now);
  assert.equal(calls.length,2);
  const [lifeguardCall,futureCall]=calls;
  assert.equal(lifeguardCall.sourceId,'espronceda');
  assert.equal(lifeguardCall.organization,'Ayuntamiento de Espronceda');
  assert.equal(lifeguardCall.location,'Espronceda');
  assert.equal(lifeguardCall.title,'Convocatoria para la contratación de socorristas');
  assert.equal(lifeguardCall.deadline,null);
  assert.equal(lifeguardCall.status,'Pendiente de confirmar');
  assert.deepEqual(lifeguardCall.documents.map(doc=>[doc.kind,doc.url]),[
    ['bases','https://aytoespronceda.es/wp-content/uploads/2023/05/BASES-CONTRATACION-SOCORRISTAS.pdf'],
  ]);
  assert.equal(futureCall.deadline,'2023-07-31');
  assert.equal(futureCall.status,'Abierta');
  assert.equal(futureCall.documents.length,1);
  assert.equal(parseEsproncedaPosts([future],'2023-08-01T00:00:00Z')[0].status,'Cerrada');
  assert.equal(parseEsproncedaPosts([peon],'2022-03-15T00:00:00Z').length,1);
  assert.equal(parseEsproncedaPosts([peon],'2023-07-15T00:00:00Z').length,0);
});

test('Espronceda rejects malformed municipal feeds and keeps official document links only',()=>{
  const now='2023-07-15T00:00:00Z';
  const base=post(6002,'2023-07-10T09:00:00','2023/07/10/oferta','Oferta de empleo: peón','<p>El Ayuntamiento de Espronceda oferta una plaza.</p>');
  assert.throws(()=>parseEsproncedaPosts({error:'Unavailable'},now));
  assert.throws(()=>parseEsproncedaPosts([base,{...base}],now),/repeats a published notice/);
  assert.throws(()=>parseEsproncedaPosts([{...base,date:'not-a-date'}],now),/Invalid Espronceda publication date/);
  assert.throws(()=>parseEsproncedaPosts([{...base,link:'https://example.org/oferta/'}],now),/Unexpected Espronceda publication URL/);
  const external=post(6003,'2023-07-10T09:00:00','2023/07/10/oferta-externa','Oferta de empleo: peón',`
    <p>El Ayuntamiento de Espronceda oferta una plaza.</p>
    <a href="http://aytoespronceda.es/wp-content/uploads/2023/07/BASES.pdf">Bases</a>
    <a href="https://example.com/BASES.pdf">Bases</a>
    <a href="https://aytoespronceda.es/wp-content/uploads/2023/07/ACTA.pdf">Acta</a>`);
  assert.equal(parseEsproncedaPosts([external],now)[0].documents.length,0);
});

test('Espronceda reads the official WordPress posts feed and returns no calls when the recent window has none',async()=>{
  const now='2026-12-24T00:00:00Z';
  const requested:string[]=[];
  const empty={text:async(url:string)=>{
    requested.push(url);
    assert.equal(new URL(url).origin,ESPRONCEDA_HOME.slice(0,-1));
    return '[]';
  }} as unknown as OfficialClient;
  assert.deepEqual(await scrapeEspronceda(empty,now,()=>{}),[]);
  assert.equal(requested.length,1);
  assert.equal(new URL(requested[0]).pathname,'/wp-json/wp/v2/posts');
  assert.equal(new URL(requested[0]).searchParams.get('per_page'),'100');

  const inside=post(7001,'2026-12-01T09:00:00','2026/12/01/oferta','Oferta de empleo: peón','<p>El Ayuntamiento de Espronceda oferta una plaza temporal de peón.</p>');
  const feed={text:async()=>JSON.stringify([inside])} as unknown as OfficialClient;
  const calls=await scrapeEspronceda(feed,now,()=>{});
  assert.deepEqual(calls.map(call=>[call.title,call.status]),[['Oferta de empleo: peón','Pendiente de confirmar']]);
});

test('Espronceda IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ESPRONCEDA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ESPRONCEDA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ESPRONCEDA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ESPRONCEDA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ESPRONCEDA,rrhhEndDate/);
  assert.match(ESPRONCEDAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ESPRONCEDAKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_ESPRONCEDA_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20ESPRONCEDA,rrhhEndDate/);
  assert.match(ESPRONCEDA_ESPRONCEDA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ESPRONCEDA%20%2F%20ESPRONCEDA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ESPRONCEDA_ESPRONCEDA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ESPRONCEDA%20%2F%20ESPRONCEDA,rrhhEndDate/);
  assert.equal(ESPRONCEDA_IVAP_SEARCHES.length,6);
  assert.ok(recurringSourceIds.includes('espronceda'));
  assert.ok(recurringSourceIds.includes('espronceda-ivap'));
  const municipalSource=sources.find(item=>item.id==='espronceda');
  assert.equal(municipalSource?.url,ESPRONCEDA_POSTS);
  assert.match(municipalSource?.coverage??'',/WordPress/);
  assert.match(municipalSource?.coverage??'',/Agrupación de Ayuntamientos de Torralba del Río, Azuelo y Espronceda/i);
  const ivapSource=sources.find(item=>item.id==='espronceda-ivap');
  assert.equal(ivapSource?.url,ESPRONCEDA_IVAP_SEARCH);
  assert.match(ivapSource?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(ivapSource?.coverage??'',/Mancomunidad de Servicios Sociales de Base/i);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalRobotsUrl?:string;municipalRobotsHttpStatus?:number;municipalRobotsSha256?:string;
      municipalPostsApiUrl?:string;municipalPostsApiSha256?:string;municipalPostCount?:number;
      municipalPagesApiSha256?:string;municipalPageCount?:number;municipalCategoriesApiSha256?:string;municipalCategoryCount?:number;
      listingWindowDays?:number;listingSnapshotUrl?:string;listingSnapshotSha256?:string;listingSnapshotCount?:number;
      verifiedCalls?:{title:string;url:string;postContentSha256?:string;documentUrl?:string;documentSha256?:string;documentPages?:number;deadline?:string|null;status?:string}[];
      officialHistoricalCalls?:{year:number;title:string;detailUrl:string;detailSha256:string;dataUrl:string;dataSha256:string;bulletinUrl:string;bulletinSha256:string;note:string}[];
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      municipalSedeUrl?:string;municipalSedeRobotsUrl?:string;municipalSedeRobotsSha256?:string;
      note?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-096');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('espronceda'));
  assert.ok(entry?.sourceIds.includes('espronceda-ivap'));
  assert.equal(entry?.officialEmploymentUrl,ESPRONCEDA_POSTS);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,ESPRONCEDA_POSTS);
  assert.equal(review?.officialEmploymentSourceUrl,ESPRONCEDA_POSTS);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['espronceda','espronceda-ivap']);
  assert.match(review?.priorReview??'',/2026-12-20T22:53:18Z/);
  assert.match(review?.priorReview??'',/municipal-site-403-verified-historical-lifeguard-bases-not-scrapable/);
  assert.match(review?.priorReview??'',/BASES-CONTRATACION-SOCORRISTAS\.pdf/);
  assert.equal(review?.municipalHomepageUrl,'https://aytoespronceda.es/');
  assert.equal(review?.municipalHomepageSha256,'fb9fb9744ad7b2688850295c1839281c7cd77cc6bf07fa24ce20d3cd308d10e3');
  assert.equal(review?.municipalRobotsUrl,'https://aytoespronceda.es/robots.txt');
  assert.equal(review?.municipalRobotsHttpStatus,200);
  assert.equal(review?.municipalRobotsSha256,'43d73ebb1e35002c45e64ebb31ff62ee9c13db491900c676309d65b9817ac876');
  assert.equal(review?.municipalPostsApiUrl,'https://aytoespronceda.es/wp-json/wp/v2/posts?per_page=100');
  assert.equal(review?.municipalPostsApiSha256,'f1a0a22f3894818aebe5b210047818a325c4f232835451f1bc62cbc05b10e4db');
  assert.equal(review?.municipalPostCount,34);
  assert.equal(review?.municipalPagesApiSha256,'12eefc84aba5e8843afd330f831bd14c5c8aa03a731d9200b47efb667d54ad61');
  assert.equal(review?.municipalPageCount,56);
  assert.equal(review?.municipalCategoriesApiSha256,'74918316c017783b4acf3541e573615b3df919c29dfc58e5be5ec06130b505a6');
  assert.equal(review?.municipalCategoryCount,11);
  assert.equal(review?.listingWindowDays,365);
  assert.equal(review?.listingSnapshotSha256,'f8aefb20ab435756ab8d4af78d9149fa1f9b20b2764eb3f070ed2cf4650568ca');
  assert.equal(review?.listingSnapshotCount,2);
  assert.equal(review?.verifiedCalls?.length,2);
  assert.equal(review?.verifiedCalls?.[0]?.documentUrl,'https://aytoespronceda.es/wp-content/uploads/2023/05/BASES-CONTRATACION-SOCORRISTAS.pdf');
  assert.equal(review?.verifiedCalls?.[0]?.documentSha256,'34c1ed12676e32366ec9a765ca70b8f5a9d68a9d57bf041f659ce221575568a9');
  assert.equal(review?.verifiedCalls?.[0]?.documentPages,5);
  assert.equal(review?.verifiedCalls?.[0]?.deadline,null);
  assert.equal(review?.verifiedCalls?.[0]?.postContentSha256,'a287e9e76644f68360e1e8033f785e8b74da463436d3e2752e66690a9152a12e');
  assert.equal(review?.verifiedCalls?.[1]?.postContentSha256,'3f4280b4311459cc0548e8558655b270cd4b5c7ef116414df5736bf67dc66cd1');
  assert.equal(review?.officialHistoricalCalls?.length,1);
  assert.equal(review?.officialHistoricalCalls?.[0]?.detailSha256,'22ce05e64d3bff3cb6bcf757165d15441076ed739101481943e0d34638329ccc');
  assert.equal(review?.officialHistoricalCalls?.[0]?.dataSha256,'b08421a5efb5d29d70ab7ed338a15cf980b3afc7a47d0e090f931e1d99ac2af0');
  assert.equal(review?.officialHistoricalCalls?.[0]?.bulletinSha256,'cb1534e7a45a057bbd5249022bbe8170dc7ef19264dd7400ac645dbac82da9ee');
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,ESPRONCEDA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'19d29d2f5bb6876fc8e08c0c6c48715e62e01731945bb026de26363d13ea13eb');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.ESPRONCEDA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'927b9ad41506522499dae83ce9d9dc9c9d4f3fcf695289e92f51cc15a9472347');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapSearchVariants?.length,6);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'ESPRONCEDA','AYUNTAMIENTO DE ESPRONCEDA','ESPRONCEDAKO UDALA',
    'UDALA DE ESPRONCEDA','ESPRONCEDA / ESPRONCEDA','AYUNTAMIENTO DE ESPRONCEDA / ESPRONCEDA',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'4a76bf4ba469b9e35c2482fa24effaebe0cc1ce0d5dc2dcbe7ae93abff5c40e1');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'69a54b6da45bc8eb665fe54175844d0f25b9ff73a5cea0a77c4a9bbca64a2feb');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'bcabed882bcdc9fcba32b4a641152df0158724449f2db3110d7786fd71d9de14');
  assert.equal(review?.ivapSearchVariants?.[5]?.allTimeSearchSha256,'6c7fbdb632e318ec89d594e553f0edbc18a9f058abffabc3ace49fc608b2636c');
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.municipalSedeUrl,'https://espronceda.sedelectronica.es/');
  assert.equal(review?.municipalSedeRobotsUrl,'https://espronceda.sedelectronica.es/robots.txt');
  assert.equal(review?.municipalSedeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a5c5a9a94fdd6879a');
  assert.match(review?.note??'',/service-unavailable/);
});

const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-espronceda/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/espronceda_aux_adm/es_def/adjuntos/Temario_Espronceda.pdf';
const municipalBases='https://aytoespronceda.es/wp-content/uploads/2027/01/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;
const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE ESPRONCEDA')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Espronceda - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);
const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;
const detailStructured=(offerer='AYUNTAMIENTO DE ESPRONCEDA')=>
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
  `<a href="http://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/">Bases</a><a href="${municipalBases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

test('Espronceda IVAP accepts explicit empty results and rejects service errors or other entities',()=>{
  assert.deepEqual(parseEsproncedaIvapSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseEsproncedaIvapSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseEsproncedaIvapSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseEsproncedaIvapSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'ESPRONCEDA','AYUNTAMIENTO DE ESPRONCEDA','ESPRONCEDAKO UDALA','UDALA DE ESPRONCEDA',
    'ESPRONCEDA / ESPRONCEDA','AYUNTAMIENTO DE ESPRONCEDA / ESPRONCEDA',
    'Ayuntamiento de Espronceda','Espronceda (Navarra)','Ayuntamiento de Espronceda (Navarra)','Esproncedako Udala',
  ])
    assert.equal(parseEsproncedaIvapSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Los Arcos','Azuelo','Torralba del Río',
    'Agrupación de Ayuntamientos de Torralba del Río, Azuelo y Espronceda',
    'Ayuntamiento de Torralba del Río, Azuelo y Espronceda',
    'Mancomunidad de Servicios Sociales de Base zona Espronceda',
    'Concejo de Espronceda','Espronceda del Campo','Ayuntamiento de Espronceda de Otro','Espronceda / Otro',
  ])
    assert.throws(()=>parseEsproncedaIvapSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Espronceda IVAP maps structured calls, requirements and official documents without following unofficial links',()=>{
  const now='2026-12-24T00:00:00Z';
  const listing=parseEsproncedaIvapSearch(cardAdmin())[0];
  const call=parseEsproncedaIvapDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'espronceda-ivap');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Espronceda');
  assert.equal(call.location,'Espronceda');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Empleado/a de servicios múltiples');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.equal(call.group,'D');
  assert.match(call.educationText,/Graduado Escolar/i);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.match(call.requirements.join(' '),/Perfil lingüístico: 2/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [temario,'temario'],
    [municipalBases,'bases'],
    [bases,'bases'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseEsproncedaIvapDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseEsproncedaIvapDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Espronceda','Mancomunidad de Servicios Sociales de Base zona Espronceda','Agrupación de Ayuntamientos de Torralba del Río, Azuelo y Espronceda','Ayuntamiento de Espronceda de Otro','Ayuntamiento de Otro'])
    assert.throws(()=>parseEsproncedaIvapDetail(detailStructured(offerer),listing,now),offerer);
});

test('Espronceda IVAP rejects the generic service-unavailable page and accepts explicit empty results',async()=>{
  const now='2026-12-24T00:00:00Z';
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeEsproncedaIvap(unavailable,now,()=>{}),/no reconoce resultados/);
  const empty={text:async(url:string)=>{
    if(!(ESPRONCEDA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  assert.deepEqual(await scrapeEsproncedaIvap(empty,now,()=>{}),[]);
});
