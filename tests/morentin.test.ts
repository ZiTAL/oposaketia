import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  MORENTIN_HOME,
  MORENTIN_POSTS_API,
  parseMorentinPosts,
  scrapeMorentin,
} from '../scripts/scrapers/morentin';
import {
  MORENTIN_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MORENTIN_IVAP_SEARCH,
  MORENTINGO_UDALA_IVAP_SEARCH,
  UDALA_DE_MORENTIN_IVAP_SEARCH,
  MORENTIN_MORENTIN_IVAP_SEARCH,
  MORENTIN_MORENTIN_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MORENTIN_MORENTIN_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MORENTIN_MORENTIN_UNSPACED_IVAP_SEARCH,
  MORENTIN_IVAP_SEARCHES,
  parseMorentinSearch,
  parseMorentinDetail,
  scrapeMorentinIvap,
} from '../scripts/scrapers/morentin-ivap';
import type {OfficialClient} from '../scripts/scrapers/http';
import {hash} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const post=(id:number,date:string,title:string,body:string)=>({
  id,
  date,
  link:`${MORENTIN_HOME}?p=${id}`,
  title:{rendered:title},
  content:{rendered:body,protected:false},
});

test('Morentin discovers municipal employment notices from its official WordPress feed',()=>{
  const now='2026-12-28T00:00:00Z';
  const september=post(535,'2026-09-28T11:01:07','CONTRATACIÓN EXTRAORDINARIA DE PEÓN DE SERVICIOS MÚLTIPLES (MANTENIMIENTO DE EDIFICIOS Y ESPACIOS PUBLICOS)',
    '<figure class="wp-block-image"><img src="https://www.morentin.es/wp-content/uploads/2026/09/BANDO-OFERTA-PEONES.png" alt="" /></figure>');
  const march=post(506,'2026-03-16T08:40:57','CONTRATACION PEON DE MANTENIMIENTO DE EDIFICIOS Y ESPACIOS PUBLICOS',
    '<p>CONTRATACION PEON DE MANTENIMIENTO DE EDIFICIOS Y ESPACIOS PUBLICOS</p><figure class="wp-block-image"><img src="https://www.morentin.es/wp-content/uploads/2026/03/BANDO-OFERTA-PEONES-1.png" alt="BANDO OFERTA PEONES" /></figure>');
  const future=post(600,'2026-12-20T09:00:00','Convocatoria para la contratación temporal de peón de servicios múltiples',`
    <p>El Ayuntamiento de Morentin convoca una plaza temporal.</p>
    <img src="https://www.morentin.es/wp-content/uploads/2026/12/BANDO-PEON.png" alt="Bando peón" />
    <a href="http://www.morentin.es/wp-content/uploads/2026/12/BASES-PEON.pdf#page=2">Bases oficiales</a>
    <a href="https://example.com/falsa-bases.pdf">Bases externas</a>`);
  const skipped=[
    post(529,'2026-09-02T08:20:36','Periodo de pago voluntario de las contribuciones 2026','<img src="https://www.morentin.es/wp-content/uploads/2026/09/bando-contribucion.png" alt="" />'),
    post(517,'2026-03-25T12:54:08','BANDO ARRENDAMIENTO VIVIENDA DE LAS ESCUELAS','<p>Arrendamiento de vivienda.</p>'),
    post(512,'2026-03-25T11:27:31','Subvencion Renovación pavimento fuente y mobiliario urbano','<p>Subvención.</p>'),
    post(700,'2026-12-01T09:00:00','Contratación temporal de auxiliar administrativo','<p>La Mancomunidad de Ayuntamientos de Aberin, Arellano y Morentin convoca una plaza.</p>'),
    post(701,'2026-12-01T09:00:00','Bando de empleo del Ayuntamiento de Arellano','<p>El Ayuntamiento de Arellano contrata un peón.</p>'),
  ];
  const old=post(400,'2024-01-10T09:00:00','Contratación de peón de servicios múltiples','<img src="https://www.morentin.es/wp-content/uploads/2024/01/bando.png" alt="Bando" />');
  const calls=parseMorentinPosts([september,march,future,...skipped,old],now);
  assert.equal(calls.length,3);
  const [septemberCall,marchCall,futureCall]=calls;
  assert.equal(septemberCall.sourceId,'morentin');
  assert.equal(septemberCall.organization,'Ayuntamiento de Morentin');
  assert.equal(septemberCall.location,'Morentin');
  assert.equal(septemberCall.province,'Navarra');
  assert.equal(septemberCall.category,'Servicios');
  assert.equal(septemberCall.title,'CONTRATACIÓN EXTRAORDINARIA DE PEÓN DE SERVICIOS MÚLTIPLES (MANTENIMIENTO DE EDIFICIOS Y ESPACIOS PUBLICOS)');
  assert.equal(septemberCall.deadline,null);
  assert.equal(septemberCall.status,'Pendiente de confirmar');
  assert.match(septemberCall.description,/No se calculan plazos relativos/);
  assert.match(septemberCall.description,/Servicio Navarro de Empleo/);
  assert.deepEqual(septemberCall.documents.map(doc=>[doc.kind,doc.url]),[
    ['guia','https://www.morentin.es/wp-content/uploads/2026/09/BANDO-OFERTA-PEONES.png'],
  ]);
  assert.equal(marchCall.title,'CONTRATACION PEON DE MANTENIMIENTO DE EDIFICIOS Y ESPACIOS PUBLICOS');
  assert.equal(marchCall.documents.length,1);
  assert.equal(marchCall.documents[0]?.title,'BANDO OFERTA PEONES');
  assert.equal(marchCall.documents[0]?.url,'https://www.morentin.es/wp-content/uploads/2026/03/BANDO-OFERTA-PEONES-1.png');
  assert.equal(futureCall.deadline,null);
  assert.equal(futureCall.status,'Pendiente de confirmar');
  assert.deepEqual(futureCall.documents.map(doc=>[doc.kind,doc.url]),[
    ['guia','https://www.morentin.es/wp-content/uploads/2026/12/BANDO-PEON.png'],
    ['bases','https://www.morentin.es/wp-content/uploads/2026/12/BASES-PEON.pdf'],
  ]);
  assert.equal(parseMorentinPosts([september],'2027-09-29T00:00:00Z').length,0);
  assert.equal(parseMorentinPosts([september],'2026-09-27T00:00:00Z').length,0);
});

test('Morentin rejects malformed municipal feeds and keeps official same-origin documents only',()=>{
  const now='2026-12-28T00:00:00Z';
  const base=post(800,'2026-12-20T09:00:00','Oferta de empleo: peón','<p>El Ayuntamiento de Morentin oferta una plaza.</p>');
  assert.throws(()=>parseMorentinPosts({error:'Unavailable'},now));
  assert.throws(()=>parseMorentinPosts([base,{...base}],now),/repeats a published notice/);
  assert.throws(()=>parseMorentinPosts([{...base,date:'not-a-date'}],now),/Invalid Morentin publication date/);
  assert.throws(()=>parseMorentinPosts([{...base,link:'https://example.org/?p=800'}],now),/Unexpected Morentin publication URL/);
  assert.throws(()=>parseMorentinPosts([{...base,link:'https://www.morentin.es/?p=800#x'}],now),/Unexpected Morentin publication URL/);
  const external=post(801,'2026-12-20T09:00:00','Oferta de empleo: peón',`
    <p>El Ayuntamiento de Morentin oferta una plaza.</p>
    <a href="https://example.com/bases.pdf">Bases</a>
    <a href="https://www.morentin.es/noticias/aviso/">Bases</a>
    <img src="https://example.com/bando.png" alt="Bando" />`);
  assert.equal(parseMorentinPosts([external],now)[0]?.documents.length,0);
});

test('Morentin reads the official WordPress posts feed in a rolling 365-day window and hashes image notices',async()=>{
  const now='2026-12-28T00:00:00Z';
  const requested:string[]=[];
  const empty={text:async(url:string)=>{
    requested.push(url);
    assert.equal(new URL(url).origin,MORENTIN_HOME.slice(0,-1));
    return '[]';
  }} as unknown as OfficialClient;
  assert.deepEqual(await scrapeMorentin(empty,now,()=>{}),[]);
  assert.equal(requested.length,1);
  const url=new URL(requested[0]);
  assert.equal(url.pathname,'/index.php');
  assert.equal(url.searchParams.get('rest_route'),'/wp/v2/posts');
  assert.equal(url.searchParams.get('after'),'2025-12-28T00:00:00.000Z');
  assert.equal(url.searchParams.get('per_page'),'100');
  assert.equal(url.searchParams.get('page'),'1');
  assert.equal(url.searchParams.get('orderby'),'date');
  assert.equal(url.searchParams.get('order'),'desc');
  assert.equal(url.searchParams.get('_fields'),'id,date,link,title,content');

  const png=Buffer.from([137,80,78,71,13,10,26,10,1,2,3]);
  const imageUrl='https://www.morentin.es/wp-content/uploads/2026/12/BANDO-PEON.png';
  const inside=post(900,'2026-12-20T09:00:00','Convocatoria para la contratación temporal de peones','<img src="'+imageUrl+'" alt="Bando peones" />');
  const warnings:string[]=[];
  const feed={
    text:async()=>JSON.stringify([inside]),
    get:async()=>({body:png,type:'image/png'}),
  } as unknown as OfficialClient;
  const calls=await scrapeMorentin(feed,now,message=>warnings.push(message));
  assert.equal(warnings.length,0);
  assert.deepEqual(calls.map(call=>[call.title,call.status,call.deadline]),[['Convocatoria para la contratación temporal de peones','Pendiente de confirmar',null]]);
  assert.equal(calls[0]?.documents[0]?.sha256,hash(png));
  assert.equal(calls[0]?.documents[0]?.checkedAt,now);
  assert.match(calls[0]?.sourceHash??'',/^[a-f0-9]{64}$/);
  assert.equal(MORENTIN_POSTS_API,'https://www.morentin.es/index.php?rest_route=/wp/v2/posts');
});

test('Morentin IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(MORENTIN_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'MORENTIN','AYUNTAMIENTO%20DE%20MORENTIN','MORENTINGO%20UDALA','UDALA%20DE%20MORENTIN',
    'MORENTIN%20%2F%20MORENTIN','MORENTIN%2FMORENTIN',
    'AYUNTAMIENTO%20DE%20MORENTIN%20%2F%20MORENTIN','AYUNTAMIENTO%20DE%20MORENTIN%2FMORENTIN',
  ];
  const urls=[
    MORENTIN_IVAP_SEARCH,AYUNTAMIENTO_DE_MORENTIN_IVAP_SEARCH,MORENTINGO_UDALA_IVAP_SEARCH,UDALA_DE_MORENTIN_IVAP_SEARCH,
    MORENTIN_MORENTIN_IVAP_SEARCH,MORENTIN_MORENTIN_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_MORENTIN_MORENTIN_IVAP_SEARCH,AYUNTAMIENTO_DE_MORENTIN_MORENTIN_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(MORENTIN_IVAP_SEARCHES.length,8);
  assert.deepEqual([...MORENTIN_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('morentin'));
  assert.ok(recurringSourceIds.includes('morentin-ivap'));
  const municipalSource=sources.find(item=>item.id==='morentin');
  assert.equal(municipalSource?.url,'https://www.morentin.es/index.php?rest_route=/wp/v2/posts');
  assert.match(municipalSource?.coverage??'',/WordPress/);
  assert.match(municipalSource?.coverage??'',/Mancomunidad de Ayuntamientos de Aberin, Arellano y Morentin/);
  const ivapSource=sources.find(item=>item.id==='morentin-ivap');
  assert.equal(ivapSource?.url,MORENTIN_IVAP_SEARCH);
  assert.match(ivapSource?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(ivapSource?.coverage??'',/Mancomunidad de Personal de Aberin-Arellano-Morentin/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<Record<string,any>>;
  const entry=entries.find(item=>item.id==='municipality-navarra-174');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('morentin'));
  assert.ok(entry?.sourceIds.includes('morentin-ivap'));
  assert.equal(entry?.officialEmploymentUrl,'https://www.morentin.es/index.php?rest_route=/wp/v2/posts');
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/zortzi babesle-izen zehatzetarako/);
  assert.match(entry?.note??'',/PDF sinatua/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,'https://www.morentin.es/index.php?rest_route=/wp/v2/posts');
  assert.equal(review?.officialEmploymentSourceUrl,'https://www.morentin.es/index.php?rest_route=/wp/v2/posts');
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['morentin','morentin-ivap']);
  assert.match(review?.priorReview??'',/2026-12-02/);
  assert.match(review?.priorReview??'',/municipal-hiring-notices-found-selection-documents-unverified/);
  assert.equal(review?.municipalHomepageUrl,'https://www.morentin.es/');
  assert.equal(review?.municipalHomepageSha256,'1d7db71fd411f5ec7ccf153a7843aa6d5fb2b5d88a9b7ffb9abbd380191672b1');
  assert.equal(review?.municipalHomepageOutcome,'http-200-https-accessible-2026-12-28');
  assert.equal(review?.municipalRobotsUrl,'https://www.morentin.es/robots.txt');
  assert.equal(review?.municipalRobotsHttpStatus,404);
  assert.equal(review?.municipalRobotsSha256,'c4b07931b3fc37bc80d56a367783e7fa7c04ced4befec7f57ed079c38c960400');
  assert.equal(review?.municipalPostsApiUrl,'https://www.morentin.es/index.php?rest_route=/wp/v2/posts&per_page=100');
  assert.equal(review?.municipalPostsApiSha256,'e64d37dc75a8b17cf78a12a7fbfb66f131454fe6ca2df283cd954fc246b6900f');
  assert.equal(review?.municipalPostCount,16);
  assert.equal(review?.municipalCategoriesApiSha256,'6c51bcdbc6ebfa661ef8ca659ba0617b3b017bdcc77c639befc6cec15f68a42e');
  assert.equal(review?.municipalCategoryCount,1);
  assert.equal(review?.municipalNoticeCategoryId,1);
  assert.equal(review?.municipalNoticeCategoryName,'Noticias');
  assert.equal(review?.municipalPagesApiSha256,'4990e1b3ffe5db662d38b2256dc98afef4ca9b7c074a6f00742220149988a3de');
  assert.equal(review?.municipalPageCount,18);
  assert.equal(review?.municipalMediaApiSha256,'a90d70e3fb3838f75030edf360aaf6b2623d7b67a17cfe17923697a781125148');
  assert.equal(review?.municipalMediaCount,98);
  assert.equal(review?.listingWindowDays,365);
  assert.equal(review?.listingSnapshotUrl,'https://www.morentin.es/index.php?rest_route=%2Fwp%2Fv2%2Fposts&per_page=100&after=2025-12-28T00:00:00&_fields=id%2Cdate%2Clink%2Ctitle%2Ccontent');
  assert.equal(review?.listingSnapshotSha256,'3aeca42f7d253153432918f75dc9b5fb6688a9b2affa290e255d5df52021aa9b');
  assert.equal(review?.listingSnapshotCount,6);
  assert.equal(review?.verifiedCalls?.length,2);
  assert.equal(review?.verifiedCalls?.[0]?.id,535);
  assert.equal(review?.verifiedCalls?.[0]?.publishedAt,'2026-09-28');
  assert.equal(review?.verifiedCalls?.[0]?.postContentSha256,'39d4164ad677299c40cc576755912f416a322aa109d41fc275e92259e497c1e0');
  assert.equal(review?.verifiedCalls?.[0]?.deadline,null);
  assert.equal(review?.verifiedCalls?.[0]?.documents?.[0]?.sha256,'8a8beeedc198cc7ee47009a85b2a76a9bca47bc75fe7d9f106469c680dce39b8');
  assert.equal(review?.verifiedCalls?.[1]?.id,506);
  assert.equal(review?.verifiedCalls?.[1]?.publishedAt,'2026-03-16');
  assert.equal(review?.verifiedCalls?.[1]?.postContentSha256,'a37db24ebe086fecfd1d95a01b2c67f4ca56163822afcc4b6bd528b3928cdc62');
  assert.equal(review?.verifiedCalls?.[1]?.documents?.[0]?.sha256,'b9adb232f35362b92d121f988100f10f93eb2fdee2ba463f9adc54163b29dbdc');
  assert.equal(review?.verifiedCalls?.[1]?.unlinkedMediaUrl,'https://www.morentin.es/wp-content/uploads/2026/03/BANDO-OFERTA-PEONES.pdf');
  assert.equal(review?.verifiedCalls?.[1]?.unlinkedMediaSha256,'52909473b88949d782bbf10e7be67bf5a718599f723d3fd39b34c8f2c597e9a4');
  assert.equal(review?.verifiedCalls?.[1]?.unlinkedMediaPages,1);
  assert.match(review?.note??'',/Ana Ormaeche Ormaechea/);
  assert.match(review?.note??'',/Mancomunidad de Ayuntamientos de Aberin, Arellano y Morentin/);
  assert.match(review?.municipalEmploymentListingNote??'',/rolling 365-day window/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,MORENTIN_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'18c6eccf7cd9bf91e8eb04c315619c077c3028bfe3be07168f48ab543e5c7ea3');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.MORENTIN;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'87b0d639cb571c774ae30cd53eaf028a8c4cb437483e30f4e0fb7bf72427af0c');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapSearchVariants?.length,8);
  assert.deepEqual(review?.ivapSearchVariants?.map((row:any)=>row.label),[
    'MORENTIN','AYUNTAMIENTO DE MORENTIN','MORENTINGO UDALA','UDALA DE MORENTIN',
    'MORENTIN / MORENTIN','MORENTIN/MORENTIN','AYUNTAMIENTO DE MORENTIN / MORENTIN','AYUNTAMIENTO DE MORENTIN/MORENTIN',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
    assert.ok(variant.activeSearchUrl.includes('rrhhEndDate.GTE.TODAY'));
    assert.ok(!variant.allTimeSearchUrl.includes('rrhhEndDate'));
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'b88efd074fd0b7088b4b670ffcfb6068943b95cd7d10dab2b6b0aebd9531b733');
  assert.equal(review?.ivapSearchVariants?.[7]?.allTimeSearchSha256,'14e3d76f6bf6d392472cd2e5745546a453e8da89c0f0e1a2350cc1ec300ce5f7');
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,14);
  assert.equal(bon?.municipalTitleResults,2);
  assert.equal(bon?.organoSearchSha256,'76383c26f8ec535986259a32bf88d3f29feb388f7e5afc4d4156844bd44dc1c6');
  assert.equal(bon?.titleSearchSha256,'4e57cf1625df7c300b58c956aa3dfb0d2dad9c7e25e524a79106db083b27a6e3');
  assert.equal(bon?.municipalOrganoNotices.length,14);
  assert.equal(bon?.municipalOrganoNotices.filter((row:any)=>row.organizer==='MORENTIN').length,10);
  assert.equal(bon?.municipalOrganoNotices.filter((row:any)=>row.organizer.startsWith('MANCOMUNIDAD')).length,4);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2024/20/59');
  assert.equal(bon?.municipalOrganoNotices[0]?.noticeCode,'L2400627');
  assert.equal(bon?.municipalTitleNotices.length,2);
  assert.equal(bon?.municipalTitleNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2022/243/30');
  assert.equal(bon?.municipalTitleNotices[1]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2023/72/7');
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1740000');
  assert.equal(review?.directorySha256,'838f1cb7af3475174063a2928bc79c91ac2b11dee01e8b1802701c6a1aa7d93e');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.electronicOfficeUrl,'https://morentin.tecsoluciones.es/sede-portal/home');
  assert.equal(review?.electronicOfficeOutcome,'http-403-cloudflare-2026-12-28');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://morentin.tecsoluciones.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'3073d1e371afb3271c7666148766fedc5145f7d8440f7114062db79b7bd58add');
});

const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-morentin/webivap00-a3lanesk/es/';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/morentin_peon/es_def/adjuntos/Temario_Morentin.pdf';
const municipalBasesHttp='http://www.morentin.es/wp-content/uploads/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;
const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE MORENTIN')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Morentin - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);
const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;
const detailStructured=(offerer='AYUNTAMIENTO DE MORENTIN')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Peón de servicios múltiples')+
  field('Puesto','Peón de servicios múltiples')+
  field('Nº Plazas','1')+
  field('Clase','Funcionaria/o')+
  field('Tipo de contrato','Funcionaria/o')+
  field('Grupo','E')+
  field('Titulación','Certificado de Escolaridad o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico: 2, preceptivo.')+
  field('Otros requisitos','Carnet de conducir clase B.')+
  field('Presencial','Las instancias se presentarán en el Registro General durante 30 días naturales desde la publicación en el BON.')+
  field('Plazo','31/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

test('Morentin IVAP accepts explicit empty results and rejects service errors or other entities',()=>{
  assert.deepEqual(parseMorentinSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseMorentinSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseMorentinSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseMorentinSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'MORENTIN','AYUNTAMIENTO DE MORENTIN','MORENTINGO UDALA','UDALA DE MORENTIN',
    'MORENTIN / MORENTIN','AYUNTAMIENTO DE MORENTIN / MORENTIN',
    'Ayuntamiento de Morentin','Morentin (Navarra)','Ayuntamiento de Morentin (Navarra)','Morentingo Udala',
    'Ayuntamiento de la Villa de Morentin',
  ])
    assert.equal(parseMorentinSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Ayuntamientos de Aberin, Arellano y Morentin',
    'Mancomunidad de Personal de Aberin-Arellano-Morentin',
    'Mancomunidad de Mairaga','Aberin','Arellano','Izaga',
    'Concejo de Morentin','Agrupación de Morentin','Morentin de Otro','Morentin / Otro','Ayuntamiento de Morentin de Otro','Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseMorentinSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Morentin IVAP maps structured calls, requirements and official documents without following unofficial links',()=>{
  const now='2026-12-28T00:00:00Z';
  const listing=parseMorentinSearch(cardAdmin())[0];
  const call=parseMorentinDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'morentin-ivap');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Morentin');
  assert.equal(call.location,'Morentin');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Peón de servicios múltiples');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.equal(call.group,'E');
  assert.match(call.educationText,/Certificado de Escolaridad/i);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.match(call.requirements.join(' '),/Perfil lingüístico: 2/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [temario,'temario'],
    [bases,'bases'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/','bases'],
    ['https://www.morentin.es/wp-content/uploads/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.match(call.description,/Mancomunidad de Ayuntamientos de Aberin, Arellano y Morentin/);
  assert.equal(parseMorentinDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseMorentinDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Mancomunidad de Ayuntamientos de Aberin, Arellano y Morentin','Mancomunidad de Personal de Aberin-Arellano-Morentin','Aberin','Arellano','Izaga','Concejo de Morentin','Ayuntamiento de Morentin de Otro','Ayuntamiento de Otro'])
    assert.throws(()=>parseMorentinDetail(detailStructured(offerer),listing,now),offerer);
});

test('Morentin IVAP rejects the generic service-unavailable page and accepts explicit empty results',async()=>{
  const now='2026-12-28T00:00:00Z';
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeMorentinIvap(unavailable,now,()=>{}),/no reconoce resultados/);
  const requested:string[]=[];
  const empty={text:async(url:string)=>{
    requested.push(url);
    if(!(MORENTIN_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  assert.deepEqual(await scrapeMorentinIvap(empty,now,()=>{}),[]);
  assert.equal(requested.length,8);
});
