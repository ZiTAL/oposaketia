import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {municipalPortals} from '../scripts/municipal-portals';
import {parseMunicipalGipuzkoa,isEmptyMunicipalSeat,scrapeMunicipalGipuzkoa} from '../scripts/scrapers/municipal-gipuzkoa';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const OFFICE='https://udal.egoitza.gipuzkoa.eus/WAS/AYTO/USCServicioCiudadanoVer15WEB/home.do?ayto=4';
const SEAT='https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/004?idioma=eu';
const office=`<a href="${SEAT}">EPE-en zerrenda</a>`;
const emptySeat='<div class="textoAyuntamiento"> ALBIZTUR <br><span>Zerbitzu Telematikoak</span></div>'+
  '<div class="Home_actualidad"><div class="col-xs-12 actualidad"><h2>ENPLEGU PUBLIKOAREN ESKAINTZA</h2>'+
  '<div class="panel-body noticiaHome"><p></p></div></div></div>';

test('Albiztur selection seat is registered as a recurring municipality source',()=>{
  assert.deepEqual(municipalPortals.albiztur,{url:OFFICE,name:'Ayuntamiento de Albiztur',code:'4'});
  assert.ok(recurringSourceIds.includes('albiztur'));
  const source=sources.find(item=>item.id==='albiztur');
  assert.equal(source?.url,OFFICE);
  assert.match(source?.coverage??'',/código municipal 4/);
  assert.match(source?.coverage??'',/módulo de empleo público estaba vacío/);
});

test('Albiztur recognizes its specific empty seat module and can later discover seat process links',async()=>{
  assert.equal(isEmptyMunicipalSeat(emptySeat,'albiztur'),true);
  assert.equal(isEmptyMunicipalSeat(emptySeat.replace('ALBIZTUR','OTRO'),'albiztur'),false);
  const requests:string[]=[];
  const pages=new Map([[OFFICE,office],[SEAT,emptySeat]]);
  const client={text:async(url:string)=>{
    requests.push(url);
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  assert.deepEqual(await scrapeMunicipalGipuzkoa(client,'albiztur',now),[]);
  assert.deepEqual(requests,[OFFICE,SEAT]);

  const futureCall='<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/4/ver">Administrari plaza (OP01/2027)</a>';
  const calls=parseMunicipalGipuzkoa(futureCall,'albiztur',now,SEAT);
  assert.equal(calls.length,1);
  assert.equal(calls[0].organization,'Ayuntamiento de Albiztur');
  assert.equal(calls[0].location,'Albiztur');
  assert.equal(calls[0].province,'Gipuzkoa');
  assert.equal(calls[0].sourceUrl,'https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/4/ver');
  assert.equal(calls[0].deadline,null);
  assert.deepEqual(calls[0].documents,[]);
  assert.deepEqual(parseMunicipalGipuzkoa(futureCall.replace('/4/ver','/5/ver'),'albiztur',now,SEAT),[]);
});

test('Albiztur inventory records the connected empty selection seat and verified historical bases',()=>{
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{outcome?:string;basesSha256?:string;basesPages?:number};
    selectionSeatReview?:{outcome?:string;sourceIds?:string[];url?:string;selectionSeatSha256?:string;electronicOfficeUrl?:string;electronicOfficeSha256?:string;ivapAllTimeSearchSha256?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-albiztur');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('albiztur'));
  assert.equal(entry?.officialEmploymentUrl,SEAT);
  assert.equal(entry?.employmentPageReview?.outcome,'official-employment-page-empty-boe-call-verified');
  assert.equal(entry?.employmentPageReview?.basesSha256,'9a3b7516446df2845e19ba1be5a80936aeb5c0578f004f0a45e76660dbfdef42');
  assert.equal(entry?.employmentPageReview?.basesPages,24);
  assert.equal(entry?.selectionSeatReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.selectionSeatReview?.sourceIds,['albiztur']);
  assert.equal(entry?.selectionSeatReview?.url,SEAT);
  assert.equal(entry?.selectionSeatReview?.selectionSeatSha256,'c9c7160813e1f716b2ba66b39a2679f2b8f9d592a7ed09bb12410e75885d150b');
  assert.equal(entry?.selectionSeatReview?.electronicOfficeUrl,OFFICE);
  assert.equal(entry?.selectionSeatReview?.electronicOfficeSha256,'45c1710a25cd56c9f0130311a8a2aa59e3780eaf5553d9d211c8d15b09a33348');
  assert.equal(entry?.selectionSeatReview?.ivapAllTimeSearchSha256,'7ba29c6726b8559286f400137b19b8820ee5cec861601fbac1c9697b6feaedab');
});
