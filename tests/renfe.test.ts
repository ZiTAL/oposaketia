import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  RENFE_LISTING,
  parseRenfeDetail,
  parseRenfeListingPage,
  renfeListingUrl,
  renfeLocation,
  renfeNeedsDetail,
  scrapeRenfe,
} from '../scripts/scrapers/renfe';
import {allowedUrl, hash} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now = '2026-12-30T00:00:00.000Z';
const card = (title: string, path: string, location: string, company = 'Renfe Viajeros') =>
  `<li class="job-tile" data-url="${path}"><a class="jobTitle-link" href="${path}">${title}</a><div id="job-1-desktop-section-adcode-value">REF</div><div id="job-1-desktop-section-businessunit-value">${company}</div><div id="job-1-desktop-section-location-value">${location}</div></li>`;
const listingPage = (total: number, returned: number, cards: string[], options: {pageSize?: number; from?: number; to?: number} = {}) =>
  `<html><head><title>GRUPO RENFE ofertas de trabajo</title></head><body><span id="tile-search-results-label">Mostrando ${options.from ?? 1} a ${options.to ?? returned} de ${total} puestos</span><ul id="job-tile-list" data-per-page="${options.pageSize ?? 27}" data-record-returned="${returned}">${cards}</ul></body></html>`;
const detail = (title: string, options: {
  company?: string; location?: string; places?: string; start?: string; deadline?: string; requirements?: string[];
} = {}) => {
  const {
    company = 'Renfe Viajeros', location = 'Bilbao', places = '2',
    start = '23/12/2026', deadline = '17/01/2027',
    requirements = ['Titulación oficial universitaria', 'Experiencia acreditable de dos años.'],
  } = options;
  return `<html><head><meta property="og:title" content="${title}"><title>${title} Detalles del puesto | GRUPO RENFE</title></head><body><div class="jobdescription"><p>${title}</p><p><strong>Sociedad:</strong> ${company}</p><p><strong>Ubicación:</strong> ${location}</p><p><strong>Número de puestos:</strong> ${places}</p><p><strong>Requisitos generales</strong></p><p>Requisitos generales publicados.</p><p><strong>Requisitos del puesto</strong></p>${requirements.map(item => `<p>${item}</p>`).join('')}<p><strong>Condiciones del puesto</strong></p><p>Condiciones publicadas.</p><p><strong>Admisión de solicitudes y plazo de presentación</strong></p><p>El plazo de admisión de solicitudes comenzará el día ${start} y finalizará el día ${deadline} , ambos incluidos.</p></div></body></html>`;
};

test('Renfe listing parses the declared count, page size, offer fields and official job paths', () => {
  const path = '/job/Bilbao-EAE26-123456-Tecnicoa-Bilbao/1380000001/';
  const page = parseRenfeListingPage(listingPage(11, 2, [
    card('EAE26-12/3456 Técnico/a Bilbao', path, 'Bilbao, ES'),
    card('EAE26-12/3457 Técnico/a Madrid', '/job/Madrid-EAE26-123457-Tecnicoa-Madrid/1380000002/', 'Madrid, ES'),
  ]));
  assert.equal(page.total, 11);
  assert.equal(page.pageSize, 27);
  assert.deepEqual(page.offers[0], {
    url: `https://empleo.renfe.com${path}`,
    title: 'EAE26-12/3456 Técnico/a Bilbao',
    location: 'Bilbao, ES',
    company: 'Renfe Viajeros',
    reference: 'REF',
  });
  assert.equal(renfeListingUrl(0), RENFE_LISTING);
  assert.equal(renfeListingUrl(27), `${RENFE_LISTING}?startrow=27`);
  assert.throws(() => renfeListingUrl(-1), /Invalid/);
  assert.throws(() => renfeListingUrl(1.5), /Invalid/);
  assert.throws(() => parseRenfeListingPage('<html><head><title>GRUPO RENFE</title></head><body></body></html>'), /count missing/);
  assert.throws(() => parseRenfeListingPage(listingPage(1, 1, [card('Poste', 'https://example.org/job/x/1/', 'Bilbao, ES')])), /Unexpected/);
  assert.throws(() => parseRenfeListingPage(listingPage(2, 2, [card('Poste', path, 'Bilbao, ES'), card('Poste', path, 'Bilbao, ES')])), /repeats/);
  assert.throws(() => parseRenfeListingPage(listingPage(2, 1, [card('Poste', path, 'Bilbao, ES')], {from: 1, to: 2})), /range/);
});

test('Renfe empty listing and generic locations are recognized without inventing scope', () => {
  const empty = '<html><head><title>GRUPO RENFE ofertas de trabajo</title></head><body><div id="noresults"><label>En este momento no hay ninguna vacante acorde a esta categoría en período de inscripción.</label></div></body></html>';
  assert.deepEqual(parseRenfeListingPage(empty), {total: 0, pageSize: 27, offers: []});

  assert.deepEqual(renfeLocation('Bilbao, ES'), {province: 'Bizkaia', location: 'Bilbao'});
  assert.equal(renfeLocation('Vitoria-Gasteiz, ES')?.province, 'Araba / Álava');
  assert.equal(renfeLocation('Donostia/San Sebastián, ES')?.province, 'Gipuzkoa');
  assert.equal(renfeLocation('Bilbao y Barakaldo, ES')?.province, 'Bizkaia');
  assert.equal(renfeLocation('Bilbao y Vitoria-Gasteiz, ES')?.province, null);
  assert.equal(renfeLocation('Barcelona, Sevilla y Valencia.'), null);
  assert.equal(renfeLocation('Madrid, ES'), null);
  assert.equal(renfeLocation('Varias provincias, ES'), null);

  assert.equal(renfeNeedsDetail('Madrid, ES'), false);
  assert.equal(renfeNeedsDetail('Barcelona, ES'), false);
  assert.equal(renfeNeedsDetail('Bilbao, ES'), true);
  assert.equal(renfeNeedsDetail('Varias provincias, ES'), true);
  assert.equal(renfeNeedsDetail(''), true);
});

test('Renfe detail preserves the official call, workplace, deadline, requirements and page hash', () => {
  const url = 'https://empleo.renfe.com/job/Bilbao/';
  const listing = {url, title: 'EAE26-12/3456 Técnico/a Bilbao', location: 'Bilbao, ES', company: 'Renfe Viajeros', reference: 'REF'};
  const html = detail(listing.title, {location: 'Bilbao.', company: 'Renfe Ingeniería y Mantenimiento'});
  const call = parseRenfeDetail(html, listing, now)!;
  assert.ok(call);
  assert.equal(call.sourceId, 'renfe');
  assert.equal(call.organization, 'Renfe Ingeniería y Mantenimiento');
  assert.equal(call.territory, 'Euskadi');
  assert.equal(call.province, 'Bizkaia');
  assert.equal(call.location, 'Bilbao');
  assert.equal(call.places, 2);
  assert.equal(call.deadline, '2027-01-17');
  assert.equal(call.status, 'Abierta');
  assert.deepEqual(call.requirements, ['Titulación oficial universitaria', 'Experiencia acreditable de dos años.']);
  assert.equal(call.educationText, 'Titulación oficial universitaria');
  assert.equal(call.documents.length, 1);
  assert.equal(call.documents[0].url, url);
  assert.equal(call.documents[0].kind, 'bases');
  assert.equal(call.documents[0].sha256, hash(html));
  assert.equal(call.sourceHash, hash(html));
  assert.match(call.description, /Sociedad: Renfe Ingeniería y Mantenimiento/);
  assert.equal(parseRenfeDetail(html, listing, '2027-01-18T00:00:00.000Z')!.status, 'Cerrada');
  assert.equal(parseRenfeDetail(detail(listing.title, {start: '02/01/2027', deadline: '17/01/2027'}), listing, now)!.status, 'Próximamente');
  assert.equal(parseRenfeDetail(detail(listing.title, {location: 'Madrid'}), listing, now), null);
  assert.equal(parseRenfeDetail(detail(listing.title, {location: 'Bilbao y Madrid'}), listing, now), null);
  assert.throws(() => parseRenfeDetail(detail('Otro título'), listing, now), /title mismatch/);
  assert.throws(() => parseRenfeDetail('<html></html>', listing, now), /structure/);
});

test('Renfe scraper pages the official listing and fetches details only for candidate locations', async () => {
  const requested: string[] = [];
  const bilbaoPath = '/job/Bilbao-EAE26-123456-Tecnicoa-Bilbao/1380000001/';
  const bilbaoUrl = `https://empleo.renfe.com${bilbaoPath}`;
  const title = 'EAE26-12/3456 Técnico/a Bilbao';
  const client = {
    text: async (url: string) => {
      requested.push(url);
      if (url === renfeListingUrl(0)) return listingPage(3, 2, [
        card(title, bilbaoPath, 'Bilbao, ES'),
        card('EAE26-12/3457 Técnico/a Madrid', '/job/Madrid-EAE26-123457-Tecnicoa-Madrid/1380000002/', 'Madrid, ES'),
      ], {pageSize: 2, from: 1, to: 2});
      if (url === renfeListingUrl(2)) return listingPage(3, 1, [
        card('EAE26-12/3458 Técnico/a Valladolid', '/job/Valladolid-EAE26-123458-Tecnicoa-Valladolid/1380000003/', 'Valladolid, ES'),
      ], {pageSize: 2, from: 3, to: 3});
      if (url === bilbaoUrl) return detail(title, {location: 'Bilbao'});
      throw new Error(url);
    },
  };
  const warnings: string[] = [];
  const calls = await scrapeRenfe(client, now, message => warnings.push(message));
  assert.deepEqual(warnings, []);
  assert.deepEqual(requested, [renfeListingUrl(0), renfeListingUrl(2), bilbaoUrl]);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].location, 'Bilbao');

  const emptyRequests: string[] = [];
  const empty = '<html><head><title>GRUPO RENFE ofertas de trabajo</title></head><body><div id="noresults">En este momento no hay ninguna vacante acorde a esta categoría en período de inscripción.</div></body></html>';
  assert.deepEqual(await scrapeRenfe({text: async url => { emptyRequests.push(url); return empty; }}, now, () => {}), []);
  assert.deepEqual(emptyRequests, [renfeListingUrl(0)]);
  await assert.rejects(() => scrapeRenfe({text: async url => url === renfeListingUrl(0)
    ? listingPage(3, 2, [card('A', '/job/A/1/', 'Bilbao, ES'), card('B', '/job/B/2/', 'Bilbao, ES')], {pageSize: 2})
    : listingPage(4, 1, [card('C', '/job/C/3/', 'Bilbao, ES')], {pageSize: 2, from: 3, to: 3})}, now, () => {}), /count changed/);
  await assert.rejects(() => scrapeRenfe({text: async url => url === renfeListingUrl(0)
    ? listingPage(3, 2, [card('A', '/job/A/1/', 'Bilbao, ES'), card('B', '/job/B/2/', 'Bilbao, ES')], {pageSize: 2})
    : listingPage(3, 1, [card('B', '/job/B/2/', 'Bilbao, ES')], {pageSize: 2, from: 3, to: 3})}, now, () => {}), /repeats/);
});

test('Renfe is registered as a recurring official source and recorded in the inventory', () => {
  assert.ok(recurringSourceIds.includes('renfe'));
  assert.equal(sources.find(source => source.id === 'renfe')?.url, RENFE_LISTING);
  assert.equal(allowedUrl(RENFE_LISTING).hostname, 'empleo.renfe.com');
  const entries = JSON.parse(readFileSync('docs/inventory/institutions.json', 'utf8')) as Array<{
    id: string;
    status: string;
    sourceIds?: string[];
    employmentFollowup?: Record<string, unknown>;
  }>;
  const entry = entries.find(item => item.id === 'institution-renfe');
  assert.ok(entry);
  assert.equal(entry.status, 'connected-partial');
  assert.ok(entry.sourceIds?.includes('renfe'));
  const review = entry.employmentFollowup;
  assert.ok(review);
  assert.equal(review.listingUrl, RENFE_LISTING);
  assert.equal(review.listingResults, 11);
  assert.equal((review.scraper as Record<string, unknown>)?.id, 'renfe');
  assert.equal((review.scraper as Record<string, unknown>)?.registration, 'scripts/recurring-sources.ts');
  assert.equal((review.scraper as Record<string, unknown>)?.tests, 'tests/renfe.test.ts');
});
