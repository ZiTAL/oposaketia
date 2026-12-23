import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {municipalPortals} from '../scripts/municipal-portals';
import {parseMunicipalGipuzkoa,scrapeMunicipalGipuzkoa} from '../scripts/scrapers/municipal-gipuzkoa';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const OFFICE='https://udal.egoitza.gipuzkoa.eus/WAS/AYTO/USCServicioCiudadanoVer15WEB/home.do?ayto=15';
const SEAT='https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/015?idioma=eu';
const office=`<a href="${SEAT}">EPE-en zerrenda</a>`;
const seat=[
  ['5961','ADMINISTRARI LAGUNTZAILEA/ AUX. ADMINISTRATIVO/A'],
  ['5962','ADMINISTRARIA / ADMINISTRATIVO/A'],
  ['5963','OPERARIO'],
  ['6087','GARBITZAILEA/LIMPIADOR-RA'],
  ['6594','2024/ILAK/0001'],
].map(([process,title])=>`<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/${process}/0/15/ver">${title}</a>`).join('')
  +'<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/16/ver">Beste udal bat</a>';

test('Ataun selection seat is registered as a recurring municipality source',()=>{
  assert.deepEqual(municipalPortals.ataun,{url:OFFICE,name:'Ayuntamiento de Ataun',code:'15'});
  assert.ok(recurringSourceIds.includes('ataun'));
  const source=sources.find(item=>item.id==='ataun');
  assert.equal(source?.url,OFFICE);
  assert.match(source?.coverage??'',/código municipal 15/);
  assert.match(source?.coverage??'',/cinco procesos históricos/);
});

test('Ataun follows its electronic office and discovers only municipality code 15 seat processes',async()=>{
  const requests:string[]=[];
  const pages=new Map([[OFFICE,office],[SEAT,seat]]);
  const client={text:async(url:string)=>{
    requests.push(url);
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const calls=await scrapeMunicipalGipuzkoa(client,'ataun',now);
  assert.deepEqual(requests,[OFFICE,SEAT]);
  assert.equal(calls.length,5);
  assert.deepEqual(calls.map(call=>call.sourceUrl).sort(),[
    'https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/5961/0/15/ver',
    'https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/5962/0/15/ver',
    'https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/5963/0/15/ver',
    'https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/6087/0/15/ver',
    'https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/6594/0/15/ver',
  ]);
  for(const call of calls){
    assert.equal(call.organization,'Ayuntamiento de Ataun');
    assert.equal(call.location,'Ataun');
    assert.equal(call.province,'Gipuzkoa');
    assert.match(call.sourceUrl!,/\/WAS\/CORP\/LLEHautaketaProzesuakWEB\/concursosAytos\/\d+\/0\/15\/ver$/);
    assert.equal(call.deadline,null);
    assert.deepEqual(call.documents,[]);
  }
  const futureCall='<a href="/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/15/ver">Administrari plaza (OP01/2027)</a>';
  const future=parseMunicipalGipuzkoa(futureCall,'ataun',now,SEAT);
  assert.equal(future.length,1);
  assert.equal(future[0].sourceUrl,'https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/8001/0/15/ver');
  assert.deepEqual(parseMunicipalGipuzkoa(futureCall.replace('/15/ver','/16/ver'),'ataun',now,SEAT),[]);
});

test('Ataun inventory records the connected selection seat and preserved historical review',()=>{
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{outcome?:string;officialDocumentUrl?:string};
    selectionSeatReview?:{outcome?:string;sourceIds?:string[];url?:string;selectionSeatSha256?:string;electronicOfficeUrl?:string;electronicOfficeSha256?:string;ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;basesSha256?:string};
    recordEvidence?:{calls?:number;sourceIds?:string[]};
  }>;
  const entry=entries.find(item=>item.id==='municipality-ataun');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('ataun'));
  assert.equal(entry?.officialEmploymentUrl,SEAT);
  assert.equal(entry?.employmentPageReview?.outcome,'employment-page-missing-historical-official-processes-verified');
  assert.equal(entry?.employmentPageReview?.officialDocumentUrl,'https://www.boe.es/diario_boe/txt.php?id=BOE-A-2024-9011');
  assert.equal(entry?.selectionSeatReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.selectionSeatReview?.sourceIds,['ataun']);
  assert.equal(entry?.selectionSeatReview?.url,SEAT);
  assert.equal(entry?.selectionSeatReview?.electronicOfficeUrl,OFFICE);
  assert.equal(entry?.selectionSeatReview?.electronicOfficeSha256,'667a810d97a4ef37443e748eda5808d269b8f6babf9408a07030d8f5e72c2474');
  assert.equal(entry?.selectionSeatReview?.selectionSeatSha256,'be38f8dce8ef09b0bf2c069556e887682bd6cf78cea0739ba5d5787b63fa7053');
  assert.equal(entry?.selectionSeatReview?.ivapActiveSearchSha256,'09e53aae079e871275d82c2e1508fff39dcec5f081e42a9c4197789a98fdb43c');
  assert.equal(entry?.selectionSeatReview?.ivapAllTimeSearchSha256,'54d8557648efafffa606653bdeb1c0e7682d1092016b624896742b2de96ca41a');
  assert.equal(entry?.selectionSeatReview?.basesSha256,'0cd91bf627cc2ccc4a6f9de1174560e43ae550b94e049dbb0f4db02192628241');
  assert.equal(entry?.recordEvidence?.calls,5);
  assert.deepEqual(entry?.recordEvidence?.sourceIds,['ataun']);
});
