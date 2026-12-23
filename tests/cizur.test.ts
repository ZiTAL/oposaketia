import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  CIZUR_IVAP_SEARCH,
  AYUNTAMIENTO_DE_CIZUR_IVAP_SEARCH,
  CENDEA_DE_CIZUR_IVAP_SEARCH,
  AYUNTAMIENTO_DE_CENDEA_DE_CIZUR_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LA_CENDEA_DE_CIZUR_IVAP_SEARCH,
  ZIZUR_ZENDEA_IVAP_SEARCH,
  ZIZUR_ZENDEAKO_UDALA_IVAP_SEARCH,
  CENDEA_DE_CIZUR_ZIZUR_ZENDEA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_CENDEA_DE_CIZUR_ZIZUR_ZENDEA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_LA_CENDEA_DE_CIZUR_ZIZUR_ZENDEAKO_UDALA_IVAP_SEARCH,
  CIZUR_ZIZUR_ZENDEA_IVAP_SEARCH,
  ZIZUR_ZENDEA_CENDEA_DE_CIZUR_IVAP_SEARCH,
  CIZUR_IVAP_SEARCHES,
  parseCizurSearch,
  parseCizurDetail,
  dedupeCizurCalls,
  scrapeCizur,
} from '../scripts/scrapers/cizur';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/oficial-administrativo-cizur/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2024/231/15';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/cizur_oficial_adm/es_def/adjuntos/Temario_Cizur.pdf';
const municipalBasesHttp='http://cendeadecizur.es/wp-content/uploads/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE LA CENDEA DE CIZUR')=>card(
  callUrl,
  'Oficial administrativo/a',
  `Oficial administrativo/a Ofertante: ${offerer} (Cizur - Navarra) Nº Plazas: 1 Tipo de contrato: Laboral fijo Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Oficial Administrativo/a en el Ayuntamiento de la Cendea de Cizur',
  '1 plaza de Oficial Administrativo/a en el Ayuntamiento de la Cendea de Cizur Ofertante: Ayuntamiento de Cendea de Cizur (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE LA CENDEA DE CIZUR')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Oficial administrativo/a')+
  field('Puesto','Oficial administrativo/a')+
  field('Nº Plazas','1')+
  field('Clase','Laboral fijo')+
  field('Tipo de contrato','Laboral fijo')+
  field('Grupo','C')+
  field('Titulación','Título de Bachillerato, Formación Profesional de segundo grado o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico: 2, preceptivo.')+
  field('Otros requisitos','Indicados en las bases de la convocatoria.')+
  field('Presencial','Las instancias se presentarán en el Registro General durante 30 días naturales desde la publicación en el BON.')+
  field('Plazo','31/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de la Cendea de Cizur'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Bachillerato, Formación Profesional de segundo grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Oficial Administrativo/a por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Cizur IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(CIZUR_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(CIZUR_IVAP_SEARCH,/rrhhSponsor\.EQ\.CIZUR,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_CIZUR_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20CIZUR,rrhhEndDate/);
  assert.match(CENDEA_DE_CIZUR_IVAP_SEARCH,/rrhhSponsor\.EQ\.CENDEA%20DE%20CIZUR,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_CENDEA_DE_CIZUR_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20CENDEA%20DE%20CIZUR,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_LA_CENDEA_DE_CIZUR_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20LA%20CENDEA%20DE%20CIZUR,rrhhEndDate/);
  assert.match(ZIZUR_ZENDEA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ZIZUR%20ZENDEA,rrhhEndDate/);
  assert.match(ZIZUR_ZENDEAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ZIZUR%20ZENDEAKO%20UDALA,rrhhEndDate/);
  assert.match(CENDEA_DE_CIZUR_ZIZUR_ZENDEA_IVAP_SEARCH,/rrhhSponsor\.EQ\.CENDEA%20DE%20CIZUR%20%2F%20ZIZUR%20ZENDEA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_CENDEA_DE_CIZUR_ZIZUR_ZENDEA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20CENDEA%20DE%20CIZUR%20%2F%20ZIZUR%20ZENDEA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_LA_CENDEA_DE_CIZUR_ZIZUR_ZENDEAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20LA%20CENDEA%20DE%20CIZUR%20%2F%20ZIZUR%20ZENDEAKO%20UDALA,rrhhEndDate/);
  assert.match(CIZUR_ZIZUR_ZENDEA_IVAP_SEARCH,/rrhhSponsor\.EQ\.CIZUR%20%2F%20ZIZUR%20ZENDEA,rrhhEndDate/);
  assert.match(ZIZUR_ZENDEA_CENDEA_DE_CIZUR_IVAP_SEARCH,/rrhhSponsor\.EQ\.ZIZUR%20ZENDEA%20%2F%20CENDEA%20DE%20CIZUR,rrhhEndDate/);
  assert.equal(CIZUR_IVAP_SEARCHES.length,12);
  assert.ok(recurringSourceIds.includes('cizur'));
  const source=sources.find(item=>item.id==='cizur');
  assert.equal(source?.url,CIZUR_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Zizur Mayor \/ Zizur Nagusia, Zizurkil, Cendea de Olza \/ Oltza Zendea/i);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      officialHistoricalCalls?:{year:number;title:string;detailUrl?:string;detailSha256?:string;dataUrl?:string;dataSha256?:string;bulletinUrl:string;bulletinSha256:string;startDate?:string;endDate?:string;note:string}[];
      officialDataMismatch?:{year:number;catalogTitle:string;catalogSponsor:string;startDate:string;endDate:string;detailUrl:string;detailSha256:string;detailTitle:string;dataUrl:string;dataSha256:string;linkedBulletinUrl:string;linkedBulletinSha256:string;note:string};
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      municipalSitemapUrl?:string;municipalSitemapSha256?:string;municipalPostSitemapUrl?:string;municipalPostSitemapSha256?:string;
      municipalPageSitemapUrl?:string;municipalPageSitemapSha256?:string;
      municipalTransparencyUrl?:string;municipalTransparencySha256?:string;
      municipalEmploymentSearchSha256?:string;municipalEmploymentSearchRecordCount?:number;
      municipalEmploymentPromotionUrl?:string;municipalEmploymentPromotionSha256?:string;
      electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-076');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('cizur'));
  assert.equal(entry?.officialEmploymentUrl,CIZUR_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-23');
  assert.equal(review?.url,CIZUR_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,CIZUR_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['cizur']);
  assert.match(review?.priorReview??'',/2026-12-20T18:29:43Z/);
  assert.match(review?.priorReview??'',/historical-bon-call-verified-notice-board-robots-disallowed/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,CIZUR_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'c2c64d5fcd69da6892450a655cc7ea7df9b1dd9887c227fe8e89a56ef640f06b');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.CIZUR;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'9b1d1578e6df940ccaa88ac88b9b753da28b6aa6d346a8d7068b4bbf227aaa61');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,12);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'CIZUR','AYUNTAMIENTO DE CIZUR','CENDEA DE CIZUR',
    'AYUNTAMIENTO DE CENDEA DE CIZUR','AYUNTAMIENTO DE LA CENDEA DE CIZUR',
    'ZIZUR ZENDEA','ZIZUR ZENDEAKO UDALA','CENDEA DE CIZUR / ZIZUR ZENDEA',
    'AYUNTAMIENTO DE CENDEA DE CIZUR / ZIZUR ZENDEA',
    'AYUNTAMIENTO DE LA CENDEA DE CIZUR / ZIZUR ZENDEAKO UDALA',
    'CIZUR / ZIZUR ZENDEA','ZIZUR ZENDEA / CENDEA DE CIZUR',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'d65d309e1b1d61a27b764fdd5dfa6d6db0252caf47841dd2be1728a4f7066dfd');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'1d4b506f99b221aa5cafc53e6fc57f3ff9cded0de169fb05bcde44a0054c64f9');
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchSha256,'70dc553cf4f88823d3c894659149c85226528d58da33366ccf1af3404eb7e7fd');
  assert.equal(review?.ivapSearchVariants?.[11]?.allTimeSearchSha256,'a981b28f84f7981a60d48c2e81f9faeb73ade186592b5170251cc0d9b0320f43');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,5);

  const historical=review?.officialHistoricalCalls??[];
  assert.deepEqual(historical.map(row=>row.year),[2013,2016,2017,2024]);
  assert.equal(historical[0]?.detailSha256,'73764394248a79149430a1ef610e9b6d90bbbb92cba315b7cbb99d30a78a92db');
  assert.equal(historical[0]?.dataSha256,'677d5b6b507d2567779250af6ba1cdaf5518a4b9938df4b7ab9911cf204f7b73');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2013/108/30');
  assert.equal(historical[0]?.startDate,'2013-06-08');
  assert.equal(historical[0]?.endDate,'2013-06-25');
  assert.equal(historical[1]?.detailSha256,'3296b4860471cca7d907d1c37a4b411f8adde2f5482e84c5bbbcf174239cab19');
  assert.equal(historical[1]?.dataSha256,'57c0129317a8caa3b41feaebade464369611860708c356b383cb900f4a7717aa');
  assert.equal(historical[1]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2016/228/27');
  assert.equal(historical[1]?.startDate,'2016-11-28');
  assert.equal(historical[1]?.endDate,'2016-12-20');
  assert.equal(historical[2]?.detailSha256,'5d070de23efe9fd76f3be512f66c31c09f5fc014401bd88c8bff732e6ad23c35');
  assert.equal(historical[2]?.dataSha256,'2de0d36f724d1ad4876b158db70c371c54935f43057c539480007f7ad50f6bfe');
  assert.equal(historical[2]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2017/191/22');
  assert.equal(historical[2]?.startDate,'2017-10-04');
  assert.equal(historical[2]?.endDate,'2017-10-24');
  assert.equal(historical[3]?.detailSha256,'832f1cef5baa647495307b98aa5c959eb4076595ab7542adbce4772d12eca506');
  assert.equal(historical[3]?.dataSha256,'e4f9fd786a03579ba62c8661c821c6b98df4f6e5217111cbac9cdfcbc8dc0a47');
  assert.equal(historical[3]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2024/231/15');
  assert.equal(historical[3]?.bulletinSha256,'e2bfb8f4c6ac1a176f11907ebfc226256a192e0d79fb2f6598c4005574e8a563');
  assert.equal(historical[3]?.startDate,'2024-11-19');
  assert.equal(historical[3]?.endDate,'2024-12-19');

  const mismatch=review?.officialDataMismatch;
  assert.equal(mismatch?.year,2025);
  assert.match(mismatch?.catalogTitle??'',/administrativo/i);
  assert.equal(mismatch?.catalogSponsor,'Ayuntamiento de Cendea de Cizur');
  assert.equal(mismatch?.detailTitle,'Una plaza del puesto de trabajo de servicios múltiples-jardinería');
  assert.equal(mismatch?.detailUrl,'https://www.gazteaukera.euskadi.eus/webgaz00-tramite3/es/contenidos/empleo_publico/empleo_publico_1754892757099/es_def/index.shtml');
  assert.equal(mismatch?.detailSha256,'b752974b12093b3af1e66a4c2c4e9f0f4d40a524caef5c0b279373d2dadfe339');
  assert.equal(mismatch?.dataSha256,'615e1ac95d73142f7a0f5f35e22761b730d6bc544c482db588fb403c168454a6');
  assert.equal(mismatch?.linkedBulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2025/159/10');
  assert.equal(mismatch?.linkedBulletinSha256,'117e344ecdd2754054344452518a36a5cee45e202be3480e15b20784ee80db10');
  assert.match(mismatch?.note??'',/Cendea de Olza/i);

  assert.equal(review?.municipalHomepageUrl,'https://cendeadecizur.es/');
  assert.equal(review?.municipalHomepageSha256,'e1f28d5b0e36669aa73100cfde38ea7decc6387bac05c52fd4a5951b02f3a030');
  assert.equal(review?.municipalRobotsUrl,'https://cendeadecizur.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'bc73292fe843b7bdfb6cd5098adbdc15757f8f5b1d806e709da41e5cbe872985');
  assert.equal(review?.municipalSitemapUrl,'https://cendeadecizur.es/sitemap_index.xml');
  assert.equal(review?.municipalSitemapSha256,'a0b90c6719560349c126c4a4775706b1276b62d9d11ab43ab486134a5c9909ff');
  assert.equal(review?.municipalPostSitemapUrl,'https://cendeadecizur.es/post-sitemap.xml');
  assert.equal(review?.municipalPostSitemapSha256,'4753769a84bf5f9b70c4f1e37542bd3dcf0c2df73593b001732f339d0bc7574d');
  assert.equal(review?.municipalPageSitemapUrl,'https://cendeadecizur.es/page-sitemap.xml');
  assert.equal(review?.municipalPageSitemapSha256,'40d387ab55dae8480ea54084c47d42698dac0bf5cffedcd06866c074bf037eb9');
  assert.equal(review?.municipalTransparencyUrl,'https://cendeadecizur.es/ayuntamiento/transparencia/');
  assert.equal(review?.municipalTransparencySha256,'2153cc2c71d50177f134ad0a35a70c06a96bf5713121499c0d24d3691c111865');
  assert.equal(review?.municipalEmploymentSearchSha256,'610d9c977f89bfb9330d22e7fa4e7cb63091c1adacd96837e01845349a542a9c');
  assert.equal(review?.municipalEmploymentSearchRecordCount,3);
  assert.equal(review?.municipalEmploymentPromotionUrl,'https://cendeadecizur.es/2023/09/20/fomento-de-empleo-en-la-cendea-2023-2024/');
  assert.equal(review?.municipalEmploymentPromotionSha256,'fe8738b0d6bd2288125b426aaa26fc38161df1e6db29215f482ddbd80b1d9d88');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://cendeadecizur.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a5c5a9a94fdd6879a');
});

test('Cizur accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseCizurSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseCizurSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseCizurSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseCizurSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Oficial administrativo/a',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'CIZUR',
    'AYUNTAMIENTO DE CIZUR',
    'CENDEA DE CIZUR',
    'AYUNTAMIENTO DE CENDEA DE CIZUR',
    'AYUNTAMIENTO DE LA CENDEA DE CIZUR',
    'ZIZUR ZENDEA',
    'ZIZUR ZENDEAKO UDALA',
    'CENDEA DE CIZUR / ZIZUR ZENDEA',
    'AYUNTAMIENTO DE CENDEA DE CIZUR / ZIZUR ZENDEA',
    'AYUNTAMIENTO DE LA CENDEA DE CIZUR / ZIZUR ZENDEAKO UDALA',
    'CIZUR / ZIZUR ZENDEA',
    'ZIZUR ZENDEA / CENDEA DE CIZUR',
    'Ayuntamiento de Cendea de Cizur',
    'Ayuntamiento de la Cendea de Cizur (Navarra)',
    'Ayuntamiento Cendea de Cizur / Zizur Zendeako Udala',
    'Cizur (Navarra)',
  ])
    assert.equal(parseCizurSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Zizur Mayor',
    'AYUNTAMIENTO DE ZIZUR MAYOR',
    'Ayuntamiento de Zizur Mayor / Zizur Nagusia',
    'Zizurkil',
    'Ayuntamiento de Zizurkil',
    'Cendea de Olza',
    'Ayuntamiento de Cendea de Olza / Oltza Zendea',
    'Concejo de Cizur Menor',
    'Mancomunidad de la Cendea de Cizur',
    'Cizur del Campo',
    'Ayuntamiento de Cizur de Otro',
    'Cizur / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseCizurSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Cizur maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseCizurSearch(cardAdmin())[0];
  const call=parseCizurDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'cizur');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de la Cendea de Cizur');
  assert.equal(call.location,'Cizur / Zizur Zendea');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Oficial administrativo/a');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.equal(call.group,'C');
  assert.match(call.educationText,/Bachillerato/i);
  assert.deepEqual(call.acceptedQualifications,['bachiller','fp-superior']);
  assert.match(call.requirements.join(' '),/Perfil lingüístico: 2/i);
  assert.match(call.requirements.join(' '),/Registro General/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [temario,'temario'],
    [bases,'bases'],
    ['https://cendeadecizur.es/wp-content/uploads/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseCizurDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseCizurDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Zizur Mayor',
    'Ayuntamiento de Zizur Mayor',
    'Cendea de Olza',
    'Mancomunidad de la Cendea de Cizur',
    'Concejo de Cizur Menor',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseCizurDetail(detailStructured(offerer),listing,now),offerer);
});

test('Cizur keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseCizurSearch(cardLegacy())[0];
  const mismatched=parseCizurDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de la Cendea de Cizur'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Oficial Administrativo/a en el Ayuntamiento de la Cendea de Cizur');
  assert.equal(mismatched.organization,'Ayuntamiento de la Cendea de Cizur');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseCizurDetail(legacyDetail({heading:'1 plaza de Oficial Administrativo/a en el Ayuntamiento de la Cendea de Cizur',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseCizurDetail(legacyDetail({heading:'1 plaza de Oficial Administrativo/a en el Ayuntamiento de la Cendea de Cizur'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Bachillerato/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseCizurSearch(card(
    callUrl,
    'Oficial administrativo/a',
    'Oficial administrativo/a Ofertante: AYUNTAMIENTO DE LA CENDEA DE CIZUR (Cizur - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseCizurDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseCizurDetail(legacyDetail({heading:'1 plaza de Oficial Administrativo/a en el Ayuntamiento de la Cendea de Cizur',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeCizurCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeCizurCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Cizur rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeCizur(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Cizur accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(CIZUR_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeCizur(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [CIZUR_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [AYUNTAMIENTO_DE_CIZUR_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [CENDEA_DE_CIZUR_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_CENDEA_DE_CIZUR_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_LA_CENDEA_DE_CIZUR_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ZIZUR_ZENDEA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ZIZUR_ZENDEAKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [CENDEA_DE_CIZUR_ZIZUR_ZENDEA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_CENDEA_DE_CIZUR_ZIZUR_ZENDEA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_LA_CENDEA_DE_CIZUR_ZIZUR_ZENDEAKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [CIZUR_ZIZUR_ZENDEA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ZIZUR_ZENDEA_CENDEA_DE_CIZUR_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeCizur(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Oficial administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
