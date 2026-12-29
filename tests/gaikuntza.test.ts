import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  GAIKUNTZA_CLOSED_LIST,
  GAIKUNTZA_HEADERS,
  GAIKUNTZA_LIST,
  parseGaikuntzaDetail,
  parseGaikuntzaListing,
  scrapeGaikuntza,
} from '../scripts/scrapers/gaikuntza';
import type { OfficialClient } from '../scripts/scrapers/http';
import { hash } from '../scripts/scrapers/http';
import { recurringSourceIds } from '../scripts/recurring-sources';
import { sources } from '../scripts/sources';

const now = '2026-12-29T12:00:00.000Z';

function card(title: string, slug: string, organization: string, status = 'CERRADO', date = 'Plazo finalizado 03/11/2025', area = 'empleo') {
  const redirect = encodeURIComponent('https://gazteak.bizkaia.eus/es/convocatorias');
  return `<li class="list-group-item"><div class="row"><div class="col-md-3"><p><span class="fs-1_2 bold tc-rojo">EMPLEO</span></p></div><div class="col-md-9">
    <p><a href="https://gazteak.bizkaia.eus/es/-/${slug}?redirectUrl=${redirect}"><span class="bold">${title}</span></a></p>
    <p class="clearfix"><span class="bipo_flechaderecha back-rojo">${status}</span><span class="bipo_participa_fecha">${date}</span></p>
    <p class="texto-convocantes">${organization}</p>
  </div></div></li>`;
}

function listing(items: string[], nextPage?: number) {
  return `<!doctype html><html><head><title>Buscador de Convocatorias - Bizkaia Gazteak - Bizkaia Gazteak</title></head><body>
  <ul class="bipo_participa_estados list-group list-type02">${items.join('')}</ul>
  ${nextPage ? `<a href="/es/buscador-convocatorias?p_p_id=BuscadorConvocatoriasCalendar_INSTANCE_DjXGsRPJI365&page=${nextPage}">Siguiente</a>` : ''}
  </body></html>`;
}

function detail(options: {
  title?: string;
  convocante?: string;
  status?: string;
  deadlineText?: string;
  category?: string;
  extraLink?: string;
} = {}) {
  return `<!doctype html><html><head><title>${options.title ?? 'Gaikuntza Trabajador/a Social'} - Bizkaia Gazteak - Bizkaia Gazteak</title></head><body>
  <div class="journal-content-article">
    <p><span class="fs-1_2 bold tc-rojo">${options.category ?? 'EMPLEO'}</span></p>
    <h2 class="mt-0 not-text-transform"><span class="bold">${options.title ?? '2 plazas de Trabajador/a Social'}</span></h2>
    <p class="clearfix"><span class="bipo_flechaderecha">${options.status ?? 'CERRADO'}</span><span class="cerrada bipo_participa_fecha"></span></p>
    <h3 class="titulo04">Plazo de presentación</h3>
    <p>${options.deadlineText ?? 'Plazo finalizado 03/11/2025'}</p>
    <h3 class="size-XL">REQUISITOS</h3>
    <div class="iybg_bizkaiagazteak-descripcion-detalle-convocatoria"><ul>
      <li>Titulación universitaria en Trabajo Social o equivalente.</li>
      <li>Experiencia profesional mínima de 2 años en funciones similares, valorándose la adquirida en/para administraciones públicas.</li>
      <li>Titulación oficial de euskera mínima de C1.</li>
    </ul><p>Se valorará el conocimiento de otros idiomas y de ofimática.</p></div>
    <h3 class="red-M red-underlined bold">MÁS INFORMACIÓN</h3>
    <div class="listasPDF"><p class="py-3"><a href="https://www.campo-ochandiano.com/ofertas/detail/135255"><span>Bases e inscripción</span></a>${options.extraLink ?? ''}</p></div>
    <h3 class="size-XL">CONVOCANTE</h3>
    <p class="font-weight-bold">${options.convocante ?? 'Gaikuntza'}</p>
  </div></body></html>`;
}

test('GaiKuntza parses the official Bizkaia Gazteak employment listing and filters the convocante', () => {
  const html = listing([
    card('2 plazas de Trabajador/a Social', 'gaikuntza-gizarte-langile', 'Gaikuntza'),
    card('2 plazas de Oficial', 'zeanuri-ofizial', 'Ayuntamiento de Zeanuri', 'ABIERTO', 'Hasta 19/01/2027'),
  ]);
  const cards = parseGaikuntzaListing(html, GAIKUNTZA_LIST, 'open');
  assert.equal(cards.length, 2);
  assert.deepEqual(cards[0], {
    title: '2 plazas de Trabajador/a Social',
    url: 'https://gazteak.bizkaia.eus/es/-/gaikuntza-gizarte-langile',
    organization: 'Gaikuntza',
    category: 'EMPLEO',
    statusText: 'CERRADO',
    deadline: '2025-11-03',
  });
  assert.equal(cards[1].deadline, '2027-01-19');
  assert.throws(() => parseGaikuntzaListing('<title>Just a moment</title><script>window["bobcmn"]="x"</script>', GAIKUNTZA_LIST, 'open'), /no está reconocida/);
  assert.throws(() => parseGaikuntzaListing('<title>Bizkaia Gazteak</title><body>Vacío</body>', GAIKUNTZA_LIST, 'open'), /No se reconoce el listado/);
});

test('GaiKuntza parses a verified closed call with exact official requirements and external bases link', () => {
  const call = parseGaikuntzaDetail(detail(), 'https://gazteak.bizkaia.eus/es/-/gaikuntza-gizarte-langile', now);
  assert.equal(call.sourceId, 'gaikuntza');
  assert.equal(call.title, '2 plazas de Trabajador/a Social');
  assert.equal(call.organization, 'GaiKuntza');
  assert.equal(call.province, 'Bizkaia');
  assert.equal(call.location, 'Bizkaia');
  assert.equal(call.places, 2);
  assert.equal(call.status, 'Cerrada');
  assert.equal(call.deadline, '2025-11-03');
  assert.deepEqual(call.requirements, [
    'Titulación universitaria en Trabajo Social o equivalente.',
    'Experiencia profesional mínima de 2 años en funciones similares, valorándose la adquirida en/para administraciones públicas.',
    'Titulación oficial de euskera mínima de C1.',
    'Se valorará el conocimiento de otros idiomas y de ofimática.',
  ]);
  assert.deepEqual(call.documents, []);
  assert.match(call.description, /portal externo de selección que no se verifica automáticamente/);
  assert.equal(call.id, 'gaikuntza-' + hash('https://gazteak.bizkaia.eus/es/-/gaikuntza-gizarte-langile').slice(0, 20));
});

test('GaiKuntza accepts open calls, official PDF links, old entity names and rejects other convocantes', () => {
  const pdf = '<a href="https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/12/03/II-6264_cas.pdf">Bases en el BOB</a>';
  const call = parseGaikuntzaDetail(detail({
    title: '2 plazas de Oficial',
    convocante: 'Instituto Tutelar de Bizkaia',
    status: 'ABIERTO',
    deadlineText: 'Hasta 19/01/2027',
    extraLink: pdf,
  }), 'https://gazteak.bizkaia.eus/es/-/nuevo-puesto', now);
  assert.equal(call.status, 'Abierta');
  assert.equal(call.deadline, '2027-01-19');
  assert.equal(call.places, 2);
  assert.deepEqual(call.documents, [{
    title: 'Bases en el BOB',
    url: 'https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/12/03/II-6264_cas.pdf',
    kind: 'bases',
    checkedAt: null,
    sha256: null,
  }]);
  assert.throws(() => parseGaikuntzaDetail(detail({ convocante: 'Ayuntamiento de Zeanuri' }), 'https://gazteak.bizkaia.eus/es/-/otro', now), /no corresponde a GaiKuntza/);
  assert.throws(() => parseGaikuntzaDetail(detail({ category: 'SUBVENCIONES' }), 'https://gazteak.bizkaia.eus/es/-/subvencion', now), /no es una convocatoria de empleo/);
  assert.throws(() => parseGaikuntzaDetail('<title>Aviso</title>', 'https://gazteak.bizkaia.eus/es/-/x', now), /no está reconocida/);
});

test('GaiKuntza scrapes open and closed employment pages, fetches only matching details and verifies official PDFs', async () => {
  const openListing = listing([
    card('2 plazas de Oficial', 'gaikuntza-oficial', 'Gaikuntza', 'ABIERTO', 'Hasta 19/01/2027'),
  ]);
  const closedPage1 = listing([
    card('2 plazas de Trabajador/a Social', 'gaikuntza-gizarte-langile', 'Gaikuntza'),
    card('1 plaza de Conserje', 'otro-ente', 'Ayuntamiento de Zeanuri'),
  ], 2);
  const closedPage2 = listing([
    card('Puesto histórico', 'gaikuntza-historico', 'Instituto Tutelar de Bizkaia'),
  ]);
  const pdf = Buffer.from('%PDF-1.7\nfake');
  const requested: string[] = [];
  const requestedDocs: string[] = [];
  const detailUrls = new Set([
    'https://gazteak.bizkaia.eus/es/-/gaikuntza-oficial',
    'https://gazteak.bizkaia.eus/es/-/gaikuntza-gizarte-langile',
    'https://gazteak.bizkaia.eus/es/-/gaikuntza-historico',
  ]);
  const officialPdf = 'https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/12/03/II-6264_cas.pdf';
  const client = {
    text: async (url: string, headers?: Record<string, string>) => {
      assert.equal(headers?.['User-Agent'], GAIKUNTZA_HEADERS['User-Agent']);
      assert.equal(headers?.['Accept-Language'], GAIKUNTZA_HEADERS['Accept-Language']);
      requested.push(url);
      if (url === GAIKUNTZA_LIST) return openListing;
      if (url === `${GAIKUNTZA_CLOSED_LIST}&page=1`) return closedPage1;
      if (url === `${GAIKUNTZA_CLOSED_LIST}&page=2`) return closedPage2;
      if (detailUrls.has(url)) {
        if (url.endsWith('gaikuntza-oficial')) return detail({
          title: '2 plazas de Oficial',
          status: 'ABIERTO',
          deadlineText: 'Hasta 19/01/2027',
          extraLink: `<a href="${officialPdf}">Bases en el BOB</a>`,
        });
        if (url.endsWith('gaikuntza-historico')) return detail({
          title: '1 plaza de Conserje',
          convocante: 'Instituto Tutelar de Bizkaia',
        });
        return detail();
      }
      throw new Error('Unexpected ' + url);
    },
    get: async (url: string, headers?: Record<string, string>) => {
      assert.equal(headers?.['User-Agent'], GAIKUNTZA_HEADERS['User-Agent']);
      requestedDocs.push(url);
      return { body: pdf, type: 'application/pdf' };
    },
  } as unknown as OfficialClient;

  const warnings: string[] = [];
  const calls = await scrapeGaikuntza(client, now, message => warnings.push(message));
  assert.deepEqual(warnings, []);
  assert.deepEqual(calls.map(call => [call.title, call.status, call.deadline]), [
    ['2 plazas de Oficial', 'Abierta', '2027-01-19'],
    ['2 plazas de Trabajador/a Social', 'Cerrada', '2025-11-03'],
    ['1 plaza de Conserje', 'Cerrada', '2025-11-03'],
  ]);
  assert.deepEqual(requested, [
    GAIKUNTZA_LIST,
    `${GAIKUNTZA_CLOSED_LIST}&page=1`,
    `${GAIKUNTZA_CLOSED_LIST}&page=2`,
    'https://gazteak.bizkaia.eus/es/-/gaikuntza-oficial',
    'https://gazteak.bizkaia.eus/es/-/gaikuntza-gizarte-langile',
    'https://gazteak.bizkaia.eus/es/-/gaikuntza-historico',
  ]);
  assert.deepEqual(requestedDocs, [officialPdf]);
  assert.equal(calls[0].documents[0]?.sha256, hash(pdf));
  assert.equal(calls[0].documents[0]?.checkedAt, now);
});

test('GaiKuntza rejects non-PDF official links and skips calls whose detail is not GaiKuntza', async () => {
  const html = detail({ extraLink: '<a href="https://www.bizkaia.eus/not-a-pdf.pdf">Bases</a>' });
  const listingHtml = listing([card('2 plazas de Trabajador/a Social', 'gaikuntza-gizarte-langile', 'Gaikuntza')]);
  const client = {
    text: async (url: string) => {
      if (url === GAIKUNTZA_LIST) return listingHtml;
      if (url.startsWith(GAIKUNTZA_CLOSED_LIST)) return listing([]);
      return html;
    },
    get: async () => ({ body: Buffer.from('<html>not a pdf</html>'), type: 'text/html' }),
  } as unknown as OfficialClient;
  const warnings: string[] = [];
  const calls = await scrapeGaikuntza(client, now, message => warnings.push(message));
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.documents[0]?.sha256, null);
  assert.ok(warnings.some(message => /no contiene un PDF/.test(message)));
});

test('GaiKuntza is registered as a recurring source and its inventory review is recorded', () => {
  assert.ok(recurringSourceIds.includes('gaikuntza'));
  assert.equal(sources.find(source => source.id === 'gaikuntza')?.url, GAIKUNTZA_LIST);
  const entries = JSON.parse(readFileSync('docs/inventory/institutions.json', 'utf8')) as Array<Record<string, unknown>>;
  const entry = entries.find(item => item.id === 'institution-gaikuntza');
  assert.equal(entry?.status, 'connected-partial');
  assert.deepEqual(entry?.sourceIds, ['gaikuntza']);
  const review = entry?.employmentReview as Record<string, unknown>;
  assert.equal(review?.status, 'official-listing-connected-partial');
  assert.equal(review?.listingUrl, GAIKUNTZA_LIST);
  assert.equal(review?.scraper, 'scripts/scrapers/gaikuntza.ts');
  assert.equal(review?.registration, 'scripts/recurring-sources.ts');
  assert.equal(review?.tests, 'tests/gaikuntza.test.ts');
  const historical = review?.historicalCall as Record<string, unknown>;
  assert.equal(historical?.url, 'https://gazteak.bizkaia.eus/es/-/gaikuntza-gizarte-langile');
  assert.equal(historical?.deadline, '2025-11-03');
});
