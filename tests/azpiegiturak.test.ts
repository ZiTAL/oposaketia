import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  AZPIEGITURAK_HEADERS,
  AZPIEGITURAK_LIST,
  isAzpiegiturakItem,
  parseAzpiegiturakListing,
  parseCampoListing,
  scrapeAzpiegiturak,
  verifyCampoDocuments,
} from '../scripts/scrapers/azpiegiturak';
import type { OfficialClient } from '../scripts/scrapers/http';
import { hash } from '../scripts/scrapers/http';
import { recurringSourceIds } from '../scripts/recurring-sources';
import { sources } from '../scripts/sources';

const now = '2026-12-29T12:00:00.000Z';

// Public-field snapshot of the live Campo & Ochandiano active listing entry for
// BASALAN reference A/7442/2026, used to check parsing without inventing a call.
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

test('Campo listing parser keeps official call data and bases document', () => {
  const calls = parseCampoListing([basalanItem], now);
  assert.equal(calls.length, 1);
  const call = calls[0];
  assert.equal(call.title, 'Operarios/as Conductores/as');
  assert.equal(call.organization, 'BASALAN');
  assert.equal(call.province, 'Bizkaia');
  assert.equal(call.deadline, '2027-01-11');
  assert.equal(call.status, 'Abierta');
  assert.equal(call.sourceUrl, 'https://www.campo-ochandiano.com/ofertas/detail/135670');
  assert.equal(call.sourceId, 'azpiegiturak');
  assert.deepEqual(call.documents, [{
    title: '7442 - BASES.pdf',
    url: 'https://www.campo-ochandiano.com/conexiones/api/ProcesoSeleccionDocumentos/2896',
    kind: 'bases',
    checkedAt: null,
    sha256: null,
  }]);
  assert.deepEqual(call.acceptedQualifications, []);
  assert.equal(call.places, null);
  assert.equal(parseCampoListing([basalanItem], '2027-02-01T00:00:00.000Z')[0].status, 'Cerrada');
});

test('Azpiegiturak source selects only offers whose published subtitle names Azpiegiturak', () => {
  assert.equal(isAzpiegiturakItem({ subtitulo_es: 'AZPIEGITURAK' }), true);
  assert.equal(isAzpiegiturakItem({ subtitulo_eu: 'Azpiegiturak, S.A.M.P.' }), true);
  assert.equal(isAzpiegiturakItem({ subtitulo_es: 'BASALAN' }), false);
  assert.equal(isAzpiegiturakItem({ subtitulo_es: 'Empresa de infraestructuras' }), false);
  assert.deepEqual(parseAzpiegiturakListing([basalanItem], now), []);
  assert.deepEqual(parseAzpiegiturakListing([], now), []);
  assert.throws(() => parseAzpiegiturakListing({ items: [] }, now));
});

test('Azpiegiturak scraper reads the public provider API and verifies official PDFs', async () => {
  const requested: string[] = [];
  let jsonHeaders: Record<string, string> | undefined;
  const client = {
    json: async (url: string, headers?: Record<string, string>) => {
      assert.equal(url, AZPIEGITURAK_LIST);
      jsonHeaders = headers;
      return [basalanItem];
    },
  } as unknown as OfficialClient;
  const calls = await scrapeAzpiegiturak(client, now, message => assert.fail(message));
  assert.deepEqual(calls, []);
  assert.equal(jsonHeaders?.['User-Agent'], AZPIEGITURAK_HEADERS['User-Agent']);

  const parsed = parseCampoListing([basalanItem], now);
  const pdf = Buffer.from('%PDF-1.7\nfake');
  const docClient = {
    get: async (url: string, headers?: Record<string, string>) => {
      requested.push(url);
      assert.equal(headers?.['User-Agent'], AZPIEGITURAK_HEADERS['User-Agent']);
      return { body: pdf, type: 'application/pdf' };
    },
  } as unknown as OfficialClient;
  const warnings: string[] = [];
  await verifyCampoDocuments(docClient, parsed, now, message => warnings.push(message));
  assert.deepEqual(requested, ['https://www.campo-ochandiano.com/conexiones/api/ProcesoSeleccionDocumentos/2896']);
  assert.equal(parsed[0].documents[0].checkedAt, now);
  assert.equal(parsed[0].documents[0].sha256, hash(pdf));
  assert.deepEqual(warnings, []);

  const badClient = {
    get: async () => ({ body: Buffer.from('<html>not a pdf</html>'), type: 'text/html' }),
  } as unknown as OfficialClient;
  const badParse = parseCampoListing([basalanItem], now);
  const badWarnings: string[] = [];
  await verifyCampoDocuments(badClient, badParse, now, message => badWarnings.push(message));
  assert.equal(badParse[0].documents[0].sha256, null);
  assert.equal(badWarnings.length, 1);
  assert.match(badWarnings[0], /no contiene un PDF/);
});

test('Azpiegiturak is registered as a recurring source and its inventory review is recorded', () => {
  assert.ok(recurringSourceIds.includes('azpiegiturak'));
  assert.equal(sources.find(source => source.id === 'azpiegiturak')?.url, 'https://www.campo-ochandiano.com/ofertas/list');
  const entries = JSON.parse(readFileSync('docs/inventory/institutions.json', 'utf8')) as Array<{
    id: string;
    status: string;
    sourceIds?: string[];
    employmentFollowup?: {
      status?: string;
      listingUrl?: string;
      apiUrl?: string;
      currentAzpiegiturakOffers?: number;
      scraper?: string;
      tests?: string;
    };
  }>;
  const entry = entries.find(item => item.id === 'institution-azpiegiturak');
  assert.equal(entry?.status, 'connected-partial');
  assert.deepEqual(entry?.sourceIds, ['azpiegiturak']);
  assert.equal(entry?.employmentFollowup?.status, 'official-provider-listing-connected-partial');
  assert.equal(entry?.employmentFollowup?.listingUrl, 'https://www.campo-ochandiano.com/ofertas/list');
  assert.equal(entry?.employmentFollowup?.apiUrl, AZPIEGITURAK_LIST);
  assert.equal(entry?.employmentFollowup?.scraper, 'scripts/scrapers/azpiegiturak.ts');
  assert.equal(entry?.employmentFollowup?.tests, 'tests/azpiegiturak.test.ts');
});
