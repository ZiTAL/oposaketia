import {load} from 'cheerio';
import {callSchema, type Call} from '../../src/lib/catalogue';
import {OfficialClient, hash} from './http';
import {baseCall, clean, stableId} from './shared';

export const ASCAIN_SEARCH = 'https://www.mairie-ascain.fr/recherche/emploi';
const origin = 'https://www.mairie-ascain.fr';
const terms = ['emploi', 'recrutement', 'recrute', 'candidature', 'candidatures', 'poste'];
const recruitmentTitle = /\b(?:emplois?|recrut\w*|recrute(?:nt)?|candidatur\w*|postes?)\b/i;
const recruitmentBody = /\b(?:recrute(?:nt)?|recherche(?:nt)?|candidatur\w*|postes?\s+(?:à|a)\s+(?:pourvoir|pouvoir)|appel\s+à\s+candidature)\b/i;
const municipalRecruiter = /(?:commune|mairie|ville)\s+d[’']ascain\b[^.]{0,120}\b(?:recrute|recherche)/i;
const otherRecruiter = /(?:communaut[ée]\s+d[’']agglom[ée]ration\s+pays\s+basque|communaute-paysbasque\.fr)[^.]{0,160}\b(?:recrute|recherche|lance\s+une\s+campagne)/i;
const months: Record<string, string> = {
  janvier: '01', fevrier: '02', mars: '03', avril: '04', mai: '05', juin: '06',
  juillet: '07', aout: '08', septembre: '09', octobre: '10', novembre: '11', decembre: '12',
};

export function parseAscainSearch(html: string, term: string, page: number): {urls: string[]; pages: number} {
  const $ = load(html);
  if (clean($('h1').first().text()) !== 'Recherche' || !/\d+ résultats/.test(clean($('main').text()))) {
    throw new Error('Ascain search structure changed');
  }
  const urls: string[] = [];
  $('main article h2 a[href]').each((_, anchor) => {
    if (!recruitmentTitle.test(clean($(anchor).text()))) return;
    const url = new URL($(anchor).attr('href')!, origin);
    if (url.origin !== origin || url.search || url.hash || !/^\/[a-z0-9-]+$/.test(url.pathname)) {
      throw new Error('Unexpected Ascain notice URL');
    }
    urls.push(url.href);
  });
  let pages = page;
  $('nav[aria-label="Pagination"] a[href]').each((_, anchor) => {
    const link = new URL($(anchor).attr('href')!, origin);
    if (link.origin !== origin || !link.pathname.startsWith(`/recherche/${term}`)) {
      throw new Error('Unexpected Ascain pagination');
    }
    pages = Math.max(pages, Number(link.pathname.match(/page_(\d+)$/)?.[1] || 1));
  });
  if (pages > 50) throw new Error('Ascain search pagination too large');
  return {urls, pages};
}

function offerTitle(title: string, body: string): string {
  const fromRecruitment = body.match(/(?:commune|mairie)\s+d[’']ascain\s+recrute\s+(?:un(?:e)?\s+)?(.{3,120}?)(?=\s*[,.;]|\s+charg[ée]\b|\s+pour\b|$)/i);
  const fromOffer = body.match(/offre\s+d[’']emploi\s*[:\-–]\s*(.{3,140}?)(?=\s*(?:descriptif|missions|profil|conditions)\b|$)/i);
  let value = clean(fromRecruitment?.[1] || fromOffer?.[1] || title);
  if (!fromRecruitment && !fromOffer) return value;
  value = value
    .replace(/\(\s*([hf])\s*\/\s*([hf])\s*\)/gi, (_, left, right) => `(${left.toUpperCase()}/${right.toUpperCase()})`)
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .trim();
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function deadlineFrom(body: string): string | null {
  const normalized = body.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const match = normalized.match(/(?:date\s+limite[^.:]{0,60}:\s*(?:le\s+)?|au\s+plus\s+tard\s+le\s+|avant\s+le\s+)(\d{1,2})(?:\s+([a-z]+)\s+|\/(\d{1,2})\/)(20\d{2})/i);
  if (!match) return null;
  const month = match[2] ? months[match[2].toLowerCase()] : match[3].padStart(2, '0');
  if (!month) return null;
  const date = `${match[4]}-${month}-${match[1].padStart(2, '0')}`;
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date ? date : null;
}

export function parseAscainNotice(html: string, url: string, now: string): Call | null {
  const $ = load(html);
  const title = clean($('h1').first().text());
  const body = clean($('#description,#texte').text());
  if (!recruitmentTitle.test(title) || !recruitmentBody.test(body)) return null;
  if ($('main a[href*="emploi-territorial.fr/offre/"]').length) return null;
  const municipal = municipalRecruiter.test(body) || /@mairie-ascain\.fr/i.test(body);
  if (!municipal || (otherRecruiter.test(body) && !municipalRecruiter.test(body))) return null;
  const call = baseCall('ascain', url, now, 'País Vasco francés');
  call.id = stableId('ascain', url);
  call.title = offerTitle(title, body);
  call.organization = 'Commune d’Ascain';
  call.location = 'Ascain';
  call.province = 'Lapurdi';
  call.places = null;
  call.deadline = deadlineFrom(body);
  call.status = call.deadline ? (call.deadline < now.slice(0, 10) ? 'Cerrada' : 'Abierta') : 'Pendiente de confirmar';
  call.educationText = 'Consulter l’annonce municipale pour les conditions de candidature.';
  call.requirements = [];
  call.description = 'Annonce de recrutement publiée par la commune d’Ascain. Vérifier les conditions, la procédure et l’échéance sur la page et les documents officiels liés. Aucun programme d’examen distinct n’a été vérifié.';
  call.documents = [{title: 'Annonce municipale', url, kind: 'guia', checkedAt: now, sha256: hash(html)}];
  call.sourceHash = hash(html);
  return callSchema.parse(call);
}

export async function scrapeAscain(client: OfficialClient, now: string): Promise<Call[]> {
  const urls = new Set<string>();
  for (const term of terms) {
    let page = 1, pages = 1;
    do {
      const url = `${origin}/recherche/${term}${page > 1 ? `/page_${page}` : ''}`;
      const result = parseAscainSearch(await client.text(url), term, page);
      for (const item of result.urls) urls.add(item);
      pages = result.pages;
      page++;
    } while (page <= pages);
  }
  const calls: Call[] = [];
  for (const url of urls) {
    const html = await client.text(url);
    const call = parseAscainNotice(html, url, now);
    if (!call) continue;
    const $ = load(html);
    for (const anchor of $('main a[href]').toArray()) {
      const raw = $(anchor).attr('href');
      if (!raw) continue;
      let documentUrl: URL;
      try { documentUrl = new URL(raw, origin); } catch { continue; }
      if (documentUrl.origin !== origin || documentUrl.search || documentUrl.hash) continue;
      if (!/^\/media\/ascain\/(?:actualites|berriak)\/[^/]+\.pdf$/i.test(documentUrl.pathname)) continue;
      const result = await client.get(documentUrl.href);
      if (!/pdf/i.test(result.type) || !result.body.subarray(0, 5).equals(Buffer.from('%PDF-'))) {
        throw new Error('Ascain notice PDF changed');
      }
      call.documents.push({
        title: clean($(anchor).text()) || 'Document officiel',
        url: documentUrl.href,
        kind: 'guia',
        checkedAt: now,
        sha256: hash(result.body),
      });
    }
    calls.push(callSchema.parse(call));
  }
  return calls;
}
