import { load } from 'cheerio';
import { z } from 'zod';
import { callSchema, normalize, type Call } from '../../src/lib/catalogue';
import { OfficialClient, hash } from './http';
import { EUSKADI_DATA, parseEuskadiDetail, readEuskadiFields } from './euskadi';
import { canonical, clean, parseDate, pdfText, stableId } from './shared';

export const BASQUE_TRADE_SOURCE_ID = 'basque-trade';
export const BASQUE_TRADE_ORGANIZATION = 'Agencia Vasca de Internacionalización – Basque Trade & Investment, S.A. (AVI-BTI)';
export const BASQUE_TRADE_CUTOFF_DAYS = 365;

const OFFICIAL_DOCUMENT_TITLE = /^(?:\.?\s*)?(?:bases(?:\s|\(|$)|convocatoria(?:\s|\(|$)|oinarriak(?:\s|\(|$)|deialdia(?:\s*\/\s*convocatoria)?(?:\s|\(|$)|temario(?:\s|\(|$)|programa(?:\s|\(|$))/i;

export function isBasqueTradeEntity(value: string): boolean {
  const text = normalize(value).replace(/[^a-z0-9]+/g, ' ').trim();
  return /\bbasque\s*trade\b/.test(text)
    || /\bnazioartekotzeko euskal agentzia\b/.test(text)
    || /\bagencia vasca de (?:internacionalizacion|internalizacion)\b/.test(text);
}

function hasDeclaredTargetTerritory(row: Record<string, string>): boolean {
  const text = normalize(`${row.rrhhTerritory ?? ''} ${row.territory ?? ''}`)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  return /\b(?:euskadi|pais vasco|bizkaia|gipuzkoa|araba|alava|navarra|nafarroa)\b/.test(text);
}

function withinCutoff(row: Record<string, string>, now: string, cutoffDays: number): boolean {
  const start = parseDate(row.rrhhStartDate ?? '');
  const end = parseDate(row.rrhhEndDate ?? '');
  const cutoff = new Date(Date.parse(now) - cutoffDays * 86400000).toISOString().slice(0, 10);
  return (start !== null && start >= cutoff) || (end !== null && end >= cutoff);
}

export function parseBasqueTradeDataset(text: string, now: string, cutoffDays = BASQUE_TRADE_CUTOFF_DAYS): Record<string, string>[] {
  return z.array(z.record(z.string(), z.string())).parse(JSON.parse(text)).filter(row =>
    isBasqueTradeEntity(row.rrhhSponsor ?? '')
    && !hasDeclaredTargetTerritory(row)
    && withinCutoff(row, now, cutoffDays),
  );
}

function officialDocumentUrl(raw: string, base: string): string | null {
  try {
    const url = new URL(raw, base);
    url.hash = '';
    const host = url.hostname.toLowerCase();
    if (!(host === 'euskadi.eus' || host.endsWith('.euskadi.eus'))) return null;
    if (url.protocol === 'http:') url.protocol = 'https:';
    if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443')) return null;
    if (url.pathname === '/' || url.pathname === '') return null;
    return url.href;
  } catch {
    return null;
  }
}

function extractDocuments(row: Record<string, string>, html: string, sourceUrl: string): Call['documents'] {
  const documents = new Map<string, Call['documents'][number]>();
  const collect = (markup: string) => {
    const $ = load(markup);
    $('a[href]').each((_, anchor) => {
      const link = $(anchor);
      const title = clean(link.text()) || clean(link.attr('title') ?? '');
      if (!OFFICIAL_DOCUMENT_TITLE.test(title)) return;
      const url = officialDocumentUrl(link.attr('href') ?? '', sourceUrl);
      if (!url || url === sourceUrl || documents.has(url)) return;
      const kind = /^(?:\.?\s*)?(?:temario|programa|gai)\b/i.test(title) ? 'temario' as const : 'bases' as const;
      documents.set(url, { title, url, kind, checkedAt: null, sha256: null });
    });
  };
  collect(html);
  collect(row.rrhhRules ?? '');
  return [...documents.values()];
}

function publishedLocation(fields: Record<string, string>, title: string): string {
  const observation = clean(fields.observaciones ?? '').match(/Localizaci[oó]n del puesto:\s*(.+)$/i);
  if (observation?.[1]) return clean(observation[1]).replace(/[.;\s]+$/, '');
  const suffix = title.match(/\(([^()]{2,80})\)\s*$/)?.[1];
  return suffix ? clean(suffix) : 'Euskadi';
}

export function parseBasqueTradeDetail(html: string, row: Record<string, string>, now: string): Call {
  const $ = load(html);
  const fields = readEuskadiFields($);
  const issuer = fields['¿quien oferta?'] || fields.convoca || '';
  if (!isBasqueTradeEntity(issuer)) throw new Error('La ficha del IVAP no identifica a Basque Trade & Investment');

  const call = parseEuskadiDetail(html, { ...row, rrhhTerritory: 'Euskadi', territory: '', territorycode: '' }, now);
  call.sourceId = BASQUE_TRADE_SOURCE_ID;
  call.id = stableId(BASQUE_TRADE_SOURCE_ID, call.sourceUrl);
  call.organization = BASQUE_TRADE_ORGANIZATION;
  call.territory = 'Euskadi';
  call.province = null;
  call.location = publishedLocation(fields, call.title);
  call.documents = extractDocuments(row, html, call.sourceUrl);
  call.syllabusUrl = call.documents.find(document => document.kind === 'temario')?.url ?? null;
  call.description = 'Proceso publicado en el catálogo oficial de empleo público de Euskadi (IVAP) y atribuido a la Agencia Vasca de Internacionalización – Basque Trade & Investment, S.A. (AVI-BTI). Consulta las bases oficiales para requisitos, turnos y programa; los enlaces externos de inscripción o reclutamiento no se adjuntan como bases si no están alojados en un dominio público oficial de Euskadi.';
  call.sourceHash = hash(html);
  return callSchema.parse(call);
}

export async function scrapeBasqueTrade(client: OfficialClient, now: string, warn: (message: string) => void): Promise<Call[]> {
  const raw = z.array(z.record(z.string(), z.string())).parse(JSON.parse(await client.text(EUSKADI_DATA)));
  const attributed = raw.filter(row => isBasqueTradeEntity(row.rrhhSponsor ?? ''));
  if (!attributed.length) throw new Error('El catálogo oficial de empleo público de Euskadi no contiene fichas de Basque Trade & Investment');
  const rows = attributed.filter(row => !hasDeclaredTargetTerritory(row) && withinCutoff(row, now, BASQUE_TRADE_CUTOFF_DAYS));
  if (!rows.length) return [];
  const calls: Call[] = [];
  for (const row of rows) {
    try {
      const sourceUrl = canonical(row.physicalUrl ?? '');
      if (!sourceUrl) throw new Error('Ficha sin URL HTTPS');
      const url = new URL(sourceUrl);
      if (!(url.hostname === 'euskadi.eus' || url.hostname.endsWith('.euskadi.eus')) || !url.pathname.includes('/contenidos/empleo_publico/')) {
        throw new Error('La ficha no pertenece al catálogo oficial de empleo público de Euskadi');
      }
      const call = parseBasqueTradeDetail(await client.text(sourceUrl), row, now);
      for (const document of call.documents) {
        if (!/\.pdf$/i.test(new URL(document.url).pathname)) continue;
        try {
          const pdf = await pdfText(client, document.url);
          document.checkedAt = now;
          document.sha256 = pdf.sha256;
        } catch (error) {
          warn(`${document.url}: ${error instanceof Error ? error.message : 'Bases PDF no disponibles'}`);
        }
      }
      calls.push(callSchema.parse(call));
    } catch (error) {
      warn(`${row.physicalUrl ?? 'Ficha sin URL'}: ${error instanceof Error ? error.message : 'Ficha de Basque Trade & Investment no accesible'}`);
    }
  }
  if (!calls.length) throw new Error('No se pudo leer ninguna ficha de Basque Trade & Investment');
  return calls;
}
