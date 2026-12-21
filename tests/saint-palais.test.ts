import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseSaintPalaisFeed,parseSaintPalaisNotice,scrapeSaintPalais,SAINT_PALAIS_FEED} from '../scripts/scrapers/saint-palais';
const url='https://www.saint-palais.fr/commune-de-saint-palais-recrute-agents-recenseurs/';
const feed=`<rss><channel><link>https://www.saint-palais.fr</link><item><title>La commune de Saint-Palais recrute des agents recenseurs</title><link>${url}</link></item><item><title>Modification des dates de marché</title><link>https://www.saint-palais.fr/marche/</link></item></channel></rss>`;
const notice='<article><h1 class="entry-title">La commune de Saint-Palais recrute des agents recenseurs</h1><div class="entry-content">La commune de Saint-Palais recherche des agents recenseurs. Candidatures au plus tard le 12 octobre 2026.</div></article>';
test('feed discovers recruitment and rejects unrelated news',()=>assert.deepEqual(parseSaintPalaisFeed(feed),[url]));
test('notice records verified deadline and employer',()=>{const call=parseSaintPalaisNotice(notice,url,'2026-12-21T00:00:00Z');assert.equal(call?.deadline,'2026-10-12');assert.equal(call?.status,'Cerrada');assert.equal(call?.organization,'Commune de Saint-Palais');});
test('worker starts at official feed',async()=>{const seen:string[]=[];const calls=await scrapeSaintPalais({text:async(u:string)=>{seen.push(u);return u===SAINT_PALAIS_FEED?feed:notice;}} as never,'2026-12-21T00:00:00Z');assert.equal(calls.length,1);assert.deepEqual(seen,[SAINT_PALAIS_FEED,url]);});
