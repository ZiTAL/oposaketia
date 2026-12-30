import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DDFIP_LIST,parseDdfipDetail,scrapeDdfip} from '../scripts/scrapers/ddfip';
import {allowedUrl} from '../scripts/scrapers/http';

const now='2026-12-22T00:00:00.000Z';
const card=(id:string,employer:string)=>`<div class="ts-offer-card"><a class="ts-offer-card__title-link" href="/offre-de-emploi/emploi-test_${id}.aspx">Test</a><ul class="ts-offer-card-content__list"><li>Réf. : 2026-${id}</li><li>22/12/2026</li><li>${employer}</li><li>Pyrénées Atlantiques (64)</li></ul></div>`;
const page=(number:number,ids:[string,string][])=>`<title>Résultat de votre recherche (3 offres, page ${number}) / Région : France-->Nouvelle-Aquitaine</title>${ids.map(([id,employer])=>card(id,employer)).join('')}`;
const detail=(employer:string,town:string)=>`<meta name="Description" content="Offre d'emploi ${employer} de Test"><p id="fldjobdescription_jobtitle">Gestionnaire</p><p id="fldlocation_joblocation">64100 ${town}</p><p id="fldoffer_date1">30/12/2026</p>`;

test('DDFIP discovery follows regional pagination and excludes other employers and Béarn',async()=>{
  const first=page(1,[['1','DDFIP PYRENEES-ATLANTIQUES'],['2','DIRCOFI NOUVELLE-AQUITAINE']]);
  const second=page(2,[['3','DDFIP PYRENEES-ATLANTIQUES']]);
  const calls=await scrapeDdfip({text:async url=>url===DDFIP_LIST?first:url.includes('page=2')?second:detail('DDFIP PYRENEES-ATLANTIQUES',url.includes('_1.')?'Bayonne':'Pau')},now,()=>{});
  assert.equal(calls.length,1);assert.equal(calls[0].province,'Lapurdi');assert.equal(calls[0].deadline,'2026-12-30');
  await assert.rejects(()=>scrapeDdfip({text:async()=>first},now,()=>{}),/pagination|repeated|incomplete/i);
});

test('DDFIP detail requires the employer and a real Iparralde workplace',()=>{
  const url='https://passerelles.economie.gouv.fr/offre-de-emploi/emploi-test_1.aspx';
  assert.throws(()=>parseDdfipDetail(detail('DIRCOFI NOUVELLE-AQUITAINE','Bayonne'),url,now),/employer/i);
  assert.equal(parseDdfipDetail(detail('DDFIP PYRENEES-ATLANTIQUES','Pau'),url,now),null);
});

test('DDFIP Passerelles listing host is approved for the official client',()=>{
  assert.equal(allowedUrl(DDFIP_LIST).hostname,'passerelles.economie.gouv.fr');
});
