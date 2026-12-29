import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { BIZKAIKOA_HEADERS, BIZKAIKOA_LIST, parseBizkaikoaListing, scrapeBizkaikoa } from '../scripts/scrapers/bizkaikoa';
import type { OfficialClient } from '../scripts/scrapers/http';
import { hash } from '../scripts/scrapers/http';
import { recurringSourceIds } from '../scripts/recurring-sources';
import { sources } from '../scripts/sources';

const now = '2026-12-29T12:00:00.000Z';
const callPath = '/documents/1/2/Nuevo+puesto.pdf/uuid-1?t=123';
const callUrl = `https://gardentasuna.bizkaia.eus${callPath}`;
const fixture = `<!doctype html><html><head><title>Ámbito - Bizkaikoa - Bizkaia Gardena</title></head><body>
<h1>Recursos Humanos</h1><p>SISTEMAS DE ACCESO AL EMPLEO EN BIZKAIKOA</p>
<h2>Oferta de empleo público</h2>
<div class="panel-collapse collapse" id="abcd_1"><div class="panel-body">
<div class="bipo_infopanel"><ol>
<li>PROCESOS EN VIGOR <p class="bipo_listaflecha">Nuevo puesto.</p></li>
<li>PROCESOS FINALIZADOS <ul class="bipo_listaflecha"><li>Proceso histórico.</li><li>Sin documento.</li></ul></li>
</ol></div>
<div class="listasPDF"><ul class="bipo">
<li><a href="${callPath}"><span class="bipoicon icon-descargar">pdf</span>Nuevo puesto</a></li>
<li><a href="/documents/1/2/Nuevo+puesto+-+Fase+1.pdf/uuid-2">Nuevo puesto - Fase 1.- Acreditación de la titulación</a></li>
<li><a href="/documents/1/2/historico.pdf/uuid-3"><span class="bipoicon icon-descargar">pdf</span>Proceso histórico (proceso finalizado)</a></li>
<li><a href="/documents/1/2/6442+-+ANEXO+I+-+Listado+codificado+de+solicitudes+recibidas.pdf/uuid-4">Proceso histórico</a></li>
<li><a href="/documents/1/2/acta.pdf/uuid-5">Acta Tribunal Proceso histórico</a></li>
<li><a href="https://example.org/documents/otro.pdf">Nuevo puesto</a></li>
<li><a href="/documents/1/2/otro.pdf/uuid-6">Otro proceso</a></li>
</ul></div></div></div></body></html>`;

test('BizkaiKOA parses current and finalized processes, matching only official call PDFs', () => {
  const warnings: string[] = [];
  const calls = parseBizkaikoaListing(fixture, now, message => warnings.push(message));
  assert.deepEqual(calls.map(call => [call.status, call.title, call.organization, call.province]), [
    ['En curso', 'Nuevo puesto', 'BizkaiKOA', 'Bizkaia'],
    ['Cerrada', 'Proceso histórico', 'BizkaiKOA', 'Bizkaia'],
  ]);
  assert.deepEqual(calls[0].documents, [{
    title: 'Nuevo puesto',
    url: callUrl,
    kind: 'bases',
    checkedAt: null,
    sha256: null,
  }]);
  assert.equal(calls[1].documents[0].url, 'https://gardentasuna.bizkaia.eus/documents/1/2/historico.pdf/uuid-3');
  assert.equal(calls[0].sourceUrl, BIZKAIKOA_LIST);
  assert.equal(calls[0].deadline, null);
  assert.equal(calls[0].places, null);
  assert.deepEqual(calls[0].acceptedQualifications, []);
  assert.deepEqual(calls[0].topics, []);
  assert.equal(calls[0].id, 'bizkaikoa-' + hash('https://gardentasuna.bizkaia.eus/documents/1/2/Nuevo+puesto.pdf/uuid-1').slice(0, 20));
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /Sin documento/);
});

test('BizkaiKOA rejects the anti-bot page and unknown listing structures', () => {
  assert.throws(() => parseBizkaikoaListing('<title>Just a moment</title><script>window["bobcmn"]="x"</script>', now), /no está reconocida/);
  assert.throws(() => parseBizkaikoaListing('<title>Bizkaikoa</title><body>SISTEMAS DE ACCESO AL EMPLEO EN BIZKAIKOA</body>', now), /No se reconoce el apartado/);
  assert.throws(() => parseBizkaikoaListing('<title>Bizkaikoa</title><body>SISTEMAS DE ACCESO AL EMPLEO EN BIZKAIKOA<div class="panel-collapse"><div class="bipo_infopanel"><ol><li>PROCESOS EN VIGOR</li><li>PROCESOS FINALIZADOS</li></ol></div><div class="listasPDF"><ul class="bipo"><li><a href="/documents/a.pdf">A</a></li></ul></div></div></body>', now), /No se reconocen procesos/);
});

test('BizkaiKOA scrape requests browser headers and verifies only active call PDFs', async () => {
  const pdf = Buffer.from('%PDF-1.7\nfake');
  const requested: string[] = [];
  let textHeaders: Record<string, string> | undefined;
  const client = {
    text: async (url: string, headers?: Record<string, string>) => {
      assert.equal(url, BIZKAIKOA_LIST);
      assert.equal(headers?.['User-Agent'], BIZKAIKOA_HEADERS['User-Agent']);
      textHeaders = headers;
      return fixture;
    },
    get: async (url: string, headers?: Record<string, string>) => {
      requested.push(url);
      assert.equal(headers?.['User-Agent'], BIZKAIKOA_HEADERS['User-Agent']);
      return { body: pdf, type: 'application/pdf' };
    },
  } as unknown as OfficialClient;
  const warnings: string[] = [];
  const calls = await scrapeBizkaikoa(client, now, message => warnings.push(message));
  assert.equal(textHeaders?.['Accept-Language'], BIZKAIKOA_HEADERS['Accept-Language']);
  assert.deepEqual(requested, [callUrl]);
  assert.equal(calls[0].documents[0].sha256, hash(pdf));
  assert.equal(calls[0].documents[0].checkedAt, now);
  assert.equal(calls[1].documents[0].sha256, null);
  assert.equal(calls[1].documents[0].checkedAt, null);
  assert.deepEqual(warnings, ['BizkaiKOA: proceso sin documento oficial emparejado: Sin documento']);

  const badClient = {
    text: async () => fixture,
    get: async () => ({ body: Buffer.from('<html>not a pdf</html>'), type: 'text/html' }),
  } as unknown as OfficialClient;
  const badWarnings: string[] = [];
  const badCalls = await scrapeBizkaikoa(badClient, now, message => badWarnings.push(message));
  assert.equal(badCalls[0].documents[0].sha256, null);
  assert.ok(badWarnings.some(message => /no contiene un PDF/.test(message)));
});

test('BizkaiKOA is registered as a recurring source and its inventory review is recorded', () => {
  assert.ok(recurringSourceIds.includes('bizkaikoa'));
  assert.equal(sources.find(source => source.id === 'bizkaikoa')?.url, BIZKAIKOA_LIST);
  const entries = JSON.parse(readFileSync('docs/inventory/institutions.json', 'utf8')) as Array<{
    id: string;
    status: string;
    sourceIds: string[];
    employmentReview?: {
      status?: string;
      listingUrl?: string;
      currentProcess?: { title?: string; callDocumentSha256?: string };
      verifiedPhaseDocumentSha256?: string[];
      priorReview?: { status?: string };
    };
  }>;
  const entry = entries.find(item => item.id === 'institution-bizkaikoa');
  assert.equal(entry?.status, 'connected-partial');
  assert.deepEqual(entry?.sourceIds, ['bizkaikoa']);
  assert.equal(entry?.employmentReview?.status, 'official-listing-connected-partial');
  assert.equal(entry?.employmentReview?.listingUrl, BIZKAIKOA_LIST);
  assert.equal(entry?.employmentReview?.currentProcess?.title, 'Dirección Técnica de El Pobal');
  assert.equal(entry?.employmentReview?.currentProcess?.callDocumentSha256, '976c4bf73896c90073db32d2eca2012ef46a37fad03d2725c9c3a5321409b4b0');
  assert.equal(entry?.employmentReview?.verifiedPhaseDocumentSha256?.length, 4);
  assert.equal(entry?.employmentReview?.priorReview?.status, 'official-recurring-listing-inaccessible');
});
