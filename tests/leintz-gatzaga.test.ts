import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {municipalPortals} from '../scripts/municipal-portals';
import {parseMunicipalGipuzkoa,isEmptyMunicipalSeat,scrapeMunicipalGipuzkoa} from '../scripts/scrapers/municipal-gipuzkoa';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const SEAT='https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/068?idioma=eu';
const emptySeat='<div class="textoAyuntamiento"> LEINTZ-GATZAGA <br><span>Zerbitzu Telematikoak</span></div>'+
  '<div class="Home_actualidad"><div class="col-xs-12 actualidad"><h2>ENPLEGU PUBLIKOAREN ESKAINTZA</h2>'+
  '<div class="panel-body noticiaHome"><p></p></div></div></div>';

test('Leintz-Gatzaga selection seat is registered as a recurring municipality source',()=>{
  assert.deepEqual(municipalPortals['leintz-gatzaga'],{url:SEAT,name:'Ayuntamiento de Leintz-Gatzaga',code:'68'});
  assert.ok(recurringSourceIds.includes('leintz-gatzaga'));
  const source=sources.find(item=>item.id==='leintz-gatzaga');
  assert.equal(source?.url,SEAT);
  assert.match(source?.coverage??'',/código municipal 68/);
  assert.match(source?.coverage??'',/módulo de empleo público estaba vacío/);
});

test('Leintz-Gatzaga recognizes its directly registered empty seat module and can later discover process links',async()=>{
  assert.equal(isEmptyMunicipalSeat(emptySeat,'leintz-gatzaga'),true);
  assert.equal(isEmptyMunicipalSeat(emptySeat.replace('LEINTZ-GATZAGA','OTRO'),'leintz-gatzaga'),false);
  const requests:string[]=[];
  const pages=new Map([[SEAT,emptySeat]]);
  const client={text:async(url:string)=>{
    requests.push(url);
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  assert.deepEqual(await scrapeMunicipalGipuzkoa(client,'leintz-gatzaga',now),[]);
  assert.deepEqual(requests,[SEAT]);
  assert.equal(isEmptyMunicipalSeat('<div class="textoAyuntamiento"> OTRO </div>','leintz-gatzaga'),false);

  const futureCall='<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/68/ver">Administrari plaza (OP01/2027)</a>';
  const calls=parseMunicipalGipuzkoa(futureCall,'leintz-gatzaga',now,SEAT);
  assert.equal(calls.length,1);
  assert.equal(calls[0].organization,'Ayuntamiento de Leintz-Gatzaga');
  assert.equal(calls[0].location,'Leintz-Gatzaga');
  assert.equal(calls[0].province,'Gipuzkoa');
  assert.equal(calls[0].sourceUrl,'https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/68/ver');
  assert.equal(calls[0].deadline,null);
  assert.deepEqual(calls[0].documents,[]);
  assert.deepEqual(parseMunicipalGipuzkoa(futureCall.replace('/68/ver','/69/ver'),'leintz-gatzaga',now,SEAT),[]);
});

test('Leintz-Gatzaga inventory records the connected empty selection seat and preserved review',()=>{
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{status?:string};
    selectionSeatReview?:{outcome?:string;sourceIds?:string[];url?:string;selectionSeatSha256?:string;electronicOfficeUrl?:string;electronicOfficeSha256?:string;ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;municipalRobotsSha256?:string;municipalNoticeBoardUrl?:string;municipalNoticeBoardSha256?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-leintz-gatzaga');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('leintz-gatzaga'));
  assert.equal(entry?.officialEmploymentUrl,SEAT);
  assert.equal(entry?.employmentPageReview?.status,'official-lanbide-offers-no-selection-documents');
  assert.equal(entry?.selectionSeatReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.selectionSeatReview?.sourceIds,['leintz-gatzaga']);
  assert.equal(entry?.selectionSeatReview?.url,SEAT);
  assert.equal(entry?.selectionSeatReview?.selectionSeatSha256,'858dd94f3bd37840cac24c8bda154cae5a4f93016db45d85d56f36eaa1a4348e');
  assert.equal(entry?.selectionSeatReview?.electronicOfficeUrl,'https://udal.egoitza.gipuzkoa.eus/WAS/AYTO/USCServicioCiudadanoVer15WEB/home.do?ayto=68');
  assert.equal(entry?.selectionSeatReview?.electronicOfficeSha256,'3044213709112044b0a8f5fca61a24e580260c72af9573ca950bc8696a7abbb1');
  assert.equal(entry?.selectionSeatReview?.ivapActiveSearchSha256,'0e6ff433394fa0f664d6cc68400e1609afe5c0ff0de5de1b9dd03ef825a07a33');
  assert.equal(entry?.selectionSeatReview?.ivapAllTimeSearchSha256,'96a4b119e61a0ae0ed0118a17c1e8af23d3644f6aaf9a1496d95cf845dbf3110');
  assert.equal(entry?.selectionSeatReview?.municipalRobotsSha256,'57e137f795ac171e8cab17445777eea9ad7c40738568f128634fb43c624d695c');
  assert.equal(entry?.selectionSeatReview?.municipalNoticeBoardUrl,'https://www.leintzgatzaga.eus/eu/iragarki-taula');
  assert.equal(entry?.selectionSeatReview?.municipalNoticeBoardSha256,'5854fcb259d62b7221a484be83ef55f2a8f5ba2974e2a7993a37e2089cc86f31');
});
