import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {municipalPortals} from '../scripts/municipal-portals';
import {parseMunicipalGipuzkoa,isEmptyMunicipalSeat,scrapeMunicipalGipuzkoa} from '../scripts/scrapers/municipal-gipuzkoa';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const OFFICE='https://udal.egoitza.gipuzkoa.eus/WAS/AYTO/USCServicioCiudadanoVer15WEB/home.do?ayto=60';
const SEAT='https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/060?idioma=eu';
const office=`<a href="${SEAT}">EPE-en zerrenda</a>`;
const emptySeat='<div class="textoAyuntamiento"> OREXA <br><span>Zerbitzu Telematikoak</span></div>'+
  '<div class="Home_actualidad"><div class="col-xs-12 actualidad"><h2>ENPLEGU PUBLIKOAREN ESKAINTZA</h2>'+
  '<div class="panel-body noticiaHome"><p></p></div></div></div>';

test('Orexa selection seat is registered as a recurring municipality source',()=>{
  assert.deepEqual(municipalPortals.orexa,{url:OFFICE,name:'Ayuntamiento de Orexa',code:'60'});
  assert.ok(recurringSourceIds.includes('orexa'));
  const source=sources.find(item=>item.id==='orexa');
  assert.equal(source?.url,OFFICE);
  assert.match(source?.coverage??'',/código municipal 60/);
  assert.match(source?.coverage??'',/módulo de empleo público estaba vacío/);
});

test('Orexa recognizes its specific empty seat module and can later discover seat process links',async()=>{
  assert.equal(isEmptyMunicipalSeat(emptySeat,'orexa'),true);
  assert.equal(isEmptyMunicipalSeat(emptySeat.replace('OREXA','OTRO'),'orexa'),false);
  const requests:string[]=[];
  const pages=new Map([[OFFICE,office],[SEAT,emptySeat]]);
  const client={text:async(url:string)=>{
    requests.push(url);
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  assert.deepEqual(await scrapeMunicipalGipuzkoa(client,'orexa',now),[]);
  assert.deepEqual(requests,[OFFICE,SEAT]);

  const futureCall='<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/60/ver">Administrari plaza (OP01/2027)</a>';
  const calls=parseMunicipalGipuzkoa(futureCall,'orexa',now,SEAT);
  assert.equal(calls.length,1);
  assert.equal(calls[0].organization,'Ayuntamiento de Orexa');
  assert.equal(calls[0].location,'Orexa');
  assert.equal(calls[0].province,'Gipuzkoa');
  assert.equal(calls[0].sourceUrl,'https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/60/ver');
  assert.equal(calls[0].deadline,null);
  assert.deepEqual(calls[0].documents,[]);
  assert.deepEqual(parseMunicipalGipuzkoa(futureCall.replace('/60/ver','/61/ver'),'orexa',now,SEAT),[]);
});

test('Orexa inventory records the connected empty selection seat and preserved reviews',()=>{
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{outcome?:string};
    employmentReview?:{outcome?:string};
    selectionSeatReview?:{outcome?:string;sourceIds?:string[];url?:string;selectionSeatSha256?:string;electronicOfficeUrl?:string;electronicOfficeSha256?:string;ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;municipalEmploymentPageSha256?:string;municipalEmploymentDetailSha256?:string;municipalNoticeBoardSha256?:string;municipalRobotsSha256?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-orexa');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('orexa'));
  assert.equal(entry?.officialEmploymentUrl,SEAT);
  assert.equal(entry?.employmentPageReview?.outcome,'unavailable');
  assert.equal(entry?.employmentReview?.outcome,'no-municipal-call-verified');
  assert.equal(entry?.selectionSeatReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.selectionSeatReview?.sourceIds,['orexa']);
  assert.equal(entry?.selectionSeatReview?.url,SEAT);
  assert.equal(entry?.selectionSeatReview?.electronicOfficeUrl,OFFICE);
  assert.equal(entry?.selectionSeatReview?.electronicOfficeSha256,'e82f49e34fe658f2ed1db7ac2f95a40bcb00eb000b9f72ab1432cdc41e7f8759');
  assert.equal(entry?.selectionSeatReview?.selectionSeatSha256,'f26ef6d2eebee5ed2842adfb45ed31e779028e85084a1162acb7b686f84e3167');
  assert.equal(entry?.selectionSeatReview?.ivapActiveSearchSha256,'10088ddac87f7c9a97a57374d2f45e8cea511d34da5933b47c1f3ece6ed27314');
  assert.equal(entry?.selectionSeatReview?.ivapAllTimeSearchSha256,'dd95b368bf56fe93b1688a13b401d99afb8aa4e95a4cc5ccf2581b6811f4ba7f');
  assert.equal(entry?.selectionSeatReview?.municipalEmploymentPageSha256,'f5ecd45c093e8a528a804df76b755916b44734d1ccf7d8b47ceaa10e2d6d8edd');
  assert.equal(entry?.selectionSeatReview?.municipalEmploymentDetailSha256,'2ba553853990ec532db5bcaa1c0307503b400d30811c393cfba9ea0a09e8ce97');
  assert.equal(entry?.selectionSeatReview?.municipalNoticeBoardSha256,'654e8402f841e73528e45de708928490db64c3c177655d4da454943dbe73bd04');
  assert.equal(entry?.selectionSeatReview?.municipalRobotsSha256,'4ba5d905b9cf2f0803855b7b6a4c7a69a79416fe78b1afe376d74b88be672ff3');
});
