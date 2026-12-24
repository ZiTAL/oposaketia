import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  IZALZU_IVAP_SEARCH,
  ITZALTZU_IVAP_SEARCH,
  IZALZU_ITZALTZU_IVAP_SEARCH,
  IZALZU_ITZALTZU_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_IZALZU_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ITZALTZU_IVAP_SEARCH,
  AYUNTAMIENTO_DE_IZALZU_ITZALTZU_IVAP_SEARCH,
  AYUNTAMIENTO_DE_IZALZU_ITZALTZU_UNSPACED_IVAP_SEARCH,
  IZALZUKO_UDALA_IVAP_SEARCH,
  ITZALTZUKO_UDALA_IVAP_SEARCH,
  UDALA_DE_IZALZU_IVAP_SEARCH,
  UDALA_DE_ITZALTZU_IVAP_SEARCH,
  IZALZU_IVAP_SEARCHES,
  parseIzalzuSearch,
  parseIzalzuDetail,
  dedupeIzalzuCalls,
  scrapeIzalzu,
} from '../scripts/scrapers/izalzu';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/empelado-servicios-multiples-izalzu/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2014/119/Anuncio-28/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/izalzu_aux_adm/es_def/adjuntos/Temario_Izalzu.pdf';
const municipalBasesHttp='https://izalzuitzaltzu.com/wp-content/uploads/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE IZALZU')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Izalzu - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Izalzu',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Izalzu Ofertante: Ayuntamiento de Izalzu (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE IZALZU / ITZALTZU')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Izalzu'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Izalzu / Itzaltzu IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(IZALZU_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(IZALZU_IVAP_SEARCH,/rrhhSponsor\.EQ\.IZALZU,rrhhEndDate/);
  assert.match(ITZALTZU_IVAP_SEARCH,/rrhhSponsor\.EQ\.ITZALTZU,rrhhEndDate/);
  assert.match(IZALZU_ITZALTZU_IVAP_SEARCH,/rrhhSponsor\.EQ\.IZALZU%20%2F%20ITZALTZU,rrhhEndDate/);
  assert.match(IZALZU_ITZALTZU_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.IZALZU%2FITZALTZU,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_IZALZU_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20IZALZU,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ITZALTZU_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ITZALTZU,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_IZALZU_ITZALTZU_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20IZALZU%20%2F%20ITZALTZU,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_IZALZU_ITZALTZU_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20IZALZU%2FITZALTZU,rrhhEndDate/);
  assert.match(IZALZUKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.IZALZUKO%20UDALA,rrhhEndDate/);
  assert.match(ITZALTZUKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ITZALTZUKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_IZALZU_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20IZALZU,rrhhEndDate/);
  assert.match(UDALA_DE_ITZALTZU_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20ITZALTZU,rrhhEndDate/);
  assert.equal(IZALZU_IVAP_SEARCHES.length,12);
  assert.ok(recurringSourceIds.includes('izalzu'));
  const source=sources.find(item=>item.id==='izalzu');
  assert.equal(source?.url,IZALZU_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Sociales -Salazar y Navascués-/);
  assert.match(source?.coverage??'',/IZALZUKO UDALA/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;note?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;note?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalWebsiteUrl?:string;municipalWebsiteNote?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;
      municipalAyuntamientoUrl?:string;municipalAyuntamientoSha256?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      municipalSitemapUrl?:string;municipalSitemapSha256?:string;
      municipalPostsApiUrl?:string;municipalPostsApiSha256?:string;
      municipalPagesApiUrl?:string;municipalPagesApiSha256?:string;
      municipalCategoriesApiUrl?:string;municipalCategoriesApiSha256?:string;
      municipalMediaApiUrl?:string;municipalMediaApiSha256?:string;
      municipalNotices?:{title:string;url:string;sha256:string;note:string}[];
      municipalSeatNote?:string;municipalEmploymentListingNote?:string;
      bonSearch?:{
        url:string;classification:string;
        municipalOrganoResults:number;municipalTitleResults:number;
        organoQueries:{label:string;results:number;sha256:string}[];
        titleQueries:{label:string;results:number;sha256:string}[];
        municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];
        municipalTitleNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];
        note:string;
      };
      officialHistoricalCalls?:{year:number;title:string;bulletinUrl:string;bulletinSha256:string;noticeCode:string;publishedAt?:string;applicationPeriodNote?:string;jointEmployer?:boolean;note:string}[];
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-133');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('izalzu'));
  assert.equal(entry?.officialEmploymentUrl,IZALZU_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  assert.match(entry?.note??'',/izalzuitzaltzu\.com/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,IZALZU_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,IZALZU_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['izalzu']);
  assert.match(review?.priorReview??'',/2026-12-01T05:35:11Z/);
  assert.match(review?.priorReview??'',/no-direct-employment-source-or-municipal-selection-call-verified/);
  assert.match(review?.priorReview??'',/2026\/193\/15/);
  assert.match(review?.priorReview??'',/2026\/198\/46/);
  assert.match(review?.note??'',/twelve exact sponsor labels/);
  assert.match(review?.note??'',/Mancomunidad de Aguas Arratoz/);
  assert.match(review?.note??'',/No dedicated Izalzu-only reusable municipal employment listing was verified/);
  assert.match(review?.note??'',/BON 2026\/12\/39/);
  assert.match(review?.note??'',/BON 2024\/75\/51/);
  assert.match(review?.note??'',/BON 2006\/120\/43/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,IZALZU_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'2f5ffb68d9127cc14a92799c20bc65092da182fbc282e6c40522822224369569');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.IZALZU;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'42811e42c5ae7ad06e3f28d651b94e951b474d2af1ecd90bb78f2b6e909d408e');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,12);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'IZALZU','ITZALTZU','IZALZU / ITZALTZU','IZALZU/ITZALTZU',
    'AYUNTAMIENTO DE IZALZU','AYUNTAMIENTO DE ITZALTZU',
    'AYUNTAMIENTO DE IZALZU / ITZALTZU','AYUNTAMIENTO DE IZALZU/ITZALTZU',
    'IZALZUKO UDALA','ITZALTZUKO UDALA','UDALA DE IZALZU','UDALA DE ITZALTZU',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'662609d6a02607200147dec4614f98dbd19f67d84ec2928266c36900360db3ee');
  assert.equal(review?.ivapSearchVariants?.[7]?.allTimeSearchSha256,'b09437d0c5e038a2d5ba12d60ee8c919c14774479a5f1046271d1cd6b1bf00c5');
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchSha256,'0dd8d8b18d34df5cdbed9f7a9091fc8854af81a28e55fce9e6f920c1608615a7');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  assert.equal(review?.directoryUrl,'https://www.navarra.es/es/buscador-de-entidades-locales/-/detalle/2275');
  assert.equal(review?.directorySha256,'2c487c7c94e09cd73f1dcdb68980d66d532c6959e71c434e5136586ba80e61e7');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalWebsiteUrl,'https://izalzuitzaltzu.com/');
  assert.match(review?.municipalWebsiteNote??'',/official municipal email domain/);
  assert.equal(review?.municipalHomepageUrl,'https://izalzuitzaltzu.com/');
  assert.equal(review?.municipalHomepageSha256,'f21271e3d08122209b2b2037b2e34bb8beda2bc766e7aacb9b69e144f457ea88');
  assert.equal(review?.municipalAyuntamientoUrl,'https://izalzuitzaltzu.com/ayuntamiento/');
  assert.equal(review?.municipalAyuntamientoSha256,'ae38833e03c5b6b3bc1f7f17637605d8535917ae96bdfbc4d3088e086fc35e6a');
  assert.equal(review?.municipalRobotsUrl,'https://izalzuitzaltzu.com/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'4bc802a0fac817316f123e6deb6cf41dd2004bbdd7f88a0fabd073b38bda2cde');
  assert.equal(review?.municipalSitemapUrl,'https://izalzuitzaltzu.com/sitemap.xml');
  assert.equal(review?.municipalSitemapSha256,'8fcc55cf762c187385b171c2bcbf73c7a8b1121b0ab2d6e8b795ef9432672aee');
  assert.equal(review?.municipalPostsApiUrl,'https://izalzuitzaltzu.com/wp-json/wp/v2/posts?per_page=100');
  assert.equal(review?.municipalPostsApiSha256,'10dd98e7b8fbddfeb5507a38206094ea84c830fd3441189988968cff0d419e88');
  assert.equal(review?.municipalPagesApiUrl,'https://izalzuitzaltzu.com/wp-json/wp/v2/pages?per_page=100');
  assert.equal(review?.municipalPagesApiSha256,'0f78332b934830616905b5d685684319c3dc7cbdaa5a3e5b51afeb79b05583b4');
  assert.equal(review?.municipalCategoriesApiUrl,'https://izalzuitzaltzu.com/wp-json/wp/v2/categories?per_page=100');
  assert.equal(review?.municipalCategoriesApiSha256,'be75eb5e11f7d288970de961eec6bd36727cd7d2668d6324a076a7d6fea59ae6');
  assert.equal(review?.municipalMediaApiUrl,'https://izalzuitzaltzu.com/wp-json/wp/v2/media?per_page=100');
  assert.equal(review?.municipalMediaApiSha256,'2f175a98438a951f5206b99e7f8abb52773998284e5aefa96b4347e214d268cf');
  assert.equal(review?.municipalNotices?.length,2);
  assert.deepEqual(review?.municipalNotices?.map(row=>row.title),['TRABAJOS FORESTALES','APROBACIÓN PROYECTO OBRAS DE REFORMA DE CASA CONSISTORIAL']);
  assert.deepEqual(review?.municipalNotices?.map(row=>row.sha256),[
    '24dbdb8e5f6f44203bfd8642ba09ed871667a7795ed7c5bc25f530a9680a6bbc',
    '61545d93161d88d6067c5e7c9f6a7fc955dc689e6ddbe26aaffdd93f19fc606a',
  ]);
  assert.match(review?.municipalNotices?.[0]?.note??'',/Contract award/);
  assert.match(review?.municipalNotices?.[0]?.note??'',/not a staff selection call/);
  assert.match(review?.municipalSeatNote??'',/Próximamente/);
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated Izalzu-only reusable municipal employment listing was verified/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,8);
  assert.equal(bon?.municipalTitleResults,3);
  assert.deepEqual(bon?.organoQueries?.map(row=>[row.label,row.results]),[['IZALZU',8],['ITZALTZU',0]]);
  assert.deepEqual(bon?.titleQueries?.map(row=>[row.label,row.results]),[['IZALZU',3],['ITZALTZU',0]]);
  assert.equal(bon?.organoQueries?.[0]?.sha256,'9c9d690b2343c7345723b896eae60b46f1022347eb9eca8bc9d0d14fc8f37db6');
  assert.equal(bon?.titleQueries?.[0]?.sha256,'c21b77e2b8bd84e24b8fcb10fe2d9b8608b899e9b24b59648d56c948c34a4318');
  assert.equal(bon?.municipalOrganoNotices?.length,8);
  assert.deepEqual(bon?.municipalOrganoNotices?.map(row=>row.noticeCode),[
    'L0916611','L0912908','L0814152','L0812509','L0811473','L0807509','L0804466','L0708539',
  ]);
  assert.equal(bon?.municipalOrganoNotices?.[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2009/76/51');
  assert.equal(bon?.municipalOrganoNotices?.[0]?.sha256,'f295cfb401a7000352ab2985d24b3f584ec7202db358e63b691f89752be80bba');
  assert.match(bon?.municipalOrganoNotices?.[0]?.note??'',/not an open selection call/);
  assert.equal(bon?.municipalTitleNotices?.length,3);
  assert.deepEqual(bon?.municipalTitleNotices?.map(row=>row.noticeCode),['L0619869','L0617828','L0615439']);
  assert.match(bon?.municipalTitleNotices?.[2]?.note??'',/joint historical call/);
  assert.match(bon?.note??'',/2005\/50\/84/);
  assert.match(bon?.note??'',/L0510251/);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,3);
  assert.deepEqual(historical.map(row=>row.noticeCode),['L2404911','L2517257','L0615439']);
  assert.equal(historical[0]?.year,2024);
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2024/75/51');
  assert.equal(historical[0]?.bulletinSha256,'9ac176c63236e39c9d722340a01339261104a74a12e99935f1841a20224fc544');
  assert.equal(historical[0]?.publishedAt,'2024-04-15');
  assert.match(historical[0]?.applicationPeriodNote??'',/Fifteen business days/);
  assert.match(historical[0]?.note??'',/Reglamento número 3\/1995/);
  assert.equal(historical[1]?.year,2026);
  assert.equal(historical[1]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2026/12/39');
  assert.equal(historical[1]?.bulletinSha256,'1d0e0b1aebb5a1d34af23fda3f28547ac422fd45ba5618d014683f4cc1637303');
  assert.equal(historical[1]?.publishedAt,'2026-01-19');
  assert.match(historical[1]?.note??'',/closed/);
  assert.equal(historical[2]?.year,2006);
  assert.equal(historical[2]?.jointEmployer,true);
  assert.equal(historical[2]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2006/120/43');
  assert.equal(historical[2]?.bulletinSha256,'44a16774fb4fd6c22de7aabe8b3f4940ef6656b768ee4ed990e9672cfe62a446');
  assert.equal(historical[2]?.publishedAt,'2006-10-06');
  assert.match(historical[2]?.note??'',/Esparza de Salazar/);
});

test('Izalzu / Itzaltzu accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseIzalzuSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseIzalzuSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseIzalzuSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseIzalzuSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'IZALZU',
    'ITZALTZU',
    'IZALZU / ITZALTZU',
    'IZALZU/ITZALTZU',
    'AYUNTAMIENTO DE IZALZU',
    'AYUNTAMIENTO DE ITZALTZU',
    'AYUNTAMIENTO DE IZALZU / ITZALTZU',
    'AYUNTAMIENTO DE IZALZU/ITZALTZU',
    'IZALZUKO UDALA',
    'ITZALTZUKO UDALA',
    'UDALA DE IZALZU',
    'UDALA DE ITZALTZU',
    'Ayuntamiento de Izalzu / Itzaltzu',
    'Izalzu / Itzaltzu (Navarra)',
    'Ayuntamiento de Izalzu / Itzaltzu (Navarra)',
    'Izalzuko Udala',
    'Itzaltzuko Udala',
    'Ayuntamiento de la Villa de Izalzu',
  ])
    assert.equal(parseIzalzuSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Aguas Arratoz',
    'Mancomunidad de Residuos Sólidos Esca-Salazar / Eska-Zaraitzu Hondakin Solidoen Mankomunitatea',
    'Mancomunidad de Servicios Sociales -Salazar y Navascués-',
    'Universidad del Valle de Salazar',
    'Junta General del Valle de Salazar',
    'Ayuntamiento de Ochagavía / Otsagabia',
    'Ayuntamiento de Ezcároz / Ezkaroze',
    'Ayuntamiento de Esparza de Salazar / Espartza Zaraitzu',
    'Ayuntamiento de Gallués / Galoze',
    'Ayuntamiento de Güesa / Gorza',
    'Ayuntamiento de Sarriés / Sartze',
    'Ayuntamiento de Jaurrieta',
    'Ayuntamiento de Oronz / Orontze',
    'Agrupación de Ayuntamientos de Ezcároz, Jaurrieta y Oronz',
    'Concejo de Izalzu',
    'Izalzu del Campo',
    'Ayuntamiento de Izalzu de Otro',
    'Izalzu / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseIzalzuSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Izalzu / Itzaltzu maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseIzalzuSearch(cardAdmin())[0];
  const call=parseIzalzuDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'izalzu');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Izalzu / Itzaltzu');
  assert.equal(call.location,'Izalzu / Itzaltzu');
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
    ['https://izalzuitzaltzu.com/wp-content/uploads/bases.pdf','bases'],
    [bases,'bases'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2014/119/Anuncio-28/','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseIzalzuDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseIzalzuDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Mancomunidad de Aguas Arratoz',
    'Mancomunidad de Servicios Sociales -Salazar y Navascués-',
    'Universidad del Valle de Salazar',
    'Ayuntamiento de Ochagavía / Otsagabia',
    'Ayuntamiento de Esparza de Salazar / Espartza Zaraitzu',
    'Concejo de Izalzu',
    'Ayuntamiento de Izalzu de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseIzalzuDetail(detailStructured(offerer),listing,now),offerer);
});

test('Izalzu / Itzaltzu keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseIzalzuSearch(cardLegacy())[0];
  const mismatched=parseIzalzuDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Izalzu'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Izalzu');
  assert.equal(mismatched.organization,'Ayuntamiento de Izalzu / Itzaltzu');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseIzalzuDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Izalzu',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseIzalzuDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Izalzu'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseIzalzuSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE IZALZU (Izalzu - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseIzalzuDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseIzalzuDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Izalzu',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeIzalzuCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeIzalzuCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Izalzu / Itzaltzu rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeIzalzu(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Izalzu / Itzaltzu accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(IZALZU_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeIzalzu(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [IZALZU_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...IZALZU_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeIzalzu(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
