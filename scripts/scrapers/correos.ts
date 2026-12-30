import {load} from 'cheerio';
import municipalities from '../../docs/inventory/municipalities.json';
import {callSchema, normalize, type Call} from '../../src/lib/catalogue';
import {provinceTerritory, type Province} from '../../src/lib/geography';
import type {OfficialClient} from './http';
import {hash} from './http';
import {baseCall, categoryFor, clean, educationIds, parseDate, stableId} from './shared';

export const CORREOS_LISTING = 'https://empleo.correos.com/search/';
const origin = 'https://empleo.correos.com';
const words = (value: string) => normalize(value).replace(/[^a-z0-9]+/g, ' ').trim();
const monthNumbers: Record<string, string> = {
  enero: '01', febrero: '02', marzo: '03', abril: '04', mayo: '05', junio: '06',
  julio: '07', agosto: '08', septiembre: '09', setiembre: '09', octubre: '10',
  noviembre: '11', diciembre: '12',
};

export type CorreosListing = {
  url: string;
  title: string;
  department: string;
  facility: string;
  published: string;
};

export type CorreosListingPage = {
  from: number;
  to: number;
  total: number;
  offers: CorreosListing[];
};

const places = new Map<string, Province>();
for (const item of municipalities) {
  if (!['Euskadi', 'Navarra'].includes(item.territory) || !item.province) continue;
  if (!['Araba / Álava', 'Bizkaia', 'Gipuzkoa', 'Navarra'].includes(item.province)) continue;
  for (const raw of [item.name, ...(item.aliases ?? [])]) {
    for (const name of raw.split('/')) {
      const key = words(name);
      if (key.length >= 2) places.set(key, item.province as Province);
    }
  }
}
for (const [key, province] of [
  ['araba', 'Araba / Álava'], ['alava', 'Araba / Álava'], ['vitoria', 'Araba / Álava'], ['vitoria gasteiz', 'Araba / Álava'], ['gasteiz', 'Araba / Álava'],
  ['bizkaia', 'Bizkaia'], ['vizcaya', 'Bizkaia'], ['bilbao', 'Bizkaia'], ['bilbo', 'Bizkaia'],
  ['gipuzkoa', 'Gipuzkoa'], ['guipuzcoa', 'Gipuzkoa'], ['donostia', 'Gipuzkoa'], ['san sebastian', 'Gipuzkoa'], ['donostia san sebastian', 'Gipuzkoa'],
  ['navarra', 'Navarra'], ['nafarroa', 'Navarra'], ['pamplona', 'Navarra'], ['iruna', 'Navarra'], ['pamplona iruna', 'Navarra'],
] as const) {
  places.set(key, province);
}
const placeEntries = [...places].sort((a, b) => b[0].length - a[0].length);
const genericLocationWords = new Set([
  'es', 'espana', 'spain', 'estado', 'provincia', 'provincias', 'comunidad', 'autonoma',
  'de', 'del', 'la', 'el', 'las', 'los', 'en', 'y', 'e',
]);

function componentProvinces(value: string): Set<Province> | null {
  let remaining = ` ${words(value)} `;
  if (!remaining.trim()) return null;
  const found = new Set<Province>();
  for (const [place, province] of placeEntries) {
    const token = ` ${place} `;
    if (!remaining.includes(token)) continue;
    found.add(province);
    remaining = remaining.split(token).join(' ');
  }
  const leftover = remaining.trim().split(/\s+/).filter(token => token && !genericLocationWords.has(token));
  return found.size && !leftover.length ? found : null;
}

// Accept only locations whose every named place resolves to a single territory
// in Euskadi or Navarra. Cross-territory or unresolved locations are skipped.
export function correosLocation(values: string[]): {province: Province | null; territory: 'Euskadi' | 'Navarra'; location: string} | null {
  const components = values.map(clean).filter(Boolean);
  if (!components.length) return null;
  const provinces = new Set<Province>();
  for (const component of components) {
    const resolved = componentProvinces(component);
    if (!resolved) return null;
    for (const province of resolved) provinces.add(province);
  }
  const territories = new Set([...provinces].map(province => provinceTerritory(province)));
  if (territories.size !== 1) return null;
  const territory = [...territories][0];
  if (territory !== 'Euskadi' && territory !== 'Navarra') return null;
  return {
    province: provinces.size === 1 ? [...provinces][0] : null,
    territory,
    location: components.join(', '),
  };
}

export function correosListingUrl(startrow: number): string {
  if (!Number.isInteger(startrow) || startrow < 0 || startrow > 100000) throw new Error('Invalid Correos listing offset');
  return startrow === 0 ? CORREOS_LISTING : `${CORREOS_LISTING}?startrow=${startrow}`;
}

function offerUrl(value: string): string {
  const url = new URL(value, CORREOS_LISTING);
  if (url.origin !== origin || url.protocol !== 'https:' || url.username || url.password || url.port || url.search || url.hash
    || !/^\/job\/[^/]+\/\d+\/$/.test(url.pathname)) throw new Error('Unexpected Correos offer URL');
  return url.href;
}

export function parseCorreosListingPage(html: string): CorreosListingPage {
  const $ = load(html);
  if (!/CORREOS/i.test(clean($('title').text()))) throw new Error('Correos listing structure not recognized');
  if (!$('#searchresults').length) {
    if ($('#noresults').length) return {from: 0, to: 0, total: 0, offers: []};
    throw new Error('Correos listing table missing');
  }
  const label = clean($('span.paginationLabel').first().text());
  const count = label.match(/^Resultados\s+(\d+)\s*[–—-]\s*(\d+)\s+de\s+(\d+)$/i);
  if (!count) throw new Error('Correos listing result count missing');
  const from = Number(count[1]), to = Number(count[2]), total = Number(count[3]);
  if (![from, to, total].every(Number.isInteger) || total < 0 || total > 10000) throw new Error('Unexpected Correos listing count');

  const seen = new Set<string>();
  const offers = $('#searchresults tr.data-row').map((_, node) => {
    const row = $(node);
    const link = row.find('td.colTitle a.jobTitle-link').first();
    const raw = link.attr('href');
    const title = clean(link.text());
    const department = clean(row.find('td.colDepartment .jobDepartment').first().text());
    const facility = clean(row.find('td.colFacility .jobFacility').first().text());
    const published = clean(row.find('td.colDate .jobDate').first().text());
    if (!raw || !title) throw new Error('Correos offer row is incomplete');
    const url = offerUrl(raw);
    if (seen.has(url)) throw new Error('Correos listing repeats an offer');
    seen.add(url);
    return {url, title, department, facility, published};
  }).get();

  if (total === 0 && offers.length) throw new Error('Correos listing declares no results but lists offers');
  if (total > 0 && (!offers.length || from < 1 || to < from || to > total || offers.length !== to - from + 1)) {
    throw new Error('Correos listing result range does not match returned records');
  }
  return {from, to, total, offers};
}

function parseCorreosDeadline(html: string, text: string): string | null {
  const structured = clean(load(html)('meta[itemprop="validThrough"]').first().attr('content') || '');
  if (structured) {
    const parsed = new Date(structured);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
    const iso = structured.match(/^\d{4}-\d{2}-\d{2}/);
    if (iso) return iso[0];
  }
  const named = text.match(/(?:hasta(?:\s+el)?|finalizar[aá]?|cierre)\s+(?:el\s+)?(?:d[íi]a\s+)?(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\s+de\s+(\d{4})/i);
  if (named) {
    const result = `${named[3]}-${monthNumbers[named[2].toLowerCase()]}-${named[1].padStart(2, '0')}`;
    if (!Number.isNaN(Date.parse(result)) && new Date(result).toISOString().slice(0, 10) === result) return result;
  }
  const numeric = text.match(/(?:hasta(?:\s+el)?|finalizar[aá]?|cierre)\s+(?:el\s+)?(?:d[íi]a\s+)?(\d{1,2}\/\d{1,2}\/\d{4})/i);
  return numeric ? parseDate(numeric[1]) : null;
}

function descriptionLines(html: string): string[] {
  const $ = load(html);
  const description = $('.jobdescription').first().length ? $('.jobdescription').first() : $('[itemprop="description"]').first();
  if (!description.length) throw new Error('Correos offer description missing');
  const clone = description.clone();
  clone.find('br').replaceWith('\n');
  clone.find('p, li, div, h1, h2, h3, h4, h5, h6').each((_, node) => { $(node).append('\n'); });
  const lines = clone.text().split(/\r?\n/).map(clean).filter(Boolean);
  if (!lines.length) throw new Error('Correos offer description text missing');
  return [...new Set(lines)];
}

function requirementSection(lines: string[]): string[] {
  const heading = /(?:requisit|perfil|formaci[oó]n|titulaci[oó]n|conocimientos|habilidades|experiencia|acad[eé]mic)/i;
  const excluded = /(?:funciones|tareas|ofrecemos|condiciones|beneficios|por qu[eé]|aprender)/i;
  const result: string[] = [];
  let inside = false;
  for (const line of lines) {
    const isHeading = (line.endsWith('?') && line.length < 160)
      || /^(?:Requisitos|Formaci[oó]n|Perfil|Conocimientos|Habilidades|Funciones|Condiciones|Qu[eé] ofrecemos)\b/i.test(line);
    if (isHeading) {
      inside = heading.test(line) && !excluded.test(line);
      continue;
    }
    if (inside && !result.includes(line)) result.push(line);
  }
  if (result.length) return result;
  return lines.filter(line => /\b(?:requisit|titulaci[oó]n|m[aá]ster|licenciatura|graduado|experiencia|imprescindible)\b/i.test(line)).slice(0, 8);
}

export function parseCorreosDetail(html: string, listing: CorreosListing, now: string): Call | null {
  const $ = load(html);
  if (!$('[itemtype="http://schema.org/JobPosting"]').length) throw new Error('Correos offer detail structure not recognized');
  const lines = descriptionLines(html);
  const title = clean($('[itemprop="title"]').first().text() || $('meta[property="og:title"]').attr('content') || '');
  if (!title || normalize(title) !== normalize(listing.title)) throw new Error('Correos offer title mismatch');

  const places = $('[itemprop="jobLocation"]').map((_, node) => {
    const place = $(node);
    const locality = clean(place.find('[itemprop="addressLocality"]').first().attr('content') || place.find('[itemprop="addressLocality"]').first().text());
    const region = clean(place.find('[itemprop="addressRegion"]').first().attr('content') || place.find('[itemprop="addressRegion"]').first().text());
    return locality || region;
  }).get().map(clean).filter(Boolean);
  const resolved = correosLocation(places);
  if (!resolved) return null;

  const fullText = clean(lines.join(' '));
  const organization = clean($('meta[itemprop="hiringOrganization"]').attr('content') || $('[itemprop="hiringOrganization"]').first().text())
    || listing.department || 'Correos';
  const deadline = parseCorreosDeadline(html, fullText);
  const today = now.slice(0, 10);
  const status = deadline ? deadline < today ? 'Cerrada' : 'Abierta' : 'Pendiente de confirmar';
  const requirements = requirementSection(lines);
  const requirementLines = requirements.length ? requirements : ['Consultar los requisitos publicados en la oferta oficial de Correos.'];
  const educationText = requirementLines.find(line => /titulaci[oó]n|estudios|formaci[oó]n acad[eé]mica|m[aá]ster|grado|licenciatura|graduado/i.test(line))
    ?? 'Consultar la titulación exigida en la oferta oficial de Correos.';
  const call = baseCall('correos', listing.url, now, resolved.territory);
  call.id = stableId('correos', listing.url);
  call.title = clean(listing.title);
  call.organization = organization;
  call.location = resolved.location;
  call.province = resolved.province;
  call.category = categoryFor(call.title);
  call.places = null;
  call.educationText = educationText;
  call.acceptedQualifications = educationIds(educationText);
  call.requirements = requirementLines;
  call.deadline = deadline;
  call.status = status;
  call.description = [
    [
      'Oferta oficial publicada en el Portal de Empleo de Correos.',
      listing.department ? `Departamento: ${listing.department}.` : '',
      listing.facility ? `Centro/Área: ${listing.facility}.` : '',
      listing.published ? `Fecha de publicación en el listado: ${listing.published}.` : '',
      `Ubicación publicada: ${resolved.location}.`,
      deadline ? `Fecha fin de inscripción: ${deadline}.` : '',
    ].filter(Boolean).join('\n'),
    lines.join('\n'),
  ].join('\n\n');
  call.documents = [{
    title: 'Oferta y condiciones oficiales',
    url: listing.url,
    kind: 'bases',
    checkedAt: now,
    sha256: hash(html),
  }];
  call.sourceHash = hash(html);
  return callSchema.parse(call);
}

export async function scrapeCorreos(client: Pick<OfficialClient, 'text'>, now: string, warn: (message: string) => void): Promise<Call[]> {
  const first = parseCorreosListingPage(await client.text(correosListingUrl(0)));
  if (first.total === 0) return [];
  if (first.from !== 1) throw new Error('Correos listing first page does not start at result 1');
  const pageSize = first.offers.length;
  if (!pageSize) throw new Error('Correos listing first page has no offers');
  if (Math.ceil(first.total / pageSize) > 100) throw new Error('Correos listing pagination exceeds review limit');

  const offers = [...first.offers];
  const seen = new Set(offers.map(offer => offer.url));
  for (let startrow = pageSize; startrow < first.total; startrow += pageSize) {
    const expected = Math.min(pageSize, first.total - startrow);
    const next = parseCorreosListingPage(await client.text(correosListingUrl(startrow)));
    if (next.total !== first.total) throw new Error('Correos listing count changed during pagination');
    if (next.from !== startrow + 1 || next.to !== startrow + expected || next.offers.length !== expected) {
      throw new Error('Correos listing page is incomplete during pagination');
    }
    for (const offer of next.offers) {
      if (seen.has(offer.url)) throw new Error('Correos listing repeats an offer during pagination');
      seen.add(offer.url);
      offers.push(offer);
    }
  }
  if (offers.length !== first.total) throw new Error(`Correos listing is incomplete: ${offers.length}/${first.total}`);

  const calls: Call[] = [];
  for (const listing of offers) {
    try {
      const call = parseCorreosDetail(await client.text(listing.url), listing, now);
      if (call) calls.push(call);
    } catch (error) {
      warn(`${listing.url}: ${error instanceof Error ? error.message : 'Oferta Correos no disponible'}`);
    }
  }
  return calls;
}
