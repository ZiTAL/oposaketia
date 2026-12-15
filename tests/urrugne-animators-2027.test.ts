import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EMPLOYMENT,NOTICE,parseUrrugneAnimators2027} from '../scripts/scrapers/urrugne-animators-2027';

const employment=`<main><h1 id="title">Offres d'emploi</h1><div id="texte"><h2>Bienvenue sur l’espace recrutement de la Ville d’Urrugne.</h2><h3>Animateur / Animatrice - Été 2027</h3><p>Date limite de candidature : 31 janvier 2027</p><p>BAFA (Brevet d’Aptitude aux Fonctions d’Animateur).</p><p>Parler l'Euskara est un plus</p></div></main>`;
const notice=`<main><h1>Recrutement d'animateurs/animatrices - Été 2027</h1><p>La ville recrute des animateurs et animatrices pour la saison 2027 à l'accueil de loisirs.</p><ul><li>Tu as plus de 17 ans</li><li>Tu possèdes le BAFA ou un diplôme dans la petite enfance</li></ul><p>Envoie ton CV et ta lettre de motivation au plus tard le Samedi 31 janvier 2027.</p></main>`;

test('Urrugne imports the two official HTML notices without inferring places or syllabus',()=>{
  const call=parseUrrugneAnimators2027(employment,notice,'2026-12-15T17:00:00Z');
  assert.equal(call.sourceUrl,EMPLOYMENT);
  assert.equal(call.documents[0].url,NOTICE);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Abierta');
  assert.equal(call.places,null);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.requirements.some(value=>/basque|euskara/i.test(value)),false);
  assert.equal(parseUrrugneAnimators2027(employment,notice,'2027-02-01T00:00:00Z').status,'Cerrada');
  assert.throws(()=>parseUrrugneAnimators2027(employment.replace('31 janvier','30 janvier'),notice,'2026-12-15T00:00:00Z'));
  assert.throws(()=>parseUrrugneAnimators2027(employment,notice.replace('BAFA ou un diplôme','BAFA et un diplôme'),'2026-12-15T00:00:00Z'));
});
