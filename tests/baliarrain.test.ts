import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {municipalPortals} from '../scripts/municipal-portals';
import {parseMunicipalGipuzkoa,isEmptyMunicipalSeat,scrapeMunicipalGipuzkoa} from '../scripts/scrapers/municipal-gipuzkoa';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const OFFICE='https://udal.egoitza.gipuzkoa.eus/WAS/AYTO/USCServicioCiudadanoVer15WEB/home.do?ayto=85';
const SEAT='https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/085?idioma=eu';
const office=`<a href="${SEAT}">EPE-en zerrenda</a>`;
const emptySeat='<div class="textoAyuntamiento"> BALIARRAIN <br><span>Zerbitzu Telematikoak</span></div>'+
  '<div class="Home_actualidad"><div class="col-xs-12 actualidad"><h2>ENPLEGU PUBLIKOAREN ESKAINTZA</h2>'+
  '<div class="panel-body noticiaHome"><p></p></div></div></div>';

test('Baliarrain selection seat is registered as a recurring municipality source',()=>{
  assert.deepEqual(municipalPortals.baliarrain,{url:OFFICE,name:'Ayuntamiento de Baliarrain',code:'85'});
  assert.ok(recurringSourceIds.includes('baliarrain'));
  const source=sources.find(item=>item.id==='baliarrain');
  assert.equal(source?.url,OFFICE);
  assert.match(source?.coverage??'',/código municipal 85/);
  assert.match(source?.coverage??'',/módulo de empleo público estaba vacío/);
});

test('Baliarrain recognizes its empty seat module through the electronic office and can later discover process links',async()=>{
  assert.equal(isEmptyMunicipalSeat(emptySeat,'baliarrain'),true);
  assert.equal(isEmptyMunicipalSeat(emptySeat.replace('BALIARRAIN','OTRO'),'baliarrain'),false);
  const requests:string[]=[];
  const pages=new Map([[OFFICE,office],[SEAT,emptySeat]]);
  const client={text:async(url:string)=>{
    requests.push(url);
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  assert.deepEqual(await scrapeMunicipalGipuzkoa(client,'baliarrain',now),[]);
  assert.deepEqual(requests,[OFFICE,SEAT]);

  const futureCall='<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/85/ver">Administrari plaza (OP01/2027)</a>';
  const calls=parseMunicipalGipuzkoa(futureCall,'baliarrain',now,SEAT);
  assert.equal(calls.length,1);
  assert.equal(calls[0].organization,'Ayuntamiento de Baliarrain');
  assert.equal(calls[0].location,'Baliarrain');
  assert.equal(calls[0].province,'Gipuzkoa');
  assert.equal(calls[0].sourceUrl,'https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/85/ver');
  assert.equal(calls[0].deadline,null);
  assert.deepEqual(calls[0].documents,[]);
  assert.deepEqual(parseMunicipalGipuzkoa(futureCall.replace('/85/ver','/84/ver'),'baliarrain',now,SEAT),[]);
});

test('Baliarrain inventory records the connected empty selection seat and preserved review',()=>{
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{outcome?:string};
    selectionSeatReview?:{outcome?:string;sourceIds?:string[];url?:string;selectionSeatSha256?:string;electronicOfficeUrl?:string;electronicOfficeSha256?:string;ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;municipalRobotsUrl?:string;municipalRobotsSha256?:string;municipalEmploymentPageUrl?:string;municipalEmploymentPageSha256?:string;municipalEpePageUrl?:string;municipalEpePageSha256?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-baliarrain');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('baliarrain'));
  assert.equal(entry?.officialEmploymentUrl,SEAT);
  assert.equal(entry?.employmentPageReview?.outcome,'robots-restricted-bulletin-history-only');
  assert.equal(entry?.selectionSeatReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.selectionSeatReview?.sourceIds,['baliarrain']);
  assert.equal(entry?.selectionSeatReview?.url,SEAT);
  assert.equal(entry?.selectionSeatReview?.selectionSeatSha256,'49054f387747d1c8478bf678b2cd9a37a41461ed00d290fb4626556bf542e8b2');
  assert.equal(entry?.selectionSeatReview?.electronicOfficeUrl,OFFICE);
  assert.equal(entry?.selectionSeatReview?.electronicOfficeSha256,'6f4e04e346ef1f865990822d33fd235e0bc45c0a890b1b3c2e03c7ffc76d160b');
  assert.equal(entry?.selectionSeatReview?.ivapActiveSearchSha256,'a2c621b5eb6afd545d98cb38053ab3885252a721539f87f9f01f75e603204b61');
  assert.equal(entry?.selectionSeatReview?.ivapAllTimeSearchSha256,'908a63c2799c47fcae447466a45ff23688f17344b4b84a408f2ed50ddee0b994');
  assert.equal(entry?.selectionSeatReview?.municipalRobotsUrl,'https://www.baliarrain.eus/robots.txt');
  assert.equal(entry?.selectionSeatReview?.municipalRobotsSha256,'2de0fb2d9737f17d9c84b2162e6f4b3e45634c75be47ca409460684b48dcf11c');
  assert.equal(entry?.selectionSeatReview?.municipalEmploymentPageUrl,'https://www.baliarrain.eus/eu/lan-eskaintzak');
  assert.equal(entry?.selectionSeatReview?.municipalEmploymentPageSha256,'5727f05ef356f579c13b9fdc040b9daca92609d447ab5783242d619340ad2452');
  assert.equal(entry?.selectionSeatReview?.municipalEpePageUrl,'https://www.baliarrain.eus/eu/epe');
  assert.equal(entry?.selectionSeatReview?.municipalEpePageSha256,'075b453d9eb2eb5551cdcd1e1a843b4de40dc4004c3347ea1e439770c8707706');
});
