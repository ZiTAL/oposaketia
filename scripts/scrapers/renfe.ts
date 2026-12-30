import {load} from 'cheerio';
import municipalities from '../../docs/inventory/municipalities.json';
import {callSchema, normalize, type Call} from '../../src/lib/catalogue';
import type {Province} from '../../src/lib/geography';
import {OfficialClient, hash} from './http';
import {baseCall, categoryFor, clean, educationIds, parseDate, stableId} from './shared';

export const RENFE_LISTING = 'https://empleo.renfe.com/search/';
const origin = 'https://empleo.renfe.com';
const words = (value: string) => normalize(value).replace(/[^a-z0-9]+/g, ' ').trim();

export type RenfeListing = {
  url: string;
  title: string;
  location: string;
  company: string;
  reference: string;
};

export type RenfeListingPage = {
  total: number;
  pageSize: number;
  offers: RenfeListing[];
};

const euskadiPlaces = new Map<string, Province>();
for (const item of municipalities) {
  if (item.territory !== 'Euskadi' || !item.province || !['Araba / Álava', 'Bizkaia', 'Gipuzkoa'].includes(item.province)) continue;
  const names = [item.name, ...(item.aliases ?? [])].flatMap(name => name.split('/'));
  for (const name of names) {
    const key = words(name);
    if (key.length >= 2) euskadiPlaces.set(key, item.province as Province);
  }
}
for (const [key, province] of [
  ['araba', 'Araba / Álava'], ['alava', 'Araba / Álava'], ['vitoria', 'Araba / Álava'], ['gasteiz', 'Araba / Álava'],
  ['bizkaia', 'Bizkaia'], ['vizcaya', 'Bizkaia'], ['bilbo', 'Bizkaia'],
  ['gipuzkoa', 'Gipuzkoa'], ['guipuzcoa', 'Gipuzkoa'], ['donostia', 'Gipuzkoa'],
  ['euskadi', null], ['pais vasco', null], ['euskal herria', null],
] as const) {
  if (province) euskadiPlaces.set(key, province);
}
const euskadiPlaceEntries = [...euskadiPlaces].sort((a, b) => b[0].length - a[0].length);
const genericLocationWords = new Set([
  'es', 'espana', 'spain', 'estado', 'provincia', 'provincias', 'comunidad', 'autonoma',
  'de', 'del', 'la', 'el', 'las', 'los', 'en', 'y', 'e',
]);

function stripCountry(value: string): string {
  return clean(value).replace(/\s*,?\s*(?:ES|España|Spain)\.?$/i, '').replace(/\.+$/, '').trim();
}

function componentProvinces(value: string): Set<Province> | null {
  let remaining = ` ${words(value)} `;
  if (!remaining.trim()) return null;
  const found = new Set<Province>();
  for (const [place, province] of euskadiPlaceEntries) {
    const token = ` ${place} `;
    if (!remaining.includes(token)) continue;
    found.add(province);
    remaining = remaining.split(token).join(' ');
  }
  const leftover = remaining.trim().split(/\s+/).filter(token => token && !genericLocationWords.has(token));
  return found.size && !leftover.length ? found : null;
}

// Accept only locations whose every named place resolves to Euskadi. A single
// province is recorded when unambiguous; multiple Basque provinces keep a null
// province instead of assigning one of them.
export function renfeLocation(value: string): {province: Province | null; location: string} | null {
  const location = stripCountry(value);
  if (!location) return null;
  const components = location.split(/\s*[,;/]\s*|\s+(?:y|e)\s+|\s+[-–—]\s+/i).map(clean).filter(Boolean);
  if (!components.length) return null;
  const provinces = new Set<Province>();
  for (const component of components) {
    const resolved = componentProvinces(component);
    if (!resolved) return null;
    for (const province of resolved) provinces.add(province);
  }
  return {province: provinces.size === 1 ? [...provinces][0] : null, location};
}

// Fetch a detail page for Basque locations and for generic labels that may
// hide a Basque destination. Clearly non-Basque provinces are skipped.
export function renfeNeedsDetail(location: string): boolean {
  if (renfeLocation(location)) return true;
  const value = words(stripCountry(location));
  if (!value) return true;
  return /\b(?:varias provincias|varias localidades|espana|spain|nacional)\b/.test(value);
}

export function renfeListingUrl(startrow: number): string {
  if (!Number.isInteger(startrow) || startrow < 0 || startrow > 100000) throw new Error('Invalid Renfe listing offset');
  return startrow === 0 ? RENFE_LISTING : `${RENFE_LISTING}?startrow=${startrow}`;
}

function offerUrl(value: string): string {
  const url = new URL(value, RENFE_LISTING);
  if (url.origin !== origin || url.protocol !== 'https:' || url.username || url.password || url.port || url.search || url.hash
    || !/^\/job\/[^/]+\/\d+\/$/.test(url.pathname)) throw new Error('Unexpected Renfe offer URL');
  return url.href;
}

export function parseRenfeListingPage(html: string): RenfeListingPage {
  const $ = load(html);
  const title = clean($('title').text());
  if (!/GRUPO RENFE/i.test(title)) throw new Error('Renfe listing structure not recognized');
  const noResults = clean($('#noresults').text());
  if ($('#noresults').length && !$('#job-tile-list').length && /no hay ninguna vacante acorde a esta categor[ií]a/i.test(noResults)) {
    return {total: 0, pageSize: 27, offers: []};
  }
  const label = clean($('#tile-search-results-label').text());
  const count = label.match(/^Mostrando\s+(\d+)\s+a\s+(\d+)\s+de\s+(\d+)\s+puestos$/i);
  if (!count) throw new Error('Renfe listing result count missing');
  const from = Number(count[1]), to = Number(count[2]), total = Number(count[3]);
  if (![from, to, total].every(Number.isInteger) || total < 0 || total > 10000) throw new Error('Unexpected Renfe listing count');
  const list = $('#job-tile-list').first();
  if (!list.length) throw new Error('Renfe listing tiles missing');
  const pageSize = Number(list.attr('data-per-page'));
  const returned = Number(list.attr('data-record-returned'));
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw new Error('Unexpected Renfe listing page size');
  if (!Number.isInteger(returned) || returned < 0 || returned > pageSize) throw new Error('Unexpected Renfe listing returned count');

  const seen = new Set<string>();
  const offers = list.find('li.job-tile').map((_, node) => {
    const tile = $(node);
    const link = tile.find('a.jobTitle-link').first();
    const raw = tile.attr('data-url') || link.attr('href');
    const offerTitle = clean(link.text());
    const location = clean(tile.find('[id$="-desktop-section-location-value"]').first().text());
    const company = clean(tile.find('[id$="-desktop-section-businessunit-value"]').first().text());
    const reference = clean(tile.find('[id$="-desktop-section-adcode-value"]').first().text());
    if (!raw || !offerTitle || !location) throw new Error('Renfe offer card is incomplete');
    const url = offerUrl(raw);
    if (seen.has(url)) throw new Error('Renfe listing repeats an offer');
    seen.add(url);
    return {url, title: offerTitle, location, company, reference};
  }).get();

  if (offers.length !== returned) throw new Error('Renfe listing ticket count does not match returned records');
  if (total === 0 && offers.length) throw new Error('Renfe listing declares no results but lists offers');
  if (total > 0 && (!offers.length || from < 1 || to < from || to > total || returned !== to - from + 1)) {
    throw new Error('Renfe listing result range does not match returned records');
  }
  return {total, pageSize, offers};
}

function parseRenfeDeadline(text: string): {deadline: string | null; start: string | null} {
  const value = clean(text);
  const end = value.match(/(?:finalizar[áa]|finaliza|cierre)\s+(?:el\s+)?(?:d[íi]a\s+)?(\d{1,2}\/\d{1,2}\/\d{4})/i)
    ?? value.match(/(?:del|desde\s+el)\s+\d{1,2}\/\d{1,2}\/\d{4}\s+(?:al|hasta\s+el)\s+(\d{1,2}\/\d{1,2}\/\d{4})/i);
  const start = value.match(/comenzar[áa]\s+el\s+d[íi]a\s+(\d{1,2}\/\d{1,2}\/\d{4})/i);
  return {deadline: end ? parseDate(end[1]) : null, start: start ? parseDate(start[1]) : null};
}

function requirementSection(lines: string[]): string[] {
  const start = lines.findIndex(line => /^Requisitos del puesto$/i.test(line));
  if (start < 0) return [];
  const boundary = /^(?:Requisitos valorables|Condiciones del puesto|Admisi[oó]n de solicitudes|Comisi[oó]n de Selecci[oó]n|Relacionados|Recuerde|Funciones del puesto|Participantes)$/i;
  const result: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (boundary.test(line)) break;
    if (!result.includes(line)) result.push(line);
  }
  return result;
}

export function parseRenfeDetail(html: string, listing: RenfeListing, now: string): Call | null {
  const $ = load(html);
  const description = $('.jobdescription').first();
  if (!description.length) throw new Error('Renfe offer detail structure not recognized');
  const clone = description.clone();
  clone.find('br').replaceWith('\n');
  clone.find('p, li, div, h1, h2, h3, h4, h5, h6').each((_, node) => { $(node).append('\n'); });
  const lines = clone.text().split(/\r?\n/).map(clean).filter(Boolean);
  if (!lines.length) throw new Error('Renfe offer detail text missing');
  const title = clean($('meta[property="og:title"]').attr('content') || lines[0] || '');
  if (!title || normalize(title) !== normalize(listing.title)) throw new Error('Renfe offer title mismatch');

  const fullText = clean(lines.join(' '));
  const company = fullText.match(/Sociedad:\s*(.+?)\s+Ubicaci[oó]n:/i)?.[1];
  const locationText = fullText.match(/Ubicaci[oó]n:\s*(.+?)\s+N[uú]mero de puestos:/i)?.[1];
  const placesText = fullText.match(/N[uú]mero de puestos:\s*(\d+)/i)?.[1];
  if (!company || !locationText || !placesText) throw new Error('Renfe offer company, location or places missing');
  const resolved = renfeLocation(locationText);
  if (!resolved) return null;

  const {deadline, start} = parseRenfeDeadline(fullText);
  const today = now.slice(0, 10);
  const status = deadline ? deadline < today ? 'Cerrada' : start && start > today ? 'Próximamente' : 'Abierta' : 'Pendiente de confirmar';
  const places = Number(placesText);
  const requirements = requirementSection(lines);
  const requirementLines = requirements.length ? requirements : ['Consultar los requisitos publicados en la convocatoria oficial del Grupo Renfe.'];
  const educationText = requirementLines.find(line => /titulaci[oó]n|formaci[oó]n acad[eé]mica|estudios/i.test(line))
    ?? 'Consultar la titulación exigida en la convocatoria oficial del Grupo Renfe.';
  const call = baseCall('renfe', listing.url, now, 'Euskadi');
  call.id = stableId('renfe', listing.url);
  call.title = clean(listing.title);
  call.organization = clean(company);
  call.location = resolved.location;
  call.province = resolved.province;
  call.category = categoryFor(call.title);
  call.places = Number.isInteger(places) && places > 0 ? places : null;
  call.educationText = educationText;
  call.acceptedQualifications = educationIds(educationText);
  call.requirements = requirementLines;
  call.deadline = deadline;
  call.status = status;
  call.description = [
    `Oferta oficial del Grupo Renfe publicada en su Portal de Empleo.\nSociedad: ${clean(company)}.\nUbicación publicada: ${clean(locationText)}.\nNúmero de puestos: ${places}.${deadline ? `\nFecha fin de inscripción: ${deadline}.` : ''}`,
    lines.join('\n'),
  ].join('\n\n');
  call.documents = [{
    title: 'Convocatoria y bases oficiales',
    url: listing.url,
    kind: 'bases',
    checkedAt: now,
    sha256: hash(html),
  }];
  call.sourceHash = hash(html);
  return callSchema.parse(call);
}

export async function scrapeRenfe(client: Pick<OfficialClient, 'text'>, now: string, warn: (message: string) => void): Promise<Call[]> {
  const first = parseRenfeListingPage(await client.text(renfeListingUrl(0)));
  if (first.total === 0) return [];
  const expectedFirst = Math.min(first.pageSize, first.total);
  if (first.offers.length !== expectedFirst) throw new Error('Renfe listing first page is incomplete');
  if (Math.ceil(first.total / first.pageSize) > 100) throw new Error('Renfe listing pagination exceeds review limit');
  const offers = [...first.offers];
  const seen = new Set(offers.map(offer => offer.url));
  for (let startrow = first.pageSize; startrow < first.total; startrow += first.pageSize) {
    const next = parseRenfeListingPage(await client.text(renfeListingUrl(startrow)));
    if (next.total !== first.total) throw new Error('Renfe listing count changed during pagination');
    if (next.pageSize !== first.pageSize) throw new Error('Renfe listing page size changed during pagination');
    const expected = Math.min(first.pageSize, first.total - startrow);
    if (next.offers.length !== expected) throw new Error('Renfe listing page is incomplete during pagination');
    for (const offer of next.offers) {
      if (seen.has(offer.url)) throw new Error('Renfe listing repeats an offer during pagination');
      seen.add(offer.url);
      offers.push(offer);
    }
  }
  if (offers.length !== first.total) throw new Error(`Renfe listing is incomplete: ${offers.length}/${first.total}`);

  const calls: Call[] = [];
  for (const listing of offers.filter(offer => renfeNeedsDetail(offer.location))) {
    try {
      const call = parseRenfeDetail(await client.text(listing.url), listing, now);
      if (call) calls.push(call);
    } catch (error) {
      warn(`${listing.url}: ${error instanceof Error ? error.message : 'Oferta Renfe no disponible'}`);
    }
  }
  return calls;
}
