import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  BASQUE_TRADE_CUTOFF_DAYS,
  BASQUE_TRADE_ORGANIZATION,
  BASQUE_TRADE_SOURCE_ID,
  isBasqueTradeEntity,
  parseBasqueTradeDataset,
  parseBasqueTradeDetail,
  scrapeBasqueTrade,
} from '../scripts/scrapers/basque-trade';
import { EUSKADI_DATA } from '../scripts/scrapers/euskadi';
import { hash, type OfficialClient } from '../scripts/scrapers/http';
import { stableId } from '../scripts/scrapers/shared';
import { recurringSourceIds } from '../scripts/recurring-sources';
import { sources } from '../scripts/sources';

const now = '2026-12-29T12:00:00.000Z';
const detailUrl = 'https://www.ivap.euskadi.eus/webivap00-a2enpleg/es/contenidos/empleo_publico/copia_londres_projectmanager/es_def/index.shtml';
const basesPdf = 'https://www.ivap.euskadi.eus/contenidos/empleo_publico/copia_londres_projectmanager/es_def/adjuntos/RU-E-IRLANDA.pdf';
const temarioHttp = 'http://www.ivap.euskadi.eus/contenidos/empleo_publico/copia_londres_projectmanager/es_def/adjuntos/Temario.pdf';
const externalBases = 'https://www.linkedin.com/jobs/view/4268964695/';

const row = (overrides: Record<string, string> = {}): Record<string, string> => ({
  documentName: 'Project Manager',
  rrhhSponsor: 'Agencia Vasca de Internalización-Basque Trade and Investment, S.A.',
  rrhhStartDate: '20/12/2026',
  rrhhEndDate: '31/12/2026',
  rrhhTerritory: '',
  territory: '',
  physicalUrl: detailUrl,
  rrhhRules: `<p><a href="/contenidos/empleo_publico/copia_londres_projectmanager/es_def/adjuntos/RU-E-IRLANDA.pdf">BASES (PDF, 180 KB)</a></p>`,
  ...overrides,
});

const field = (label: string, value: string) =>
  `<div class="bloqueInfo"><div class="cabecera">${label}</div><div class="info">${value}</div></div>`;

const detail = (issuer = 'AGENCIA VASCA DE INTERNACIONALIZACIÓN - BASQUE TRADE AND INVESTMENT, S.A.', includeOfficialDocuments = true) =>
  '<h1>Empleo público</h1>'
  + field('¿Quién oferta?', issuer)
  + field('Plaza', 'Project Manager')
  + field('Nº Plazas', '1')
  + field('Tipo de contrato', 'Contrato indefinido')
  + field('Titulación', 'Titulación universitaria superior')
  + field('Perfil lingüístico', 'Conocimientos de Euskera equivalentes a titulación B2 y/o título B2.')
  + field('Otros requisitos', '2-3 años de experiencia en internacionalización.')
  + field('Observaciones', 'Localización del puesto: Reino Unido e Irlanda (Londres).')
  + field('Bases', includeOfficialDocuments
    ? `<a href="/contenidos/empleo_publico/copia_londres_projectmanager/es_def/adjuntos/RU-E-IRLANDA.pdf">BASES (PDF, 180 KB)</a><a href="${externalBases}">BASES</a><a href="${temarioHttp}">Temario</a><a href="https://example.com/falsa.pdf">Bases</a>`
    : `<a href="${externalBases}">BASES</a>`)
  + `<a href="${externalBases}">Convocatoria externa</a>`;

test('Basque Trade dataset selection accepts entity variants but leaves declared-territory rows to euskadi', () => {
  assert.equal(isBasqueTradeEntity('Agencia Vasca de Internacionalización-Basque Trade and Investment,S.A.'), true);
  assert.equal(isBasqueTradeEntity('USA BASQUETRADE AND INVESTMENT'), true);
  assert.equal(isBasqueTradeEntity('NAZIOARTEKOTZEKO EUSKAL AGENTZIA  BASQUE TRADE AND INVESTMENT S.A.'), true);
  assert.equal(isBasqueTradeEntity('Nazioartekotzeko Euskal Agentzia'), true);
  assert.equal(isBasqueTradeEntity('Bilbao Ekintza'), false);
  assert.equal(isBasqueTradeEntity('Ayuntamiento de Bilbao'), false);

  const rows = [
    row({ documentName: 'reciente-sin-territorio' }),
    row({ documentName: 'basquetrade-futuro', rrhhSponsor: 'USA BASQUETRADE AND INVESTMENT', rrhhStartDate: '01/01/2027', rrhhEndDate: '31/01/2027' }),
    row({ documentName: 'nazioartekoa', rrhhSponsor: 'Nazioartekotzeko Euskal Agentzia', rrhhStartDate: '01/03/2026', rrhhEndDate: '31/03/2026' }),
    row({ documentName: 'territorio-bizkaia', rrhhTerritory: 'Bizkaia' }),
    row({ documentName: 'territorio-euskadi', territory: 'Euskadi' }),
    row({ documentName: 'antiguo', rrhhStartDate: '01/01/2024', rrhhEndDate: '31/01/2024' }),
    row({ documentName: 'otra-entidad', rrhhSponsor: 'Ayuntamiento de Bilbao' }),
    row({ documentName: 'bilbao-ekintza', rrhhSponsor: 'Bilbao Ekintza' }),
  ];
  assert.equal(BASQUE_TRADE_CUTOFF_DAYS, 365);
  assert.deepEqual(
    parseBasqueTradeDataset(JSON.stringify(rows), now).map(item => item.documentName),
    ['reciente-sin-territorio', 'basquetrade-futuro', 'nazioartekoa'],
  );
});

test('Basque Trade detail confirms the issuer, preserves published fields and keeps only official Euskadi documents', () => {
  const start = '23/07/2025';
  const end = '13/08/2025';
  const parsed = parseBasqueTradeDetail(detail(), row({ rrhhStartDate: start, rrhhEndDate: end }), '2025-08-01T00:00:00.000Z');
  assert.equal(parsed.sourceId, BASQUE_TRADE_SOURCE_ID);
  assert.equal(parsed.id, stableId(BASQUE_TRADE_SOURCE_ID, detailUrl));
  assert.equal(parsed.title, 'Project Manager');
  assert.equal(parsed.organization, BASQUE_TRADE_ORGANIZATION);
  assert.equal(parsed.territory, 'Euskadi');
  assert.equal(parsed.province, null);
  assert.equal(parsed.location, 'Reino Unido e Irlanda (Londres)');
  assert.equal(parsed.places, 1);
  assert.equal(parsed.deadline, '2025-08-13');
  assert.equal(parsed.status, 'Abierta');
  assert.match(parsed.educationText, /Titulación universitaria superior/);
  assert.deepEqual(parsed.acceptedQualifications, []);
  assert.equal(parsed.languageStatus, 'known');
  assert.deepEqual(parsed.language, { name: 'euskera', level: 'B2' });
  assert.match(parsed.requirements.join(' '), /2-3 años de experiencia/);
  assert.deepEqual(parsed.documents.map(document => [document.url, document.kind, document.checkedAt, document.sha256]), [
    [basesPdf, 'bases', null, null],
    ['https://www.ivap.euskadi.eus/contenidos/empleo_publico/copia_londres_projectmanager/es_def/adjuntos/Temario.pdf', 'temario', null, null],
  ]);
  assert.equal(parsed.syllabusUrl, 'https://www.ivap.euskadi.eus/contenidos/empleo_publico/copia_londres_projectmanager/es_def/adjuntos/Temario.pdf');
  assert.equal(parsed.sourceUrl, detailUrl);
  assert.equal(parsed.sourceHash, hash(detail()));
  assert.equal(parsed.documents.some(document => document.url.includes('linkedin') || document.url.includes('example.com')), false);
  assert.equal(parsed.documents.some(document => document.url.startsWith('http:')), false);

  assert.throws(() => parseBasqueTradeDetail(detail('AYUNTAMIENTO DE BILBAO'), row(), now), /no identifica a Basque Trade & Investment/);
  assert.throws(() => parseBasqueTradeDetail(detail(''), row(), now), /no identifica a Basque Trade & Investment/);
});

test('Basque Trade scrape reads the official feed, skips declared/old rows and returns empty only when no recent undeclared call exists', async () => {
  const feed = [
    row({ rrhhRules: '' }),
    row({ documentName: 'declarada', rrhhTerritory: 'Bizkaia' }),
    row({ documentName: 'antigua', rrhhStartDate: '01/01/2024', rrhhEndDate: '31/01/2024' }),
    row({ documentName: 'otra', rrhhSponsor: 'Ayuntamiento de Bilbao' }),
  ];
  const requested: string[] = [];
  const client = {
    text: async (url: string) => {
      requested.push(url);
      if (url === EUSKADI_DATA) return JSON.stringify(feed);
      if (url === detailUrl) return detail(undefined, false);
      throw new Error(`Request inesperada: ${url}`);
    },
    get: async () => { throw new Error('No debe descargar PDF sin base oficial'); },
  } as unknown as OfficialClient;
  const warnings: string[] = [];
  const calls = await scrapeBasqueTrade(client, now, message => warnings.push(message));
  assert.deepEqual(requested, [EUSKADI_DATA, detailUrl]);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].title, 'Project Manager');
  assert.deepEqual(calls[0].documents, []);
  assert.deepEqual(warnings, []);

  const oldFeed = [row({ rrhhStartDate: '01/01/2024', rrhhEndDate: '31/01/2024' })];
  const oldClient = {
    text: async (url: string) => {
      assert.equal(url, EUSKADI_DATA);
      return JSON.stringify(oldFeed);
    },
  } as unknown as OfficialClient;
  assert.deepEqual(await scrapeBasqueTrade(oldClient, now, () => {}), []);

  const noBtiClient = {
    text: async () => JSON.stringify([row({ rrhhSponsor: 'Ayuntamiento de Bilbao' })]),
  } as unknown as OfficialClient;
  await assert.rejects(() => scrapeBasqueTrade(noBtiClient, now, () => {}), /no contiene fichas de Basque Trade & Investment/);

  const invalidDetailClient = {
    text: async (url: string) => url === EUSKADI_DATA ? JSON.stringify([row()]) : detail('AYUNTAMIENTO DE BILBAO'),
  } as unknown as OfficialClient;
  const detailWarnings: string[] = [];
  await assert.rejects(() => scrapeBasqueTrade(invalidDetailClient, now, message => detailWarnings.push(message)), /No se pudo leer ninguna ficha/);
  assert.equal(detailWarnings.some(message => /no identifica a Basque Trade & Investment/.test(message)), true);
});

test('Basque Trade is registered as a recurring source and inventory records the verified follow-up evidence', () => {
  assert.equal(BASQUE_TRADE_SOURCE_ID, 'basque-trade');
  assert.ok(recurringSourceIds.includes('basque-trade'));
  const source = sources.find(item => item.id === 'basque-trade');
  assert.equal(source?.url, EUSKADI_DATA);
  assert.match(source?.coverage ?? '', /365/);
  assert.match(source?.coverage ?? '', /euskadi/);
  assert.match(source?.coverage ?? '', /dominios oficiales euskadi\.eus/);

  const entries = JSON.parse(readFileSync('docs/inventory/institutions.json', 'utf8')) as Array<{
    id: string;
    status: string;
    sourceIds?: string[];
    note?: string;
    employmentReview?: {
      checkedAt?: string;
      status?: string;
      identitySha256?: string;
      officialSourceSha256?: string;
      ownSiteResponseSha256?: string;
      note?: string;
    };
    employmentFollowup?: {
      checkedAt?: string;
      status?: string;
      verifiedCalls?: number;
      officialFeed?: {
        url?: string;
        sha256?: string;
        records?: number;
        basqueTradeRecords?: number;
        declaredTerritoryRecords?: number;
        undeclaredTerritoryRecords?: number;
        undeclaredRecentWithin365Days?: number;
      };
      verifiedOfficialCalls?: {
        title?: string;
        detailUrl?: string;
        detailSha256?: string;
        documentUrl?: string;
        documentSha256?: string;
        documentStatus?: string;
        coveredBy?: string;
      }[];
      officialSite?: {
        sha256?: string;
        pageSitemapUrls?: number;
        employmentListingUrls?: number;
        note?: string;
      };
      transparencyDocuments?: {
        sha256?: string;
        documentsTotal?: number;
        personalCategoryDocuments?: number;
        nameSearchResults?: Record<string, number>;
      };
      ivapSponsorQueries?: { query?: string; result?: string }[];
      scraper?: {
        id?: string;
        file?: string;
        registration?: string;
        runner?: string;
        source?: string;
        tests?: string;
        sourceUrl?: string;
      };
      note?: string;
    };
  }>;
  const entry = entries.find(item => item.id === 'institution-basque-trade-investment');
  assert.equal(entry?.status, 'connected-partial');
  assert.deepEqual(entry?.sourceIds, ['basque-trade', 'euskadi']);
  assert.match(entry?.note ?? '', /68 fitxa/);
  assert.match(entry?.note ?? '', /basque-trade/);
  assert.match(entry?.note ?? '', /Estaldura partziala/);

  const review = entry?.employmentReview;
  assert.equal(review?.checkedAt, '2026-12-29');
  assert.equal(review?.status, 'official-feed-and-ivap-calls-verified-partial-coverage');
  assert.equal(review?.identitySha256, '4ec72cc5429d7265c779621c1cfb1ddab08435efef6a7ca2f1a42fb1c1edf974');
  assert.equal(review?.officialSourceSha256, '04f4818b98fa29403a46c58cf3ec4782de2acf1e260a37786e3ca3dd08563e3c');
  assert.equal(review?.ownSiteResponseSha256, 'f9849188472db6765332f8d0a4db7514efa92c699b51a83043f18f37f2495435');

  const followup = entry?.employmentFollowup;
  assert.equal(followup?.checkedAt, '2026-12-29');
  assert.equal(followup?.status, 'official-feed-connected-verified-calls-partial-coverage');
  assert.equal(followup?.verifiedCalls, 8);
  assert.equal(followup?.officialFeed?.url, EUSKADI_DATA);
  assert.equal(followup?.officialFeed?.sha256, 'cbce762d2d6882679c6024c5475c51207236d7e15273f43696e3c828f9482759');
  assert.equal(followup?.officialFeed?.records, 9377);
  assert.equal(followup?.officialFeed?.basqueTradeRecords, 68);
  assert.equal(followup?.officialFeed?.declaredTerritoryRecords, 23);
  assert.equal(followup?.officialFeed?.undeclaredTerritoryRecords, 45);
  assert.equal(followup?.officialFeed?.undeclaredRecentWithin365Days, 5);

  const calls = followup?.verifiedOfficialCalls ?? [];
  assert.equal(calls.length, 8);
  const uk = calls.find(call => call.documentUrl?.includes('RU-E-IRLANDA.pdf'));
  assert.equal(uk?.detailSha256, '3e59396e67d991fe836ac6a3bb32b010a45707499ce4bfaecb2ce78f28dea433');
  assert.equal(uk?.documentSha256, 'd5403c48a29ac9190eac088b3e2c2d324f6cbb4af91eacd21462d0a500229213');
  assert.equal(uk?.documentStatus, 'official-selection-bases-pdf-verified');
  const canada = calls.find(call => call.documentUrl?.includes('IREKIA-DIRECTOR-A-CANADA.pdf'));
  assert.equal(canada?.documentSha256, '0b86c970592c08f0b4cc7d8f4266b7266d0b917879449a3bcf43aa79e47de30d');
  assert.equal(canada?.documentStatus, 'official-selection-bases-pdf-verified');
  const brazil = calls.find(call => call.title === 'DIRECTOR/A (BRASIL-SAO PAULO)');
  assert.equal(brazil?.detailSha256, '6e64ad2c93384681d22c4ac5133d50d70f8d47d23e0298a2e10b2d6808f2974d');
  assert.equal(brazil?.documentStatus, 'external-application-link-no-separate-official-bases-pdf-verified');
  const gestor = calls.find(call => call.title === 'Gestor/a Jurídico y de Programas');
  assert.equal(gestor?.coveredBy, 'euskadi');

  assert.equal(followup?.officialSite?.sha256, 'f9849188472db6765332f8d0a4db7514efa92c699b51a83043f18f37f2495435');
  assert.equal(followup?.officialSite?.pageSitemapUrls, 238);
  assert.equal(followup?.officialSite?.employmentListingUrls, 0);
  assert.equal(followup?.transparencyDocuments?.documentsTotal, 340);
  assert.equal(followup?.transparencyDocuments?.personalCategoryDocuments, 115);
  assert.equal(followup?.transparencyDocuments?.nameSearchResults?.empleo, 0);
  assert.equal(followup?.transparencyDocuments?.nameSearchResults?.contratacion, 1);
  assert.equal(followup?.ivapSponsorQueries?.length, 4);
  assert.equal(followup?.ivapSponsorQueries?.every(item => item.result === 'generic-service-unavailable-page'), true);

  assert.equal(followup?.scraper?.id, 'basque-trade');
  assert.equal(followup?.scraper?.file, 'scripts/scrapers/basque-trade.ts');
  assert.equal(followup?.scraper?.registration, 'scripts/recurring-sources.ts');
  assert.equal(followup?.scraper?.runner, 'scripts/scrape.ts');
  assert.equal(followup?.scraper?.source, 'scripts/sources.ts');
  assert.equal(followup?.scraper?.tests, 'tests/basque-trade.test.ts');
  assert.equal(followup?.scraper?.sourceUrl, EUSKADI_DATA);
  assert.match(followup?.note ?? '', /connected-partial/);
});
