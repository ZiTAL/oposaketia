import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parseBidartList,parseBidartOffer} from '../scripts/scrapers/bidart';

const listing=`<h1>Offres d'emploi</h1><article class="list_item offres"><h2><a data-href="/annuaires/offres-demploi/detail/agents-recenseurs-h-f">Agents recenseurs</a></h2></article>`;
const detail=`<div id="titre_page"><h1>Agents recenseurs (H/F)</h1></div><div class="boxInfoOffre"><p class="dateLimiteDeCandidature">Date limite de candidature : 30 novembre 2026</p><p class="categorieDemploi">Catégorie : C</p></div>`;

test('Bidart listing discovers detail URLs and rejects foreign links',()=>{
  assert.deepEqual(parseBidartList(listing),['https://www.bidart.fr/annuaires/offres-demploi/detail/agents-recenseurs-h-f']);
  assert.throws(()=>parseBidartList(listing.replace('/annuaires/offres-demploi/detail/agents-recenseurs-h-f','https://example.com/job')));
});
test('Bidart detail retains only verified facts',()=>{
  const call=parseBidartOffer(detail,'https://www.bidart.fr/annuaires/offres-demploi/detail/agents-recenseurs-h-f','2026-12-21T12:00:00.000Z');
  assert.equal(call.deadline,'2026-11-30');assert.equal(call.status,'Cerrada');
  assert.equal(call.places,null);assert.equal(call.group,'C');assert.equal(call.documents[0].url,call.sourceUrl);
});
