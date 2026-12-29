import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  AZKUE_HEADERS,
  AZKUE_LIST,
  AZKUE_OFFERS,
  isAzkueItem,
  parseAzkueListing,
  scrapeAzkue,
} from '../scripts/scrapers/azkue';
import type { OfficialClient } from '../scripts/scrapers/http';
import { hash } from '../scripts/scrapers/http';
import { recurringSourceIds } from '../scripts/recurring-sources';
import { sources } from '../scripts/sources';

const now = '2026-12-29T12:00:00.000Z';

// Public-field snapshot of the live Campo & Ochandiano active listing entry for
// BASALAN reference A/7442/2026, used to check filtering without inventing a call.
const basalanItem = {
  id: 135670,
  referencia: 'A/7442/2026',
  titulo: 'Operarios-as Conductores-as (25 puestos fijos) ',
  titulo_es: 'Operarios/as Conductores/as',
  subtitulo_es: 'BASALAN',
  subtitulo_eu: 'BASALAN',
  fechaInicioPublicacionInternet: '2026-11-29T00:00:00',
  fechaFinPublicacionInternet: '2027-01-11T23:59:00',
  fechaFinInscripcion: '2027-01-11T23:59:00',
  publicadoInternet: true,
  procesosSeleccionDocumentos: [
    { id: 2896, nombre: '7442 - BASES.pdf', idProcesoSeleccion: 135670, referencia: 'microsite_es' },
    { id: 2897, nombre: '7442 - OINARRIAK.pdf', idProcesoSeleccion: 135670, referencia: 'microsite_eu' },
  ],
};

// Provider-schema fixture anchored to the verified official Azkue Fundazioa
// advertisement (reference 6.932, deadline 2025-01-12, linked from Bizkaia
// Gardena); not presented as a live Campo & Ochandiano API row.
const azkueItem = {
  id: 1,
  referencia: '6.932',
  titulo: 'Hizkuntza arloko proiektu arduradun eta garatzailea',
  titulo_es: 'Hizkuntza arloko proiektu arduradun eta garatzailea',
  subtitulo_es: 'AZKUE FUNDAZIOA',
  subtitulo_eu: 'AZKUE FUNDAZIOA',
  fechaInicioPublicacionInternet: '2024-12-16T00:00:00',
  fechaFinPublicacionInternet: '2025-01-12T23:59:00',
  fechaFinInscripcion: '2025-01-12T23:59:00',
  publicadoInternet: true,
  procesosSeleccionDocumentos: [
    { id: 1, nombre: '6932 - BASES.pdf', idProcesoSeleccion: 1, referencia: 'microsite_es' },
    { id: 2, nombre: '6932 - OINARRIAK.pdf', idProcesoSeleccion: 1, referencia: 'microsite_eu' },
  ],
};

test('Azkue source selects only offers whose published subtitle names Azkue', () => {
  assert.equal(isAzkueItem({ subtitulo_es: 'AZKUE FUNDAZIOA' }), true);
  assert.equal(isAzkueItem({ subtitulo_eu: 'Azkue Fundazioa' }), true);
  assert.equal(isAzkueItem({ subtitulo: 'Fundación Azkue' }), true);
  assert.equal(isAzkueItem({ subtitulo_es: 'BASALAN' }), false);
  assert.equal(isAzkueItem({ subtitulo_es: 'AZKUEKO UDALA' }), false);
  assert.deepEqual(parseAzkueListing([basalanItem], now), []);
  assert.deepEqual(parseAzkueListing([], now), []);
  assert.throws(() => parseAzkueListing({ items: [] }, now));
});

test('Campo listing parser keeps Azkue title, deadline, reference and Spanish bases', () => {
  const calls = parseAzkueListing([basalanItem, azkueItem], now);
  assert.equal(calls.length, 1);
  const call = calls[0];
  assert.equal(call.sourceId, 'azkue');
  assert.equal(call.title, 'Hizkuntza arloko proiektu arduradun eta garatzailea');
  assert.equal(call.organization, 'AZKUE FUNDAZIOA');
  assert.equal(call.province, 'Bizkaia');
  assert.equal(call.deadline, '2025-01-12');
  assert.equal(call.status, 'Cerrada');
  assert.equal(call.sourceUrl, 'https://www.campo-ochandiano.com/ofertas/detail/1');
  assert.deepEqual(call.documents, [{
    title: '6932 - BASES.pdf',
    url: 'https://www.campo-ochandiano.com/conexiones/api/ProcesoSeleccionDocumentos/1',
    kind: 'bases',
    checkedAt: null,
    sha256: null,
  }]);
  assert.match(call.description, /Azkue Fundazioa/);
});

test('Azkue scraper reads the public provider API with browser headers and verifies attached PDFs', async () => {
  const pdf = Buffer.from('%PDF-1.7\nfake');
  const requested: string[] = [];
  let jsonHeaders: Record<string, string> | undefined;
  const client = {
    json: async (url: string, headers?: Record<string, string>) => {
      requested.push(url);
      jsonHeaders = headers;
      return [basalanItem, azkueItem];
    },
    get: async (url: string, headers?: Record<string, string>) => {
      requested.push(url);
      assert.equal(url, 'https://www.campo-ochandiano.com/conexiones/api/ProcesoSeleccionDocumentos/1');
      assert.equal(headers?.['User-Agent'], AZKUE_HEADERS['User-Agent']);
      return { body: pdf, type: 'application/pdf' };
    },
  } as unknown as OfficialClient;
  const calls = await scrapeAzkue(client, now, message => assert.fail(message));
  assert.equal(jsonHeaders?.['User-Agent'], AZKUE_HEADERS['User-Agent']);
  assert.equal(jsonHeaders?.['Accept-Language'], AZKUE_HEADERS['Accept-Language']);
  assert.deepEqual(requested, [
    AZKUE_LIST,
    'https://www.campo-ochandiano.com/conexiones/api/ProcesoSeleccionDocumentos/1',
  ]);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].documents[0].sha256, hash(pdf));
  assert.equal(calls[0].documents[0].checkedAt, now);
});

test('Azkue is registered as a recurring source and its inventory review is recorded', () => {
  assert.ok(recurringSourceIds.includes('azkue'));
  assert.equal(sources.find(source => source.id === 'azkue')?.url, AZKUE_OFFERS);
  const entries = JSON.parse(readFileSync('docs/inventory/institutions.json', 'utf8')) as Array<{
    id: string;
    status: string;
    sourceIds?: string[];
    employmentFollowup?: {
      status?: string;
      listingUrl?: string;
      apiUrl?: string;
      currentAzkueOffers?: number;
      scraper?: string;
      registration?: string;
      tests?: string;
      historicalCalls?: Array<{
        year?: number;
        title?: string;
        reference?: string;
        deadline?: string | null;
        documents?: Array<{ sha256?: string }>;
      }>;
    };
  }>;
  const entry = entries.find(item => item.id === 'institution-azkue');
  assert.equal(entry?.status, 'connected-partial');
  assert.deepEqual(entry?.sourceIds, ['azkue']);
  assert.equal(entry?.employmentFollowup?.status, 'official-provider-listing-connected-partial');
  assert.equal(entry?.employmentFollowup?.listingUrl, AZKUE_OFFERS);
  assert.equal(entry?.employmentFollowup?.apiUrl, AZKUE_LIST);
  assert.equal(entry?.employmentFollowup?.currentAzkueOffers, 0);
  assert.equal(entry?.employmentFollowup?.scraper, 'scripts/scrapers/azkue.ts');
  assert.equal(entry?.employmentFollowup?.registration, 'scripts/recurring-sources.ts');
  assert.equal(entry?.employmentFollowup?.tests, 'tests/azkue.test.ts');
  assert.equal(entry?.employmentFollowup?.historicalCalls?.[0]?.year, 2024);
  assert.equal(entry?.employmentFollowup?.historicalCalls?.[0]?.title, 'Hizkuntza arloko proiektu arduradun eta garatzailea');
  assert.equal(entry?.employmentFollowup?.historicalCalls?.[0]?.reference, '6.932');
  assert.equal(entry?.employmentFollowup?.historicalCalls?.[0]?.deadline, '2025-01-12');
  assert.equal(entry?.employmentFollowup?.historicalCalls?.[0]?.documents?.[0]?.sha256, '7f30285a8b7efef50c3468500908ea0b7b526b44f6100387c27727bf01438bcb');
});
