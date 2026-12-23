import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {municipalPortals} from '../scripts/municipal-portals';
import {parseMunicipalGipuzkoa,isEmptyMunicipalSeat,scrapeMunicipalGipuzkoa} from '../scripts/scrapers/municipal-gipuzkoa';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const OFFICE='https://udal.egoitza.gipuzkoa.eus/WAS/AYTO/USCServicioCiudadanoVer15WEB/home.do?De=CA062';
const SEAT='https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/062?idioma=eu';
const office=`<a href="${SEAT}">EPE-en zerrenda</a>`;
const emptySeat='<div class="textoAyuntamiento"> ORMAIZTEGI <br><span>Zerbitzu Telematikoak</span></div>'+
  '<div class="Home_actualidad"><div class="col-xs-12 actualidad"><h2>ENPLEGU PUBLIKOAREN ESKAINTZA</h2>'+
  '<div class="panel-body noticiaHome"><p></p></div></div></div>';

test('Ormaiztegi selection seat is registered as a recurring municipality source',()=>{
  assert.deepEqual(municipalPortals.ormaiztegi,{url:OFFICE,name:'Ayuntamiento de Ormaiztegi',code:'62'});
  assert.ok(recurringSourceIds.includes('ormaiztegi'));
  const source=sources.find(item=>item.id==='ormaiztegi');
  assert.equal(source?.url,OFFICE);
  assert.match(source?.coverage??'',/código municipal 62/);
  assert.match(source?.coverage??'',/módulo de empleo público estaba vacío/);
});

test('Ormaiztegi recognizes its specific empty seat module and can later discover seat process links',async()=>{
  assert.equal(isEmptyMunicipalSeat(emptySeat,'ormaiztegi'),true);
  assert.equal(isEmptyMunicipalSeat(emptySeat.replace('ORMAIZTEGI','OTRO'),'ormaiztegi'),false);
  const requests:string[]=[];
  const pages=new Map([[OFFICE,office],[SEAT,emptySeat]]);
  const client={text:async(url:string)=>{
    requests.push(url);
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  assert.deepEqual(await scrapeMunicipalGipuzkoa(client,'ormaiztegi',now),[]);
  assert.deepEqual(requests,[OFFICE,SEAT]);

  const futureCall='<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/62/ver">Administrari plaza (OP01/2027)</a>';
  const calls=parseMunicipalGipuzkoa(futureCall,'ormaiztegi',now,SEAT);
  assert.equal(calls.length,1);
  assert.equal(calls[0].organization,'Ayuntamiento de Ormaiztegi');
  assert.equal(calls[0].location,'Ormaiztegi');
  assert.equal(calls[0].province,'Gipuzkoa');
  assert.equal(calls[0].sourceUrl,'https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/62/ver');
  assert.equal(calls[0].deadline,null);
  assert.deepEqual(calls[0].documents,[]);
  assert.deepEqual(parseMunicipalGipuzkoa(futureCall.replace('/62/ver','/63/ver'),'ormaiztegi',now,SEAT),[]);
});

test('Ormaiztegi inventory records the connected empty selection seat and preserved review',()=>{
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{outcome?:string};
    selectionSeatReview?:{outcome?:string;sourceIds?:string[];url?:string;selectionSeatSha256?:string;electronicOfficeUrl?:string;electronicOfficeSha256?:string;ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;municipalRobotsSha256?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-ormaiztegi');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('ormaiztegi'));
  assert.equal(entry?.officialEmploymentUrl,SEAT);
  assert.equal(entry?.employmentPageReview?.outcome,'historical-call-verified-source-robots-disallowed');
  assert.equal(entry?.selectionSeatReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.selectionSeatReview?.sourceIds,['ormaiztegi']);
  assert.equal(entry?.selectionSeatReview?.url,SEAT);
  assert.equal(entry?.selectionSeatReview?.electronicOfficeUrl,OFFICE);
  assert.equal(entry?.selectionSeatReview?.electronicOfficeSha256,'b3fc45b41d6d0c16811b0906d241c75d96cf616d19b796739c97c471c5a00411');
  assert.equal(entry?.selectionSeatReview?.selectionSeatSha256,'9ba2ad1dafaaf2f2fcf7a2483101a8034aa0e244337925b9e38e0e84bd9c9922');
  assert.equal(entry?.selectionSeatReview?.ivapActiveSearchSha256,'d7b03a83c84c1fd63a26c8d89e193708811d588c0e4d349cda2cf09680e4dc35');
  assert.equal(entry?.selectionSeatReview?.ivapAllTimeSearchSha256,'a2e899077716c6ee233ff1442b7ee833f56980f32609d45999b4f34975a461b1');
  assert.equal(entry?.selectionSeatReview?.municipalRobotsSha256,'b508e58072c714364afcdddd1fd31fce0ff6e851b4377cf1a55fa8cacf099f7f');
});
