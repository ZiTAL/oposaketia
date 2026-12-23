import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {municipalPortals} from '../scripts/municipal-portals';
import {parseMunicipalGipuzkoa,scrapeMunicipalGipuzkoa} from '../scripts/scrapers/municipal-gipuzkoa';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const OFFICE='https://udal.egoitza.gipuzkoa.eus/WAS/AYTO/USCServicioCiudadanoVer15WEB/home.do?ayto=88';
const SEAT='https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/088?idioma=eu';
const PROCESS='https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/6321/0/88/ver';
const office=`<a href="${SEAT}">EPE-en zerrenda</a>`;
const seat='<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/6321/0/88/ver">(Administrari laguntzailea lan eskeintza)</a>'+
  '<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/89/ver">Beste udal bat</a>';

test('Gaztelu selection seat is registered as a recurring municipality source',()=>{
  assert.deepEqual(municipalPortals.gaztelu,{url:OFFICE,name:'Ayuntamiento de Gaztelu',code:'88'});
  assert.ok(recurringSourceIds.includes('gaztelu'));
  const source=sources.find(item=>item.id==='gaztelu');
  assert.equal(source?.url,OFFICE);
  assert.match(source?.coverage??'',/código municipal 88/);
  assert.match(source?.coverage??'',/proceso histórico 6321/);
});

test('Gaztelu follows its electronic office and discovers only municipality code 88 seat processes',async()=>{
  const requests:string[]=[];
  const pages=new Map([[OFFICE,office],[SEAT,seat]]);
  const client={text:async(url:string)=>{
    requests.push(url);
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const calls=await scrapeMunicipalGipuzkoa(client,'gaztelu',now);
  assert.deepEqual(requests,[OFFICE,SEAT]);
  assert.equal(calls.length,1);
  assert.equal(calls[0].organization,'Ayuntamiento de Gaztelu');
  assert.equal(calls[0].location,'Gaztelu');
  assert.equal(calls[0].province,'Gipuzkoa');
  assert.equal(calls[0].title,'(Administrari laguntzailea lan eskeintza)');
  assert.equal(calls[0].sourceUrl,PROCESS);
  assert.equal(calls[0].deadline,null);
  assert.deepEqual(calls[0].documents,[]);

  const futureCall='<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/88/ver">Administrari plaza (OP01/2027)</a>';
  const future=parseMunicipalGipuzkoa(futureCall,'gaztelu',now,SEAT);
  assert.equal(future.length,1);
  assert.equal(future[0].sourceUrl,'https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/88/ver');
  assert.deepEqual(parseMunicipalGipuzkoa(futureCall.replace('/88/ver','/89/ver'),'gaztelu',now,SEAT),[]);
});

test('Gaztelu inventory records the connected selection seat, historical calls and preserved review',()=>{
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{outcome?:string};
    selectionSeatReview?:{outcome?:string;sourceIds?:string[];url?:string;electronicOfficeUrl?:string;electronicOfficeSha256?:string;selectionSeatSha256?:string;processUrl?:string;processSha256?:string;ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;ivapHistoricalDetailUrl?:string;ivapHistoricalDetailSha256?:string;ivapHistoricalBasesSha256?:string;ivapHistoricalBasesPages?:number;gaoSha256?:string;gaoPages?:number;boeSha256?:string;boePages?:number;ivapHistoricalBoeSha256?:string;ivapHistoricalBoePages?:number;municipalEmploymentPageSha256?:string;municipalRobotsSha256?:string};
    recordEvidence?:{calls?:number;sourceIds?:string[]};
  }>;
  const entry=entries.find(item=>item.id==='municipality-gaztelu');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('gaztelu'));
  assert.equal(entry?.officialEmploymentUrl,SEAT);
  assert.equal(entry?.employmentPageReview?.outcome,'historical-calls-verified-direct-site-blocked');
  assert.equal(entry?.selectionSeatReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.selectionSeatReview?.sourceIds,['gaztelu']);
  assert.equal(entry?.selectionSeatReview?.url,SEAT);
  assert.equal(entry?.selectionSeatReview?.electronicOfficeUrl,OFFICE);
  assert.equal(entry?.selectionSeatReview?.electronicOfficeSha256,'f0a67dd7f3c16cb34935f1e69971ddb630fab2d344e6da9efe82d73638576b25');
  assert.equal(entry?.selectionSeatReview?.selectionSeatSha256,'9b32ef8ae99288f6e889cd6f51daf749e7c78d3c04237c656be205df363fc11f');
  assert.equal(entry?.selectionSeatReview?.processUrl,PROCESS);
  assert.equal(entry?.selectionSeatReview?.processSha256,'d8db5e8df3e921577808f43b636ed42957852ccba6c0e3e6a291c4d25c1ca64f');
  assert.equal(entry?.selectionSeatReview?.ivapActiveSearchSha256,'70bb709dccc4f1aaed6ac7dde6606f96c80ba2dda7acf407ac600e45e941a2ff');
  assert.equal(entry?.selectionSeatReview?.ivapAllTimeSearchSha256,'3a2e4c3ffc96266ee8e739dff0a063d273a90fffac5635be4aed42d5838f7e34');
  assert.equal(entry?.selectionSeatReview?.ivapHistoricalDetailUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/gaztelu_operario/es_def/index.shtml');
  assert.equal(entry?.selectionSeatReview?.ivapHistoricalDetailSha256,'d6ede058bf240df87b8263c42cfb8167d938a55226bc6b3e1929093b2b7ffab3');
  assert.equal(entry?.selectionSeatReview?.ivapHistoricalBasesSha256,'f38abf78857ff58c2697b49e5c6e28f51570155c3fadd8880d4b4ab2b0d448fa');
  assert.equal(entry?.selectionSeatReview?.ivapHistoricalBasesPages,16);
  assert.equal(entry?.selectionSeatReview?.gaoSha256,'54d060ba2974ee1cfe39aaac5dd58bb9a78482afcc18a73f8c5f6256fe74828b');
  assert.equal(entry?.selectionSeatReview?.gaoPages,23);
  assert.equal(entry?.selectionSeatReview?.boeSha256,'a3671a55e2287e747521065862dbe9307ec4b407b4078290c20ae2595f55fc7d');
  assert.equal(entry?.selectionSeatReview?.boePages,1);
  assert.equal(entry?.selectionSeatReview?.ivapHistoricalBoeSha256,'173b7e6deb40610930e9b7a51249a0d0d80088f494d32696bfb68f3e94e8e7e7');
  assert.equal(entry?.selectionSeatReview?.ivapHistoricalBoePages,1);
  assert.equal(entry?.selectionSeatReview?.municipalEmploymentPageSha256,'be9e82f0b7be8c66d92b88838b568ffd01347492fd8ea67e8f10947597e06c9b');
  assert.equal(entry?.selectionSeatReview?.municipalRobotsSha256,'ce226a6d296d1051e72feba315bf8531c070820351845ade840370acdfaeb798');
  assert.equal(entry?.recordEvidence?.calls,1);
  assert.deepEqual(entry?.recordEvidence?.sourceIds,['gaztelu']);
});
