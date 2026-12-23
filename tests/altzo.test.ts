import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {municipalPortals} from '../scripts/municipal-portals';
import {parseMunicipalGipuzkoa,isEmptyMunicipalSeat,scrapeMunicipalGipuzkoa} from '../scripts/scrapers/municipal-gipuzkoa';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const OFFICE='https://udal.egoitza.gipuzkoa.eus/WAS/AYTO/USCServicioCiudadanoVer15WEB/home.do?ayto=7';
const SEAT='https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/007?idioma=eu';
const office=`<a href="${SEAT}">EPE-en zerrenda</a>`;
const emptySeat='<div class="textoAyuntamiento"> ALTZO <br><span>Zerbitzu Telematikoak</span></div>'+
  '<div class="Home_actualidad"><div class="col-xs-12 actualidad"><h2>ENPLEGU PUBLIKOAREN ESKAINTZA</h2>'+
  '<div class="panel-body noticiaHome"><p></p></div></div></div>';

test('Altzo selection seat is registered as a recurring municipality source',()=>{
  assert.deepEqual(municipalPortals.altzo,{url:OFFICE,name:'Ayuntamiento de Altzo',code:'7'});
  assert.ok(recurringSourceIds.includes('altzo'));
  const source=sources.find(item=>item.id==='altzo');
  assert.equal(source?.url,OFFICE);
  assert.match(source?.coverage??'',/código municipal 7/);
  assert.match(source?.coverage??'',/módulo de empleo público estaba vacío/);
});

test('Altzo recognizes its specific empty seat module and can later discover seat process links',async()=>{
  assert.equal(isEmptyMunicipalSeat(emptySeat,'altzo'),true);
  assert.equal(isEmptyMunicipalSeat(emptySeat.replace('ALTZO','OTRO'),'altzo'),false);
  const requests:string[]=[];
  const pages=new Map([[OFFICE,office],[SEAT,emptySeat]]);
  const client={text:async(url:string)=>{
    requests.push(url);
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  assert.deepEqual(await scrapeMunicipalGipuzkoa(client,'altzo',now),[]);
  assert.deepEqual(requests,[OFFICE,SEAT]);

  const futureCall='<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/7/ver">Administrari plaza (OP01/2027)</a>';
  const calls=parseMunicipalGipuzkoa(futureCall,'altzo',now,SEAT);
  assert.equal(calls.length,1);
  assert.equal(calls[0].organization,'Ayuntamiento de Altzo');
  assert.equal(calls[0].location,'Altzo');
  assert.equal(calls[0].province,'Gipuzkoa');
  assert.equal(calls[0].sourceUrl,'https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/7/ver');
  assert.equal(calls[0].deadline,null);
  assert.deepEqual(calls[0].documents,[]);
  assert.deepEqual(parseMunicipalGipuzkoa(futureCall.replace('/7/ver','/8/ver'),'altzo',now,SEAT),[]);
});

test('Altzo inventory records the connected empty selection seat and preserved historical review',()=>{
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{outcome?:string};
    selectionSeatReview?:{outcome?:string;sourceIds?:string[];url?:string;selectionSeatSha256?:string;electronicOfficeUrl?:string;electronicOfficeSha256?:string;ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-altzo');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('altzo'));
  assert.equal(entry?.officialEmploymentUrl,SEAT);
  assert.equal(entry?.employmentPageReview?.outcome,'historical-call-verified-direct-site-blocked');
  assert.equal(entry?.selectionSeatReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.selectionSeatReview?.sourceIds,['altzo']);
  assert.equal(entry?.selectionSeatReview?.url,SEAT);
  assert.equal(entry?.selectionSeatReview?.selectionSeatSha256,'a793f802dc9ffbcb5313aa565a765e995d2082fcc4555b07904880173a4e06b7');
  assert.equal(entry?.selectionSeatReview?.electronicOfficeUrl,OFFICE);
  assert.equal(entry?.selectionSeatReview?.electronicOfficeSha256,'d9eac199416c7bf2bc51b983ecf18bab72bff7b1af60184d505f9df6a9ec59c0');
  assert.equal(entry?.selectionSeatReview?.ivapActiveSearchSha256,'9a610bdfa8f17b2013a0e4d3624d0db28a0d2ba96ad72a974f3626b7d70989a7');
  assert.equal(entry?.selectionSeatReview?.ivapAllTimeSearchSha256,'0e63562db78509f133900c5d3de622550750459e1a310d148a9d6b0cfd09f872');
});
