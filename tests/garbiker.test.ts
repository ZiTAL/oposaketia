import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  GARBIKER_ACTIVE_LIST,
  GARBIKER_FINALIZED_LIST,
  GARBIKER_HEADERS,
  parseGarbikerListing,
  scrapeGarbiker,
} from '../scripts/scrapers/garbiker';
import type { OfficialClient } from '../scripts/scrapers/http';
import { hash } from '../scripts/scrapers/http';
import { recurringSourceIds } from '../scripts/recurring-sources';
import { sources } from '../scripts/sources';

const now = '2026-12-29T12:00:00.000Z';
const documentPath = '/documents/1391228/28299482/7279%20-%20Oficial-a.pdf';
const documentUrl = `https://garbiker.bizkaia.eus${documentPath}`;
const activeDocumentPath = '/documents/1391228/27944405/Auxiliar.pdf';
const activeDocumentUrl = `https://garbiker.bizkaia.eus${activeDocumentPath}`;

const listingHead = (area: 'activos' | 'finalizados') => `<!doctype html><html><head><title>Procesos de selección ${area} - Garbiker</title></head><body>
<h1>Procesos de selección ${area}</h1><p>Procesos de selección de Garbiker M.P.A.B.,S.A.</p>`;

const activeFixture = `${listingHead('activos')}
<div class="container listadoGarbigunes"><div class="row"><div class="col">
<ul><li><h2 class="oswald mt-0">Auxiliar administrativo/a (2 plazas)</h2>
<ul class="bipo_acordeon_rojo panel-group">
<li class="panel"><h2 class="panel-title"><a href="#collapse00">Procedimiento y criterios de selección</a></h2>
<div class="panel-collapse"><a class="documento" href="${activeDocumentPath}">Auxiliar administrativo/a - Procedimiento y criterios de selección</a></div></li>
<li class="panel"><h2 class="panel-title"><a href="#collapse01">Inscripción al proceso de selección</a></h2>
<div class="panel-collapse"><p>Para inscribirte haz click en el siguiente <a href="https://www.campo-ochandiano.com/ofertas/detail/135420">enlace</a>.</p></div></li>
<li class="panel"><h2 class="panel-title"><a href="#collapse02">Documentación generada en el proceso de selección</a></h2>
<div class="panel-collapse"><a href="/documents/1391228/0/Listado%20total%20de%20aspirantes.pdf">Listado total de aspirantes</a></div></li>
</ul></li></ul></div></div></div></body></html>`;

const finalizedFixture = `${listingHead('finalizados')}
<div class="container listadoGarbigunes"><div class="row"><div class="col"><ul>
<li><h2 class="oswald  mt-0 ">Oficial/a de mantenimiento de flota/maquinaria (2 plazas)</h2>
<ul class="bipo_acordeon_rojo panel-group">
<li class="panel"><h2 class="panel-title"><a href="#collapse00">Procedimiento y criterios de selección</a></h2>
<div class="panel-collapse"><a class="documento" href="${documentPath}">Oficial/a de mantenimiento - Procedimiento y criterios de selección</a><a href="https://example.org/otro.pdf">Otro</a></div></li>
<li class="panel"><h2 class="panel-title"><a href="#collapse01">Inscripción al proceso de selección</a></h2>
<div class="panel-collapse"><a href="https://www.campo-ochandiano.com/ofertas/detail/135450 ">enlace</a></div></li>
<li class="panel"><h2 class="panel-title"><a href="#collapse02">Documentación generada en el proceso de selección</a></h2>
<div class="panel-collapse"><a href="/documents/1391228/0/Estado%20de%20aspirantes.pdf">Estado de aspirantes</a></div></li>
</ul></li>
<li><h2 class="oswald ">Responsable de instalaciones y PRL</h2>
<ul class="bipo_acordeon_rojo panel-group">
<li class="panel"><h2 class="panel-title"><a href="#collapse10">Procedimiento y criterios de selección</a></h2>
<div class="panel-collapse"><a class="documento" href="/documents/1391228/27944409/Responsable.pdf">Responsable Instalaciones y PRL - Procedimiento y criterios de selección</a></div></li>
</ul></li>
</ul></div></div></div></body></html>`;

const emptyActiveFixture = `${listingHead('activos')}
<div class="container listadoGarbigunes"><div class="row"><div class="col"><p class="font-weight-bold">Actualmente no hay información a mostrar.</p></div></div></div></body></html>`;

test('Garbiker parser reads active and finalized processes and only links selection-criteria documents', () => {
  const warnings: string[] = [];
  const calls = parseGarbikerListing(finalizedFixture, GARBIKER_FINALIZED_LIST, 'finalized', now, message => warnings.push(message));
  assert.equal(calls.length, 2);
  assert.deepEqual(calls.map(call => [call.status, call.title, call.organization, call.province]), [
    ['Cerrada', 'Oficial/a de mantenimiento de flota/maquinaria (2 plazas)', 'Garbiker', 'Bizkaia'],
    ['Cerrada', 'Responsable de instalaciones y PRL', 'Garbiker', 'Bizkaia'],
  ]);
  assert.equal(calls[0].places, 2);
  assert.equal(calls[0].deadline, null);
  assert.equal(calls[0].category, 'Servicios');
  assert.deepEqual(calls[0].documents, [{
    title: 'Oficial/a de mantenimiento - Procedimiento y criterios de selección',
    url: documentUrl,
    kind: 'bases',
    checkedAt: null,
    sha256: null,
  }]);
  assert.match(calls[0].description, /Campo & Ochandiano/);
  assert.equal(calls[0].sourceUrl, GARBIKER_FINALIZED_LIST);
  assert.equal(calls[0].id, 'garbiker-' + hash(documentUrl).slice(0, 20));
  assert.equal(calls[1].places, null);
  assert.equal(calls[1].documents[0].url, 'https://garbiker.bizkaia.eus/documents/1391228/27944409/Responsable.pdf');
  assert.deepEqual(warnings, []);

  const active = parseGarbikerListing(activeFixture, GARBIKER_ACTIVE_LIST, 'active', now);
  assert.equal(active.length, 1);
  assert.equal(active[0].status, 'En curso');
  assert.equal(active[0].title, 'Auxiliar administrativo/a (2 plazas)');
  assert.equal(active[0].places, 2);
  assert.equal(active[0].category, 'Administración');
  assert.equal(active[0].sourceUrl, GARBIKER_ACTIVE_LIST);
  assert.deepEqual(active[0].documents.map(document => document.url), [activeDocumentUrl]);

  assert.deepEqual(parseGarbikerListing(emptyActiveFixture, GARBIKER_ACTIVE_LIST, 'active', now), []);
});

test('Garbiker parser warns on a process without criteria document and rejects unknown pages', () => {
  const fixture = `${listingHead('finalizados')}<ul><li><h2 class="oswald">Puesto sin bases</h2>
<ul class="bipo_acordeon_rojo"><li class="panel"><h2 class="panel-title">Inscripción</h2></li></ul></li></ul></body></html>`;
  const warnings: string[] = [];
  const calls = parseGarbikerListing(fixture, GARBIKER_FINALIZED_LIST, 'finalized', now, message => warnings.push(message));
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].documents, []);
  assert.equal(calls[0].id, 'garbiker-' + hash(`${GARBIKER_FINALIZED_LIST}#puesto sin bases`).slice(0, 20));
  assert.deepEqual(warnings, ['Garbiker: proceso sin documento de criterios de selección enlazado: Puesto sin bases']);

  assert.throws(() => parseGarbikerListing('<title>Just a moment</title><body>human verification</body>', GARBIKER_ACTIVE_LIST, 'active', now), /no está reconocida/);
  assert.throws(() => parseGarbikerListing(`${listingHead('activos')}</body></html>`, GARBIKER_ACTIVE_LIST, 'active', now), /No se reconocen procesos/);
});

test('Garbiker scraper reads both official listings with browser headers and verifies active PDFs', async () => {
  const pdf = Buffer.from('%PDF-1.7\nfake');
  const requested: string[] = [];
  let textHeaders: Record<string, string> | undefined;
  const client = {
    text: async (url: string, headers?: Record<string, string>) => {
      requested.push(url);
      if (url === GARBIKER_ACTIVE_LIST) {
        textHeaders = headers;
        return activeFixture;
      }
      assert.equal(url, GARBIKER_FINALIZED_LIST);
      return finalizedFixture;
    },
    get: async (url: string, headers?: Record<string, string>) => {
      requested.push(url);
      assert.equal(url, activeDocumentUrl);
      assert.equal(headers?.['User-Agent'], GARBIKER_HEADERS['User-Agent']);
      return { body: pdf, type: 'application/pdf' };
    },
  } as unknown as OfficialClient;
  const warnings: string[] = [];
  const calls = await scrapeGarbiker(client, now, message => warnings.push(message));
  assert.equal(textHeaders?.['Accept-Language'], GARBIKER_HEADERS['Accept-Language']);
  assert.deepEqual(requested, [GARBIKER_ACTIVE_LIST, GARBIKER_FINALIZED_LIST, activeDocumentUrl]);
  assert.equal(calls.length, 3);
  const active = calls.find(call => call.status === 'En curso');
  assert.equal(active?.documents[0].sha256, hash(pdf));
  assert.equal(active?.documents[0].checkedAt, now);
  const finalized = calls.filter(call => call.status === 'Cerrada');
  assert.equal(finalized.length, 2);
  assert.ok(finalized.every(call => call.documents.every(document => document.sha256 === null && document.checkedAt === null)));
  assert.deepEqual(warnings, []);

  const badClient = {
    text: async (url: string) => {
      if (url === GARBIKER_ACTIVE_LIST) return activeFixture;
      throw new Error('HTTP 503');
    },
    get: async () => ({ body: Buffer.from('<html>not a pdf</html>'), type: 'text/html' }),
  } as unknown as OfficialClient;
  const badWarnings: string[] = [];
  const badCalls = await scrapeGarbiker(badClient, now, message => badWarnings.push(message));
  assert.equal(badCalls.length, 1);
  assert.equal(badCalls[0].documents[0].sha256, null);
  assert.ok(badWarnings.some(message => /no contiene un PDF/.test(message)));
  assert.ok(badWarnings.some(message => /Garbiker \(finalizados\): HTTP 503/.test(message)));
});

test('Garbiker is registered as a recurring source and its inventory review is recorded', () => {
  assert.ok(recurringSourceIds.includes('garbiker'));
  assert.equal(sources.find(source => source.id === 'garbiker')?.url, GARBIKER_ACTIVE_LIST);
  const entries = JSON.parse(readFileSync('docs/inventory/institutions.json', 'utf8')) as Array<{
    id: string;
    status: string;
    sourceIds?: string[];
    employmentPageReview?: { status?: string };
    employmentFollowup?: {
      status?: string;
      activeProcessesUrl?: string;
      activeProcessCount?: number;
      finalizedProcessesUrl?: string;
      finalizedProcessCount?: number;
      historicalCalls?: Array<{ title?: string; documents?: Array<{ sha256?: string }> }>;
      scraper?: string;
      registration?: string;
      tests?: string;
    };
  }>;
  const entry = entries.find(item => item.id === 'institution-garbiker');
  assert.equal(entry?.status, 'connected-partial');
  assert.deepEqual(entry?.sourceIds, ['garbiker']);
  assert.equal(entry?.employmentPageReview?.status, 'official-source-identified-direct-access-challenged');
  assert.equal(entry?.employmentFollowup?.status, 'official-listing-connected-partial');
  assert.equal(entry?.employmentFollowup?.activeProcessesUrl, GARBIKER_ACTIVE_LIST);
  assert.equal(entry?.employmentFollowup?.activeProcessCount, 0);
  assert.equal(entry?.employmentFollowup?.finalizedProcessesUrl, GARBIKER_FINALIZED_LIST);
  assert.equal(entry?.employmentFollowup?.finalizedProcessCount, 5);
  assert.equal(entry?.employmentFollowup?.historicalCalls?.length, 5);
  assert.equal(entry?.employmentFollowup?.historicalCalls?.[0]?.title, 'Oficial/a de mantenimiento de flota/maquinaria (2 plazas)');
  assert.equal(entry?.employmentFollowup?.historicalCalls?.[0]?.documents?.[0]?.sha256, '333c4bfb01dfa4560c572c3a028325857513c8f59499cac1cfb13a08e20c95b7');
  assert.equal(entry?.employmentFollowup?.scraper, 'scripts/scrapers/garbiker.ts');
  assert.equal(entry?.employmentFollowup?.registration, 'scripts/recurring-sources.ts');
  assert.equal(entry?.employmentFollowup?.tests, 'tests/garbiker.test.ts');
});
