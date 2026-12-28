import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseGuicheListing, parseGuicheOffer, GUICHE_LISTING} from '../scripts/scrapers/guiche';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const origin = 'https://www.guiche.fr';
const guichePdf = `${origin}/wp-content/uploads/2027/01/offre_emploi_Guiche.pdf`;
const pagollePdf = `${origin}/wp-content/uploads/2026/12/offre_emploi_Pagolle.pdf`;
const listing = `<div><h2>Offres d’emploi</h2><p>Consultez les offres :</p><ul><li>La commune de Pagolle recrute un agent polyvalent (H/F) : <a href="${pagollePdf}">Voir l’offre d’emploi</a></li><li>La commune de Guiche recrute un agent administratif (H/F) : <a href="${guichePdf}">Voir l’offre d’emploi</a></li><li>Bil ta Garbi propose de nombreux postes : <a href="https://www.biltagarbi.com/blog/2024/06/07/rejoignez-nous/">Voir les offres d’emplois</a></li></ul></div>`;

test('Guiche listing follows future municipal PDFs and ignores external links', () => {
  const offers = parseGuicheListing(listing);
  assert.deepEqual(offers.map(offer => offer.url), [pagollePdf, guichePdf]);
  assert.match(offers[1].label, /commune de Guiche recrute un agent administratif/);
  assert.throws(() => parseGuicheListing('<h2>Actualités</h2>'));
  assert.throws(() => parseGuicheListing('<h2>Offres d’emploi</h2><hr>'));
});

test('Guiche parses only offers whose PDF names the commune as recruiting employer', () => {
  const offer = {url: guichePdf, label: 'La commune de Guiche recrute un agent administratif (H/F) : Voir l’offre d’emploi'};
  const call = parseGuicheOffer(offer, {
    text: 'LA COMMUNE DE GUICHE RECRUTE UN AGENT ADMINISTRATIF (H/F) Poste à temps complet Date limite de dépôt des candidatures : le 15 février 2027',
    sha256: 'a'.repeat(64),
  }, '2026-12-28T00:00:00Z');
  assert.ok(call);
  assert.equal(call.sourceId, 'guiche');
  assert.equal(call.title, 'Agent administratif (H/F)');
  assert.equal(call.organization, 'Commune de Guiche');
  assert.equal(call.location, 'Guiche');
  assert.equal(call.province, 'Lapurdi');
  assert.equal(call.deadline, '2027-02-15');
  assert.equal(call.status, 'Abierta');
  assert.equal(call.sourceUrl, GUICHE_LISTING);
  assert.equal(call.documents[0].url, guichePdf);
  assert.equal(call.documents[0].sha256, 'a'.repeat(64));

  const numeric = parseGuicheOffer(offer, {
    text: 'La commune de Guiche recherche un agent. Date limite de candidature : 17/01/2027.',
    sha256: 'c'.repeat(64),
  }, '2026-12-28T00:00:00Z');
  assert.equal(numeric?.deadline, '2027-01-17');

  const closed = parseGuicheOffer(offer, {
    text: 'La commune de Guiche recrute un agent. Date limite de candidature : 17/01/2027.',
    sha256: 'c'.repeat(64),
  }, '2027-02-01T00:00:00Z');
  assert.equal(closed?.status, 'Cerrada');

  const noDeadline = parseGuicheOffer(offer, {
    text: 'La commune de Guiche recrute un agent.',
    sha256: 'd'.repeat(64),
  }, '2026-12-28T00:00:00Z');
  assert.equal(noDeadline?.deadline, null);
  assert.equal(noDeadline?.status, 'Pendiente de confirmar');

  assert.equal(parseGuicheOffer(offer, {
    text: 'LA COMMUNE DE PAGOLLE RECRUTE UN AGENT POLYVALENT (H/F) Date limite : 17/01/2027',
    sha256: 'b'.repeat(64),
  }, '2026-12-28T00:00:00Z'), null);
  assert.equal(parseGuicheOffer(offer, {
    text: 'La commune de Saint-Pierre-d’Irube recrute un directeur. Lieu de travail : Guiche.',
    sha256: 'e'.repeat(64),
  }, '2026-12-28T00:00:00Z'), null);
});

test('Guiche is registered as a recurring official source and recorded in the inventory', () => {
  assert.ok(recurringSourceIds.includes('guiche'));
  assert.equal(sources.find(source => source.id === 'guiche')?.url, GUICHE_LISTING);
  const entries = JSON.parse(readFileSync('docs/inventory/municipalities.json', 'utf8')) as Array<{
    id: string; sourceIds: string[]; employmentPageReview?: {outcome?: string; reviewedAt?: string};
  }>;
  const entry = entries.find(item => item.id === 'municipality-guiche');
  assert.ok(entry);
  assert.ok(entry.sourceIds.includes('guiche'));
  assert.equal(entry.employmentPageReview?.outcome, 'reusable-listing-connected-no-current-guiche-call');
  assert.equal(entry.employmentPageReview?.reviewedAt, '2026-12-28');
});
