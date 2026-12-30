import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  GENDARMERIE_LISTING,
  gendarmerieNeedsDetail,
  gendarmeriePageUrl,
  parseGendarmerieDetail,
  parseGendarmerieListingPage,
  scrapeGendarmerie,
} from '../scripts/scrapers/gendarmerie';
import {allowedUrl, hash} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now = '2026-12-30T00:00:00.000Z';
const card = (title: string, slug: string, location: string, prefix = 'offres-d-emploi') =>
  `<div class="gie-card fr-card"><h2 class="fr-card__title"><a class="fr-card__link" href="/recrutement/${prefix}/${slug}">${title}</a></h2><p class="gie-fi-pin-line"><span>${location}</span></p></div>`;
const listingPage = (total: number, cards: string, pages: number[] = []) =>
  `<html><body><main><p>${total} résultats</p>${cards}${pages.map(page => `<a class="fr-pagination__link" href="/recrutement/offres-d-emploi?page=${page}">${page}</a>`).join('')}</main></body></html>`;
const detail = (title: string, location: string, body = '<p>Poste à pourvoir dans l’unité.</p>', extra = '') =>
  `<html><body><main><div><h1 class="mt-0 xs:hidden sm:hidden">${title}</h1><p class="gie-fi-pin-line gie-fi--lg">${location}</p><h2 class="gie-h2">Informations</h2><div class="ibexa_richtext-field">${body}</div></div><div><h1 class="mt-0">${title}</h1><p class="icon-w gie-fi-wanted">Type Sous-officier commissionné</p><p class="icon-w gie-fi-pin-fill">Emplacement ${location}</p>${extra}<p class="icon-w fr-fi-calendar-fill">Dernière modification 26 mai 2026</p></div></main></body></html>`;

test('Gendarmerie listing parses result count, pagination and official offer paths', () => {
  const page = parseGendarmerieListingPage(listingPage(3,
    card('Mécanicien auto-engins blindés', 'mecanicien-auto-engins-blindes', 'Bordeaux (33)') +
    card('Agent de restauration', 'serveur', 'Bayonne (64)', 'contact/centre-exemple'),
    [2]));
  assert.equal(page.total, 3);
  assert.equal(page.lastPage, 2);
  assert.deepEqual(page.offers.map(offer => offer.url), [
    'https://www.gendarmerie.interieur.gouv.fr/recrutement/offres-d-emploi/mecanicien-auto-engins-blindes',
    'https://www.gendarmerie.interieur.gouv.fr/recrutement/contact/centre-exemple/serveur',
  ]);
  assert.equal(page.offers[0].location, 'Bordeaux (33)');
  assert.deepEqual(parseGendarmerieListingPage(listingPage(0, '')), {total: 0, lastPage: 1, offers: []});
  assert.equal(gendarmeriePageUrl(1), GENDARMERIE_LISTING);
  assert.equal(gendarmeriePageUrl(9), `${GENDARMERIE_LISTING}?page=9`);
  assert.throws(() => gendarmeriePageUrl(0), /Invalid/);
  assert.throws(() => parseGendarmerieListingPage('<main></main>'), /count missing/);
  assert.throws(() => parseGendarmerieListingPage(listingPage(1, card('Poste', 'poste', 'Pau (64)').replace('/recrutement/offres-d-emploi/poste', 'https://example.org/poste'))), /Unexpected/);
  assert.throws(() => parseGendarmerieListingPage(listingPage(2, card('Poste', 'poste', 'Pau (64)') + card('Poste', 'poste', 'Bayonne (64)'))), /repeats/);
  assert.throws(() => parseGendarmerieListingPage(listingPage(1, card(' ', 'poste', 'Pau (64)'))), /incomplete/);
  assert.throws(() => parseGendarmerieListingPage(listingPage(1, card('Poste', 'poste', 'Pau (64)').replace('<span>Pau (64)</span>', '<span></span>'))), /incomplete/);
});

test('Gendarmerie detail keeps only one explicit Iparralde workplace and preserves official fields', () => {
  const url = `${GENDARMERIE_LISTING}/mecanicien-auto-engins-blindes`;
  const listing = {url, title: 'Mécanicien auto-engins blindés', location: 'Bayonne (64)'};
  const html = detail('Mécanicien auto-engins blindés', 'Bayonne (64)', '<p>Poste au centre de soutien automobile de Bayonne.</p>', '<p class="icon-w gie-fi-building-fill">Unité Centre de soutien de Bayonne</p>');
  const call = parseGendarmerieDetail(html, listing, now);
  assert.ok(call);
  assert.equal(call.sourceId, 'gendarmerie');
  assert.equal(call.organization, 'Gendarmerie nationale');
  assert.equal(call.location, 'Bayonne');
  assert.equal(call.province, 'Lapurdi');
  assert.equal(call.deadline, null);
  assert.equal(call.status, 'Pendiente de confirmar');
  assert.match(call.description, /Type de poste : Sous-officier commissionné/);
  assert.match(call.description, /Unité : Centre de soutien de Bayonne/);
  assert.match(call.description, /Poste au centre de soutien automobile de Bayonne/);
  assert.equal(call.requirements.length, 1);
  assert.equal(call.documents.length, 1);
  assert.equal(call.documents[0].url, url);
  assert.equal(call.documents[0].sha256, hash(html));
  assert.equal(call.sourceHash, hash(html));
  assert.equal(parseGendarmerieDetail(detail('Mécanicien auto-engins blindés', 'Pau (64)'), listing, now), null);
  assert.equal(parseGendarmerieDetail(detail('Mécanicien auto-engins blindés', 'Bayonne ou Pau'), listing, now), null);
  assert.throws(() => parseGendarmerieDetail(detail('Autre titre', 'Bayonne (64)'), listing, now), /title mismatch/);
  assert.throws(() => parseGendarmerieDetail('<html></html>', listing, now), /structure/);
});

test('Gendarmerie filter fetches candidate details including regional or mixed labels', () => {
  assert.equal(gendarmerieNeedsDetail('Bayonne (64)'), true);
  assert.equal(gendarmerieNeedsDetail('Pau (64)'), true);
  assert.equal(gendarmerieNeedsDetail('Pyrénées-Atlantiques'), true);
  assert.equal(gendarmerieNeedsDetail('Nouvelle-Aquitaine'), true);
  assert.equal(gendarmerieNeedsDetail('Bayonne ou Pau'), true);
  assert.equal(gendarmerieNeedsDetail('Mérignac (33)'), false);
  assert.equal(gendarmerieNeedsDetail(''), true);
});

test('Gendarmerie scraper pages the official listing and verifies only candidate detail pages', async () => {
  const requested: string[] = [];
  const bayonneUrl = `${GENDARMERIE_LISTING}/agent-restauration`;
  const client = {
    text: async (url: string) => {
      requested.push(url);
      if (url === gendarmeriePageUrl(1)) return listingPage(3, card('Agent de restauration', 'agent-restauration', 'Bayonne (64)') + card('Technicien', 'technicien', 'Mérignac (33)'), [2]);
      if (url === gendarmeriePageUrl(2)) return listingPage(3, card('Technicien immobilier', 'technicien-immobilier', 'La Rochelle (17)'));
      if (url === bayonneUrl) return detail('Agent de restauration', 'Bayonne (64)', '<p>Poste à Bayonne.</p>', '<p class="icon-w gie-fi-building-fill">Unité Cercle mixte de Bayonne</p>');
      throw new Error(url);
    },
  };
  const warnings: string[] = [];
  const calls = await scrapeGendarmerie(client, now, message => warnings.push(message));
  assert.deepEqual(warnings, []);
  assert.deepEqual(requested, [gendarmeriePageUrl(1), gendarmeriePageUrl(2), bayonneUrl]);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].location, 'Bayonne');
  assert.match(calls[0].description, /Cercle mixte de Bayonne/);
  const emptyRequests: string[] = [];
  assert.deepEqual(await scrapeGendarmerie({text: async url => { emptyRequests.push(url); return listingPage(0, ''); }}, now, () => {}), []);
  assert.deepEqual(emptyRequests, [gendarmeriePageUrl(1)]);
  await assert.rejects(() => scrapeGendarmerie({text: async url => url === gendarmeriePageUrl(1) ? listingPage(3, card('A', 'a', 'Pau (64)') + card('B', 'b', 'Pau (64)'), [2]) : listingPage(4, card('C', 'c', 'Pau (64)'))}, now, () => {}), /count changed/);
  await assert.rejects(() => scrapeGendarmerie({text: async url => url === gendarmeriePageUrl(1) ? listingPage(3, card('A', 'a', 'Pau (64)') + card('B', 'b', 'Pau (64)'), [2]) : listingPage(3, card('B', 'b', 'Pau (64)') + card('C', 'c', 'Pau (64)'))}, now, () => {}), /repeats/);
});

test('Gendarmerie is registered as a recurring official source and recorded in the inventory', () => {
  assert.ok(recurringSourceIds.includes('gendarmerie'));
  assert.equal(sources.find(source => source.id === 'gendarmerie')?.url, GENDARMERIE_LISTING);
  assert.equal(allowedUrl(GENDARMERIE_LISTING).hostname, 'www.gendarmerie.interieur.gouv.fr');
  const entries = JSON.parse(readFileSync('docs/inventory/institutions.json', 'utf8')) as Array<{
    id: string;
    status: string;
    sourceIds?: string[];
    employmentFollowup?: Record<string, unknown>;
  }>;
  const entry = entries.find(item => item.id === 'institution-gendarmerie-nationale');
  assert.ok(entry);
  assert.equal(entry.status, 'connected-partial');
  assert.ok(entry.sourceIds?.includes('gendarmerie'));
  const review = entry.employmentFollowup;
  assert.ok(review);
  assert.equal(review.listingUrl, GENDARMERIE_LISTING);
  assert.equal(review.listingResults, 87);
  assert.equal((review.scraper as Record<string, unknown>)?.id, 'gendarmerie');
  assert.equal((review.scraper as Record<string, unknown>)?.registration, 'scripts/recurring-sources.ts');
  assert.equal((review.scraper as Record<string, unknown>)?.tests, 'tests/gendarmerie.test.ts');
});
