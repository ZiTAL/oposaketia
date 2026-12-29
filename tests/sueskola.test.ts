import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  SUESKOLA_LIST,
  applySueskolaDocument,
  extractSueskolaDocumentDeadline,
  isSueskolaCall,
  parseSueskolaCall,
  parseSueskolaDeadline,
  parseSueskolaList,
  scrapeSueskola,
} from '../scripts/scrapers/sueskola';
import type { OfficialClient } from '../scripts/scrapers/http';
import { hash } from '../scripts/scrapers/http';
import { recurringSourceIds } from '../scripts/recurring-sources';
import { sources } from '../scripts/sources';

const now = '2026-12-29T12:00:00.000Z';
const callPdfPath = '/documents/51775872/78479545/SUESKOLA%20Mantentze%20lanen%20laguntzaile%20baten%20kontratazioa_20241016.pdf/f72a2dfc-c596-dd87-2d62-3b06dff6d909';
const callPdfUrl = `https://www.sueskola.eus${callPdfPath}`;
const futurePdfPath = '/documents/51775872/99999999/Etorkizuneko%20deialdia.pdf/uuid-future';
const futurePdfUrl = `https://www.sueskola.eus${futurePdfPath}`;

const card = (
  id: string,
  title: string,
  description: string,
  href: string,
  label = 'Deskargatu',
) => `<div class="se-news__card"><p id="${id}" class="se-news__title text-uppercase">${title}</p><p class="se-news__text"></p>${description ? `<p>${description}</p>` : ''}<p><a class="se-lineBtn" href="${href}" target="_blank">${label}</a></p></div>`;

const listingFixture = () => `<!doctype html><html><body>
<div class="portlet-boundary portlet-boundary_com_liferay_asset_publisher_web_portlet_AssetPublisherPortlet_ portlet-asset-publisher">
<div class="portlet-body"><div class="container"><div class="row se-news">
${card('lana-1', 'SUESKOLA Fundazioan mantentze-lanetako laguntzailearen prozesuan hautagaitzak onartzea eta behin betikoz baztertzea', '', '/documents/51775872/79662294/final.pdf/uuid-final')}
${card('lana-2', 'SUESKOLA Fundazioan mantentze-lanetako laguntzailearen prozesuan hautagaitzak onartzea eta behin-behinekoz baztertzea', '', '/documents/51775872/79286292/provisional.pdf/uuid-prov')}
${card('lana-78479554', 'Ordiziako (Gipuzkoa) lantokian mantentze-lanetako laguntzaile lanpostua betetzeko langile lan-kontratadun finkoa kontratatzeko hautaketa-prozesuaren deialdia', 'Hautagaitzak aurkezteko epea: 2024/10/21etik 2024/10/31ra bitartean. Informazio gehiagorako, lan eskaintza honi atxikitako agiria deskargatu.', callPdfPath)}
${card('lana-1917473', 'ORDIZIAKO (GIPUZKOA) LANTOKIAN ADMINISTRARI LANPOSTUA ALDI BATERAKO BETETZEKO HAUTAKETA PROZESUAREN DEIALDIA', 'ORDIZIAKO (GIPUZKOA) LANTOKIAN FORMATZAILE LANPOSTUA ALDI BATERAKO BETETZEKO HAUTAKETA PROZESUAREN DEIALDIA. Parte hartzeko eskaerak aurkezteko epea: 2023/07/05era arte.', 'https://careers.talentclue.com/es/node/98564865/12623479', 'Informazio gehiago')}
${card('lana-1917488', 'ORDIZIAKO (GIPUZKOA) LANTOKIAN ADMINISTRARI LANPOSTUA ALDI BATERAKO BETETZEKO HAUTAKETA PROZESUAREN DEIALDIA', 'Parte hartzeko eskaerak aurkezteko epea: 2023/07/05era arte.', 'https://careers.talentclue.com/es/node/98564865/12623479', 'Informazio gehiago')}
${card('lana-1254747', 'ISPASTERGO (BIZKAIA) LANTOKIAN MANTENTZE-LANETAKO TEKNIKARI LANPOSTUA ALDI BATERAKO BETETZEKO HAUTAKETA PROZESUAREN DEIALDIA', 'Parte hartzeko eskaerak aurkezteko epea: 2021/09/30era arte.', 'https://bit.ly/3huFx58', 'Informazio gehiago')}
${card('lana-future', 'Gizarte-langilea Ordizian (Gipuzkoa) lanpostua betetzeko hautaketa-prozesuaren deialdia', 'Eskaerak aurkezteko epea: 2027/01/15era arte.', futurePdfPath)}
</div></div></div></div></body></html>`;

const pdfFixture = Buffer.from(
  'JVBERi0xLjQKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUl0gL0NvdW50IDEgPj4KZW5kb2JqCjMgMCBvYmoKPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCA2MTIgODQyXSAvUmVzb3VyY2VzIDw8IC9Gb250IDw8IC9GMSA1IDAgUiA+PiA+PiAvQ29udGVudHMgNCAwIFIgPj4KZW5kb2JqCjQgMCBvYmoKPDwgL0xlbmd0aCAzNzQgPj4Kc3RyZWFtCkJUCi9GMSAxMiBUZgo1MCA4MDAgVGQKKFNlIHJlcXVpZXJlOikgVGoKMCAtMTYgVGQKKC0gRm9ybWFjaW9uIG1pbmltYSBkZTogQ2ljbG8gZm9ybWF0aXZvIGRlIGdyYWRvIHN1cGVyaW9yIGRlIGNhcmFjdGVyKSBUagowIC0xNiBUZAoodGVjbmljbywgcHJlZmVyaWJsZW1lbnRlIGVuIGF1ZGlvdmlzdWFsIG8gc2ltaWxhci4pIFRqCjAgLTE2IFRkCigtIE5pdmVsIEIyIGRlIGV1c2tlcmEuKSBUagowIC0xNiBUZAooU2UgdmFsb3JhOikgVGoKMCAtMTYgVGQKKC0gRXhwZXJpZW5jaWEgcHJldmlhLikgVGoKMCAtMTYgVGQKKEVsIHBsYXpvIGRlIHJlY2VwY2lvbiBkZSBzb2xpY2l0dWRlcyBmaW5hbGl6YXJhIGVsIDIgZGUgbWFyem8gZGUgMjAyNi4pIFRqCkVUCmVuZHN0cmVhbQplbmRvYmoKNSAwIG9iago8PCAvVHlwZSAvRm9udCAvU3VidHlwZSAvVHlwZTEgL0Jhc2VGb250IC9IZWx2ZXRpY2EgPj4KZW5kb2JqCnhyZWYKMCA2CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDAwOSAwMDAwMCBuIAowMDAwMDAwMDU4IDAwMDAwIG4gCjAwMDAwMDAxMTUgMDAwMDAgbiAKMDAwMDAwMDI0MSAwMDAwMCBuIAowMDAwMDAwNjY2IDAwMDAwIG4gCnRyYWlsZXIKPDwgL1NpemUgNiAvUm9vdCAxIDAgUiA+PgpzdGFydHhyZWYKNzM2CiUlRU9GCg==',
  'base64',
);

test('Sueskola official listing is registered as a recurring source', () => {
  assert.ok(recurringSourceIds.includes('sueskola'));
  const source = sources.find(item => item.id === 'sueskola');
  assert.equal(source?.url, SUESKOLA_LIST);
  assert.match(source?.coverage ?? '', /asset_publisher/);
});

test('Sueskola listing keeps calls, excludes result lists, deduplicates repeated entries and discovers future calls', () => {
  const listings = parseSueskolaList(listingFixture());
  assert.deepEqual(listings.map(item => item.title), [
    'Ordiziako (Gipuzkoa) lantokian mantentze-lanetako laguntzaile lanpostua betetzeko langile lan-kontratadun finkoa kontratatzeko hautaketa-prozesuaren deialdia',
    'ORDIZIAKO (GIPUZKOA) LANTOKIAN ADMINISTRARI LANPOSTUA ALDI BATERAKO BETETZEKO HAUTAKETA PROZESUAREN DEIALDIA',
    'ISPASTERGO (BIZKAIA) LANTOKIAN MANTENTZE-LANETAKO TEKNIKARI LANPOSTUA ALDI BATERAKO BETETZEKO HAUTAKETA PROZESUAREN DEIALDIA',
    'Gizarte-langilea Ordizian (Gipuzkoa) lanpostua betetzeko hautaketa-prozesuaren deialdia',
  ]);
  assert.match(listings[1].description, /FORMATZAILE/);
  assert.deepEqual(listings[0].documents.map(document => document.url), [callPdfUrl]);
  assert.equal(listings[1].documents.length, 0);
  assert.deepEqual(listings[1].externalUrls, ['https://careers.talentclue.com/es/node/98564865/12623479']);
  assert.equal(listings[3].documents[0].url, futurePdfUrl);
  assert.equal(isSueskolaCall('Behin betiko zerrenda', 'Prozesu honetako emaitzak'), false);
  assert.throws(() => parseSueskolaList('<html><body>Just a moment</body></html>'), /no se reconoce/);
});

test('Sueskola deadlines accept explicit complete dates and never invent relative deadlines', () => {
  assert.equal(parseSueskolaDeadline('Hautagaitzak aurkezteko epea: 2024/10/21etik 2024/10/31ra bitartean.'), '2024-10-31');
  assert.equal(parseSueskolaDeadline('Parte hartzeko eskaerak aurkezteko epea: 2023/07/05era arte.'), '2023-07-05');
  assert.equal(parseSueskolaDeadline('2024ko urriaren 21etik 2024ko urriaren 31ra'), '2024-10-31');
  assert.equal(parseSueskolaDeadline('Plazo de presentación: del 5 al 16 de junio de 2027'), '2027-06-16');
  assert.equal(parseSueskolaDeadline('Candidaturas hasta el 15 de enero de 2028'), '2028-01-15');
  assert.equal(parseSueskolaDeadline('10 egun balioduneko epea'), null);
  assert.equal(extractSueskolaDocumentDeadline('Eskaerak aurkezteko epea 2024ko urriaren 21ean hasi eta 2024ko urriaren 31an amaituko da.'), '2024-10-31');
});

test('Sueskola maps verified calls and their official documents, and keeps closed status explicit', () => {
  const listings = parseSueskolaList(listingFixture());
  const historical = parseSueskolaCall(listings[0], now);
  assert.equal(historical.sourceId, 'sueskola');
  assert.equal(historical.organization, 'Sueskola Gipuzkoa Fundazioa');
  assert.equal(historical.location, 'Ordizia');
  assert.equal(historical.province, 'Gipuzkoa');
  assert.equal(historical.deadline, '2024-10-31');
  assert.equal(historical.status, 'Cerrada');
  assert.equal(historical.sourceUrl, SUESKOLA_LIST);
  assert.deepEqual(historical.documents, [{
    title: 'SUESKOLA Mantentze lanen laguntzaile baten kontratazioa_20241016.pdf',
    url: callPdfUrl,
    kind: 'bases',
    checkedAt: null,
    sha256: null,
  }]);

  const ispaster = parseSueskolaCall(listings[2], now);
  assert.equal(ispaster.location, 'Ispaster');
  assert.equal(ispaster.province, 'Bizkaia');
  assert.equal(ispaster.deadline, '2021-09-30');
  assert.equal(ispaster.status, 'Cerrada');

  const future = parseSueskolaCall(listings[3], now);
  assert.equal(future.deadline, '2027-01-15');
  assert.equal(future.status, 'Abierta');
  assert.equal(future.documents[0].url, futurePdfUrl);

  const withoutDeadline = parseSueskolaCall({ ...listings[3], identity: 'future-no-date', description: 'Deialdia publikoa. Epea ez dago zehaztuta.' }, now);
  assert.equal(withoutDeadline.deadline, null);
  assert.equal(withoutDeadline.status, 'Pendiente de confirmar');
  const fromDocument = applySueskolaDocument(withoutDeadline, 'Eskaerak aurkezteko epea 2027ko urtarrilaren 15ean amaituko da.');
  assert.equal(fromDocument.deadline, '2027-01-15');
  assert.equal(fromDocument.status, 'Abierta');
});

test('Sueskola scraper verifies official PDFs by SHA-256 without fetching external portals', async () => {
  const requested: string[] = [];
  const client = {
    text: async (url: string) => {
      requested.push(url);
      assert.equal(url, SUESKOLA_LIST);
      return listingFixture();
    },
    get: async (url: string) => {
      requested.push(url);
      return { body: pdfFixture, type: 'application/pdf' };
    },
  } as unknown as OfficialClient;
  const warnings: string[] = [];
  const calls = await scrapeSueskola(client, now, message => warnings.push(message));
  assert.deepEqual(requested, [SUESKOLA_LIST, callPdfUrl, futurePdfUrl]);
  assert.equal(calls.length, 4);
  assert.equal(calls[0].documents[0].sha256, hash(pdfFixture));
  assert.equal(calls[0].documents[0].checkedAt, now);
  assert.match(calls[0].description, /verificado por SHA-256/);
  assert.equal(calls[3].documents[0].sha256, hash(pdfFixture));
  assert.deepEqual(warnings, []);

  const failing = {
    text: async () => listingFixture(),
    get: async () => { throw new Error('PDF no disponible'); },
  } as unknown as OfficialClient;
  const failingWarnings: string[] = [];
  const partial = await scrapeSueskola(failing, now, message => failingWarnings.push(message));
  assert.equal(partial.length, 4);
  assert.equal(partial[0].documents[0].sha256, null);
  assert.equal(partial[0].documents[0].checkedAt, null);
  assert.equal(partial[3].documents[0].sha256, null);
  assert.equal(failingWarnings.length, 2);
  assert.ok(failingWarnings.every(message => /PDF no disponible/.test(message)));
});

test('Sueskola inventory records the connected listing, verified PDF and scope limits', () => {
  const entries = JSON.parse(readFileSync('docs/inventory/institutions.json', 'utf8')) as Array<{
    id: string;
    status: string;
    sourceIds?: string[];
    employmentFollowup?: {
      status?: string;
      listingUrl?: string;
      listingSnapshotSha256?: string;
      robotsSha256?: string;
      historicalCalls?: Array<{
        year?: number;
        title?: string;
        deadline?: string | null;
        documents?: Array<{ sha256?: string }>;
      }>;
      scraper?: string;
      registration?: string;
      tests?: string;
    };
  }>;
  const entry = entries.find(item => item.id === 'institution-sueskola-gipuzkoa');
  assert.equal(entry?.status, 'connected-partial');
  assert.deepEqual(entry?.sourceIds, ['sueskola']);
  assert.equal(entry?.employmentFollowup?.status, 'official-listing-connected-partial');
  assert.equal(entry?.employmentFollowup?.listingUrl, SUESKOLA_LIST);
  assert.equal(entry?.employmentFollowup?.listingSnapshotSha256, 'e07bcb4901c83695cb015ff0fabdb8b2460f385b9ec49f720eb5357c78b0e6a7');
  assert.equal(entry?.employmentFollowup?.robotsSha256, '7cab93cb1480bfe1c42256c4730c870e2db115bdca7ba5931b73e120a45d07e0');
  assert.equal(entry?.employmentFollowup?.historicalCalls?.[0]?.year, 2024);
  assert.equal(entry?.employmentFollowup?.historicalCalls?.[0]?.deadline, '2024-10-31');
  assert.equal(entry?.employmentFollowup?.historicalCalls?.[0]?.documents?.[0]?.sha256, '72f6dfb10decbbbdb90b6bf4bf809911c3e5632ff9aea379b79c1f6e136d6973');
  assert.equal(entry?.employmentFollowup?.scraper, 'scripts/scrapers/sueskola.ts');
  assert.equal(entry?.employmentFollowup?.registration, 'scripts/recurring-sources.ts');
  assert.equal(entry?.employmentFollowup?.tests, 'tests/sueskola.test.ts');
});
