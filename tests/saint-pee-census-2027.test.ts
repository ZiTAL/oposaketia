import {test} from 'node:test';
import assert from 'node:assert/strict';
import {OFFER,parseSaintPeeCensus2027} from '../scripts/scrapers/saint-pee-census-2027';

const page=`<main><h1>OFFRE D'EMPLOI : AGENTS RECENSEURS VACATAIRES</h1><a href="/media/stpee/actualites/annonce-recrutement-agents-recenseurs-rp2027.pdf">Annonce PDF</a></main>`;
const pdf=`Appel à candidature - Commune Saint-Pée-sur-Nivelle
17 agents recenseurs vacataires pour la période du 12 janvier au 25 février 2027.
Être équipé d’un véhicule (permis exigé)
Langue basque appréciée
Date limite de candidature : 27 novembre 2026.`;

test('Saint-Pée imports only the verified, closed census notice',()=>{
  const call=parseSaintPeeCensus2027(page,pdf,'a'.repeat(64),'2026-12-15T12:00:00.000Z');
  assert.equal(call.places,17);
  assert.equal(call.deadline,'2026-11-27');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.documents[0].url,OFFER);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.requirements.some(r=>/basque/i.test(r)),false);
  assert.throws(()=>parseSaintPeeCensus2027(page.replace('/media/stpee/actualites/annonce-recrutement-agents-recenseurs-rp2027.pdf','https://example.com/notice.pdf'),pdf,'a'.repeat(64),'2026-12-15'));
  assert.throws(()=>parseSaintPeeCensus2027(page,pdf.replace('27 novembre','29 novembre'),'a'.repeat(64),'2026-12-15'));
});
