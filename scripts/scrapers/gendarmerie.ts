import {load} from 'cheerio';
import municipalities from '../../docs/inventory/municipalities.json';
import {callSchema, normalize, type Call} from '../../src/lib/catalogue';
import {iparraldeProvince, iparraldeWorkplaceTown} from '../iparralde-geography';
import {OfficialClient, hash} from './http';
import {baseCall, categoryFor, clean} from './shared';

export const GENDARMERIE_LISTING = 'https://www.gendarmerie.interieur.gouv.fr/recrutement/offres-d-emploi';
const origin = new URL(GENDARMERIE_LISTING).origin;
const words = (value: string) => normalize(value).replace(/[^a-z0-9]+/g, ' ').trim();
const iparraldeTownTokens = municipalities
  .filter(item => item.territory === 'País Vasco francés')
  .map(item => words(item.name));

export type GendarmerieListing = {
  url: string;
  title: string;
  location: string;
};

export type GendarmerieListingPage = {
  total: number;
  lastPage: number;
  offers: GendarmerieListing[];
};

export function gendarmeriePageUrl(page: number): string {
  if (!Number.isInteger(page) || page < 1 || page > 100) throw new Error('Invalid Gendarmerie listing page');
  return page === 1 ? GENDARMERIE_LISTING : `${GENDARMERIE_LISTING}?page=${page}`;
}

function detailUrl(value: string): string {
  const url = new URL(value, GENDARMERIE_LISTING);
  if (url.origin !== origin || url.username || url.password || url.port || url.protocol !== 'https:' || url.search || url.hash) {
    throw new Error('Unexpected Gendarmerie offer URL');
  }
  if (!/^\/recrutement\/(?:offres-d-emploi\/[^/]+\/?|contact\/[^/]+\/[^/]+\/?)$/.test(url.pathname)) {
    throw new Error('Unexpected Gendarmerie offer path');
  }
  return url.href;
}

export function parseGendarmerieListingPage(html: string): GendarmerieListingPage {
  const $ = load(html);
  const main = $('main').first();
  if (!main.length) throw new Error('Gendarmerie listing structure not recognized');
  const count = clean(main.text()).match(/(\d[\d\s]*)\s+[Rr]ésultats?(?![a-zà-ÿ])/);
  if (!count) throw new Error('Gendarmerie listing result count missing');
  const total = Number(count[1].replace(/\s/g, ''));
  if (!Number.isInteger(total) || total < 0 || total > 5000) throw new Error('Unexpected Gendarmerie listing count');

  const seen = new Set<string>();
  const offers = main.find('.gie-card').map((_, node) => {
    const card = $(node);
    const link = card.find('a.fr-card__link[href]').first();
    const raw = link.attr('href');
    const title = clean(link.text());
    const location = clean(card.find('.gie-fi-pin-line').first().text());
    if (!raw || !title || !location) throw new Error('Gendarmerie offer card is incomplete');
    const url = detailUrl(raw);
    if (seen.has(url)) throw new Error('Gendarmerie listing repeats an offer');
    seen.add(url);
    return {url, title, location};
  }).get();

  let lastPage = 1;
  main.find('a[href]').each((_, node) => {
    const raw = $(node).attr('href');
    if (!raw) return;
    try {
      const url = new URL(raw, GENDARMERIE_LISTING);
      if (url.origin !== origin || url.pathname !== '/recrutement/offres-d-emploi') return;
      const value = url.searchParams.get('page');
      if (value && /^\d+$/.test(value)) lastPage = Math.max(lastPage, Number(value));
    } catch {
      return;
    }
  });
  if (lastPage > 100) throw new Error('Gendarmerie listing pagination exceeds review limit');

  if (total === 0) {
    if (offers.length) throw new Error('Gendarmerie listing declares no results but lists offers');
    return {total, lastPage: 1, offers: []};
  }
  if (!offers.length) throw new Error('Gendarmerie listing declares results but lists no offers');
  return {total, lastPage, offers};
}

// Fetch detail pages only for offers whose listing location could name an
// Iparralde commune, a Pyrénées-Atlantiques postcode, or the whole region.
// Mixed locations are still checked in detail and rejected there unless they
// resolve to one explicit Iparralde commune.
export function gendarmerieNeedsDetail(location: string): boolean {
  const value = clean(location);
  if (!value) return true;
  if (iparraldeWorkplaceTown(value)) return true;
  const normalized = ` ${words(value)} `;
  if (/\b(?:64|pyrenees atlantiques|pyrenees atl|nouvelle aquitaine)\b/.test(normalized)) return true;
  return iparraldeTownTokens.some(town => normalized.includes(` ${town} `));
}

export function parseGendarmerieDetail(html: string, listing: GendarmerieListing, now: string): Call | null {
  const $ = load(html);
  const main = $('main').first();
  if (!main.length) throw new Error('Gendarmerie offer detail structure not recognized');
  const title = clean(main.find('h1.mt-0').last().text());
  if (!title) throw new Error('Gendarmerie offer title missing');
  if (normalize(title) !== normalize(listing.title)) throw new Error('Gendarmerie offer title mismatch');

  const fields = new Map<string, string>();
  main.find('p.icon-w').each((_, node) => {
    const text = clean($(node).text());
    const match = text.match(/^(Type|Emplacement|Unité|Dernière modification)\s*:?\s+(.+)$/i);
    if (!match) return;
    fields.set(words(match[1]), clean(match[2]));
  });
  const location = fields.get('emplacement') || clean(main.find('p.gie-fi-pin-line').first().text());
  if (!location) throw new Error('Gendarmerie offer location missing');
  const town = iparraldeWorkplaceTown(location);
  if (!town) return null;

  const type = fields.get('type') || null;
  const unit = fields.get('unite') || null;
  const modified = fields.get('derniere modification') || null;
  const content = main.find('.ibexa_richtext-field').first();
  let descriptionText = '';
  if (content.length) {
    content.find('br').replaceWith('\n');
    content.find('p, li, h1, h2, h3, h4, h5, h6, div').each((_, node) => {
      $(node).append('\n');
    });
    descriptionText = content.text().split(/\r?\n/).map(clean).filter(Boolean).join('\n');
  }
  const context = [
    type ? `Type de poste : ${type}.` : '',
    `Emplacement publié : ${location}.`,
    unit ? `Unité : ${unit}.` : '',
    modified ? `Dernière modification : ${modified}.` : '',
  ].filter(Boolean).join('\n');
  const call = baseCall('gendarmerie', listing.url, now, 'País Vasco francés');
  call.title = title;
  call.organization = 'Gendarmerie nationale';
  call.location = town;
  call.province = iparraldeProvince(town);
  call.category = categoryFor(title);
  call.deadline = null;
  call.status = 'Pendiente de confirmar';
  call.description = [
    `Offre publiée sur le portail officiel de recrutement de la Gendarmerie nationale.\n${context}`,
    descriptionText,
  ].filter(Boolean).join('\n\n');
  call.requirements = ['Consulter l’offre officielle de la Gendarmerie nationale pour les conditions, le profil et les modalités de candidature.'];
  call.documents = [{
    title: 'Fiche officielle de l’offre',
    url: listing.url,
    kind: 'guia',
    checkedAt: now,
    sha256: hash(html),
  }];
  call.sourceHash = hash(html);
  return callSchema.parse(call);
}

export async function scrapeGendarmerie(client: Pick<OfficialClient, 'text'>, now: string, warn: (message: string) => void): Promise<Call[]> {
  const first = parseGendarmerieListingPage(await client.text(gendarmeriePageUrl(1)));
  if (first.total === 0) return [];
  const pageSize = first.offers.length;
  if (first.lastPage !== Math.ceil(first.total / pageSize)) {
    throw new Error('Gendarmerie listing pagination does not match the declared total');
  }
  const seen = new Set(first.offers.map(offer => offer.url));
  const offers = [...first.offers];
  for (let page = 2; page <= first.lastPage; page++) {
    const next = parseGendarmerieListingPage(await client.text(gendarmeriePageUrl(page)));
    if (next.total !== first.total) throw new Error('Gendarmerie listing count changed during pagination');
    if (!next.offers.length) throw new Error('Gendarmerie listing returned an empty page before the declared end');
    for (const offer of next.offers) {
      if (seen.has(offer.url)) throw new Error('Gendarmerie listing repeats an offer during pagination');
      seen.add(offer.url);
      offers.push(offer);
    }
  }
  if (offers.length !== first.total) throw new Error(`Gendarmerie listing is incomplete: ${offers.length}/${first.total}`);

  const calls: Call[] = [];
  for (const listing of offers.filter(offer => gendarmerieNeedsDetail(offer.location))) {
    try {
      const call = parseGendarmerieDetail(await client.text(listing.url), listing, now);
      if (call) calls.push(call);
    } catch (error) {
      warn(`${listing.url}: ${error instanceof Error ? error.message : 'Offre Gendarmerie indisponible'}`);
    }
  }
  return calls;
}
