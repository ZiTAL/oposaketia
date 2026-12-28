import {load} from 'cheerio';
import {callSchema, type Call} from '../../src/lib/catalogue';
import {OfficialClient, hash} from './http';
import {baseCall, categoryFor, clean, pdfText, stableId} from './shared';

export const GUICHE_LISTING = 'https://www.guiche.fr/';
const origin = 'https://www.guiche.fr';
const pdfPath = /^\/wp-content\/uploads\/\d{4}\/\d{2}\/[^/]+\.pdf$/i;
const months: Record<string, string> = {
  janvier: '01', fevrier: '02', mars: '03', avril: '04', mai: '05', juin: '06',
  juillet: '07', aout: '08', septembre: '09', octobre: '10', novembre: '11', decembre: '12',
};

export type Offer = {url: string; label: string};

export function parseGuicheListing(html: string): Offer[] {
  const $ = load(html);
  const headings = $('h2').filter((_, element) => /^offres?\s+d[’']emploi$/i.test(clean($(element).text())));
  if (headings.length !== 1) throw new Error('Guiche employment listing section changed');
  const section = headings.first().nextUntil('h2, hr');
  if (!section.length || !section.find('a[href]').length) throw new Error('Guiche employment listing has no links');
  const offers: Offer[] = [];
  section.find('a[href]').each((_, anchor) => {
    const link = $(anchor);
    const raw = link.attr('href');
    if (!raw) return;
    let url: URL;
    try { url = new URL(raw, origin); } catch { throw new Error('Unexpected Guiche offer link'); }
    // External shared boards do not identify the municipal employer.
    if (url.origin !== origin) return;
    if (url.username || url.password || url.search || url.hash || !pdfPath.test(url.pathname)) {
      throw new Error('Unexpected Guiche offer link');
    }
    const container = link.closest('li').length ? link.closest('li') : link.parent();
    offers.push({url: url.href, label: clean(container.text())});
  });
  return offers;
}

function normalizeTitle(value: string): string {
  const title = clean(value).replace(/[:：.;]+$/, '');
  if (/[A-ZÀ-ÖØ-Þ]/.test(title) && !/[a-zà-öø-ÿ]/.test(title)) {
    const lower = title.toLowerCase();
    return (lower.charAt(0).toUpperCase() + lower.slice(1))
      .replace(/\(h\/f\)/gi, '(H/F)')
      .replace(/\(f\/h\)/gi, '(F/H)');
  }
  return title.charAt(0).toUpperCase() + title.slice(1);
}

function titleFrom(offer: Offer, body: string): string {
  const fromPdf = body.match(/\b(?:commune|mairie|ville)\s+de\s+guiche\b[^.]{0,50}?\b(?:recrute|recherche)\s+(?:un(?:e)?\s+|le\s+|la\s+)?(.{3,120}?)(?=\s+(?:poste|cadre|emploi|date limite|activit[ée]s|missions|profil|conditions|salaire|lieu|temps)\b|[.;]|$)/i);
  if (fromPdf) return normalizeTitle(fromPdf[1]);
  const beforeColon = clean(offer.label.split(/[:：]/)[0]);
  const fromLabel = beforeColon.replace(/^.*?\brecrute\s+(?:un(?:e)?\s+|le\s+|la\s+)?/i, '').trim();
  if (fromLabel && fromLabel !== beforeColon) return normalizeTitle(fromLabel);
  throw new Error('Guiche offer title is not readable');
}

function deadlineFrom(body: string): string | null {
  const normalized = body.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const match = normalized.match(/(?:date limite[^.:]{0,60}:\s*(?:le\s+)?|avant le\s+|au plus tard le\s+)(\d{1,2})(?:\s+([a-z]+)\s+|\/(\d{1,2})\/)(20\d{2})/i);
  if (!match) return null;
  const month = match[2] ? months[match[2].toLowerCase()] : match[3].padStart(2, '0');
  if (!month) return null;
  const date = `${match[4]}-${month}-${match[1].padStart(2, '0')}`;
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date ? date : null;
}

export function parseGuicheOffer(offer: Offer, pdf: {text: string; sha256: string}, now: string): Call | null {
  const body = clean(pdf.text);
  const employer = /\b(?:commune|mairie|ville)\s+de\s+guiche\b[^.]{0,80}?\b(?:recrute|recherche)\b/i.test(body)
    || /\b(?:recrute|recherche)\b[^.]{0,80}?\b(?:commune|mairie|ville)\s+de\s+guiche\b/i.test(body);
  if (!employer) return null;
  const title = titleFrom(offer, body);
  const call = baseCall('guiche', GUICHE_LISTING, now, 'País Vasco francés');
  call.id = stableId('guiche', offer.url);
  call.title = title;
  call.organization = 'Commune de Guiche';
  call.location = 'Guiche';
  call.province = 'Lapurdi';
  call.category = categoryFor(title);
  call.places = null;
  call.deadline = deadlineFrom(body);
  call.status = call.deadline ? (call.deadline < now.slice(0, 10) ? 'Cerrada' : 'Abierta') : 'Pendiente de confirmar';
  call.educationText = 'Consulter l’offre municipale pour les conditions de candidature.';
  call.requirements = [];
  call.description = 'Offre de recrutement publiée dans la section « Offres d’emploi » du site officiel de la commune de Guiche. Les conditions et la procédure de candidature figurent sur le PDF officiel; aucun programme d’examen distinct n’a été vérifié.';
  call.documents = [{title: `Offre officielle · ${title}`, url: offer.url, kind: 'guia', checkedAt: now, sha256: pdf.sha256}];
  call.sourceHash = hash(offer.url + pdf.sha256);
  return callSchema.parse(call);
}

export async function scrapeGuiche(client: OfficialClient, now: string, warn?: (message: string) => void): Promise<Call[]> {
  const offers = parseGuicheListing(await client.text(GUICHE_LISTING));
  const calls: Call[] = [];
  for (const offer of offers) {
    try {
      const call = parseGuicheOffer(offer, await pdfText(client, offer.url), now);
      if (call) calls.push(call);
    } catch (error) {
      warn?.(`Guiche: ${offer.url}: ${error instanceof Error ? error.message : 'Offer unavailable'}`);
    }
  }
  return calls;
}
