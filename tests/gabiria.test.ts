import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {municipalPortals} from '../scripts/municipal-portals';
import {parseMunicipalGipuzkoa,isEmptyMunicipalSeat,scrapeMunicipalGipuzkoa} from '../scripts/scrapers/municipal-gipuzkoa';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const OFFICE='https://udal.egoitza.gipuzkoa.eus/WAS/AYTO/USCServicioCiudadanoVer15WEB/home.do?ayto=38';
const SEAT='https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/038?idioma=eu';
const office=`<a href="${SEAT}">EPE-en zerrenda</a>`;
const emptySeat='<div class="textoAyuntamiento"> GABIRIA <br><span>Zerbitzu Telematikoak</span></div>'+
  '<div class="Home_actualidad"><div class="col-xs-12 actualidad"><h2>ENPLEGU PUBLIKOAREN ESKAINTZA</h2>'+
  '<div class="panel-body noticiaHome"><p></p></div></div></div>';

test('Gabiria selection seat is registered as a recurring municipality source',()=>{
  assert.deepEqual(municipalPortals.gabiria,{url:OFFICE,name:'Ayuntamiento de Gabiria',code:'38'});
  assert.ok(recurringSourceIds.includes('gabiria'));
  const source=sources.find(item=>item.id==='gabiria');
  assert.equal(source?.url,OFFICE);
  assert.match(source?.coverage??'',/código municipal 38/);
  assert.match(source?.coverage??'',/módulo de empleo público estaba vacío/);
});

test('Gabiria recognizes its specific empty seat module and can later discover seat process links',async()=>{
  assert.equal(isEmptyMunicipalSeat(emptySeat,'gabiria'),true);
  assert.equal(isEmptyMunicipalSeat(emptySeat.replace('GABIRIA','OTRO'),'gabiria'),false);
  const requests:string[]=[];
  const pages=new Map([[OFFICE,office],[SEAT,emptySeat]]);
  const client={text:async(url:string)=>{
    requests.push(url);
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  assert.deepEqual(await scrapeMunicipalGipuzkoa(client,'gabiria',now),[]);
  assert.deepEqual(requests,[OFFICE,SEAT]);

  const futureCall='<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/38/ver">Administrari plaza (OP01/2027)</a>';
  const calls=parseMunicipalGipuzkoa(futureCall,'gabiria',now,SEAT);
  assert.equal(calls.length,1);
  assert.equal(calls[0].organization,'Ayuntamiento de Gabiria');
  assert.equal(calls[0].location,'Gabiria');
  assert.equal(calls[0].province,'Gipuzkoa');
  assert.equal(calls[0].sourceUrl,'https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/38/ver');
  assert.equal(calls[0].deadline,null);
  assert.deepEqual(calls[0].documents,[]);
  assert.deepEqual(parseMunicipalGipuzkoa(futureCall.replace('/38/ver','/39/ver'),'gabiria',now,SEAT),[]);
});

test('Gabiria inventory records the connected empty selection seat and verified historical call',()=>{
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{outcome?:string};
    selectionSeatReview?:{outcome?:string;sourceIds?:string[];url?:string;selectionSeatSha256?:string;electronicOfficeUrl?:string;electronicOfficeSha256?:string;ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;ivapHistoricalDetailSha256?:string;basesSha256?:string;basesPages?:number;municipalRobotsSha256?:string;municipalNoticeBoardSha256?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-gabiria');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('gabiria'));
  assert.equal(entry?.officialEmploymentUrl,SEAT);
  assert.equal(entry?.employmentPageReview?.outcome,'no-municipal-call-verified');
  assert.equal(entry?.selectionSeatReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.selectionSeatReview?.sourceIds,['gabiria']);
  assert.equal(entry?.selectionSeatReview?.url,SEAT);
  assert.equal(entry?.selectionSeatReview?.electronicOfficeUrl,OFFICE);
  assert.equal(entry?.selectionSeatReview?.electronicOfficeSha256,'95c64238a83a3276b40d144e66d0e41c27f13e68462ae1b90debbe55d23a2ef9');
  assert.equal(entry?.selectionSeatReview?.selectionSeatSha256,'10d3999b750c6dc16689995de162259277c22bd666e65b5bba91a2a20fd25216');
  assert.equal(entry?.selectionSeatReview?.ivapActiveSearchSha256,'e206e45326f89d13ad9e69eec2a194a91d1d59850d4c1450953429c5736521c1');
  assert.equal(entry?.selectionSeatReview?.ivapAllTimeSearchSha256,'17c04287345fb53269a98ab4ca6ec3a7ec13c89f21da77f3f6cfe5e88a9d5266');
  assert.equal(entry?.selectionSeatReview?.ivapHistoricalDetailSha256,'06607ae7e16112db19d57c8e9f1d1ed30efef23832d766ec453b55d7247bf04a');
  assert.equal(entry?.selectionSeatReview?.basesSha256,'1459a2bf99875c279d20f3d48eb9cf8549e009f853d21610211d5456df33fd3e');
  assert.equal(entry?.selectionSeatReview?.basesPages,2);
  assert.equal(entry?.selectionSeatReview?.municipalRobotsSha256,'0c642baf1b5f88d6917c2183a86fa2a3406ee600464acf6b386f836abc4e4159');
  assert.equal(entry?.selectionSeatReview?.municipalNoticeBoardSha256,'d2bba2a1b0664b64da85dd876f54e36f1a73a4b98d45ba656b3c5eaa78e63051');
});
