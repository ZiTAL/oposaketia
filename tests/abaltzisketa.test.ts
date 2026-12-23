import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {municipalPortals} from '../scripts/municipal-portals';
import {parseMunicipalGipuzkoa,isEmptyMunicipalSeat,scrapeMunicipalGipuzkoa} from '../scripts/scrapers/municipal-gipuzkoa';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const OFFICE='https://udal.egoitza.gipuzkoa.eus/WAS/AYTO/USCServicioCiudadanoVer15WEB/home.do?De=CA001';
const SEAT='https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/001?idioma=eu';
const office=`<a href="${SEAT}">Listado de OPEs</a>`;
const emptySeat='<div class="textoAyuntamiento"> ABALTZISKETA <br><span>Zerbitzu Telematikoak</span></div>'+
  '<div class="Home_actualidad"><div class="col-xs-12 actualidad"><h2>ENPLEGU PUBLIKOAREN ESKAINTZA</h2>'+
  '<div class="panel-body noticiaHome"><p></p></div></div></div>';

test('Abaltzisketa selection seat is registered as a recurring municipality source',()=>{
  assert.deepEqual(municipalPortals.abaltzisketa,{url:OFFICE,name:'Ayuntamiento de Abaltzisketa',code:'1'});
  assert.ok(recurringSourceIds.includes('abaltzisketa'));
  const source=sources.find(item=>item.id==='abaltzisketa');
  assert.equal(source?.url,OFFICE);
  assert.match(source?.coverage??'',/módulo de empleo público estaba vacío/);
});

test('Abaltzisketa recognizes its specific empty seat module and can later discover seat process links',async()=>{
  assert.equal(isEmptyMunicipalSeat(emptySeat,'abaltzisketa'),true);
  assert.equal(isEmptyMunicipalSeat(emptySeat.replace('ABALTZISKETA','OTRO'),'abaltzisketa'),false);
  const requests:string[]=[];
  const pages=new Map([[OFFICE,office],[SEAT,emptySeat]]);
  const client={text:async(url:string)=>{
    requests.push(url);
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  assert.deepEqual(await scrapeMunicipalGipuzkoa(client,'abaltzisketa',now),[]);
  assert.deepEqual(requests,[OFFICE,SEAT]);

  const futureCall='<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/1/ver">Administrari plaza (OP01/2027)</a>';
  const calls=parseMunicipalGipuzkoa(futureCall,'abaltzisketa',now,SEAT);
  assert.equal(calls.length,1);
  assert.equal(calls[0].organization,'Ayuntamiento de Abaltzisketa');
  assert.equal(calls[0].location,'Abaltzisketa');
  assert.equal(calls[0].province,'Gipuzkoa');
  assert.equal(calls[0].sourceUrl,'https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/1/ver');
  assert.equal(calls[0].deadline,null);
  assert.deepEqual(calls[0].documents,[]);
  assert.deepEqual(parseMunicipalGipuzkoa(futureCall.replace('/1/ver','/2/ver'),'abaltzisketa',now,SEAT),[]);
});

test('Abaltzisketa inventory records the connected empty selection seat and preserved historical review',()=>{
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{outcome?:string;officialNoticeUrl?:string};
    selectionSeatReview?:{outcome?:string;sourceIds?:string[];url?:string;selectionSeatSha256?:string;electronicOfficeUrl?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-abaltzisketa');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('abaltzisketa'));
  assert.equal(entry?.officialEmploymentUrl,SEAT);
  assert.equal(entry?.employmentPageReview?.outcome,'robots-restricted-bulletin-history-only');
  assert.equal(entry?.employmentPageReview?.officialNoticeUrl,'https://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2026/01/07/c2508650.pdf');
  assert.equal(entry?.selectionSeatReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.selectionSeatReview?.sourceIds,['abaltzisketa']);
  assert.equal(entry?.selectionSeatReview?.url,SEAT);
  assert.equal(entry?.selectionSeatReview?.selectionSeatSha256,'1b0cd7e89bad2a077ba8ad1e5892e619189ea694611e3600c609e227af9fcbad');
  assert.equal(entry?.selectionSeatReview?.electronicOfficeUrl,OFFICE);
});
