import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {municipalPortals} from '../scripts/municipal-portals';
import {parseMunicipalGipuzkoa,scrapeMunicipalGipuzkoa} from '../scripts/scrapers/municipal-gipuzkoa';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const OFFICE='https://udal.egoitza.gipuzkoa.eus/WAS/AYTO/USCServicioCiudadanoVer15WEB/home.do?De=EU048';
const SEAT='https://udal.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/048?idioma=eu';
const PROCESS='https://udal.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/6283/0/48/ver';
const office=`<a href="${SEAT}">EPE-en zerrenda</a>`;
const seat='<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/6283/0/48/ver">Administrari laguntzailea %45 dedikazioan. ()</a>'+
  '<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/49/ver">Beste udal bat</a>';

test('Larraul selection seat is registered as a recurring municipality source',()=>{
  assert.deepEqual(municipalPortals.larraul,{url:OFFICE,name:'Ayuntamiento de Larraul',code:'48'});
  assert.ok(recurringSourceIds.includes('larraul'));
  const source=sources.find(item=>item.id==='larraul');
  assert.equal(source?.url,OFFICE);
  assert.match(source?.coverage??'',/código municipal 48/);
  assert.match(source?.coverage??'',/proceso histórico 6283/);
});

test('Larraul follows its electronic office and discovers only municipality code 48 seat processes',async()=>{
  const requests:string[]=[];
  const pages=new Map([[OFFICE,office],[SEAT,seat]]);
  const client={text:async(url:string)=>{
    requests.push(url);
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const calls=await scrapeMunicipalGipuzkoa(client,'larraul',now);
  assert.deepEqual(requests,[OFFICE,SEAT]);
  assert.equal(calls.length,1);
  assert.equal(calls[0].organization,'Ayuntamiento de Larraul');
  assert.equal(calls[0].location,'Larraul');
  assert.equal(calls[0].province,'Gipuzkoa');
  assert.equal(calls[0].title,'Administrari laguntzailea %45 dedikazioan. ()');
  assert.equal(calls[0].sourceUrl,PROCESS);
  assert.equal(calls[0].deadline,null);
  assert.deepEqual(calls[0].documents,[]);

  const futureCall='<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/48/ver">Administrari plaza (OP01/2027)</a>';
  const future=parseMunicipalGipuzkoa(futureCall,'larraul',now,SEAT);
  assert.equal(future.length,1);
  assert.equal(future[0].sourceUrl,'https://udal.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/48/ver');
  assert.deepEqual(parseMunicipalGipuzkoa(futureCall.replace('/48/ver','/49/ver'),'larraul',now,SEAT),[]);
});

test('Larraul inventory records the connected selection seat, historical call and preserved review',()=>{
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{outcome?:string};
    selectionSeatReview?:{outcome?:string;sourceIds?:string[];url?:string;electronicOfficeUrl?:string;electronicOfficeSha256?:string;selectionSeatSha256?:string;processSha256?:string;ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;ivapHistoricalDetailUrl?:string;ivapHistoricalDetailSha256?:string;ivapHistoricalBasesSha256?:string;ivapHistoricalBasesPages?:number;basesSha256?:string;basesPages?:number;gaoSha256?:string;gaoPages?:number;boeSha256?:string;boePages?:number;municipalEmploymentPageSha256?:string;municipalNoticeBoardSha256?:string;municipalRobotsSha256?:string};
    recordEvidence?:{calls?:number;sourceIds?:string[]};
  }>;
  const entry=entries.find(item=>item.id==='municipality-larraul');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('larraul'));
  assert.equal(entry?.officialEmploymentUrl,SEAT);
  assert.equal(entry?.employmentPageReview?.outcome,'no-municipal-call-verified');
  assert.equal(entry?.selectionSeatReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.selectionSeatReview?.sourceIds,['larraul']);
  assert.equal(entry?.selectionSeatReview?.url,SEAT);
  assert.equal(entry?.selectionSeatReview?.electronicOfficeUrl,OFFICE);
  assert.equal(entry?.selectionSeatReview?.electronicOfficeSha256,'3a83b3e650484473e4091f035920bf441b180a07395d623607ac3ba9962836ac');
  assert.equal(entry?.selectionSeatReview?.selectionSeatSha256,'beea239a4dde9123a6563b9a7dd5a7aea3e593749897b129405747af3b2004bc');
  assert.equal(entry?.selectionSeatReview?.processSha256,'1aaf97d2ad51b374c36bfbc24aecb3b02d0ec312292b3e306bd41ffbdd62b780');
  assert.equal(entry?.selectionSeatReview?.ivapActiveSearchSha256,'68d9c406a9d81afffbe9da5d0f70cdc08e104bd6469e54f3618bfddd77fccc30');
  assert.equal(entry?.selectionSeatReview?.ivapAllTimeSearchSha256,'f31df8b54f8e3e178c0408c4b04034dd6fe70b563f27bd79eff6f142895295b5');
  assert.equal(entry?.selectionSeatReview?.ivapHistoricalDetailUrl,'https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-sustituto-de-larraul/webivap00-a3lanesk/es/');
  assert.equal(entry?.selectionSeatReview?.ivapHistoricalDetailSha256,'5d8761845c63984584b2b95c2fedbc7be0465cb01b49288d7d0dffa71954be7b');
  assert.equal(entry?.selectionSeatReview?.ivapHistoricalBasesSha256,'546e8cfdc6c2af1d423d7f8715150779e12d139124170cfe1645eb5585aa1fe9');
  assert.equal(entry?.selectionSeatReview?.ivapHistoricalBasesPages,1);
  assert.equal(entry?.selectionSeatReview?.basesSha256,'29fbc8a7b3524796ff23cf47126b2aa17189de1facb7b5801033e2f3a5dd420a');
  assert.equal(entry?.selectionSeatReview?.basesPages,22);
  assert.equal(entry?.selectionSeatReview?.gaoSha256,'9acf0fb57adef9ff6d749da04e7822059e97bfaf326d5658fe40eb9ce55cfd5e');
  assert.equal(entry?.selectionSeatReview?.gaoPages,4);
  assert.equal(entry?.selectionSeatReview?.boeSha256,'282fedcb2b4bcdae8bba7f95efc58d681d2bb891e8899f8666e5c37451caab4b');
  assert.equal(entry?.selectionSeatReview?.boePages,1);
  assert.equal(entry?.selectionSeatReview?.municipalEmploymentPageSha256,'4a66601cb4ae9bcf51e174419252994361eda57b99191ba257d4640249519123');
  assert.equal(entry?.selectionSeatReview?.municipalNoticeBoardSha256,'bde0f97da673b1ad8e5718cdf45082e325726dad871053a030819fd9021694eb');
  assert.equal(entry?.selectionSeatReview?.municipalRobotsSha256,'821baff3cb8a047c9ee09a3262be525755ebcacc120ed570e37cd2fa08ea676c');
  assert.equal(entry?.recordEvidence?.calls,1);
  assert.deepEqual(entry?.recordEvidence?.sourceIds,['larraul']);
});
