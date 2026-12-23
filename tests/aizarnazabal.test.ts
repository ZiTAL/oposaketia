import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  AIZARNAZABAL_LIST,
  parseAizarnazabalList,
  parseAizarnazabalDetail,
  parseAizarnazabalDeadline,
  scrapeAizarnazabal,
} from '../scripts/scrapers/aizarnazabal';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const CLEANER='https://www.aizarnazabal.eus/eu/-/eraikinetako-garbitzaile-bat-kontratatzea';
const SOCIAL='https://www.aizarnazabal.eus/eu/-/gizarte-langilea';
const LIBRARY='https://www.aizarnazabal.eus/eu/-/liburutegirako-laguntzaile-eta-kultura-animatzailea';
const ORDINANCE_1='https://www.aizarnazabal.eus/eu/-/karabanak-autokarabanak-aparkatzea-arautzen-duen-udal-ordenantza';
const ORDINANCE_2='https://www.aizarnazabal.eus/eu/-/bizitegitarako-hiri-lorzoruan-kokatutako-lokalen-erabilera-tertziariotik-bizitegira-aldatzeko-ordenantza';
const CLEANER_BASES='/documents/94050/33293293/lan+eskaitza+garbitzaile+2024-05.pdf/23ff3e45-386e-760f-affe-bb36bad05a46?t=1714487471524';
const SOCIAL_ANNEX='/documents/94050/33293293/Eranskina+gizarte+langilea.pdf/f0a93573-c76c-49a7-6e63-4f29745580c0?t=1704445447000';
const SOCIAL_PROVISIONAL='/documents/94050/33279170/Alkatearen+Dekretua+behin+behineko+puntuaketa.pdf/08cda004-594d-90db-f958-1ca8141b132a?t=1706261642000';
const SOCIAL_FINAL='/documents/94050/33293293/Behin+betiko+zerrenda.pdf/c9906bff-c425-28c6-3a9b-ba7186f6b054?t=1707390772000';
const LIBRARY_BASES='/documents/94050/31887225/Liburutegi+laguntzaile+kultura+animatzaile+Oinarriak.pdf/88c5fc16-f5ad-95b5-0bc2-9597bd88f1d2?t=1687503312000';
const LIBRARY_PROVISIONAL='/documents/94050/31887225/Liburutegi+laguntzaile+kultura+animatzaile+Lehiaketa+faseko+behin+behineko+emaitzak.pdf/7b04e5b6-a12e-e6c5-3a05-a39604bd588b?t=1687503332000';
const LIBRARY_FINAL='/documents/94050/31887225/Liburutegi+laguntzaile+Lehiaketa+faseko+behin+betiko+emaitza.pdf/72d6c212-c84d-884f-1232-9374de613bce?t=1688450292000';

const card=(title:string,url:string,date:string,description:string)=>
  `<div class="documento_padre"><div class="titulo-fecha"><span class="titulo"><a href="${url}">${title}</a></span><span class="fecha">${date}</span></div><div class="descripcion">${description}</div></div>`;
const list=(...cards:string[])=>
  `<html><head><title>Lan eskaintzak - Aizarnazabal</title></head><body><div class="grupos_documentales">${cards.join('')}</div></body></html>`;
const document=(href:string,title:string,date='',description='')=>
  `<li><div class="titulo-fecha"><span class="titulo"><a href="${href}">${title}</a></span><span class="fecha">${date}</span></div><div class="descripcion">${description}</div></li>`;
const detail=(title:string,publishedAt:string,description:string,...documents:string[])=>
  `<html><head><title>${title} - Aizarnazabal - Aizarnazabal</title></head><body><span class="asset-title d-inline">${title}</span><div class="journal-content-article"><div class="grupo_documental"><div class="documento_padre"><div class="titulo-fecha"><span class="fecha">${publishedAt}</span></div><div class="descripcion">${description}</div></div><ol>${documents.join('')}</ol></div></div></body></html>`;

const CLEANER_DESC='Lanbideren bitartez, Aizarnazabalko udaleko eraikinen garbitzaile bat kontratatzeko deialdia, lanpostuan sortzen diren aldi baterako beharrak betetzeko.';
const SOCIAL_DESC='Lanpostuaren zeregin nagusiak gizarte zerbitzuen arloan Udalak eskaintzen dituen zerbitzuak zuzendu, kudeatu eta kontrolatzea';
const LIBRARY_DESC='Liburutegirako laguntzaile eta kultura animatzaile bat lehiaketa bidez kontratatzeko prozesua. Lanaldia %50. Izen-ematea: Lanbiden 2023eko ekainaren 5etik 2023eko ekainaren 16 (biak barne).';

const listingHtml=()=>list(
  card('Karabanak eta autokarabanak aparkatzea arautzen duen udal ordenantza',ORDINANCE_1,'2026·04·10',''),
  card('Bizitegitarako hiri-lorzoruan kokatutako lokalen erabilera, tertziariotik bizitegira aldatzeko ordenantza',ORDINANCE_2,'2026·03·10',''),
  card('Eraikinetako garbitzaile bat kontratatzea',CLEANER,'2024·04·30',CLEANER_DESC),
  card('Gizarte langilea',SOCIAL,'2024·01·05',SOCIAL_DESC),
  card('Liburutegirako laguntzaile eta kultura animatzailea',LIBRARY,'2023·06·22',LIBRARY_DESC),
);
const cleanerHtml=()=>detail('Eraikinetako garbitzaile bat kontratatzea','2024·04·30',CLEANER_DESC,
  document(CLEANER_BASES,'Lan eskaintzaren eranskina','2024·04·30'));
const socialHtml=()=>detail('Gizarte langilea','2024·01·05',SOCIAL_DESC,
  document(SOCIAL_ANNEX,'Lan eskaintzaren eranskina','2024·01·05'),
  document(SOCIAL_PROVISIONAL,'Behin behineko puntuaketa','2024·01·26'),
  document(SOCIAL_FINAL,'Behin betiko zerrenda','2024·02·07'));
const libraryHtml=()=>detail('Liburutegirako laguntzaile eta kultura animatzailea','2023·06·22',LIBRARY_DESC,
  document(LIBRARY_BASES,'Oinarriak','2023·05·30','Hautaketa prozesuan parte hartzeko tramitazioa lanbideren bitartez egingo da baina merituak baloratzeko egiaztagiriak Aizarnazabalgo udalean aurkeztu beharko dira.'),
  document(LIBRARY_PROVISIONAL,'Lehiaketa faseko behin behineko emaitzak','2023·06·22'),
  document(LIBRARY_FINAL,'Lehiaketa faseko behin betiko emaitzak','2023·07·04'));

test('Aizarnazabal official listing is registered as a recurring source',()=>{
  assert.ok(recurringSourceIds.includes('aizarnazabal'));
  const source=sources.find(item=>item.id==='aizarnazabal');
  assert.equal(source?.url,AIZARNAZABAL_LIST);
  assert.match(source?.coverage??'',/ordenantza/);
});

test('Aizarnazabal list filters unrelated ordinances and reads only municipal employment entries',()=>{
  const listings=parseAizarnazabalList(listingHtml());
  assert.deepEqual(listings.map(item=>[item.title,item.publishedAt,item.url]),[
    ['Eraikinetako garbitzaile bat kontratatzea','2024-04-30',CLEANER],
    ['Gizarte langilea','2024-01-05',SOCIAL],
    ['Liburutegirako laguntzaile eta kultura animatzailea','2023-06-22',LIBRARY],
  ]);
  assert.throws(()=>parseAizarnazabalList('<html><title>Otro</title><body></body></html>'));
  assert.throws(()=>parseAizarnazabalList(listingHtml().replace(CLEANER,'https://example.com/eu/-/falsa')));
});

test('Aizarnazabal reads explicit registration ranges without inventing relative deadlines',()=>{
  assert.equal(parseAizarnazabalDeadline(LIBRARY_DESC),'2023-06-16');
  assert.equal(parseAizarnazabalDeadline('Plazo de solicitudes del 5 al 16 de junio de 2023'),'2023-06-16');
  assert.equal(parseAizarnazabalDeadline('Inscripciones del 5 de junio de 2023 al 15 de junio de 2023'),'2023-06-15');
  assert.equal(parseAizarnazabalDeadline('Candidaturas hasta el 15 de enero de 2027'),'2027-01-15');
  assert.equal(parseAizarnazabalDeadline('10 días desde la publicación en LANBIDE'),null);
  assert.equal(parseAizarnazabalDeadline('Izen-ematea: 2023ko ekainaren 16etik 2023ko ekainaren 5era'),null);
});

test('Aizarnazabal maps historical calls and their official documents, and discovers future calls',()=>{
  const listings=parseAizarnazabalList(listingHtml());
  const cleaner=parseAizarnazabalDetail(cleanerHtml(),listings[0],now);
  assert.equal(cleaner.sourceId,'aizarnazabal');
  assert.equal(cleaner.organization,'Ayuntamiento de Aizarnazabal');
  assert.equal(cleaner.location,'Aizarnazabal');
  assert.equal(cleaner.province,'Gipuzkoa');
  assert.equal(cleaner.status,'Pendiente de confirmar');
  assert.equal(cleaner.deadline,null);
  assert.equal(cleaner.documents.length,1);
  assert.equal(cleaner.documents[0].url,'https://www.aizarnazabal.eus'+CLEANER_BASES);
  assert.equal(cleaner.documents[0].kind,'bases');
  assert.deepEqual(cleaner.acceptedQualifications,[]);

  const social=parseAizarnazabalDetail(socialHtml(),listings[1],now);
  assert.equal(social.status,'Pendiente de confirmar');
  assert.equal(social.deadline,null);
  assert.deepEqual(social.documents.map(item=>item.url),[SOCIAL_ANNEX,SOCIAL_PROVISIONAL,SOCIAL_FINAL].map(url=>'https://www.aizarnazabal.eus'+url));
  assert.deepEqual(social.documents.map(item=>item.kind),['bases','guia','guia']);

  const library=parseAizarnazabalDetail(libraryHtml(),listings[2],now);
  assert.equal(library.deadline,'2023-06-16');
  assert.equal(library.status,'Cerrada');
  assert.match(library.description,/2023eko ekainaren 5etik/);
  assert.deepEqual(library.documents.map(item=>item.url),[LIBRARY_BASES,LIBRARY_PROVISIONAL,LIBRARY_FINAL].map(url=>'https://www.aizarnazabal.eus'+url));
  assert.deepEqual(library.documents.map(item=>item.kind),['bases','guia','guia']);
  assert.throws(()=>parseAizarnazabalDetail(cleanerHtml().replaceAll('Eraikinetako garbitzaile bat kontratatzea','Otro'),listings[0],now));

  const futureListing=parseAizarnazabalList(list(
    card('Arkitektoa','https://www.aizarnazabal.eus/eu/-/arkitektoa','2027·01·04','Lehiaketa bidez arkitekto bat kontratatzeko deialdia.'),
  ))[0];
  const future=parseAizarnazabalDetail(detail('Arkitektoa','2027·01·04','Lehiaketa bidez arkitekto bat kontratatzeko deialdia.',
    document('/documents/94050/1/Arkitektoa.pdf/abc','Oinarriak','2027·01·04')),futureListing,now);
  assert.equal(future.status,'Pendiente de confirmar');
  assert.equal(future.deadline,null);
  assert.equal(future.title,'Arkitektoa');
  assert.equal(future.documents[0].kind,'bases');
});

test('Aizarnazabal scraper skips ordinance details and tolerates an unavailable call detail',async()=>{
  const pages=new Map<string,string>([
    [AIZARNAZABAL_LIST,listingHtml()],
    [CLEANER,cleanerHtml()],
    [SOCIAL,socialHtml()],
    [LIBRARY,libraryHtml()],
  ]);
  const requests:string[]=[];
  const client={text:async(url:string)=>{
    requests.push(url);
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  const calls=await scrapeAizarnazabal(client,now,message=>warnings.push(message));
  assert.deepEqual(requests,[AIZARNAZABAL_LIST,CLEANER,SOCIAL,LIBRARY]);
  assert.equal(requests.includes(ORDINANCE_1),false);
  assert.equal(requests.includes(ORDINANCE_2),false);
  assert.deepEqual(calls.map(call=>call.title),[
    'Eraikinetako garbitzaile bat kontratatzea',
    'Gizarte langilea',
    'Liburutegirako laguntzaile eta kultura animatzailea',
  ]);
  assert.deepEqual(warnings,[]);

  const missing={text:async(url:string)=>{
    if(url===AIZARNAZABAL_LIST)return listingHtml();
    if(url===CLEANER)return cleanerHtml();
    throw new Error('Ficha no disponible');
  }} as unknown as OfficialClient;
  const partialWarnings:string[]=[];
  const partial=await scrapeAizarnazabal(missing,now,message=>partialWarnings.push(message));
  assert.equal(partial.length,1);
  assert.equal(partialWarnings.length,2);
  assert.ok(partialWarnings.every(message=>/no disponible|no accesible|Ficha/i.test(message)));
});

test('Aizarnazabal inventory records the connected municipal listing, documents and seat limit',()=>{
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{
      outcome?:string;sourceIds?:string[];robotsSha256?:string;municipalEmploymentListSha256?:string;
      officialCleaningBasesSha256?:string;officialCleaningBasesPages?:number;
      officialLibraryBasesSha256?:string;officialLibraryBasesPages?:number;
    };
    selectionSeatReview?:{outcome?:string;selectionSeatSha256?:string;electronicOfficeUrl?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-aizarnazabal');
  assert.equal(entry?.status,'connected-partial');
  assert.deepEqual(entry?.sourceIds,['aizarnazabal']);
  assert.equal(entry?.officialEmploymentUrl,AIZARNAZABAL_LIST);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['aizarnazabal']);
  assert.equal(entry?.employmentPageReview?.municipalEmploymentListSha256,'5131f8fd06fe5adc9ba17f972bfcc663a7e80c35325eb91f93294b6beef5fd55');
  assert.equal(entry?.employmentPageReview?.officialCleaningBasesSha256,'7e4ab07716fff67026a6357f5bce6ff0fdf10580fcc1a939ca855e652d102e2c');
  assert.equal(entry?.employmentPageReview?.officialCleaningBasesPages,15);
  assert.equal(entry?.employmentPageReview?.officialLibraryBasesSha256,'d682405e039d4c6771f65444138496591db059d338f0f618b9e06a6cad3b23c1');
  assert.equal(entry?.employmentPageReview?.officialLibraryBasesPages,5);
  assert.equal(entry?.selectionSeatReview?.outcome,'test-placeholder-only');
  assert.equal(entry?.selectionSeatReview?.selectionSeatSha256,'9e2631565fe7e546e3f2a1be021457553fce0f91f65cd53c9009d54035118c53');
  assert.equal(entry?.selectionSeatReview?.electronicOfficeUrl,'https://udal.egoitza.gipuzkoa.eus/WAS/AYTO/USCServicioCiudadanoVer15WEB/home.do?De=CA003');
});
