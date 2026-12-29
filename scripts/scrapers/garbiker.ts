import { load } from 'cheerio';
import { callSchema, normalize, type Call } from '../../src/lib/catalogue';
import { OfficialClient, hash } from './http';
import { baseCall, categoryFor, clean, stableId } from './shared';

export const GARBIKER_ACTIVE_LIST = 'https://garbiker.bizkaia.eus/es/procesos-activos';
export const GARBIKER_FINALIZED_LIST = 'https://garbiker.bizkaia.eus/es/procesos-finalizados';
export const GARBIKER_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept-Language': 'es-ES,es;q=0.9,eu;q=0.8,en;q=0.7',
};
const OFFICIAL_DOCUMENT_ORIGIN = 'https://garbiker.bizkaia.eus';

type GarbikerListingArea = 'active' | 'finalized';

function recognizedPage(html: string, area: GarbikerListingArea) {
  const $ = load(html);
  const title = normalize(clean($('title').text()));
  const expected = area === 'active'
    ? 'procesos de seleccion activos - garbiker'
    : 'procesos de seleccion finalizados - garbiker';
  const bodyText = normalize(clean($('body').text()));
  if (title !== expected || !bodyText.includes('garbiker m.p.a.b.')) {
    throw new Error('La página oficial de procesos de Garbiker no está reconocida');
  }
  return $;
}

function officialDocumentUrl(raw: string, base: string) {
  try {
    const url = new URL(raw, base);
    if (url.protocol !== 'https:' || url.username || url.password || url.origin !== OFFICIAL_DOCUMENT_ORIGIN) return null;
    if (!url.pathname.startsWith('/documents/')) return null;
    url.hash = '';
    return url.href;
  } catch {
    return null;
  }
}

function enrollmentLink(raw: string, base: string) {
  try {
    const url = new URL(raw, base);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    if (url.hostname !== 'www.campo-ochandiano.com' && url.hostname !== 'campo-ochandiano.com') return null;
    if (!/^\/ofertas\/detail\/\d+$/.test(url.pathname)) return null;
    url.hash = '';
    return url.href;
  } catch {
    return null;
  }
}

export function parseGarbikerListing(
  html: string,
  sourceUrl: string,
  area: GarbikerListingArea,
  now: string,
  warn: (message: string) => void = () => {},
): Call[] {
  const $ = recognizedPage(html, area);
  const bodyText = normalize(clean($('body').text()));
  const headings = $('h2.oswald').filter((_, node) => {
    const listItem = $(node).parents('li').first();
    return listItem.find('ul.bipo_acordeon_rojo > li.panel').length > 0;
  });
  if (!headings.length) {
    if (bodyText.includes('actualmente no hay informacion a mostrar')) return [];
    throw new Error('No se reconocen procesos en el listado de Garbiker');
  }

  const calls: Call[] = [];
  headings.each((_, node) => {
    const heading = $(node);
    const title = clean(heading.text());
    const listItem = heading.parents('li').first();
    const panels = listItem.find('ul.bipo_acordeon_rojo > li.panel');
    const documents: Call['documents'] = [];
    const seen = new Set<string>();
    let enrollment: string | null = null;

    panels.each((__, panelNode) => {
      const panel = $(panelNode);
      const panelHeading = normalize(clean(panel.find('h2.panel-title').first().text()));
      if (/procedimiento/.test(panelHeading) && /criterios/.test(panelHeading)) {
        panel.find('a[href]').each((___, anchorNode) => {
          const anchor = $(anchorNode);
          const href = anchor.attr('href') ?? '';
          if (href.startsWith('#')) return;
          const url = officialDocumentUrl(href, sourceUrl);
          if (!url || seen.has(url)) return;
          const documentTitle = clean(anchor.text())
            || decodeURIComponent(new URL(url).pathname.split('/').pop() ?? '');
          if (!documentTitle) return;
          seen.add(url);
          documents.push({ title: documentTitle, url, kind: 'bases', checkedAt: null, sha256: null });
        });
      } else if (/inscripcion/.test(panelHeading) && !enrollment) {
        panel.find('a[href]').each((___, anchorNode) => {
          if (enrollment) return;
          const href = $(anchorNode).attr('href') ?? '';
          if (href.startsWith('#')) return;
          enrollment = enrollmentLink(href, sourceUrl);
        });
      }
    });

    if (!documents.length) {
      warn(`Garbiker: proceso sin documento de criterios de selección enlazado: ${title}`);
    }
    const placesMatch = title.match(/\b(\d+)\s+plazas?\b/i);
    const places = placesMatch ? Number(placesMatch[1]) : null;
    const status = area === 'finalized' ? 'Cerrada' : 'En curso';
    const identity = documents[0]?.url ?? enrollment ?? `${sourceUrl}#${normalize(title)}`;
    const call = baseCall('garbiker', sourceUrl, now, 'Euskadi');
    call.id = stableId('garbiker', identity);
    call.title = title;
    call.organization = 'Garbiker';
    call.province = 'Bizkaia';
    call.location = 'Bizkaia';
    call.category = categoryFor(title);
    call.places = places && places > 0 ? places : null;
    call.status = status;
    call.deadline = null;
    call.educationText = 'Titulación y requisitos pendientes de extracción. Consulta el procedimiento y los criterios de selección oficiales.';
    call.requirements = ['Consulta el procedimiento y los criterios de selección publicados por Garbiker para confirmar requisitos, plazas y condiciones.'];
    call.language = null;
    call.languageStatus = 'unknown';
    call.documents = documents;
    call.sourceHash = hash($.html(listItem));
    call.description = `Proceso de selección ${status === 'Cerrada' ? 'finalizado' : 'activo'} publicado por Garbiker M.P.A.B., S.A. en su listado oficial de empleo${enrollment ? ', con enlace de inscripción a Campo & Ochandiano' : ''}. Consulta el procedimiento y los criterios de selección oficiales para confirmar requisitos, plazas y calendario; no se deduce temario ni condiciones no publicadas.`;
    calls.push(callSchema.parse(call));
  });
  return calls;
}

export async function scrapeGarbiker(
  client: OfficialClient,
  now: string,
  warn: (message: string) => void = () => {},
): Promise<Call[]> {
  const activeHtml = await client.text(GARBIKER_ACTIVE_LIST, GARBIKER_HEADERS);
  const activeCalls = parseGarbikerListing(activeHtml, GARBIKER_ACTIVE_LIST, 'active', now, warn);

  let finalizedCalls: Call[] = [];
  try {
    const finalizedHtml = await client.text(GARBIKER_FINALIZED_LIST, GARBIKER_HEADERS);
    finalizedCalls = parseGarbikerListing(finalizedHtml, GARBIKER_FINALIZED_LIST, 'finalized', now, warn);
  } catch (error) {
    warn(`Garbiker (finalizados): ${error instanceof Error ? error.message : 'Error'}`);
  }

  for (const call of activeCalls) {
    for (const document of call.documents) {
      try {
        const result = await client.get(document.url, GARBIKER_HEADERS);
        if (!result.body.subarray(0, 5).equals(Buffer.from('%PDF-'))) throw new Error('El enlace no contiene un PDF');
        document.checkedAt = now;
        document.sha256 = hash(result.body);
      } catch (error) {
        warn(`${document.url}: ${error instanceof Error ? error.message : 'Error'}`);
      }
    }
  }

  const byId = new Map<string, Call>();
  for (const call of finalizedCalls) byId.set(call.id, call);
  for (const call of activeCalls) byId.set(call.id, call);
  return [...byId.values()];
}
