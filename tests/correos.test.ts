import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  CORREOS_LISTING,
  correosListingUrl,
  correosLocation,
  parseCorreosDetail,
  parseCorreosListingPage,
  scrapeCorreos,
} from '../scripts/scrapers/correos';
import {allowedUrl, hash} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now = '2026-12-30T00:00:00.000Z';
const row = (title: string, path: string, department = 'Correos Express', facility = 'Sede Central', date = '1 dic 2026') =>
  `<tr class="data-row"><td class="colTitle"><span class="jobTitle hidden-phone"><a class="jobTitle-link" href="${path}">${title}</a></span></td><td class="colDepartment"><span class="jobDepartment">${department}</span></td><td class="colFacility"><span class="jobFacility">${facility}</span></td><td class="colDate"><span class="jobDate">${date}</span></td></tr>`;
const listingPage = (total: number, rows: string[], from = 1, to = rows.length) =>
  `<html><head><title>SOCIEDAD ESTATAL CORREOS Y TELEGRAFOS ofertas de trabajo</title></head><body><span class="paginationLabel" aria-label="Resultados ${from} – ${to} de ${total}">Resultados <b>${from} – ${to}</b> de <b>${total}</b></span><table id="searchresults" class="searchResults">${rows.join('')}</table></body></html>`;
const detail = (title: string, options: {
  locality?: string; secondLocality?: string; organization?: string; validThrough?: string; description?: string;
} = {}) => {
  const {
    locality = 'Bilbao', secondLocality, organization = 'SOCIEDAD ESTATAL CORREOS Y TELEGRAFOS',
    validThrough = 'Fri Jan 01 23:00:00 UTC 2027',
    description = '<h1>¿Qué perfil estamos buscando?</h1><p>Estamos buscando titulación universitaria en Administración.</p><h1>¿Qué habilidades requerimos?</h1><ul><li>Capacidad de trabajo en equipo.</li></ul><h1>¿Qué ofrecemos?</h1><p>Contrato temporal.</p><h1>El plazo</h1><p>Las inscripciones serán hasta el 1 de enero de 2027.</p>',
  } = options;
  const locations = [locality, secondLocality].filter(Boolean).map(value =>
    `<span itemprop="jobLocation" itemscope itemtype="http://schema.org/Place"><span itemprop="address" itemscope itemtype="http://schema.org/PostalAddress"><meta itemprop="addressLocality" content="${value}"><meta itemprop="addressCountry" content="ES"></span></span>`).join('');
  return `<html><head><meta property="og:title" content="${title}"><title>${title} Detalles del puesto | SOCIEDAD ESTATAL CORREOS Y TELEGRAFOS</title></head><body><div class="jobDisplayShell" itemscope itemtype="http://schema.org/JobPosting">${locations}<meta itemprop="validThrough" content="${validThrough}"><meta itemprop="hiringOrganization" content="${organization}"><span itemprop="title">${title}</span><span itemprop="description" class="jobdescription">${description}</span></div></body></html>`;
};

test('Correos listing parses the declared range, rows and official job paths', () => {
  const path = '/job/Bilbao-Operario-Correos/1413480533/';
  const page = parseCorreosListingPage(listingPage(1, [row('Operario/a Bilbao', path)]));
  assert.deepEqual(page, {
    from: 1,
    to: 1,
    total: 1,
    offers: [{
      url: `https://empleo.correos.com${path}`,
      title: 'Operario/a Bilbao',
      department: 'Correos Express',
      facility: 'Sede Central',
      published: '1 dic 2026',
    }],
  });
  assert.equal(correosListingUrl(0), CORREOS_LISTING);
  assert.equal(correosListingUrl(10), `${CORREOS_LISTING}?startrow=10`);
  assert.throws(() => correosListingUrl(-1), /Invalid/);
  assert.throws(() => correosListingUrl(1.5), /Invalid/);
  assert.deepEqual(parseCorreosListingPage('<html><head><title>CORREOS</title></head><body><div id="noresults">No hay vacantes</div></body></html>'),
    {from: 0, to: 0, total: 0, offers: []});
  assert.throws(() => parseCorreosListingPage('<html><head><title>CORREOS</title></head><body></body></html>'), /table missing/);
  assert.throws(() => parseCorreosListingPage(listingPage(1, [row('Poste', 'https://example.org/job/x/1/')])), /Unexpected/);
  assert.throws(() => parseCorreosListingPage(listingPage(2, [row('A', path), row('B', path)])), /repeats/);
  assert.throws(() => parseCorreosListingPage(listingPage(2, [row('A', path)], 1, 2)), /range/);
});

test('Correos location resolution accepts single-territory Euskadi and Navarra places and rejects mixed or outside places', () => {
  assert.deepEqual(correosLocation(['Bilbao']), {province: 'Bizkaia', territory: 'Euskadi', location: 'Bilbao'});
  assert.equal(correosLocation(['Vitoria-Gasteiz'])?.province, 'Araba / Álava');
  assert.equal(correosLocation(['Donostia/San Sebastián'])?.province, 'Gipuzkoa');
  assert.equal(correosLocation(['Pamplona / Iruña'])?.territory, 'Navarra');
  assert.equal(correosLocation(['Bilbao y Barakaldo'])?.province, 'Bizkaia');
  assert.deepEqual(correosLocation(['Bilbao', 'Barakaldo']), {province: 'Bizkaia', territory: 'Euskadi', location: 'Bilbao, Barakaldo'});
  assert.deepEqual(correosLocation(['Bilbao y Vitoria-Gasteiz']), {province: null, territory: 'Euskadi', location: 'Bilbao y Vitoria-Gasteiz'});
  assert.equal(correosLocation(['Bilbao', 'Pamplona']), null);
  assert.equal(correosLocation(['Madrid']), null);
  assert.equal(correosLocation(['Varias provincias']), null);
  assert.equal(correosLocation([]), null);
});

test('Correos detail preserves the official offer, location, deadline and requirements', () => {
  const url = 'https://empleo.correos.com/job/Bilbao-Operario/1413480533/';
  const listing = {url, title: 'Operario/a Bilbao', department: 'Correos Express', facility: 'Sede Central', published: '1 dic 2026'};
  const html = detail(listing.title);
  const call = parseCorreosDetail(html, listing, now)!;
  assert.ok(call);
  assert.equal(call.sourceId, 'correos');
  assert.equal(call.organization, 'SOCIEDAD ESTATAL CORREOS Y TELEGRAFOS');
  assert.equal(call.territory, 'Euskadi');
  assert.equal(call.province, 'Bizkaia');
  assert.equal(call.location, 'Bilbao');
  assert.equal(call.deadline, '2027-01-01');
  assert.equal(call.status, 'Abierta');
  assert.equal(call.places, null);
  assert.ok(call.requirements.includes('Estamos buscando titulación universitaria en Administración.'));
  assert.ok(call.requirements.includes('Capacidad de trabajo en equipo.'));
  assert.deepEqual(call.requirements.includes('Contrato temporal.'), false);
  assert.equal(call.educationText, 'Estamos buscando titulación universitaria en Administración.');
  assert.equal(call.documents.length, 1);
  assert.equal(call.documents[0].url, url);
  assert.equal(call.documents[0].kind, 'bases');
  assert.equal(call.documents[0].sha256, hash(html));
  assert.equal(call.sourceHash, hash(html));
  assert.match(call.description, /Departamento: Correos Express/);
  assert.equal(parseCorreosDetail(html, listing, '2027-01-02T00:00:00.000Z')!.status, 'Cerrada');
  assert.equal(parseCorreosDetail(detail(listing.title, {validThrough: ''}), listing, now)!.deadline, '2027-01-01');
  assert.equal(parseCorreosDetail(detail(listing.title, {locality: 'Madrid'}), listing, now), null);
  assert.equal(parseCorreosDetail(detail(listing.title, {secondLocality: 'Madrid'}), listing, now), null);
  assert.equal(parseCorreosDetail(detail(listing.title, {locality: 'Pamplona / Iruña'}), listing, now)!.territory, 'Navarra');
  assert.throws(() => parseCorreosDetail(detail('Otro título'), listing, now), /title mismatch/);
  assert.throws(() => parseCorreosDetail('<html></html>', listing, now), /structure/);
});

test('Correos scraper pages the official listing and fetches every detail for location verification', async () => {
  const requested: string[] = [];
  const bilbaoPath = '/job/Bilbao-Operario/1413480533/';
  const bilbaoUrl = `https://empleo.correos.com${bilbaoPath}`;
  const madridPath = '/job/Madrid-Tecnico/1413480534/';
  const madridUrl = `https://empleo.correos.com${madridPath}`;
  const vitoriaPath = '/job/Vitoria-Gasteiz-Tecnico/1413480535/';
  const vitoriaUrl = `https://empleo.correos.com${vitoriaPath}`;
  const client = {
    text: async (url: string) => {
      requested.push(url);
      if (url === correosListingUrl(0)) return listingPage(3, [
        row('Operario/a Bilbao', bilbaoPath),
        row('Técnico/a Madrid', madridPath),
      ], 1, 2);
      if (url === correosListingUrl(2)) return listingPage(3, [row('Técnico/a Vitoria-Gasteiz', vitoriaPath)], 3, 3);
      if (url === bilbaoUrl) return detail('Operario/a Bilbao');
      if (url === madridUrl) return detail('Técnico/a Madrid', {locality: 'Madrid'});
      if (url === vitoriaUrl) return detail('Técnico/a Vitoria-Gasteiz', {locality: 'Vitoria-Gasteiz'});
      throw new Error(url);
    },
  };
  const warnings: string[] = [];
  const calls = await scrapeCorreos(client, now, message => warnings.push(message));
  assert.deepEqual(warnings, []);
  assert.deepEqual(requested, [correosListingUrl(0), correosListingUrl(2), bilbaoUrl, madridUrl, vitoriaUrl]);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls.map(call => call.location), ['Bilbao', 'Vitoria-Gasteiz']);

  const emptyRequests: string[] = [];
  const empty = '<html><head><title>CORREOS</title></head><body><div id="noresults">No hay vacantes</div></body></html>';
  assert.deepEqual(await scrapeCorreos({text: async url => { emptyRequests.push(url); return empty; }}, now, () => {}), []);
  assert.deepEqual(emptyRequests, [correosListingUrl(0)]);
  await assert.rejects(() => scrapeCorreos({text: async url => url === correosListingUrl(0)
    ? listingPage(3, [row('A', bilbaoPath), row('B', madridPath)], 1, 2)
    : listingPage(4, [row('C', vitoriaPath)], 3, 3)}, now, () => {}), /count changed/);
  await assert.rejects(() => scrapeCorreos({text: async url => url === correosListingUrl(0)
    ? listingPage(3, [row('A', bilbaoPath), row('B', madridPath)], 1, 2)
    : listingPage(3, [row('B', madridPath)], 3, 3)}, now, () => {}), /repeats/);
});

test('Correos is registered as a recurring official source and recorded in the inventory', () => {
  assert.ok(recurringSourceIds.includes('correos'));
  assert.equal(sources.find(source => source.id === 'correos')?.url, CORREOS_LISTING);
  assert.equal(allowedUrl(CORREOS_LISTING).hostname, 'empleo.correos.com');
  const entries = JSON.parse(readFileSync('docs/inventory/institutions.json', 'utf8')) as Array<{
    id: string;
    status: string;
    sourceIds?: string[];
    employmentFollowup?: Record<string, unknown>;
  }>;
  const entry = entries.find(item => item.id === 'institution-correos');
  assert.ok(entry);
  assert.equal(entry.status, 'connected-partial');
  assert.ok(entry.sourceIds?.includes('correos'));
  const review = entry.employmentFollowup;
  assert.ok(review);
  assert.equal(review.listingUrl, CORREOS_LISTING);
  assert.equal(review.listingResults, 1);
  assert.equal((review.scraper as Record<string, unknown>)?.id, 'correos');
  assert.equal((review.scraper as Record<string, unknown>)?.registration, 'scripts/recurring-sources.ts');
  assert.equal((review.scraper as Record<string, unknown>)?.tests, 'tests/correos.test.ts');
});
