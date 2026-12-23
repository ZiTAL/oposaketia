import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {municipalPortals} from '../scripts/municipal-portals';
import {parseMunicipalGipuzkoa,isEmptyMunicipalSeat,scrapeMunicipalGipuzkoa} from '../scripts/scrapers/municipal-gipuzkoa';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const OFFICE='https://udal.egoitza.gipuzkoa.eus/WAS/AYTO/USCServicioCiudadanoVer15WEB/home.do?De=CA016';
const SEAT='https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/016?idioma=eu';
const office=`<a href="${SEAT}">Listado de OPEs</a>`;
const emptySeat='<div class="textoAyuntamiento"> AIA <br><span>Zerbitzu Telematikoak</span></div>'+
  '<div class="Home_actualidad"><div class="col-xs-12 actualidad"><h2>ENPLEGU PUBLIKOAREN ESKAINTZA</h2>'+
  '<div class="panel-body noticiaHome"><p></p></div></div></div>';

test('Aia selection seat is registered as a recurring municipality source',()=>{
  assert.deepEqual(municipalPortals.aia,{url:OFFICE,name:'Ayuntamiento de Aia',code:'16'});
  assert.ok(recurringSourceIds.includes('aia'));
  const source=sources.find(item=>item.id==='aia');
  assert.equal(source?.url,OFFICE);
  assert.match(source?.coverage??'',/módulo de empleo público estaba vacío/);
});

test('Aia recognizes its specific empty seat module and can later discover seat process links',async()=>{
  assert.equal(isEmptyMunicipalSeat(emptySeat,'aia'),true);
  assert.equal(isEmptyMunicipalSeat(emptySeat.replace('AIA','OTRO'),'aia'),false);
  const requests:string[]=[];
  const pages=new Map([[OFFICE,office],[SEAT,emptySeat]]);
  const client={text:async(url:string)=>{
    requests.push(url);
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  assert.deepEqual(await scrapeMunicipalGipuzkoa(client,'aia',now),[]);
  assert.deepEqual(requests,[OFFICE,SEAT]);

  const futureCall='<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/16/ver">Administrari plaza (OP01/2027)</a>';
  const calls=parseMunicipalGipuzkoa(futureCall,'aia',now,SEAT);
  assert.equal(calls.length,1);
  assert.equal(calls[0].organization,'Ayuntamiento de Aia');
  assert.equal(calls[0].location,'Aia');
  assert.equal(calls[0].province,'Gipuzkoa');
  assert.equal(calls[0].sourceUrl,'https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/16/ver');
  assert.equal(calls[0].deadline,null);
  assert.deepEqual(calls[0].documents,[]);
  assert.deepEqual(parseMunicipalGipuzkoa(futureCall.replace('/16/ver','/15/ver'),'aia',now,SEAT),[]);
});

test('Aia inventory records the connected empty selection seat and preserved historical review',()=>{
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{outcome?:string;boeNoticeUrl?:string};
    selectionSeatReview?:{outcome?:string;sourceIds?:string[];url?:string;selectionSeatSha256?:string;electronicOfficeUrl?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-aia');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('aia'));
  assert.equal(entry?.officialEmploymentUrl,SEAT);
  assert.equal(entry?.employmentPageReview?.boeNoticeUrl,'https://www.boe.es/diario_boe/txt.php?id=BOE-A-2023-21250');
  assert.equal(entry?.selectionSeatReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.selectionSeatReview?.sourceIds,['aia']);
  assert.equal(entry?.selectionSeatReview?.url,SEAT);
  assert.equal(entry?.selectionSeatReview?.selectionSeatSha256,'cdfe1040cab72a0b3d5959be2b14fd9ac7a35cdc1969990cc50f2c556437f24c');
  assert.equal(entry?.selectionSeatReview?.electronicOfficeUrl,'https://udal.egoitza.gipuzkoa.eus/WAS/AYTO/USCServicioCiudadanoVer15WEB/home.do?De=CA016');
});
