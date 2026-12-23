import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  EZCAROZ_IVAP_SEARCH,
  EZCAROZ_UNACCENTED_IVAP_SEARCH,
  EZKAROZE_IVAP_SEARCH,
  EZKAROZ_IVAP_SEARCH,
  EZCAROZ_EZKAROZE_IVAP_SEARCH,
  EZCAROZ_EZKAROZE_UNSPACED_IVAP_SEARCH,
  EZCAROZ_UNACCENTED_EZKAROZE_IVAP_SEARCH,
  EZCAROZ_UNACCENTED_EZKAROZE_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_EZCAROZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_EZCAROZ_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_EZKAROZE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_EZKAROZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_EZCAROZ_EZKAROZE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_EZCAROZ_EZKAROZE_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_EZCAROZ_UNACCENTED_EZKAROZE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_EZCAROZ_UNACCENTED_EZKAROZE_UNSPACED_IVAP_SEARCH,
  EZKAROZEKO_UDALA_IVAP_SEARCH,
  EZCAROZKO_UDALA_IVAP_SEARCH,
  EZCAROZKO_UDALA_UNACCENTED_IVAP_SEARCH,
  EZKAROZKO_UDALA_IVAP_SEARCH,
  UDALA_DE_EZCAROZ_IVAP_SEARCH,
  UDALA_DE_EZCAROZ_UNACCENTED_IVAP_SEARCH,
  UDALA_DE_EZKAROZE_IVAP_SEARCH,
  UDALA_DE_EZKAROZ_IVAP_SEARCH,
  EZCAROZ_IVAP_SEARCHES,
  parseEzcarozSearch,
  parseEzcarozDetail,
  dedupeEzcarozCalls,
  scrapeEzcaroz,
} from '../scripts/scrapers/ezcaroz';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-ezcaroz/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/ezcaroz_aux_adm/es_def/adjuntos/Temario_Ezcaroz.pdf';
const municipalBasesHttp='http://ezcaroz.sedipualba.es/media/2027/01/bases.pdf#page=2';
const municipalBasesHttps='https://www.ezcaroz.es/wp-content/uploads/sites/115/2027/01/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE EZCÁROZ')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Ezcároz - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Ezcároz',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Ezcároz Ofertante: Ayuntamiento de Ezcároz (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE EZCÁROZ')=>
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
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="${municipalBasesHttps}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Ezcároz'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Ezcároz / Ezkaroze IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  const searches=[
    EZCAROZ_IVAP_SEARCH,
    EZCAROZ_UNACCENTED_IVAP_SEARCH,
    EZKAROZE_IVAP_SEARCH,
    EZKAROZ_IVAP_SEARCH,
    EZCAROZ_EZKAROZE_IVAP_SEARCH,
    EZCAROZ_EZKAROZE_UNSPACED_IVAP_SEARCH,
    EZCAROZ_UNACCENTED_EZKAROZE_IVAP_SEARCH,
    EZCAROZ_UNACCENTED_EZKAROZE_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_EZCAROZ_IVAP_SEARCH,
    AYUNTAMIENTO_DE_EZCAROZ_UNACCENTED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_EZKAROZE_IVAP_SEARCH,
    AYUNTAMIENTO_DE_EZKAROZ_IVAP_SEARCH,
    AYUNTAMIENTO_DE_EZCAROZ_EZKAROZE_IVAP_SEARCH,
    AYUNTAMIENTO_DE_EZCAROZ_EZKAROZE_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_EZCAROZ_UNACCENTED_EZKAROZE_IVAP_SEARCH,
    AYUNTAMIENTO_DE_EZCAROZ_UNACCENTED_EZKAROZE_UNSPACED_IVAP_SEARCH,
    EZKAROZEKO_UDALA_IVAP_SEARCH,
    EZCAROZKO_UDALA_IVAP_SEARCH,
    EZCAROZKO_UDALA_UNACCENTED_IVAP_SEARCH,
    EZKAROZKO_UDALA_IVAP_SEARCH,
    UDALA_DE_EZCAROZ_IVAP_SEARCH,
    UDALA_DE_EZCAROZ_UNACCENTED_IVAP_SEARCH,
    UDALA_DE_EZKAROZE_IVAP_SEARCH,
    UDALA_DE_EZKAROZ_IVAP_SEARCH,
  ];
  assert.deepEqual([...EZCAROZ_IVAP_SEARCHES],searches);
  assert.equal(EZCAROZ_IVAP_SEARCHES.length,24);
  assert.equal(new URL(EZCAROZ_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(EZCAROZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.EZC%C3%81ROZ,rrhhEndDate/);
  assert.match(EZKAROZE_IVAP_SEARCH,/rrhhSponsor\.EQ\.EZKAROZE,rrhhEndDate/);
  assert.match(EZCAROZ_EZKAROZE_IVAP_SEARCH,/rrhhSponsor\.EQ\.EZC%C3%81ROZ%20%2F%20EZKAROZE,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_EZCAROZ_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20EZCAROZ,rrhhEndDate/);
  assert.match(EZKAROZEKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.EZKAROZEKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_EZKAROZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20EZKAROZ,rrhhEndDate/);
  assert.ok(recurringSourceIds.includes('ezcaroz'));
  const source=sources.find(item=>item.id==='ezcaroz');
  assert.equal(source?.url,EZCAROZ_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Jaurrieta/);
  assert.match(source?.coverage??'',/Junta General del Valle de Salazar/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      officialHistoricalCalls?:{year:number;title:string;detailUrl:string;detailSha256:string;dataUrl:string;dataSha256:string;bulletinUrl:string;bulletinSha256:string;startDate:string;endDate:string;note:string}[];
      directoryUrl?:string;municipalWebsiteUrl?:string;municipalWebsiteSha256?:string;municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      postSitemapUrl?:string;postSitemapSha256?:string;pageSitemapUrl?:string;pageSitemapSha256?:string;
      electronicOfficeUrl?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;municipalNoticeBoardUrl?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-093');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('ezcaroz'));
  assert.equal(entry?.officialEmploymentUrl,EZCAROZ_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-23');
  assert.equal(review?.url,EZCAROZ_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,EZCAROZ_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['ezcaroz']);
  assert.match(review?.priorReview??'',/2026-12-20T22:48:36Z/);
  assert.match(review?.priorReview??'',/municipal-site-http-accessible-notice-board-tls-failed-no-council-call-verified/);
  assert.match(review?.priorReview??'',/BON 2022\/247\/80/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,EZCAROZ_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'eaf051f683d77c4be2fba48d1a3e47efe05fb834e553fadea78cc98871bce5ad');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.EZC%C3%81ROZ;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'ccc6b204e304119ef0568545dd5c78b860cb1978c6bfdb58b169184831125e67');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,24);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    "EZCÁROZ",
    "EZCAROZ",
    "EZKAROZE",
    "EZKAROZ",
    "EZCÁROZ / EZKAROZE",
    "EZCÁROZ/EZKAROZE",
    "EZCAROZ / EZKAROZE",
    "EZCAROZ/EZKAROZE",
    "AYUNTAMIENTO DE EZCÁROZ",
    "AYUNTAMIENTO DE EZCAROZ",
    "AYUNTAMIENTO DE EZKAROZE",
    "AYUNTAMIENTO DE EZKAROZ",
    "AYUNTAMIENTO DE EZCÁROZ / EZKAROZE",
    "AYUNTAMIENTO DE EZCÁROZ/EZKAROZE",
    "AYUNTAMIENTO DE EZCAROZ / EZKAROZE",
    "AYUNTAMIENTO DE EZCAROZ/EZKAROZE",
    "EZKAROZEKO UDALA",
    "EZCÁROZKO UDALA",
    "EZCAROZKO UDALA",
    "EZKAROZKO UDALA",
    "UDALA DE EZCÁROZ",
    "UDALA DE EZCAROZ",
    "UDALA DE EZKAROZE",
    "UDALA DE EZKAROZ",
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[0]?.activeSearchSha256,"eaf051f683d77c4be2fba48d1a3e47efe05fb834e553fadea78cc98871bce5ad");
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,"2bc4ce7669ebd5f112877c306ad3994fa6ea16f508705857564acf109351ae60");
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,"466ed4e693330a9433b1040eec4f7da850611dc0655922c64897195b7b96dd2f");
  assert.equal(review?.ivapSearchVariants?.[3]?.activeSearchSha256,"5f9b3f30b0e1afb6a98ac7960d3961eea3e33db378ea3ed7d21159892f7a76f1");
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchSha256,"41f10a83a7612263bf399a0fb3da78c6cbca67fbe372d489b184a77e8b80a8d1");
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,"9f4a70db44e95ea61f9fe71bbe0d23ca5473f1e9cffaaa0d274e2c781753ad92");
  assert.equal(review?.ivapSearchVariants?.[6]?.activeSearchSha256,"49f8c4f5e5a54d5024a26f39738405fadc136d922577ce1b41a9082abc38b059");
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchSha256,"331b4a05f4bd16344fa7f4db745b56b3c03cba161eb8d18e6bc83da87aa4c43c");
  assert.equal(review?.ivapSearchVariants?.[8]?.activeSearchSha256,"1f4ce102cd5fdab660daa84d1d18760c095692dc1eb9c59e3f8e34d12b41b2e0");
  assert.equal(review?.ivapSearchVariants?.[9]?.activeSearchSha256,"2651df8d4776c2935ca115c5e1a31cc0bacc39f6e2172a6174ebdf0c85fa3c08");
  assert.equal(review?.ivapSearchVariants?.[10]?.activeSearchSha256,"73ec559ad707fe67029df34d70f87a2804b1607a9e998df486e36f26d5973d77");
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchSha256,"d9b36628c2e787f2186ea1b1d77c1bb81eadcad6555843d374b083431b5a6160");
  assert.equal(review?.ivapSearchVariants?.[12]?.activeSearchSha256,"1b026df6911676d3a6c851ffa141c29dd56673a895ed96b1ac455fe33ae81c61");
  assert.equal(review?.ivapSearchVariants?.[13]?.activeSearchSha256,"6676dceb952111af862bbd3c9a4a6167328c3edea9ffdb3ce0d5eab3f28d0b10");
  assert.equal(review?.ivapSearchVariants?.[14]?.activeSearchSha256,"2a1e486b22a61d0fc80a4ede218c5c8b6f4dd3314bf9c1ad63d914c4180f96c8");
  assert.equal(review?.ivapSearchVariants?.[15]?.activeSearchSha256,"28296d7c916f114b691745b02c791b0ed5d131ed4bc432420208a5d81d90cc73");
  assert.equal(review?.ivapSearchVariants?.[16]?.activeSearchSha256,"a0a8a97b86efef697adbe54415295b089ae1b19fc366ed36dcd83ce144f8bf27");
  assert.equal(review?.ivapSearchVariants?.[17]?.activeSearchSha256,"21b052f6dbbc22c62757863036dc9cd8a44e58ab8a233000502108fb36286603");
  assert.equal(review?.ivapSearchVariants?.[18]?.activeSearchSha256,"7064ba8e0fd2f4d78fed3e0d92c5bd0f0727eedf3aa6df9806fac8d41a6a6483");
  assert.equal(review?.ivapSearchVariants?.[19]?.activeSearchSha256,"b4888980f05dea6cf1900224b35abf8ce78c7772f91e977e35d541e97fbaac1a");
  assert.equal(review?.ivapSearchVariants?.[20]?.activeSearchSha256,"e451b51db4f2313553a66bdaa2a38de03e2c5669531cfde259a78b05a3907fc1");
  assert.equal(review?.ivapSearchVariants?.[21]?.activeSearchSha256,"4efa7d92806843328960f35f95126d626b58a92c05078822ca2057ca6cdf1115");
  assert.equal(review?.ivapSearchVariants?.[22]?.activeSearchSha256,"6a4aea45bbb67db6c94fae7fe7617b025add9ca37277e31f60a0fb05ad89c110");
  assert.equal(review?.ivapSearchVariants?.[23]?.activeSearchSha256,"d12e76fb80595a28293b5e94a15fc76bafc8793707df17f916128f4727256c25");
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,2);
  assert.equal(review?.officialHistoricalCalls?.length,1);
  assert.equal(review?.officialHistoricalCalls?.[0]?.year,2014);
  assert.equal(review?.officialHistoricalCalls?.[0]?.detailSha256,'ce2449c5dec9442b7d26e5db36a7ac11c75b24d79ef8fbaf4fe50e212d73767f');
  assert.equal(review?.officialHistoricalCalls?.[0]?.dataSha256,'4b0b245c3a81f80683576efc3536be1446845b28a0a9ccb6b9ae2e5796fa4f0d');
  assert.equal(review?.officialHistoricalCalls?.[0]?.bulletinSha256,'a278d6a9288ed3f03b67063e8d625f154381406662b04d710e4cf85c31230357');
  assert.equal(review?.officialHistoricalCalls?.[0]?.startDate,'2014-02-06');
  assert.equal(review?.officialHistoricalCalls?.[0]?.endDate,'2014-02-22');
  assert.match(review?.officialHistoricalCalls?.[0]?.note??'',/L1401343/);
  assert.match(review?.officialHistoricalCalls?.[0]?.note??'',/Junta General del Valle de Salazar/);
  assert.equal(review?.directoryUrl,'https://www.navarra.es/es/buscador-de-entidades-locales/-/detalle/2034');
  assert.equal(review?.municipalWebsiteUrl,'https://www.ezcaroz.es/');
  assert.equal(review?.municipalWebsiteSha256,'ee89bd0d2e8102b4ddc156a0c23c2702f8c8aee1556e46226613a98e16789bfe');
  assert.equal(review?.municipalRobotsUrl,'https://www.ezcaroz.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'6c5fd34964c08b231b0c7c9b925da4dd4e3c7205107c0af2e40f4d6a3666d3ca');
  assert.equal(review?.postSitemapUrl,'https://www.ezcaroz.es/post-sitemap.xml');
  assert.equal(review?.postSitemapSha256,'f167c7eac4638efb52655f45f8802cca5a8c9a0379df0071592b786757b18e77');
  assert.equal(review?.pageSitemapUrl,'https://www.ezcaroz.es/page-sitemap.xml');
  assert.equal(review?.pageSitemapSha256,'d9673003617e4ff4edfea6deab42f719c26355bb95633daec0ca5499d3228ebf');
  assert.equal(review?.electronicOfficeUrl,'https://ezcaroz.sedipualba.es/');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://ezcaroz.sedipualba.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.equal(review?.municipalNoticeBoardUrl,'https://ezcaroz.sedipualba.es/tablondeanuncios/');
});

test('Ezcároz / Ezkaroze accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseEzcarozSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseEzcarozSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseEzcarozSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseEzcarozSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'EZCÁROZ',
    'EZCAROZ',
    'EZKAROZE',
    'EZKAROZ',
    'EZCÁROZ / EZKAROZE',
    'EZCÁROZ/EZKAROZE',
    'EZCAROZ / EZKAROZE',
    'AYUNTAMIENTO DE EZCÁROZ',
    'AYUNTAMIENTO DE EZCAROZ',
    'AYUNTAMIENTO DE EZKAROZE',
    'AYUNTAMIENTO DE EZKAROZ',
    'AYUNTAMIENTO DE EZCÁROZ / EZKAROZE',
    'EZKAROZEKO UDALA',
    'EZCÁROZKO UDALA',
    'EZCAROZKO UDALA',
    'EZKAROZKO UDALA',
    'UDALA DE EZCÁROZ',
    'UDALA DE EZCAROZ',
    'UDALA DE EZKAROZE',
    'UDALA DE EZKAROZ',
    'Ayuntamiento de Ezcároz',
    'Ezcároz (Navarra)',
    'Ayuntamiento de Ezcároz (Navarra)',
    'Ezkarozeko Udala',
  ])
    assert.equal(parseEzcarozSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Jaurrieta',
    'Oronz',
    'Agrupación de Ayuntamientos de Ezcároz, Jaurrieta y Oronz',
    'Ayuntamiento de Ezcároz, Jaurrieta y Oronz',
    'Junta General del Valle de Salazar',
    'Junta del Valle de Salazar',
    'Mancomunidad de Servicios Sociales de Base zona Ezcároz',
    'Concejo de Ezcároz',
    'Ezcároz del Campo',
    'Ayuntamiento de Ezcároz de Otro',
    'Ezcároz / Otro',
  ])
    assert.throws(()=>parseEzcarozSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Ezcároz / Ezkaroze maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseEzcarozSearch(cardAdmin())[0];
  const call=parseEzcarozDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'ezcaroz');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Ezcároz / Ezkaroze');
  assert.equal(call.location,'Ezcároz / Ezkaroze');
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
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]).sort(),[
    [temario,'temario'],
    [municipalBasesHttps,'bases'],
    [bases,'bases'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/','bases'],
    ['https://ezcaroz.sedipualba.es/media/2027/01/bases.pdf','bases'],
  ].sort());
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseEzcarozDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseEzcarozDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Jaurrieta','Oronz','Agrupación de Ayuntamientos de Ezcároz, Jaurrieta y Oronz','Junta General del Valle de Salazar','Mancomunidad de Servicios Sociales de Base zona Ezcároz','Concejo de Ezcároz','Ayuntamiento de Ezcároz de Otro','Ayuntamiento de Otro'])
    assert.throws(()=>parseEzcarozDetail(detailStructured(offerer),listing,now),offerer);
});

test('Ezcároz / Ezkaroze keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseEzcarozSearch(cardLegacy())[0];
  const mismatched=parseEzcarozDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Ezcároz'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Ezcároz');
  assert.equal(mismatched.organization,'Ayuntamiento de Ezcároz / Ezkaroze');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseEzcarozDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Ezcároz',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseEzcarozDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Ezcároz'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseEzcarozSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE EZCÁROZ (Ezcároz - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseEzcarozDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseEzcarozDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Ezcároz',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeEzcarozCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeEzcarozCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Ezcároz / Ezkaroze rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeEzcaroz(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Ezcároz / Ezkaroze accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(EZCAROZ_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeEzcaroz(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [EZCAROZ_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...EZCAROZ_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeEzcaroz(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
