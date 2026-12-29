import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  SEED_CAPITAL_HEADERS,
  SEED_CAPITAL_LIST,
  SEED_CAPITAL_OFFERS,
  isSeedCapitalItem,
  parseSeedCapitalListing,
  scrapeSeedCapital,
} from '../scripts/scrapers/seed-capital';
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

// Provider-schema fixture anchored to the verified 2026 official Seed Capital
// call (reference 7.304, deadline 2026-05-24); not presented as a live API row.
const seedCapitalItem = {
  id: 1,
  referencia: '7.304',
  titulo: 'Tecnico-a de Analisis y Gestion',
  titulo_es: 'Técnico/a de Análisis y Gestión',
  subtitulo_es: 'SEED CAPITAL BIZKAIA SGEIC, S.A.',
  subtitulo_eu: 'SEED CAPITAL BIZKAIA SGEIC, S.A.',
  fechaInicioPublicacionInternet: '2026-05-04T00:00:00',
  fechaFinPublicacionInternet: '2026-05-24T23:59:00',
  fechaFinInscripcion: '2026-05-24T23:59:00',
  publicadoInternet: true,
  procesosSeleccionDocumentos: [
    { id: 1, nombre: '7304 - BASES.pdf', idProcesoSeleccion: 1, referencia: 'microsite_es' },
    { id: 2, nombre: '7304 - OINARRIAK.pdf', idProcesoSeleccion: 1, referencia: 'microsite_eu' },
  ],
};

test('Seed Capital source selects only offers whose published subtitle names Seed Capital', () => {
  assert.equal(isSeedCapitalItem({ subtitulo_es: 'SEED CAPITAL BIZKAIA SGEIC, S.A.' }), true);
  assert.equal(isSeedCapitalItem({ subtitulo_eu: 'Seed Capital Bizkaia' }), true);
  assert.equal(isSeedCapitalItem({ subtitulo: 'Seed Capital' }), true);
  assert.equal(isSeedCapitalItem({ subtitulo_es: 'BASALAN' }), false);
  assert.equal(isSeedCapitalItem({ subtitulo_es: 'CROWDFUNDING BIZKAIA' }), false);
  assert.equal(isSeedCapitalItem({ subtitulo_es: 'Seed' }), false);
  assert.equal(isSeedCapitalItem({ subtitulo_es: 'Capital riesgo' }), false);
  assert.deepEqual(parseSeedCapitalListing([basalanItem], now), []);
  assert.deepEqual(parseSeedCapitalListing([], now), []);
  assert.throws(() => parseSeedCapitalListing({ items: [] }, now));
});

test('Campo listing parser keeps Seed Capital title, deadline, reference and Spanish bases', () => {
  const calls = parseSeedCapitalListing([basalanItem, seedCapitalItem], now);
  assert.equal(calls.length, 1);
  const call = calls[0];
  assert.equal(call.sourceId, 'seed-capital');
  assert.equal(call.title, 'Técnico/a de Análisis y Gestión');
  assert.equal(call.organization, 'SEED CAPITAL BIZKAIA SGEIC, S.A.');
  assert.equal(call.province, 'Bizkaia');
  assert.equal(call.deadline, '2026-05-24');
  assert.equal(call.status, 'Cerrada');
  assert.equal(call.sourceUrl, 'https://www.campo-ochandiano.com/ofertas/detail/1');
  assert.deepEqual(call.documents, [{
    title: '7304 - BASES.pdf',
    url: 'https://www.campo-ochandiano.com/conexiones/api/ProcesoSeleccionDocumentos/1',
    kind: 'bases',
    checkedAt: null,
    sha256: null,
  }]);
  assert.match(call.description, /Seed Capital Bizkaia/);
});

test('Seed Capital scraper reads the public provider API with browser headers and verifies attached PDFs', async () => {
  const pdf = Buffer.from('%PDF-1.7\nfake');
  const requested: string[] = [];
  let jsonHeaders: Record<string, string> | undefined;
  const client = {
    json: async (url: string, headers?: Record<string, string>) => {
      requested.push(url);
      jsonHeaders = headers;
      return [basalanItem, seedCapitalItem];
    },
    get: async (url: string, headers?: Record<string, string>) => {
      requested.push(url);
      assert.equal(url, 'https://www.campo-ochandiano.com/conexiones/api/ProcesoSeleccionDocumentos/1');
      assert.equal(headers?.['User-Agent'], SEED_CAPITAL_HEADERS['User-Agent']);
      return { body: pdf, type: 'application/pdf' };
    },
  } as unknown as OfficialClient;
  const calls = await scrapeSeedCapital(client, now, message => assert.fail(message));
  assert.equal(jsonHeaders?.['User-Agent'], SEED_CAPITAL_HEADERS['User-Agent']);
  assert.equal(jsonHeaders?.['Accept-Language'], SEED_CAPITAL_HEADERS['Accept-Language']);
  assert.deepEqual(requested, [
    SEED_CAPITAL_LIST,
    'https://www.campo-ochandiano.com/conexiones/api/ProcesoSeleccionDocumentos/1',
  ]);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].documents[0].sha256, hash(pdf));
  assert.equal(calls[0].documents[0].checkedAt, now);
});

test('Seed Capital is registered as a recurring source and its inventory review is recorded', () => {
  assert.ok(recurringSourceIds.includes('seed-capital'));
  assert.equal(sources.find(source => source.id === 'seed-capital')?.url, SEED_CAPITAL_OFFERS);
  const entries = JSON.parse(readFileSync('docs/inventory/institutions.json', 'utf8')) as Array<{
    id: string;
    status: string;
    sourceIds?: string[];
    employmentFollowup?: {
      status?: string;
      listingUrl?: string;
      apiUrl?: string;
      currentSeedCapitalOffers?: number;
      scraper?: string;
      registration?: string;
      tests?: string;
      historicalCalls?: Array<{ year?: number; title?: string; deadline?: string | null; documents?: Array<{ sha256?: string }> }>;
    };
  }>;
  const entry = entries.find(item => item.id === 'institution-seed-capital');
  assert.equal(entry?.status, 'connected-partial');
  assert.deepEqual(entry?.sourceIds, ['seed-capital']);
  assert.equal(entry?.employmentFollowup?.status, 'official-provider-listing-connected-partial');
  assert.equal(entry?.employmentFollowup?.listingUrl, SEED_CAPITAL_OFFERS);
  assert.equal(entry?.employmentFollowup?.apiUrl, SEED_CAPITAL_LIST);
  assert.equal(entry?.employmentFollowup?.currentSeedCapitalOffers, 0);
  assert.equal(entry?.employmentFollowup?.scraper, 'scripts/scrapers/seed-capital.ts');
  assert.equal(entry?.employmentFollowup?.registration, 'scripts/recurring-sources.ts');
  assert.equal(entry?.employmentFollowup?.tests, 'tests/seed-capital.test.ts');
  assert.equal(entry?.employmentFollowup?.historicalCalls?.[0]?.year, 2026);
  assert.equal(entry?.employmentFollowup?.historicalCalls?.[0]?.title, 'Técnico/a de Análisis y Gestión');
  assert.equal(entry?.employmentFollowup?.historicalCalls?.[0]?.deadline, '2026-05-24');
  assert.equal(entry?.employmentFollowup?.historicalCalls?.[0]?.documents?.[0]?.sha256, 'e560bdd8a0dd2ecde5310808ac0c8abb6b7f12470833b53860fc2f9f11e39a40');
});
