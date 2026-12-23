import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {municipalPortals} from '../scripts/municipal-portals';
import {parseMunicipalGipuzkoa,isEmptyMunicipalSeat,scrapeMunicipalGipuzkoa} from '../scripts/scrapers/municipal-gipuzkoa';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const OFFICE='https://udal.egoitza.gipuzkoa.eus/WAS/AYTO/USCServicioCiudadanoVer15WEB/home.do?De=EU086';
const SEAT='https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/086?idioma=eu';
const office=`<a href="${SEAT}">EPE-en zerrenda</a>`;
const emptySeat='<div class="textoAyuntamiento"> ORENDAIN <br><span>Zerbitzu Telematikoak</span></div>'+
  '<div class="Home_actualidad"><div class="col-xs-12 actualidad"><h2>ENPLEGU PUBLIKOAREN ESKAINTZA</h2>'+
  '<div class="panel-body noticiaHome"><p></p></div></div></div>';

test('Orendain selection seat is registered as a recurring municipality source',()=>{
  assert.deepEqual(municipalPortals.orendain,{url:OFFICE,name:'Ayuntamiento de Orendain',code:'86'});
  assert.ok(recurringSourceIds.includes('orendain'));
  const source=sources.find(item=>item.id==='orendain');
  assert.equal(source?.url,OFFICE);
  assert.match(source?.coverage??'',/código municipal 86/);
  assert.match(source?.coverage??'',/módulo de empleo público estaba vacío/);
});

test('Orendain recognizes its specific empty seat module and can later discover seat process links',async()=>{
  assert.equal(isEmptyMunicipalSeat(emptySeat,'orendain'),true);
  assert.equal(isEmptyMunicipalSeat(emptySeat.replace('ORENDAIN','OTRO'),'orendain'),false);
  const requests:string[]=[];
  const pages=new Map([[OFFICE,office],[SEAT,emptySeat]]);
  const client={text:async(url:string)=>{
    requests.push(url);
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  assert.deepEqual(await scrapeMunicipalGipuzkoa(client,'orendain',now),[]);
  assert.deepEqual(requests,[OFFICE,SEAT]);

  const futureCall='<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/86/ver">Administrari plaza (OP01/2027)</a>';
  const calls=parseMunicipalGipuzkoa(futureCall,'orendain',now,SEAT);
  assert.equal(calls.length,1);
  assert.equal(calls[0].organization,'Ayuntamiento de Orendain');
  assert.equal(calls[0].location,'Orendain');
  assert.equal(calls[0].province,'Gipuzkoa');
  assert.equal(calls[0].sourceUrl,'https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/86/ver');
  assert.equal(calls[0].deadline,null);
  assert.deepEqual(calls[0].documents,[]);
  assert.deepEqual(parseMunicipalGipuzkoa(futureCall.replace('/86/ver','/87/ver'),'orendain',now,SEAT),[]);
});

test('Orendain inventory records the connected empty selection seat and preserved review',()=>{
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{outcome?:string};
    selectionSeatReview?:{outcome?:string;sourceIds?:string[];url?:string;selectionSeatSha256?:string;electronicOfficeUrl?:string;electronicOfficeSha256?:string;ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;municipalRobotsUrl?:string;municipalRobotsSha256?:string;municipalEmploymentPageUrl?:string;municipalEmploymentPageSha256?:string;municipalEpePageUrl?:string;municipalEpePageSha256?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-orendain');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('orendain'));
  assert.equal(entry?.officialEmploymentUrl,SEAT);
  assert.equal(entry?.employmentPageReview?.outcome,'robots-restricted-bulletin-history-only');
  assert.equal(entry?.selectionSeatReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.selectionSeatReview?.sourceIds,['orendain']);
  assert.equal(entry?.selectionSeatReview?.url,SEAT);
  assert.equal(entry?.selectionSeatReview?.selectionSeatSha256,'ce5f1cbc07a7a85f488ac97a0ebe7ae0c4fbaf1c4dc7d64ae6feb3c69dc15a99');
  assert.equal(entry?.selectionSeatReview?.electronicOfficeUrl,OFFICE);
  assert.equal(entry?.selectionSeatReview?.electronicOfficeSha256,'18fe3089ba9f1cf2cc62d070a776eb958793af860daece028d50d68a24849789');
  assert.equal(entry?.selectionSeatReview?.ivapActiveSearchSha256,'4b93c75829ffdac0d467362f7311b4f480c724dd86f5071b6349b08600c08825');
  assert.equal(entry?.selectionSeatReview?.ivapAllTimeSearchSha256,'1de86649db824acf8f477261f4db382142723a23aa4b044ff5be6c5733798787');
  assert.equal(entry?.selectionSeatReview?.municipalRobotsUrl,'https://www.orendain.eus/robots.txt');
  assert.equal(entry?.selectionSeatReview?.municipalRobotsSha256,'1fe2493f67a3cfdd948762d79bea4ade4a135ccac9f259a53ae4d5b77b94a0c5');
  assert.equal(entry?.selectionSeatReview?.municipalEmploymentPageUrl,'https://www.orendain.eus/eu/lan-eskaintzak');
  assert.equal(entry?.selectionSeatReview?.municipalEmploymentPageSha256,'805052e728b3ca11b3c804a15ad5851e32ae2e5c97c671d46a65644c23ae900d');
  assert.equal(entry?.selectionSeatReview?.municipalEpePageUrl,'https://www.orendain.eus/eu/epe');
  assert.equal(entry?.selectionSeatReview?.municipalEpePageSha256,'0d349b13677fd6aa2cbe0ab6384a48c708d54a45e067862f5aa39ba72dbbd2b9');
});
