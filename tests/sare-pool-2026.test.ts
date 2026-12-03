import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseSarePool2026,OFFER} from '../scripts/scrapers/sare-pool-2026';

const page=`<main><h1>Offres d'emplois</h1><p>Deux emplois saisonniers de surveillant(e) de baignade à la piscine municipale</p><a href="/media/sare/actualites/offre-emploi-saisonnier-mns.pdf">offre</a></main>`;
const pdf=`LA COMMUNE DE SARE RECRUTE DEUX SURVEILLANTS DE BAIGNADE (F/H) pour sa PISCINE MUNICIPALE.
Type de contrat : Saisonnier – contractuels.
Titulaire du BNSSA (Brevet National de Sécurité et de Sauvetage Aquatique) en cours de validité.
Détenir le PSE1 ou PSE2 (Premiers Secours en Équipe de niveau 1 ou 2) à jour de formation continue.
Certificat médical d'aptitude à la surveillance de baignade.
Apprécié : Expérience similaire et bascophone.
Candidatures avant le 20 décembre 2026.`;

test('Sare imports only the municipal PDF with its explicit places, requirements and deadline',()=>{
  const call=parseSarePool2026(page,pdf,'a'.repeat(64),'2026-12-03T19:00:00.000Z');
  assert.equal(call.places,2);
  assert.equal(call.deadline,'2026-12-20');
  assert.equal(call.status,'Abierta');
  assert.equal(call.documents[0].url,OFFER);
  assert.equal(call.documents[0].sha256,'a'.repeat(64));
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.requirements.some(r=>/bascophone/i.test(r)),false);
  assert.equal(parseSarePool2026(page,pdf,'a'.repeat(64),'2026-12-20T00:00:00.000Z').status,'Cerrada');
  assert.throws(()=>parseSarePool2026(page.replace('www.sare.fr','evil.example').replace('/media/sare/actualites/offre-emploi-saisonnier-mns.pdf','https://evil.example/offer.pdf'),pdf,'a'.repeat(64),'2026-12-03'));
  assert.throws(()=>parseSarePool2026(page,pdf.replace('PSE1 ou PSE2','PSE1'), 'a'.repeat(64),'2026-12-03'));
});
