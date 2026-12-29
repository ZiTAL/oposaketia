import { load, type CheerioAPI } from 'cheerio';
import { callSchema, normalize, type Call } from '../../src/lib/catalogue';
import { OfficialClient, hash } from './http';
import { baseCall, categoryFor, clean, educationIds, parseDate, stableId } from './shared';

export const GAIKUNTZA_LIST = 'https://gazteak.bizkaia.eus/es/convocatorias?catId=2659982';
export const GAIKUNTZA_CLOSED_LIST = 'https://gazteak.bizkaia.eus/es/buscador-convocatorias?p_p_id=BuscadorConvocatoriasCalendar_INSTANCE_DjXGsRPJI365&p_p_lifecycle=0&p_p_state=normal&p_p_mode=view&_BuscadorConvocatoriasCalendar_INSTANCE_DjXGsRPJI365_selectedEstado=0&_BuscadorConvocatoriasCalendar_INSTANCE_DjXGsRPJI365_fechaHasta=&_BuscadorConvocatoriasCalendar_INSTANCE_DjXGsRPJI365_queryBusqueda=&_BuscadorConvocatoriasCalendar_INSTANCE_DjXGsRPJI365_filtroDesplegado=&catId=2659982';
export const GAIKUNTZA_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept-Language': 'es-ES,es;q=0.9,eu;q=0.8,en;q=0.7',
};
const OFFICIAL_DOCUMENT_HOSTS = new Set(['gazteak.bizkaia.eus', 'www.bizkaia.eus', 'gardentasuna.bizkaia.eus']);
const RESULT_DOCUMENT = /acta|resultado|admitid|excluid|puntuaci|calificaci|nombramiento|lista provisional|lista definitiva|bolsa de trabajo|fase/;

export type GaikuntzaListingItem = {
  title: string;
  url: string;
  organization: string;
  category: string;
  statusText: string;
  deadline: string | null;
};

function words(value: string) {
  return normalize(clean(value)).replace(/[^a-z0-9]+/g, ' ').trim();
}

export function isGaikuntzaOrganization(value: string) {
  const name = words(value);
  return name === 'gaikuntza'
    || name === 'instituto tutelar de bizkaia'
    || (name.startsWith('instituto para la provision de medidas de apoyo') && name.includes('gaikuntza'));
}

function recognizedPage(html: string) {
  const $ = load(html);
  const title = clean($('title').text());
  if (!/bizkaia gazteak/i.test(title) || /window\["bobcmn"\]|TSPD/.test(html)) {
    throw new Error('La página oficial de Bizkaia Gazteak no está reconocida');
  }
  return $;
}

function listingUrl(raw: string, base: string) {
  try {
    const url = new URL(raw, base);
    if (url.protocol !== 'https:' || url.hostname !== 'gazteak.bizkaia.eus' || url.username || url.password) return null;
    if (!/^\/(?:es|eu)\/-\//.test(url.pathname)) return null;
    url.search = '';
    url.hash = '';
    return url.href;
  } catch {
    return null;
  }
}

export function parseGaikuntzaListing(html: string, base: string, area: 'open' | 'closed'): GaikuntzaListingItem[] {
  const $ = recognizedPage(html);
  const items = $('ul.bipo_participa_estados li.list-group-item');
  if (!items.length && !/no hay ninguna convocatoria|ez dago deialdirik/i.test(clean($('body').text()))) {
    throw new Error('No se reconoce el listado de convocatorias de Bizkaia Gazteak');
  }
  const cards: GaikuntzaListingItem[] = [];
  items.each((_, node) => {
    const item = $(node);
    const category = clean(item.find('span.fs-1_2.bold.tc-rojo').first().text()) || (area === 'open' ? 'EMPLEO' : '');
    if (category && !/empleo|enplegua/i.test(normalize(category))) return;
    const anchor = item.find('a[href]').first();
    const url = listingUrl(anchor.attr('href') ?? '', base);
    const title = clean(anchor.find('span.bold').first().text()) || clean(anchor.text());
    if (!url || !title) return;
    const organization = clean(item.find('.texto-convocantes').first().text());
    if (!organization) return;
    const statusText = clean(item.find('.bipo_flechaderecha').first().text());
    const dateText = clean(item.find('.bipo_participa_fecha').first().text());
    const deadline = parseDate(dateText.match(/\d{1,2}\/\d{1,2}\/\d{2,4}/)?.[0] ?? '');
    cards.push({ title, url, organization, category, statusText, deadline });
  });
  return cards;
}

function nextClosedPage(html: string, page: number) {
  const $ = load(html);
  return $('a[href]').toArray().some(node => {
    try {
      const url = new URL($(node).attr('href') ?? '', GAIKUNTZA_CLOSED_LIST);
      return url.searchParams.get('page') === String(page + 1);
    } catch {
      return false;
    }
  });
}

function headingBlock($: CheerioAPI, article: ReturnType<CheerioAPI>, heading: string) {
  const target = article.find('h3').filter((_, node) => words($(node).text()) === words(heading)).first();
  return target.length ? target : null;
}

function textFromRequirements($: CheerioAPI, article: ReturnType<CheerioAPI>) {
  const heading = headingBlock($, article, 'REQUISITOS');
  if (!heading) return [];
  const block = heading.nextAll('.iybg_bizkaiagazteak-descripcion-detalle-convocatoria').first();
  if (!block.length) return [];
  const lines: string[] = [];
  block.children().each((_, child) => {
    const element = $(child);
    if (child.tagName === 'ul' || child.tagName === 'ol') {
      element.children('li').each((__, li) => {
        const text = clean($(li).text());
        if (text) lines.push(text);
      });
    } else if (child.tagName === 'p') {
      const text = clean(element.text());
      if (text) lines.push(text);
    }
  });
  return [...new Set(lines)];
}

function officialDocuments($: CheerioAPI, article: ReturnType<CheerioAPI>, base: string): Call['documents'] {
  const documents: Call['documents'] = [];
  article.find('a[href]').each((_, node) => {
    const link = $(node);
    let url: URL;
    try {
      url = new URL(link.attr('href') ?? '', base);
    } catch {
      return;
    }
    if (url.protocol !== 'https:' || url.username || url.password || !OFFICIAL_DOCUMENT_HOSTS.has(url.hostname.toLowerCase())) return;
    if (!/\.pdf$/i.test(url.pathname)) return;
    const caption = clean(link.text()) || decodeURIComponent(url.pathname.split('/').pop() ?? '');
    if (!caption || RESULT_DOCUMENT.test(normalize(caption))) return;
    if (documents.some(document => document.url === url.href)) return;
    documents.push({
      title: caption,
      url: url.href,
      kind: /temario|programa/i.test(normalize(caption)) ? 'temario' : 'bases',
      checkedAt: null,
      sha256: null,
    });
  });
  return documents;
}

export function parseGaikuntzaDetail(html: string, sourceUrl: string, now: string): Call {
  const $ = recognizedPage(html);
  const article = $('.journal-content-article').first();
  if (!article.length) throw new Error('No se reconoce la ficha de convocatoria de Bizkaia Gazteak');
  const category = clean(article.find('span.fs-1_2.bold.tc-rojo').first().text());
  if (!/empleo|enplegua/i.test(normalize(category))) throw new Error('La ficha no es una convocatoria de empleo');
  const title = clean(article.find('h2').first().text());
  if (!title) throw new Error('La ficha de convocatoria no tiene título');

  const convocanteHeading = headingBlock($, article, 'CONVOCANTE');
  const organizationText = convocanteHeading
    ? clean(convocanteHeading.nextAll('p.font-weight-bold').first().text())
    : '';
  if (!isGaikuntzaOrganization(organizationText)) throw new Error('La ficha no corresponde a GaiKuntza');

  const deadlineHeading = headingBlock($, article, 'Plazo de presentación');
  const deadlineText = deadlineHeading ? clean(deadlineHeading.nextAll('p').first().text()) : '';
  const deadline = parseDate(deadlineText.match(/\d{1,2}\/\d{1,2}\/\d{2,4}/)?.[0] ?? '');
  const statusText = clean(article.find('p.clearfix span.bipo_flechaderecha').first().text());
  let status: Call['status'] = 'Pendiente de confirmar';
  if (/cerrad/i.test(statusText)) status = 'Cerrada';
  else if (/abiert/i.test(statusText) && deadline) status = deadline < now.slice(0, 10) ? 'Cerrada' : 'Abierta';

  const requirements = textFromRequirements($, article);
  const requirementsText = requirements.join(' ');
  const placesMatch = title.match(/^(\d+)\s+plazas?\b/i);
  const places = placesMatch ? Number(placesMatch[1]) : null;
  const documents = officialDocuments($, article, sourceUrl);
  const externalLink = article.find('a[href]').toArray().some(node => {
    try {
      return new URL($(node).attr('href') ?? '', sourceUrl).hostname === 'www.campo-ochandiano.com';
    } catch {
      return false;
    }
  });

  const call = baseCall('gaikuntza', sourceUrl, now, 'Euskadi');
  call.id = stableId('gaikuntza', sourceUrl);
  call.title = title;
  call.organization = 'GaiKuntza';
  call.province = 'Bizkaia';
  call.location = 'Bizkaia';
  call.category = categoryFor(title);
  call.places = places && places > 0 ? places : null;
  call.status = status;
  call.deadline = deadline;
  call.requirements = requirements.length ? requirements : ['Consulta la ficha oficial y las bases para confirmar los requisitos del puesto.'];
  call.educationText = requirementsText || 'Consulta la ficha oficial y las bases para confirmar la titulación y los requisitos.';
  call.acceptedQualifications = requirementsText ? educationIds(requirementsText) : [];
  call.language = null;
  call.languageStatus = 'unknown';
  call.documents = documents;
  call.sourceHash = hash(html);
  call.description = `${status === 'Cerrada' ? 'Proceso de selección cerrado' : 'Convocatoria de empleo público'} publicado por GaiKuntza en el listado oficial de Bizkaia Gazteak. La ficha oficial resume requisitos y plazo; las bases e inscripción pueden estar en un portal externo de selección${externalLink ? ' que no se verifica automáticamente' : ''}. No se deduce temario ni condiciones no publicadas. Consulta la ficha y las bases oficiales antes de inscribirte.`;
  return callSchema.parse(call);
}

export async function scrapeGaikuntza(client: OfficialClient, now: string, warn: (message: string) => void = () => {}): Promise<Call[]> {
  const cards = new Map<string, GaikuntzaListingItem>();
  const openHtml = await client.text(GAIKUNTZA_LIST, GAIKUNTZA_HEADERS);
  for (const card of parseGaikuntzaListing(openHtml, GAIKUNTZA_LIST, 'open')) cards.set(card.url, card);

  try {
    for (let page = 1; page <= 30; page++) {
      const url = `${GAIKUNTZA_CLOSED_LIST}&page=${page}`;
      const html = await client.text(url, GAIKUNTZA_HEADERS);
      const items = parseGaikuntzaListing(html, url, 'closed');
      for (const card of items) if (!cards.has(card.url)) cards.set(card.url, card);
      if (!items.length || !nextClosedPage(html, page)) break;
      if (page === 30) throw new Error('Bizkaia Gazteak supera las 30 páginas de convocatorias cerradas de empleo');
    }
  } catch (error) {
    warn(`Bizkaia Gazteak (cerradas): ${error instanceof Error ? error.message : 'Error'}`);
  }

  const calls: Call[] = [];
  for (const card of cards.values()) {
    if (!isGaikuntzaOrganization(card.organization)) continue;
    try {
      const html = await client.text(card.url, GAIKUNTZA_HEADERS);
      const call = parseGaikuntzaDetail(html, card.url, now);
      for (const document of call.documents) {
        try {
          const result = await client.get(document.url, GAIKUNTZA_HEADERS);
          if (!result.body.subarray(0, 5).equals(Buffer.from('%PDF-'))) throw new Error('El enlace no contiene un PDF');
          document.checkedAt = now;
          document.sha256 = hash(result.body);
        } catch (error) {
          warn(`${document.url}: ${error instanceof Error ? error.message : 'Error'}`);
        }
      }
      calls.push(call);
    } catch (error) {
      warn(`${card.url}: ${error instanceof Error ? error.message : 'Error'}`);
    }
  }
  return calls;
}
