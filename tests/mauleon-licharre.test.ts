import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  MAULEON_ACCESS_TOKENS,
  MAULEON_LISTING,
  MAULEON_MEDIA_BASE,
  deadlineFrom,
  listingPageUrl,
  parseMauleonListingPage,
  parseMauleonPost,
  postPageUrl,
  scrapeMauleon,
} from '../scripts/scrapers/mauleon-licharre';
import {allowedUrl} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now = '2026-12-29T09:25:00Z';
const blogAppId = '14bcded7-0066-7c35-14d7-466cb3f09103';
const tokenResponse = {apps: {[blogAppId]: {accessToken: 'anon-blog-token'}}};
const listing = (posts: Array<{id: string; title: string; slug: string; firstPublishedDate: string}>, total: number, offset: number) => ({
  postFeedPage: {posts: {posts, pagingMetaData: {total, count: posts.length, offset}}},
});
const post = (id: string, title: string, slug: string, text: string[] = [], files: Array<{id: string; name: string}> = [], published = '2026-09-11T10:25:17.000Z') => ({
  postPage: {
    post: {
      id,
      title,
      slug,
      firstPublishedDate: published,
      url: {base: 'https://www.mauleon-licharre.fr', path: `/post/${slug}`},
      richContent: {
        nodes: [
          ...text.map(paragraph => ({type: 'PARAGRAPH', nodes: [{type: 'TEXT', textData: {text: paragraph}}]})),
          ...files.map(file => ({type: 'FILE', fileData: {src: {id: file.id}, name: file.name, type: 'pdf'}})),
        ],
      },
    },
  },
});

test('Mauleon post parser keeps municipal recruitment notices with verified deadlines and documents', () => {
  const manager = post('post-1', 'Offre d’emploi : manager de commerce', 'manager', [
    'La commune de Mauléon-Licharre recrute un(e) manager de commerce.',
    'Candidature à adresser avant le 15 juillet 2026.',
  ], [{id: '4a7145_manager.pdf', name: 'Manager de commerce.pdf'}], '2026-06-16T14:08:57.000Z');
  const parsed = parseMauleonPost(manager, now);
  assert.ok(parsed);
  assert.equal(parsed.call.sourceId, 'mauleon-licharre');
  assert.equal(parsed.call.title, 'Offre d’emploi : manager de commerce');
  assert.equal(parsed.call.organization, 'Commune de Mauléon-Licharre');
  assert.equal(parsed.call.location, 'Mauléon-Licharre');
  assert.equal(parsed.call.province, 'Zuberoa');
  assert.equal(parsed.call.deadline, '2026-07-15');
  assert.equal(parsed.call.status, 'Cerrada');
  assert.equal(parsed.call.sourceUrl, 'https://www.mauleon-licharre.fr/post/manager');
  assert.equal(parsed.call.documents.length, 1);
  assert.equal(parsed.call.documents[0].url, 'https://www.mauleon-licharre.fr/post/manager');
  assert.match(parsed.call.documents[0].sha256 ?? '', /^[a-f0-9]{64}$/);
  assert.deepEqual(parsed.files, [{title: 'Manager de commerce.pdf', url: `${MAULEON_MEDIA_BASE}4a7145_manager.pdf`}]);

  const technical = post('post-2', 'Offre d’emploi : agent polyvalent', 'technique', [
    'La Mairie recrute un agent polyvalent des services techniques à temps complet.',
    'Date limite de dépôt de candidature (lettre de motivation + cv) le 2 octobre 2026.',
    'Monsieur le Maire, Square Jean Moulin, 64130 Mauléon.',
  ]);
  const open = parseMauleonPost(technical, '2026-09-20T00:00:00Z');
  assert.equal(open?.call.deadline, '2026-10-02');
  assert.equal(open?.call.status, 'Abierta');

  const oldTechnical = post('post-3', 'Offre d’emploi : agent polyvalent dans les services techniques de la Mairie', 'old-technique', [
    'POSTE A TEMPS COMPLET : 35 heures',
    'A POURVOIR LE : 2 mars 2026',
    'DEPOT DES CANDIDATURES : Vendredi 6 février 2026',
    'Monsieur le Maire, BP 70, 64130 MAULEON',
  ], [], '2025-12-30T13:38:39.661Z');
  assert.equal(parseMauleonPost(oldTechnical, now)?.call.deadline, '2026-02-06');

  const noDeadline = post('post-4', 'Offre d’emploi', 'atsem', [
    'Dans le cadre d’un remplacement, la Mairie de Mauléon recrute un(e) ATSEM du 1er septembre au 22 décembre 2023.',
  ], [], '2023-08-02T00:00:00.000Z');
  assert.equal(parseMauleonPost(noDeadline, now)?.call.deadline, null);
  assert.equal(parseMauleonPost(noDeadline, now)?.call.status, 'Pendiente de confirmar');
  assert.equal(deadlineFrom('Candidatures avant le 8 décembre à la Mairie.'), null);
  assert.equal(deadlineFrom('Date limite : 31 février 2027.'), null);

  assert.equal(parseMauleonPost(post('post-5', 'Offre d’emploi : service civique', 'civique', [
    'La Mairie de Mauléon recrute un service civique avant le 30 septembre 2026.',
  ]), now), null);
  assert.equal(parseMauleonPost(post('post-6', 'Offre d’emploi : gardien(ne) hlm', 'hlm', [
    'L’Office 64 de l’Habitat recrute un(e) gardien(ne) pour les résidences de Mauléon.',
  ]), now), null);
  assert.equal(parseMauleonPost(post('post-7', 'Noël à la Médiathèque', 'noel', [
    'La Mairie de Mauléon informe les habitants.',
  ]), now), null);
  assert.equal(parseMauleonPost(post('post-8', 'Offre d’emploi', 'empty'), now), null);
});

test('Mauleon listing parser validates pagination metadata and repeated posts', () => {
  const page = listing([{id: 'a', title: 'A', slug: 'a', firstPublishedDate: '2026-12-01T00:00:00.000Z'}], 51, 0);
  assert.equal(parseMauleonListingPage(page, 1).total, 51);
  assert.throws(() => parseMauleonListingPage(page, 2));
  assert.throws(() => parseMauleonListingPage(listing([
    {id: 'a', title: 'A', slug: 'a', firstPublishedDate: '2026-12-01T00:00:00.000Z'},
    {id: 'a', title: 'A', slug: 'a', firstPublishedDate: '2026-12-01T00:00:00.000Z'},
  ], 2, 0), 1));
});

test('Mauleon scraper pages through the official Actualites listing and verifies PDFs', async () => {
  const firstDetail = post('post-101', 'Offre d’emploi : agent polyvalent', 'agent-1', [
    'La commune de Mauléon-Licharre recrute un agent polyvalent.',
    'Date limite de candidature le 15 janvier 2027.',
  ], [{id: '4a7145_agent-1.pdf', name: 'agent-1.pdf'}], '2026-12-20T10:00:00.000Z');
  const secondDetail = post('post-102', 'La Mairie recrute un électricien', 'electricien-2', [
    'La Mairie de Mauléon recrute un électricien.',
    'Candidatures avant le 20 janvier 2027.',
  ], [], '2026-12-21T10:00:00.000Z');
  const firstPage = Array.from({length: 49}, (_, index) => ({
    id: `filler-${index}`,
    title: `Information municipale ${index}`,
    slug: `filler-${index}`,
    firstPublishedDate: '2026-12-01T00:00:00.000Z',
  })).concat({id: 'post-101', title: 'Offre d’emploi : agent polyvalent', slug: 'agent-1', firstPublishedDate: '2026-12-20T10:00:00.000Z'});
  const secondPage = [{id: 'post-102', title: 'La Mairie recrute un électricien', slug: 'electricien-2', firstPublishedDate: '2026-12-21T10:00:00.000Z'}];
  const requested: string[] = [];
  const authHeaders: Array<string | undefined> = [];
  const client = {
    json: async (url: string, headers: Record<string, string> = {}) => {
      requested.push(url);
      if (url === MAULEON_ACCESS_TOKENS) return tokenResponse;
      authHeaders.push(headers.Authorization);
      if (url === listingPageUrl(1)) return listing(firstPage, 51, 0);
      if (url === listingPageUrl(2)) return listing(secondPage, 51, 50);
      if (url === postPageUrl('agent-1')) return firstDetail;
      if (url === postPageUrl('electricien-2')) return secondDetail;
      throw Error(url);
    },
    get: async (url: string) => {
      assert.equal(url, `${MAULEON_MEDIA_BASE}4a7145_agent-1.pdf`);
      return {body: Buffer.from('%PDF-1.4 test'), type: 'application/pdf'};
    },
  };
  const warnings: string[] = [];
  const calls = await scrapeMauleon(client as never, now, message => warnings.push(message));
  assert.deepEqual(requested, [
    MAULEON_ACCESS_TOKENS,
    listingPageUrl(1),
    listingPageUrl(2),
    postPageUrl('agent-1'),
    postPageUrl('electricien-2'),
  ]);
  assert.deepEqual(authHeaders, ['anon-blog-token', 'anon-blog-token', 'anon-blog-token', 'anon-blog-token']);
  assert.deepEqual(warnings, []);
  assert.equal(calls.length, 2);
  const open = calls.find(call => call.sourceUrl.endsWith('/post/agent-1'));
  assert.ok(open);
  assert.equal(open.deadline, '2027-01-15');
  assert.equal(open.status, 'Abierta');
  assert.equal(open.documents.length, 2);
  assert.equal(open.documents[1].url, `${MAULEON_MEDIA_BASE}4a7145_agent-1.pdf`);
  assert.equal(open.documents[1].title, 'agent-1.pdf');
  assert.match(open.documents[1].sha256 ?? '', /^[a-f0-9]{64}$/);
  assert.match(open.sourceHash ?? '', /^[a-f0-9]{64}$/);
});

test('Mauleon is registered as a recurring official source and recorded in the inventory', () => {
  assert.ok(recurringSourceIds.includes('mauleon-licharre'));
  assert.equal(sources.find(source => source.id === 'mauleon-licharre')?.url, MAULEON_LISTING);
  assert.equal(allowedUrl(MAULEON_LISTING).hostname, 'www.mauleon-licharre.fr');
  assert.equal(allowedUrl(`${MAULEON_MEDIA_BASE}4a7145_agent-1.pdf`).hostname, 'download-files.wixmp.com');
  const entries = JSON.parse(readFileSync('docs/inventory/municipalities.json', 'utf8')) as Array<{
    id: string;
    sourceIds: string[];
    employmentPageReview?: {outcome?: string; reviewedAt?: string; officialListingUrl?: string; listingPostCount?: number};
  }>;
  const entry = entries.find(item => item.id === 'municipality-mauleon-licharre');
  assert.ok(entry);
  assert.ok(entry.sourceIds.includes('mauleon-licharre'));
  assert.equal(entry.employmentPageReview?.outcome, 'reusable-official-news-listing-connected-no-current-mauleon-call');
  assert.equal(entry.employmentPageReview?.reviewedAt, '2026-12-29T09:25:00Z');
  assert.equal(entry.employmentPageReview?.officialListingUrl, MAULEON_LISTING);
  assert.equal(entry.employmentPageReview?.listingPostCount, 398);
});
