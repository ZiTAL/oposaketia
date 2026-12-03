import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseSmbamPost,parseSmbamNotice,SMBAM_NOTICE} from '../scripts/scrapers/smbam';

const now='2026-12-03T00:00:00.000Z';
const post='<article><h1>LE SMBAM RECRUTE</h1><p>Le syndicat recrute un agent technique chargé de l’entretien des espaces naturels en bord de rivière et des ouvrages hydrauliques.</p><a href="'+SMBAM_NOTICE+'">PUBLICITE RECRUTEMENT</a></article>';
const notice=`Le Syndicat Mixte du Bas Adour Maritime
recrute un agent technique chargé de l’entretien des
espaces naturels en bord de rivière et des ouvrages
hydrauliques
Employeur : Syndicat Mixte du Bas Adour Maritime
Secteur du lieu de travail : embauche à Guiche et déplacements sur tout le territoire du
syndicat (Adour aval et affluents de Dax à Bayonne)
Poste à pourvoir : du 1er janvier 2026 au 30 juin 2026
Date limite de candidature : 20 novembre 2025
Type de l’emploi : CDD de 6 mois
Être titulaire du permis de conduire B indispensable
Permis PL, BE ou CACES R482 catégorie E et Permis bateau seraient appréciés`;

test('SMBAM keeps the linked historical notice, mandatory B licence, and closed deadline',()=>{
 const postHash=parseSmbamPost(post);
 const call=parseSmbamNotice(notice,now,postHash,'a'.repeat(64));
 assert.equal(call.status,'Cerrada');
 assert.equal(call.deadline,'2025-11-20');
 assert.equal(call.location,'Guiche (déplacements de Dax à Bayonne)');
 assert.equal(call.organization,'Syndicat Mixte du Bas Adour Maritime');
 assert.deepEqual(call.requirements,['Permis de conduire B indispensable.']);
 assert.deepEqual(call.acceptedQualifications,[]);
 assert.deepEqual(call.topics,[]);
 assert.equal(call.documents[0].url,SMBAM_NOTICE);
 assert.equal(call.documents[0].sha256,'a'.repeat(64));
 assert.throws(()=>parseSmbamPost(post.replace(SMBAM_NOTICE,'https://example.org/ad.pdf')));
 assert.throws(()=>parseSmbamNotice(notice.replace('20 novembre 2025','20 novembre 2026'),now,postHash,'a'.repeat(64)));
 assert.throws(()=>parseSmbamNotice(notice.replace('permis de conduire B indispensable','permis de conduire B apprécié'),now,postHash,'a'.repeat(64)));
});
