import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseAscainSearch, parseAscainNotice, scrapeAscain, ASCAIN_SEARCH} from '../scripts/scrapers/ascain';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const origin = 'https://www.mairie-ascain.fr';
const search = (links: Array<[string, string]>, term = 'emploi', pages = 1) => `<main><h1>Recherche</h1><p>10 résultats</p>${links.map(([title, path]) => `<article><h2><a href="${origin}/${path}">${title}</a></h2></article>`).join('')}<nav aria-label="Pagination"><a href="${origin}/recherche/${term}/page_${pages}">${pages}</a></nav></main>`;
const notice = (title: string, body: string, extra = '') => `<main><h1>${title}</h1><div id="description"></div><div id="texte">${body}</div>${extra}</main>`;

test('Ascain search discovers future recruitment notices across pages', () => {
  assert.deepEqual(parseAscainSearch(search([['Poste à pouvoir', 'futur-poste'], ['Concert', 'concert']], 'poste', 2), 'poste', 1), {
    urls: [`${origin}/futur-poste`],
    pages: 2,
  });
  assert.throws(() => parseAscainSearch(search([['Poste à pouvoir', 'futur-poste']], 'poste', 51), 'poste', 1));
  assert.throws(() => parseAscainSearch('<main><h1>Recherche</h1></main>', 'emploi', 1));
});

test('Ascain parses municipal notices with stated deadlines and excludes CAPB or shared offers', () => {
  const noticeUrl = `${origin}/poste`;
  const call = parseAscainNotice(notice('Poste à pouvoir', 'La commune d’Ascain recrute un technicien en langue Basque ( H/F ), chargé(e) de la communication. Date limite de candidature : 31 mars 2025.'), noticeUrl, '2026-12-28T00:00:00Z');
  assert.ok(call);
  assert.equal(call.sourceId, 'ascain');
  assert.equal(call.title, 'Technicien en langue Basque (H/F)');
  assert.equal(call.organization, 'Commune d’Ascain');
  assert.equal(call.location, 'Ascain');
  assert.equal(call.province, 'Lapurdi');
  assert.equal(call.deadline, '2025-03-31');
  assert.equal(call.status, 'Cerrada');
  assert.equal(call.sourceUrl, noticeUrl);
  assert.equal(call.documents[0].url, noticeUrl);

  const numeric = parseAscainNotice(notice('Offre d’Emploi', 'Offre d’emploi : agent des espaces verts - polyvalent (H/F)Descriptif de l’emploi. Candidature à envoyer à h.beobide@mairie-ascain.fr au plus tard le 15/11/2024.'), `${origin}/offre-d-emploi`, '2026-12-28T00:00:00Z');
  assert.equal(numeric?.deadline, '2024-11-15');
  assert.equal(numeric?.title, 'Agent des espaces verts - polyvalent (H/F)');

  const open = parseAscainNotice(notice('Poste à pouvoir', 'La commune d’Ascain recrute un agent d’accueil. Date limite de candidature : 15 février 2027.'), `${origin}/futur-poste`, '2026-12-28T00:00:00Z');
  assert.equal(open?.deadline, '2027-02-15');
  assert.equal(open?.status, 'Abierta');

  const noDeadline = parseAscainNotice(notice('Poste à pouvoir', 'La commune d’Ascain recrute un agent d’accueil.'), `${origin}/futur-poste`, '2026-12-28T00:00:00Z');
  assert.equal(noDeadline?.deadline, null);
  assert.equal(noDeadline?.status, 'Pendiente de confirmar');

  assert.equal(parseAscainNotice(notice('Emplois saisonniers - Communauté d’Agglomeration Pays Basque', 'La Communauté d’Agglomération Pays Basque recrute des agents saisonniers. Candidatures avant le 25 février 2026.'), `${origin}/emplois-saisonniers`, '2026-12-28T00:00:00Z'), null);
  assert.equal(parseAscainNotice(notice('Poste à pouvoir', 'La commune de Guiche recrute un agent. Date limite : 15/02/2027.'), noticeUrl, '2026-12-28T00:00:00Z'), null);
  assert.equal(parseAscainNotice(notice('Concert', 'La commune d’Ascain organise un concert.'), `${origin}/concert`, '2026-12-28T00:00:00Z'), null);
  assert.equal(parseAscainNotice(notice('Poste à pouvoir', 'La commune d’Ascain recrute un agent. <a href="https://www.emploi-territorial.fr/offre/test">Voir</a>'), noticeUrl, '2026-12-28T00:00:00Z'), null);
});

test('Ascain scraper starts from reusable search and attaches official PDFs', async () => {
  const requested: string[] = [];
  const futureUrl = `${origin}/futur-poste`;
  const pdfUrl = `${origin}/media/ascain/actualites/offre-2027.pdf`;
  const empty = (term: string) => search([], term);
  const client = {
    text: async (url: string) => {
      requested.push(url);
      if (url === `${origin}/recherche/emploi`) return search([['Poste à pouvoir', 'futur-poste']]);
      if (url.startsWith(`${origin}/recherche/`)) return empty(url.match(/\/recherche\/([^/]+)/)?.[1] ?? 'emploi');
      if (url === futureUrl) return notice('Poste à pouvoir', 'La commune d’Ascain recrute un agent d’accueil. Date limite de candidature : 15 février 2027. <a href="/media/ascain/actualites/offre-2027.pdf">Offre PDF</a>');
      throw Error(url);
    },
    get: async (url: string) => {
      assert.equal(url, pdfUrl);
      return {body: Buffer.from('%PDF-1.4 test'), type: 'application/pdf'};
    },
  };
  const calls = await scrapeAscain(client as never, '2026-12-28T00:00:00Z');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].deadline, '2027-02-15');
  assert.equal(calls[0].status, 'Abierta');
  assert.equal(calls[0].documents.length, 2);
  assert.equal(calls[0].documents[1].url, pdfUrl);
  assert.match(calls[0].documents[1].sha256 ?? '', /^[a-f0-9]{64}$/);
  assert.ok(requested.includes(ASCAIN_SEARCH));
});

test('Ascain is registered as a recurring official source and recorded in the inventory', () => {
  assert.ok(recurringSourceIds.includes('ascain'));
  assert.equal(sources.find(source => source.id === 'ascain')?.url, ASCAIN_SEARCH);
  const entries = JSON.parse(readFileSync('docs/inventory/municipalities.json', 'utf8')) as Array<{
    id: string; sourceIds: string[]; employmentPageReview?: {outcome?: string; reviewedAt?: string};
  }>;
  const entry = entries.find(item => item.id === 'municipality-ascain');
  assert.ok(entry);
  assert.ok(entry.sourceIds.includes('ascain'));
  assert.equal(entry.employmentPageReview?.outcome, 'reusable-official-search-connected-no-current-ascain-call');
  assert.equal(entry.employmentPageReview?.reviewedAt, '2026-12-28');
});
