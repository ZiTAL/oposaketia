import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  PALACIO_EUSKALDUNA_HEADERS,
  PALACIO_EUSKALDUNA_LIST,
  applyPalacioDocument,
  extractPalacioLanguage,
  extractPalacioRequirements,
  parsePalacioEuskaldunaListing,
  parseSpanishDeadline,
  scrapePalacioEuskalduna,
} from '../scripts/scrapers/palacio-euskalduna';
import type { OfficialClient } from '../scripts/scrapers/http';
import { hash } from '../scripts/scrapers/http';
import { recurringSourceIds } from '../scripts/recurring-sources';
import { sources } from '../scripts/sources';

const now = '2026-12-29T12:00:00.000Z';
const tecPath = '/documents/5644995/5646375/Bolsa+de+trabajo-+Tecnico_a+Especialista+.pdf/4cef130a-1fa0-7ea9-1585-60bec2ab9a4b?t=1771394405609';
const gestorPath = '/documents/5644995/5646375/Gestor_a++tecnico+eventos+y+espectaculos+.pdf/e289075a-a90a-80f0-3009-5659ee2433c3?t=1771394405973';
const tecUrl = `https://gardentasuna.bizkaia.eus${tecPath}`;
const gestorUrl = `https://gardentasuna.bizkaia.eus${gestorPath}`;
const annualPath = '/documents/5644995/0/Relacion+procesos+selecci%C3%B3n+2023.pdf/e2a9f323-5dcc-9ea6-784e-02e82e23c0dd?t=1736859626561';

const listingFixture = (offers: string, absence = '') => `<!doctype html><html><head>
<title>Ámbito - Euskalduna - Bizkaia Gardena</title></head><body>
<h1>RECURSOS HUMANOS</h1>
<h2>Oferta de empleo público</h2>
<ul class="accordion">
<li class="panel panel-default">
<h3 class="panel-title"><a href="#sistemas">Sistemas de acceso al empleo público</a></h3>
<div class="panel-collapse"><div class="listasPDF"><ul class="bipo">
<li><a href="${annualPath}"><span class="bipoicon icon-descargar">pdf</span>Procesos de selección 2023</a></li>
</ul></div></div>
</li>
<li class="panel panel-default">
<h3 class="panel-title"><a href="#ofertas">Ofertas de empleo público</a></h3>
<div class="panel-collapse"><div class="panel-body">${absence}
<div class="listasPDF"><ul class="bipo">${offers}</ul></div>
</div></div>
</li>
<li class="panel panel-default">
<h3 class="panel-title"><a href="#plantilla">Estructura de la plantilla y relación de puestos de trabajo</a></h3>
<div class="panel-collapse"><div class="listasPDF"><ul class="bipo">
<li><a href="/documents/21727523/23040003/Langileen+Plantila+%281%29.pdf/f0cb6d2b-66fb-6a90-e49a-83b167a2f246?t=1768024852273"><span class="bipoicon icon-descargar">pdf</span>2026</a></li>
</ul></div></div>
</li>
</ul></body></html>`;

const offer = (path: string, title: string) => `<li><span data-file="${path}"></span><a href="${path}" target="_blank"><span class="bipoicon icon-descargar">pdf</span>${title}</a><strong>(pdf 263 KB)</strong></li>`;
const offersFixture = listingFixture(
  offer(tecPath, 'Técnico-a Especialista en  Espacios Escénicos')
  + offer(gestorPath, 'Gestor/a Técnico/a de Eventos y Espectáculos')
  + offer(tecPath, 'Técnico-a Especialista en Espacios Escénicos')
  + offer('/documents/5644995/5646375/Listado+admitidos.pdf/uuid-result', 'Listado de personas admitidas')
  + '<li><a href="https://example.org/documents/otro.pdf">Oferta externa</a></li>'
  + '<li><a href="/documents/5644995/5646375/otro.doc/uuid-2">Documento no PDF</a></li>',
);

const tecText = `Campo & Ochandiano

BOLSA DE TRABAJO: Técnico-a Especialista en
Espacios Escénicos

En dependencia de la Dirección Técnica, colaborará en el desarrollo de los eventos
y espectáculos.

Se requiere:
    -   Formación mínima de: Ciclo formativo de grado superior de carácter
        técnico, preferiblemente en audiovisual o similar.
    -   Experiencia profesional mínima de 5 años en funciones similares a las
        descritas.
    -   Conocimiento de herramientas ofimáticas como Microsoft Excel y Word,
        para la elaboración de documentos e informes operativos.
    -   Nivel B2 de euskera.

Se valora:
    -   Experiencia previa en entorno de eventos.

La valoración de las candidaturas se realizará conforme al procedimiento de
selección establecido.

Se ofrece convocatoria para la creación de una Bolsa de Trabajo con vigencia de 2
años.

El plazo de recepción de solicitudes finalizará el 2 de marzo de 2026.`;

// Minimal valid PDF with the published deadline and requirement fields used to
// test the end-to-end scraper without fetching a live document in unit tests.
const pdfFixture = Buffer.from(
  'JVBERi0xLjQKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUl0gL0NvdW50IDEgPj4KZW5kb2JqCjMgMCBvYmoKPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCA2MTIgODQyXSAvUmVzb3VyY2VzIDw8IC9Gb250IDw8IC9GMSA1IDAgUiA+PiA+PiAvQ29udGVudHMgNCAwIFIgPj4KZW5kb2JqCjQgMCBvYmoKPDwgL0xlbmd0aCAzNzQgPj4Kc3RyZWFtCkJUCi9GMSAxMiBUZgo1MCA4MDAgVGQKKFNlIHJlcXVpZXJlOikgVGoKMCAtMTYgVGQKKC0gRm9ybWFjaW9uIG1pbmltYSBkZTogQ2ljbG8gZm9ybWF0aXZvIGRlIGdyYWRvIHN1cGVyaW9yIGRlIGNhcmFjdGVyKSBUagowIC0xNiBUZAoodGVjbmljbywgcHJlZmVyaWJsZW1lbnRlIGVuIGF1ZGlvdmlzdWFsIG8gc2ltaWxhci4pIFRqCjAgLTE2IFRkCigtIE5pdmVsIEIyIGRlIGV1c2tlcmEuKSBUagowIC0xNiBUZAooU2UgdmFsb3JhOikgVGoKMCAtMTYgVGQKKC0gRXhwZXJpZW5jaWEgcHJldmlhLikgVGoKMCAtMTYgVGQKKEVsIHBsYXpvIGRlIHJlY2VwY2lvbiBkZSBzb2xpY2l0dWRlcyBmaW5hbGl6YXJhIGVsIDIgZGUgbWFyem8gZGUgMjAyNi4pIFRqCkVUCmVuZHN0cmVhbQplbmRvYmoKNSAwIG9iago8PCAvVHlwZSAvRm9udCAvU3VidHlwZSAvVHlwZTEgL0Jhc2VGb250IC9IZWx2ZXRpY2EgPj4KZW5kb2JqCnhyZWYKMCA2CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDAwOSAwMDAwMCBuIAowMDAwMDAwMDU4IDAwMDAwIG4gCjAwMDAwMDAxMTUgMDAwMDAgbiAKMDAwMDAwMDI0MSAwMDAwMCBuIAowMDAwMDAwNjY2IDAwMDAwIG4gCnRyYWlsZXIKPDwgL1NpemUgNiAvUm9vdCAxIDAgUiA+PgpzdGFydHhyZWYKNzM2CiUlRU9GCg==',
  'base64',
);

test('Palacio Euskalduna parser reads only the public employment offers section', () => {
  const warnings: string[] = [];
  const calls = parsePalacioEuskaldunaListing(offersFixture, now, message => warnings.push(message));
  assert.equal(calls.length, 2);
  assert.deepEqual(calls.map(call => [call.title, call.organization, call.province, call.status]), [
    ['Técnico-a Especialista en Espacios Escénicos', 'Palacio Euskalduna', 'Bizkaia', 'Pendiente de confirmar'],
    ['Gestor/a Técnico/a de Eventos y Espectáculos', 'Palacio Euskalduna', 'Bizkaia', 'Pendiente de confirmar'],
  ]);
  assert.equal(calls[0].sourceId, 'palacio-euskalduna');
  assert.equal(calls[0].sourceUrl, PALACIO_EUSKALDUNA_LIST);
  assert.equal(calls[0].category, 'Servicios');
  assert.equal(calls[0].deadline, null);
  assert.equal(calls[0].places, null);
  assert.deepEqual(calls[0].documents, [{
    title: 'Técnico-a Especialista en Espacios Escénicos',
    url: tecUrl,
    kind: 'bases',
    checkedAt: null,
    sha256: null,
  }]);
  assert.equal(calls[1].documents[0].url, gestorUrl);
  assert.equal(calls[0].id, 'palacio-euskalduna-' + hash('https://gardentasuna.bizkaia.eus/documents/5644995/5646375/Bolsa+de+trabajo-+Tecnico_a+Especialista+.pdf/4cef130a-1fa0-7ea9-1585-60bec2ab9a4b').slice(0, 20));
  assert.equal(calls.some(call => /Procesos de selección 2023|2026/.test(call.title)), false);
  assert.equal(calls.some(call => call.documents.some(document => /Listado/.test(document.title))), false);
  assert.deepEqual(warnings, ['Palacio Euskalduna: documento excluido por ser de fase o resultado: Listado de personas admitidas']);
});

test('Palacio Euskalduna parser requires the official section and explicit absence statement', () => {
  assert.throws(() => parsePalacioEuskaldunaListing('<title>Just a moment</title><script>window["bobcmn"]="x"</script>', now), /no está reconocida/);
  assert.throws(() => parsePalacioEuskaldunaListing('<title>Ámbito - Euskalduna - Bizkaia Gardena</title><body>Sin secciones</body>', now), /No se reconoce el apartado/);
  assert.deepEqual(
    parsePalacioEuskaldunaListing(listingFixture('', '<p>Actualmente no hay ofertas de empleo público.</p>'), now),
    [],
  );
  assert.throws(() => parsePalacioEuskaldunaListing(listingFixture(''), now), /No se reconocen ofertas/);
});

test('Palacio Euskalduna extracts published deadline, requirements and language without merits', () => {
  assert.equal(parseSpanishDeadline(tecText), '2026-03-02');
  assert.equal(parseSpanishDeadline('El plazo de recepción de solicitudes finalizará el 2 de marzo de 2026.'), '2026-03-02');
  assert.equal(parseSpanishDeadline('Sin plazo publicado'), null);
  const requirements = extractPalacioRequirements(tecText);
  assert.equal(requirements.length, 4);
  assert.match(requirements[0], /Ciclo formativo de grado superior/);
  assert.match(requirements[3], /Nivel B2 de euskera/);
  assert.equal(extractPalacioLanguage(requirements.join(' '))?.level, 'B2');
  assert.equal(extractPalacioLanguage('Se valora experiencia previa'), null);

  const [call] = parsePalacioEuskaldunaListing(offersFixture, now);
  applyPalacioDocument(call, tecText, now);
  assert.equal(call.deadline, '2026-03-02');
  assert.equal(call.status, 'Cerrada');
  assert.deepEqual(call.acceptedQualifications, ['fp-superior']);
  assert.deepEqual(call.language, { name: 'euskera', level: 'B2' });
  assert.equal(call.languageStatus, 'known');
  assert.equal(call.requirements.length, 4);
  assert.match(call.description, /Campo & Ochandiano/);
  assert.equal(call.topics.length, 0);

  const [openCall] = parsePalacioEuskaldunaListing(offersFixture, now);
  applyPalacioDocument(openCall, tecText.replace('2 de marzo de 2026', '15 de enero de 2027'), now);
  assert.equal(openCall.deadline, '2027-01-15');
  assert.equal(openCall.status, 'Abierta');

  const [gestorCall] = parsePalacioEuskaldunaListing(offersFixture, now);
  applyPalacioDocument(gestorCall, tecText.replace(/Se valora:[\s\S]*$/, 'Campo & Ochandiano   Se valora:\n    -   Titulaciones universitarias en ámbitos técnicos o de gestión.\n\nEl plazo de recepción de solicitudes finalizará el 2 de marzo de 2026.'), now);
  assert.equal(gestorCall.requirements.length, 4);
  assert.equal(gestorCall.requirements.some(item => /Titulaciones universitarias/.test(item)), false);
});

test('Palacio Euskalduna scraper uses browser headers and verifies each linked PDF by SHA-256', async () => {
  const requested: string[] = [];
  const headersSeen: Array<Record<string, string> | undefined> = [];
  const client = {
    text: async (url: string, headers?: Record<string, string>) => {
      assert.equal(url, PALACIO_EUSKALDUNA_LIST);
      headersSeen.push(headers);
      return offersFixture;
    },
    get: async (url: string, headers?: Record<string, string>) => {
      requested.push(url);
      headersSeen.push(headers);
      return { body: pdfFixture, type: 'application/pdf' };
    },
  } as unknown as OfficialClient;
  const warnings: string[] = [];
  const calls = await scrapePalacioEuskalduna(client, now, message => warnings.push(message));
  assert.equal(headersSeen[0]?.['User-Agent'], PALACIO_EUSKALDUNA_HEADERS['User-Agent']);
  assert.equal(headersSeen[0]?.['Accept-Language'], PALACIO_EUSKALDUNA_HEADERS['Accept-Language']);
  assert.deepEqual(requested, [tecUrl, gestorUrl]);
  assert.ok(headersSeen.slice(1).every(headers => headers?.['User-Agent'] === PALACIO_EUSKALDUNA_HEADERS['User-Agent']));
  assert.equal(calls.length, 2);
  assert.ok(calls.every(call => call.documents[0].sha256 === hash(pdfFixture) && call.documents[0].checkedAt === now));
  assert.ok(calls.every(call => call.deadline === '2026-03-02' && call.status === 'Cerrada'));
  assert.deepEqual(warnings, ['Palacio Euskalduna: documento excluido por ser de fase o resultado: Listado de personas admitidas']);

  const badClient = {
    text: async () => offersFixture,
    get: async () => ({ body: Buffer.from('<html>verification</html>'), type: 'text/html' }),
  } as unknown as OfficialClient;
  const badWarnings: string[] = [];
  const badCalls = await scrapePalacioEuskalduna(badClient, now, message => badWarnings.push(message));
  assert.equal(badCalls.length, 2);
  assert.ok(badCalls.every(call => call.documents[0].sha256 === null && call.documents[0].checkedAt === null));
  assert.ok(badCalls.every(call => call.status === 'Pendiente de confirmar'));
  assert.equal(badWarnings.filter(message => /no contiene un PDF/.test(message)).length, 2);
});

test('Palacio Euskalduna is registered as a recurring source and its inventory review is recorded', () => {
  assert.ok(recurringSourceIds.includes('palacio-euskalduna'));
  assert.equal(sources.find(source => source.id === 'palacio-euskalduna')?.url, PALACIO_EUSKALDUNA_LIST);
  const entries = JSON.parse(readFileSync('docs/inventory/institutions.json', 'utf8')) as Array<{
    id: string;
    status: string;
    sourceIds?: string[];
    employmentFollowup?: {
      status?: string;
      listingUrl?: string;
      historicalCalls?: Array<{ title?: string; deadline?: string | null; documents?: Array<{ sha256?: string }> }>;
      scraper?: string;
      registration?: string;
      tests?: string;
    };
  }>;
  const entry = entries.find(item => item.id === 'institution-palacio-euskalduna');
  assert.equal(entry?.status, 'connected-partial');
  assert.deepEqual(entry?.sourceIds, ['palacio-euskalduna']);
  assert.equal(entry?.employmentFollowup?.status, 'official-listing-connected-partial');
  assert.equal(entry?.employmentFollowup?.listingUrl, PALACIO_EUSKALDUNA_LIST);
  assert.equal(entry?.employmentFollowup?.historicalCalls?.length, 2);
  assert.equal(entry?.employmentFollowup?.historicalCalls?.[0]?.title, 'Técnico-a Especialista en Espacios Escénicos');
  assert.equal(entry?.employmentFollowup?.historicalCalls?.[0]?.deadline, '2026-03-02');
  assert.equal(entry?.employmentFollowup?.historicalCalls?.[0]?.documents?.[0]?.sha256, 'b1c9c04f116fe5a4906f9d579c4c03cb8e5bb5d98314099adc577fa7ff0fe881');
  assert.equal(entry?.employmentFollowup?.scraper, 'scripts/scrapers/palacio-euskalduna.ts');
  assert.equal(entry?.employmentFollowup?.registration, 'scripts/recurring-sources.ts');
  assert.equal(entry?.employmentFollowup?.tests, 'tests/palacio-euskalduna.test.ts');
});
