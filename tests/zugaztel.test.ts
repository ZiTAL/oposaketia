import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  ZUGAZTEL_CLOSED_LIST,
  ZUGAZTEL_HEADERS,
  ZUGAZTEL_LIST,
  isZugaztelOrganization,
  parseZugaztelDetail,
  parseZugaztelListing,
  scrapeZugaztel,
} from '../scripts/scrapers/zugaztel';
import type { OfficialClient } from '../scripts/scrapers/http';
import { hash } from '../scripts/scrapers/http';
import { recurringSourceIds } from '../scripts/recurring-sources';
import { sources } from '../scripts/sources';

const now = '2026-12-29T12:00:00.000Z';
const noticeUrl = 'https://gazteak.bizkaia.eus/es/-/zugaztel-grabatzaile';

function card(title: string, slug: string, organization: string, status = 'CERRADO', date = 'Plazo finalizado 03/07/2026', category = 'empleo') {
  const redirect = encodeURIComponent('https://gazteak.bizkaia.eus/es/convocatorias');
  return `<li class="list-group-item"><div class="row"><div class="col-md-3"><p><span class="fs-1_2 bold tc-rojo">${category.toUpperCase()}</span></p></div><div class="col-md-9">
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
  requirements?: string;
  extraLink?: string;
} = {}) {
  const requirements = options.requirements ?? `<p>Se requiere:</p><ul>
      <li>Estudios mínimos de Ciclo Formativo de Grado Superior (CFGS).</li>
      <li>Acreditación de perfil lingüístico de euskera C1.</li>
      <li>Experiencia mínima de dos (2) años en puestos similares (Centro de Atención Telefónica).</li>
    </ul><p>Se valorará:</p><ul>
      <li>Formación complementaria.</li>
      <li>Orientación al cliente.</li>
      <li>Trabajo en equipo.</li>
      <li>Experiencia en social media.</li>
      <li>Conocimientos básicos de Word y Excel (acreditado mediante IT Txartela).</li>
    </ul>`;
  return `<!doctype html><html><head><title>Zugaztel Grabadores/as - Bizkaia Gazteak - Bizkaia Gazteak</title></head><body>
  <div class="journal-content-article">
    <p><span class="fs-1_2 bold tc-rojo">${options.category ?? 'EMPLEO'}</span></p>
    <h2 class="mt-0 not-text-transform"><span class="bold">${options.title ?? '(2) Agentes de Información – Grabadores/as'}</span></h2>
    <p class="clearfix"><span class="bipo_flechaderecha">${options.status ?? 'CERRADO'}</span><span class="cerrada bipo_participa_fecha"></span></p>
    <h3 class="titulo04">Plazo de presentación</h3>
    <p>${options.deadlineText ?? 'Plazo finalizado 03/07/2026'}</p>
    <h3 class="size-XL">REQUISITOS</h3>
    <div class="iybg_bizkaiagazteak-descripcion-detalle-convocatoria">${requirements}</div>
    <h3 class="red-M red-underlined bold">MÁS INFORMACIÓN</h3>
    <div class="listasPDF"><p class="py-3"><a href="https://www.campo-ochandiano.com/ofertas/detail/135468"><span>Inscripción</span></a>${options.extraLink ?? ''}</p></div>
    <h3 class="size-XL">CONVOCANTE</h3>
    <p class="font-weight-bold">${options.convocante ?? 'Zugaztel'}</p>
    <a href="https://www.campo-ochandiano.com/ofertas/list">Campo &amp; Ochandiano</a>
  </div></body></html>`;
}

test('Zugaztel parses the official Bizkaia Gazteak employment listing and filters the convocante', () => {
  const html = listing([
    card('(2) Agentes de Información – Grabadores/as', 'zugaztel-grabatzaile', 'Zugaztel'),
    card('2 plazas de Oficial', 'zeanuri-ofizial', 'Ayuntamiento de Zeanuri', 'ABIERTO', 'Hasta 19/01/2027'),
  ]);
  const cards = parseZugaztelListing(html, ZUGAZTEL_LIST, 'open');
  assert.equal(cards.length, 2);
  assert.deepEqual(cards[0], {
    title: '(2) Agentes de Información – Grabadores/as',
    url: noticeUrl,
    organization: 'Zugaztel',
    category: 'EMPLEO',
    statusText: 'CERRADO',
    deadline: '2026-07-03',
  });
  assert.equal(cards[1].deadline, '2027-01-19');
  assert.equal(isZugaztelOrganization('Zugaztel'), true);
  assert.equal(isZugaztelOrganization('ZUGAZTEL, M. P., S. A.'), true);
  assert.equal(isZugaztelOrganization('Zugaztel M.P. S.A.'), true);
  assert.equal(isZugaztelOrganization('Zugaztel Servicios'), false);
  assert.equal(isZugaztelOrganization('Ayuntamiento de Zugaztel'), false);
  assert.throws(() => parseZugaztelListing('<title>Just a moment</title><script>window["bobcmn"]="x"</script>', ZUGAZTEL_LIST, 'open'), /no está reconocida/);
  assert.throws(() => parseZugaztelListing('<title>Bizkaia Gazteak</title><body>Vacío</body>', ZUGAZTEL_LIST, 'open'), /No se reconoce el listado/);
});

test('Zugaztel parses the verified 2026 closed call with exact official requirements and external inscription link', () => {
  const call = parseZugaztelDetail(detail(), noticeUrl, now);
  assert.equal(call.sourceId, 'zugaztel');
  assert.equal(call.title, '(2) Agentes de Información – Grabadores/as');
  assert.equal(call.organization, 'Zugaztel');
  assert.equal(call.province, 'Bizkaia');
  assert.equal(call.location, 'Bizkaia');
  assert.equal(call.places, 2);
  assert.equal(call.status, 'Cerrada');
  assert.equal(call.deadline, '2026-07-03');
  assert.deepEqual(call.requirements, [
    'Se requiere:',
    'Estudios mínimos de Ciclo Formativo de Grado Superior (CFGS).',
    'Acreditación de perfil lingüístico de euskera C1.',
    'Experiencia mínima de dos (2) años en puestos similares (Centro de Atención Telefónica).',
    'Se valorará:',
    'Formación complementaria.',
    'Orientación al cliente.',
    'Trabajo en equipo.',
    'Experiencia en social media.',
    'Conocimientos básicos de Word y Excel (acreditado mediante IT Txartela).',
  ]);
  assert.deepEqual(call.documents, []);
  assert.match(call.description, /portal externo de selección que no se verifica automáticamente/);
  assert.equal(call.id, 'zugaztel-' + hash(noticeUrl).slice(0, 20));
});

test('Zugaztel accepts open calls, official PDF links and legal-name convocante variants, rejecting other entities', () => {
  const pdf = '<a href="https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/12/03/II-6264_cas.pdf">Bases en el BOB</a>';
  const call = parseZugaztelDetail(detail({
    title: '2 plazas de Técnico/a',
    convocante: 'Zugaztel, M. P., S. A.',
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
  assert.throws(() => parseZugaztelDetail(detail({ convocante: 'Ayuntamiento de Zeanuri' }), 'https://gazteak.bizkaia.eus/es/-/otro', now), /no corresponde a Zugaztel/);
  assert.throws(() => parseZugaztelDetail(detail({ category: 'SUBVENCIONES' }), 'https://gazteak.bizkaia.eus/es/-/subvencion', now), /no es una convocatoria de empleo/);
  assert.throws(() => parseZugaztelDetail('<title>Aviso</title>', 'https://gazteak.bizkaia.eus/es/-/x', now), /no está reconocida/);
});

test('Zugaztel scrapes open and closed employment pages, fetches only matching details and verifies official PDFs', async () => {
  const openListing = listing([
    card('2 plazas de Técnico/a', 'zugaztel-tecnico', 'Zugaztel', 'ABIERTO', 'Hasta 19/01/2027'),
  ]);
  const closedPage1 = listing([
    card('(2) Agentes de Información – Grabadores/as', 'zugaztel-grabatzaile', 'Zugaztel'),
    card('1 plaza de Conserje', 'otro-ente', 'Ayuntamiento de Zeanuri'),
  ], 2);
  const closedPage2 = listing([
    card('Puesto histórico', 'zugaztel-historico', 'Zugaztel M.P., S.A.'),
  ]);
  const pdf = Buffer.from('%PDF-1.7\nfake');
  const requested: string[] = [];
  const requestedDocs: string[] = [];
  const detailUrls = new Set([
    'https://gazteak.bizkaia.eus/es/-/zugaztel-tecnico',
    'https://gazteak.bizkaia.eus/es/-/zugaztel-grabatzaile',
    'https://gazteak.bizkaia.eus/es/-/zugaztel-historico',
  ]);
  const officialPdf = 'https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/12/03/II-6264_cas.pdf';
  const client = {
    text: async (url: string, headers?: Record<string, string>) => {
      assert.equal(headers?.['User-Agent'], ZUGAZTEL_HEADERS['User-Agent']);
      assert.equal(headers?.['Accept-Language'], ZUGAZTEL_HEADERS['Accept-Language']);
      requested.push(url);
      if (url === ZUGAZTEL_LIST) return openListing;
      if (url === `${ZUGAZTEL_CLOSED_LIST}&page=1`) return closedPage1;
      if (url === `${ZUGAZTEL_CLOSED_LIST}&page=2`) return closedPage2;
      if (detailUrls.has(url)) {
        if (url.endsWith('zugaztel-tecnico')) return detail({
          title: '2 plazas de Técnico/a',
          status: 'ABIERTO',
          deadlineText: 'Hasta 19/01/2027',
          extraLink: `<a href="${officialPdf}">Bases en el BOB</a>`,
        });
        if (url.endsWith('zugaztel-historico')) return detail({
          title: 'Puesto histórico',
          convocante: 'Zugaztel M.P., S.A.',
        });
        return detail();
      }
      throw new Error('Unexpected ' + url);
    },
    get: async (url: string, headers?: Record<string, string>) => {
      assert.equal(headers?.['User-Agent'], ZUGAZTEL_HEADERS['User-Agent']);
      requestedDocs.push(url);
      return { body: pdf, type: 'application/pdf' };
    },
  } as unknown as OfficialClient;

  const warnings: string[] = [];
  const calls = await scrapeZugaztel(client, now, message => warnings.push(message));
  assert.deepEqual(warnings, []);
  assert.deepEqual(calls.map(call => [call.title, call.status, call.deadline]), [
    ['2 plazas de Técnico/a', 'Abierta', '2027-01-19'],
    ['(2) Agentes de Información – Grabadores/as', 'Cerrada', '2026-07-03'],
    ['Puesto histórico', 'Cerrada', '2026-07-03'],
  ]);
  assert.deepEqual(requested, [
    ZUGAZTEL_LIST,
    `${ZUGAZTEL_CLOSED_LIST}&page=1`,
    `${ZUGAZTEL_CLOSED_LIST}&page=2`,
    'https://gazteak.bizkaia.eus/es/-/zugaztel-tecnico',
    'https://gazteak.bizkaia.eus/es/-/zugaztel-grabatzaile',
    'https://gazteak.bizkaia.eus/es/-/zugaztel-historico',
  ]);
  assert.deepEqual(requestedDocs, [officialPdf]);
  assert.equal(calls[0].documents[0]?.sha256, hash(pdf));
  assert.equal(calls[0].documents[0]?.checkedAt, now);
});

test('Zugaztel rejects non-PDF official links and skips calls whose detail is not Zugaztel', async () => {
  const html = detail({ extraLink: '<a href="https://www.bizkaia.eus/not-a-pdf.pdf">Bases</a>' });
  const listingHtml = listing([card('(2) Agentes de Información – Grabadores/as', 'zugaztel-grabatzaile', 'Zugaztel')]);
  const client = {
    text: async (url: string) => {
      if (url === ZUGAZTEL_LIST) return listingHtml;
      if (url.startsWith(ZUGAZTEL_CLOSED_LIST)) return listing([]);
      return html;
    },
    get: async () => ({ body: Buffer.from('<html>not a pdf</html>'), type: 'text/html' }),
  } as unknown as OfficialClient;
  const warnings: string[] = [];
  const calls = await scrapeZugaztel(client, now, message => warnings.push(message));
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.documents[0]?.sha256, null);
  assert.ok(warnings.some(message => /no contiene un PDF/.test(message)));
});

test('Zugaztel is registered as a recurring source and its inventory review is recorded', () => {
  assert.ok(recurringSourceIds.includes('zugaztel'));
  assert.equal(sources.find(source => source.id === 'zugaztel')?.url, ZUGAZTEL_LIST);
  const entries = JSON.parse(readFileSync('docs/inventory/institutions.json', 'utf8')) as Array<{
    id: string;
    status: string;
    sourceIds?: string[];
    employmentReview?: {
      status?: string;
      listingUrl?: string;
      closedListingUrl?: string;
      openCallCount?: number;
      closedCallCount?: number;
      currentZugaztelCallCount?: number;
      scraper?: string;
      registration?: string;
      tests?: string;
      annualReport2026?: { sha256?: string };
      historicalCall?: {
        title?: string;
        url?: string;
        deadline?: string;
        places?: number;
        snapshotSha256?: string;
        externalInscriptionUrl?: string;
        requirements?: string[];
      };
    };
  }>;
  const entry = entries.find(item => item.id === 'institution-zugaztel');
  assert.equal(entry?.status, 'connected-partial');
  assert.deepEqual(entry?.sourceIds, ['zugaztel']);
  const review = entry?.employmentReview;
  assert.equal(review?.status, 'official-listing-connected-partial');
  assert.equal(review?.listingUrl, ZUGAZTEL_LIST);
  assert.equal(review?.closedListingUrl, ZUGAZTEL_CLOSED_LIST);
  assert.equal(review?.openCallCount, 11);
  assert.equal(review?.closedCallCount, 33);
  assert.equal(review?.currentZugaztelCallCount, 0);
  assert.equal(review?.annualReport2026?.sha256, '123303872cc1e21859ac94170ba83511b16f48ad7c2c9acb3fce7d693da3511a');
  assert.equal(review?.historicalCall?.title, '(2) Agentes de Información – Grabadores/as');
  assert.equal(review?.historicalCall?.url, noticeUrl);
  assert.equal(review?.historicalCall?.deadline, '2026-07-03');
  assert.equal(review?.historicalCall?.places, 2);
  assert.equal(review?.historicalCall?.snapshotSha256, 'e1d10e017cc919f43da448683583eceae206f93df6ac0012334ccfc6b63dfa7b');
  assert.equal(review?.historicalCall?.externalInscriptionUrl, 'https://www.campo-ochandiano.com/ofertas/detail/135468');
  assert.ok(review?.historicalCall?.requirements?.includes('Acreditación de perfil lingüístico de euskera C1.'));
  assert.equal(review?.scraper, 'scripts/scrapers/zugaztel.ts');
  assert.equal(review?.registration, 'scripts/recurring-sources.ts');
  assert.equal(review?.tests, 'tests/zugaztel.test.ts');
});
