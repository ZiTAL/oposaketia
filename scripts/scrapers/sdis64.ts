import {load} from 'cheerio';
import {z} from 'zod';
import municipalities from '../../docs/inventory/municipalities.json';
import {callSchema, normalize, type Call} from '../../src/lib/catalogue';
import {iparraldeProvince} from '../iparralde-geography';
import {OfficialClient, hash} from './http';
import {baseCall, categoryFor, clean} from './shared';

export const SDIS_HOME = 'https://www.sdis64.fr/';
export const SDIS_LISTING = 'https://www.sdis64.fr/wp-json/wp/v2/posts?categories=22';
export const SDIS_OFFERS_PAGE = 'https://www.sdis64.fr/categorie/offres-demploi/';
const origin = new URL(SDIS_HOME).origin;
const categoryId = '22';

const postSchema = z.object({
  id: z.number().int().positive(),
  date: z.string(),
  modified: z.string().optional(),
  link: z.url(),
  title: z.object({rendered: z.string()}),
});

export type SdisListing = {
  id: number;
  date: string;
  modified: string | null;
  title: string;
  url: string;
};

const months: Record<string, string> = {
  janvier: '01', fevrier: '02', mars: '03', avril: '04', mai: '05', juin: '06',
  juillet: '07', aout: '08', septembre: '09', octobre: '10', novembre: '11', decembre: '12',
};

function validDate(year: string, month: string, day: string): string | null {
  const date = `${year}-${month}-${day.padStart(2, '0')}`;
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date ? date : null;
}

function words(value: string) {
  return normalize(value).replace(/[^a-z0-9]+/g, ' ').trim();
}

const sdisCommunes = municipalities.filter(item => item.territory === 'País Vasco francés');

function townVariants(name: string) {
  const town = words(name);
  const variants = [town];
  if (town.startsWith('saint ')) variants.push('st ' + town.slice(6));
  if (town.startsWith('sainte ')) variants.push('ste ' + town.slice(7));
  return variants;
}

// The official posts state the workplace in prose, for example "au sein du CIS
// Bayonne" or "le poste est basé à Bayonne". Keep only a single explicit
// Iparralde commune with a workplace cue; ignore Béarn sites, unlocated posts
// and mixed alternatives such as "Bayonne ou Pau".
export function sdisWorkplaceTown(text: string): string | null {
  const found = new Set<string>();
  const sentences = text.split(/(?<=[.!?;])\s+|\r?\n+/).map(clean).filter(Boolean);
  for (const sentence of sentences) {
    const normalized = words(sentence.replace(/\//g, ' ou '));
    if (!normalized) continue;
    if (!/\b(?:cis|cta|codis|ctac|centre|direction|groupement|antenne|unite|site|poste|emploi|base|basee|affecte|affectee|localise|localisee|situe|situee|exercer|exerce|travailler|commune|ville)\b/.test(normalized)) continue;
    const tokens = normalized.split(' ');
    for (const commune of sdisCommunes) {
      for (const variant of townVariants(commune.name)) {
        const variantTokens = variant.split(' ');
        for (let index = 0; index <= tokens.length - variantTokens.length; index++) {
          if (!variantTokens.every((token, offset) => tokens[index + offset] === token)) continue;
          const before = tokens.slice(Math.max(0, index - 3), index);
          const after = tokens.slice(index + variantTokens.length, index + variantTokens.length + 3);
          if (before.includes('ou') || after.includes('ou') || before.at(-1) === 'et' || after[0] === 'et') continue;
          found.add(commune.name);
        }
      }
    }
  }
  return found.size === 1 ? [...found][0] : null;
}

export function sdisDeadline(text: string): string | null {
  const normalized = normalize(text).replace(/[’']/g, "'").replace(/\s+/g, ' ');
  const weekday = '(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\\s+';
  const month = '(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)';
  const dates = new Set<string>();
  const deadlineCue = new RegExp(`\\b(?:au\\s+plus\\s+tard|avant|jusqu'?au)\\s+(?:le\\s+)?(?:${weekday})?(?:\\d{1,2}\\s+${month}\\s+20\\d{2}|\\d{1,2}\\/\\d{1,2}\\/20\\d{2})\\b`, 'i');
  const sentences = normalized.split(/(?<=[.!?;])\s+|\s*\n+\s*/)
    .filter(sentence => /\bdate\s+limite\b/.test(sentence) || deadlineCue.test(sentence));
  for (const sentence of sentences) {
    const named = new RegExp(`(?:^|\\s)(?:${weekday})?(\\d{1,2})\\s+${month}\\s+(20\\d{2})\\b`, 'gi');
    for (const match of sentence.matchAll(named)) {
      const date = validDate(match[3], months[match[2].toLowerCase()], match[1]);
      if (date) dates.add(date);
    }
    const numeric = new RegExp(`(?:^|\\s)(?:${weekday})?(\\d{1,2})\\/(\\d{1,2})\\/(20\\d{2})\\b`, 'gi');
    for (const match of sentence.matchAll(numeric)) {
      const date = validDate(match[3], match[2].padStart(2, '0'), match[1]);
      if (date) dates.add(date);
    }
  }
  return dates.size === 1 ? [...dates][0] : null;
}

function ownUrl(value: string, base = SDIS_HOME): URL {
  const url = new URL(value, base);
  if (url.origin !== origin || url.username || url.password || url.port || url.protocol !== 'https:') throw new Error('Unexpected SDIS 64 URL');
  return url;
}

function offerUrl(value: string): URL {
  const url = ownUrl(value);
  url.hash = '';
  if (url.search) throw new Error('Unexpected SDIS 64 offer URL');
  if (url.pathname === '/' || /^\/(?:wp-|categorie\/|nous-rejoindre\/)/.test(url.pathname)) throw new Error('Unexpected SDIS 64 offer URL');
  return url;
}

export function sdisListingUrl(page: number): string {
  const url = new URL('wp-json/wp/v2/posts', SDIS_HOME);
  url.search = new URLSearchParams({
    categories: categoryId,
    per_page: '100',
    page: String(page),
    orderby: 'date',
    order: 'desc',
    _fields: 'id,date,modified,link,title',
  }).toString();
  return url.href;
}

export function parseSdisListingPage(value: unknown): SdisListing[] {
  const posts = z.array(postSchema).max(100).parse(value);
  const seenIds = new Set<number>(), seenUrls = new Set<string>();
  return posts.map(post => {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(post.date) || Number.isNaN(Date.parse(post.date))) throw new Error('Invalid SDIS 64 publication date');
    if (post.modified !== undefined && (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(post.modified) || Number.isNaN(Date.parse(post.modified)))) throw new Error('Invalid SDIS 64 modification date');
    if (seenIds.has(post.id)) throw new Error('SDIS 64 listing repeats a post');
    seenIds.add(post.id);
    const url = offerUrl(post.link).href;
    if (seenUrls.has(url)) throw new Error('SDIS 64 listing repeats an offer URL');
    seenUrls.add(url);
    const title = clean(load(post.title.rendered).text());
    if (!title) throw new Error('SDIS 64 offer title missing');
    return {id: post.id, date: post.date, modified: post.modified ?? null, title, url};
  });
}

export type SdisField = {label: string; value: string; html: string};

export function parseSdisDetail(html: string, listing: SdisListing, now: string): Call | null {
  const $ = load(html);
  const main = $('main').first();
  if (!main.length) throw new Error('SDIS 64 offer detail structure not recognized');
  const heading = clean(main.find('.bloc-titre-page .entry-title, h1.entry-title').first().text());
  if (!heading) throw new Error('SDIS 64 offer title missing');
  if (normalize(heading) !== normalize(listing.title)) throw new Error('SDIS 64 offer title mismatch');
  const fields: SdisField[] = [];
  main.find('.champ-offre').each((_, node) => {
    const field = $(node);
    const label = clean(field.find('.label-champ').first().text()).replace(/:\s*$/, '');
    const valueNode = field.find('.valeur-champ').first();
    const value = clean(valueNode.text());
    if (!value) return;
    fields.push({label, value, html: $.html(valueNode)});
  });
  if (!fields.length) throw new Error('SDIS 64 offer content not recognized');
  const articleText = fields.map(field => `${field.label ? `${field.label} : ` : ''}${field.value}`).join('\n');
  const town = sdisWorkplaceTown(articleText);
  if (!town) return null;
  const deadline = sdisDeadline(articleText);
  const today = now.slice(0, 10);
  const profile = fields.find(field => /profil|formation|diplome|qualification|experience/i.test(normalize(field.label)));
  const articleHtml = fields.map(field => field.html).join('\n');
  const source = offerUrl(listing.url).href;
  const call = baseCall('sdis64', source, now, 'País Vasco francés');
  call.title = listing.title;
  call.organization = 'SDIS 64';
  call.location = town;
  call.province = iparraldeProvince(town);
  call.category = categoryFor(listing.title);
  call.places = null;
  call.deadline = deadline;
  call.status = deadline ? (deadline < today ? 'Cerrada' : 'Abierta') : 'Pendiente de confirmar';
  call.educationText = profile?.value || 'Consulter l’annonce officielle du SDIS 64 pour les qualifications et conditions de candidature.';
  call.requirements = ['Consulter l’annonce officielle du SDIS 64 pour les conditions, le profil et les modalités de candidature.'];
  call.description = `Offre de recrutement publiée dans la catégorie officielle « Offres d’emploi » du SDIS 64.\n\n${articleText}`;
  const documents: Call['documents'] = [{
    title: 'Annonce officielle de recrutement',
    url: source,
    kind: 'guia',
    checkedAt: now,
    sha256: hash(articleHtml),
  }];
  const seenDocuments = new Set<string>();
  main.find('.valeur-champ a[href]').each((_, node) => {
    const anchor = $(node);
    const raw = anchor.attr('href') ?? '';
    let url: URL;
    try { url = ownUrl(raw, source); } catch { return; }
    url.hash = '';
    if (url.search || !/^\/wp-content\/uploads\/.+\.(?:pdf|docx?|xlsx?|odt|rtf)$/i.test(url.pathname)) return;
    if (seenDocuments.has(url.href)) return;
    seenDocuments.add(url.href);
    const caption = clean(anchor.text()) || decodeURIComponent(url.pathname.split('/').at(-1) ?? 'Document officiel');
    documents.push({title: caption, url: url.href, kind: 'guia', checkedAt: null, sha256: null});
  });
  call.documents = documents;
  call.sourceHash = hash(articleHtml);
  return callSchema.parse(call);
}

export async function scrapeSdis64(client: Pick<OfficialClient, 'text' | 'get'>, now: string, warn: (message: string) => void): Promise<Call[]> {
  const listings: SdisListing[] = [];
  for (let page = 1; page <= 5; page++) {
    const listed = parseSdisListingPage(JSON.parse(await client.text(sdisListingUrl(page))));
    listings.push(...listed);
    if (listed.length < 100) break;
    if (page === 5) throw new Error('SDIS 64 offers listing has more than 500 posts; narrow discovery');
  }
  const calls: Call[] = [];
  for (const listing of listings) {
    try {
      const call = parseSdisDetail(await client.text(listing.url), listing, now);
      if (call) calls.push(call);
    } catch (error) {
      warn(`${listing.url}: ${error instanceof Error ? error.message : 'Offre SDIS 64 indisponible'}`);
    }
  }
  for (const call of calls) {
    for (const document of call.documents.slice(1)) {
      try {
        const result = await client.get(document.url);
        if (/\.pdf$/i.test(new URL(document.url).pathname) && (!/pdf/i.test(result.type) || !result.body.subarray(0, 5).equals(Buffer.from('%PDF-')))) throw new Error('SDIS 64 document PDF changed');
        document.checkedAt = now;
        document.sha256 = hash(result.body);
      } catch (error) {
        warn(`${document.url}: ${error instanceof Error ? error.message : 'Document SDIS 64 indisponible'}`);
        document.checkedAt = now;
      }
    }
    call.documents = call.documents.filter(document => document.sha256 !== null);
    call.sourceHash = hash(`${call.sourceHash}:${call.documents.map(document => `${document.url}:${document.sha256 ?? ''}`).join(',')}`);
    callSchema.parse(call);
  }
  return calls;
}
