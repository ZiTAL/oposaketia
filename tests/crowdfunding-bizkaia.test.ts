import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  CROWDFUNDING_BIZKAIA_HEADERS,
  CROWDFUNDING_BIZKAIA_LIST,
  isCrowdfundingBizkaiaItem,
  parseCrowdfundingBizkaiaListing,
  scrapeCrowdfundingBizkaia,
} from '../scripts/scrapers/crowdfunding-bizkaia';
import { parseCampoListing } from '../scripts/scrapers/azpiegiturak';
import type { OfficialClient } from '../scripts/scrapers/http';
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

test('Crowdfunding Bizkaia source only matches offers whose subtitle names Crowdfunding Bizkaia', () => {
  assert.equal(isCrowdfundingBizkaiaItem({ subtitulo_es: 'CROWDFUNDING BIZKAIA' }), true);
  assert.equal(isCrowdfundingBizkaiaItem({ subtitulo_es: 'Crowdfunding Bizkaia, P.S.F.P., S.L.U.' }), true);
  assert.equal(isCrowdfundingBizkaiaItem({ subtitulo: 'Bizkaia Crowdfunding' }), true);
  assert.equal(isCrowdfundingBizkaiaItem({ subtitulo_es: 'BASALAN' }), false);
  assert.equal(isCrowdfundingBizkaiaItem({ subtitulo_es: 'Azpiegiturak' }), false);
  assert.equal(isCrowdfundingBizkaiaItem({ subtitulo_es: 'Crowdfunding' }), false);
  assert.equal(isCrowdfundingBizkaiaItem({ subtitulo_es: 'Bizkaia' }), false);
  assert.deepEqual(parseCrowdfundingBizkaiaListing([basalanItem], now), []);
  assert.deepEqual(parseCrowdfundingBizkaiaListing([], now), []);
  assert.throws(() => parseCrowdfundingBizkaiaListing({ items: [] }, now));
});

test('Campo listing parser accepts a source id and label for the shared provider', () => {
  const calls = parseCampoListing([basalanItem], now, () => true, 'crowdfunding-bizkaia', 'Crowdfunding Bizkaia');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].sourceId, 'crowdfunding-bizkaia');
  assert.match(calls[0].description, /Crowdfunding Bizkaia/);
  assert.equal(calls[0].documents[0].url, 'https://www.campo-ochandiano.com/conexiones/api/ProcesoSeleccionDocumentos/2896');
});

test('Crowdfunding Bizkaia scraper reads the public provider API with browser headers', async () => {
  const requested: string[] = [];
  let jsonHeaders: Record<string, string> | undefined;
  const client = {
    json: async (url: string, headers?: Record<string, string>) => {
      requested.push(url);
      jsonHeaders = headers;
      return [basalanItem];
    },
  } as unknown as OfficialClient;
  const calls = await scrapeCrowdfundingBizkaia(client, now, message => assert.fail(message));
  assert.deepEqual(calls, []);
  assert.deepEqual(requested, [CROWDFUNDING_BIZKAIA_LIST]);
  assert.equal(jsonHeaders?.['User-Agent'], CROWDFUNDING_BIZKAIA_HEADERS['User-Agent']);
});

test('Crowdfunding Bizkaia is registered as a recurring source and its inventory review is recorded', () => {
  assert.ok(recurringSourceIds.includes('crowdfunding-bizkaia'));
  assert.equal(sources.find(source => source.id === 'crowdfunding-bizkaia')?.url, 'https://www.campo-ochandiano.com/ofertas/list');
  const entries = JSON.parse(readFileSync('docs/inventory/institutions.json', 'utf8')) as Array<{
    id: string;
    status: string;
    sourceIds?: string[];
    employmentFollowup?: {
      status?: string;
      listingUrl?: string;
      apiUrl?: string;
      currentCrowdfundingBizkaiaOffers?: number;
      scraper?: string;
      registration?: string;
      tests?: string;
      historicalCalls?: Array<{ year?: number; title?: string; deadline?: string | null }>;
    };
  }>;
  const entry = entries.find(item => item.id === 'institution-crowdfunding-bizkaia');
  assert.equal(entry?.status, 'connected-partial');
  assert.deepEqual(entry?.sourceIds, ['crowdfunding-bizkaia']);
  assert.equal(entry?.employmentFollowup?.status, 'official-provider-listing-connected-partial');
  assert.equal(entry?.employmentFollowup?.listingUrl, 'https://www.campo-ochandiano.com/ofertas/list');
  assert.equal(entry?.employmentFollowup?.apiUrl, CROWDFUNDING_BIZKAIA_LIST);
  assert.equal(entry?.employmentFollowup?.currentCrowdfundingBizkaiaOffers, 0);
  assert.equal(entry?.employmentFollowup?.scraper, 'scripts/scrapers/crowdfunding-bizkaia.ts');
  assert.equal(entry?.employmentFollowup?.registration, 'scripts/recurring-sources.ts');
  assert.equal(entry?.employmentFollowup?.tests, 'tests/crowdfunding-bizkaia.test.ts');
  assert.equal(entry?.employmentFollowup?.historicalCalls?.[0]?.year, 2025);
  assert.equal(entry?.employmentFollowup?.historicalCalls?.[0]?.deadline, '2025-03-31');
});
