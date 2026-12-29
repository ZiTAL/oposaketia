import { load } from 'cheerio';
import { callSchema, normalize, type Call } from '../../src/lib/catalogue';
import { OfficialClient, hash } from './http';
import { baseCall, canonical, categoryFor, clean, stableId } from './shared';

export const BIZKAIKOA_LIST = 'https://gardentasuna.bizkaia.eus/es/web/bizkaikoa/ambito?urlTitle=giza-baliabideak';
export const BIZKAIKOA_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept-Language': 'es-ES,es;q=0.9,eu;q=0.8,en;q=0.7',
};
const RESULT_DOCUMENT = /listado|solicitud|admitid|excluid|puntuaci|resultado|acta|tribunal|comision tecnica|fase|provisional|definitivo|nombramiento|designacion|borrador/;

function titleKey(value: string) {
  return normalize(clean(value))
    .replace(/\(proceso finalizado\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function displayTitle(value: string) {
  return clean(value).replace(/\s+([.,;:])/g, '$1').replace(/[.\s]+$/, '');
}

function isResultDocument(title: string, url: string) {
  let path = '';
  try { path = decodeURIComponent(new URL(url).pathname); } catch {}
  return RESULT_DOCUMENT.test(normalize(`${title} ${path}`));
}

export function parseBizkaikoaListing(html: string, now: string, warn: (message: string) => void = () => {}): Call[] {
  const $ = load(html);
  const pageTitle = clean($('title').text());
  const bodyText = normalize(clean($('body').text()));
  if (!/bizkaikoa/i.test(pageTitle)
    || !(bodyText.includes('sistemas de acceso al empleo en bizkaikoa') || bodyText.includes('bizkaikoan enplegua lortzeko sistemak')))
    throw new Error('La página oficial de recursos humanos de BizkaiKOA no está reconocida');

  const panel = $('.panel-collapse').filter((_, node) => {
    const text = normalize(clean($(node).find('.bipo_infopanel').text()));
    return (text.includes('procesos en vigor') || text.includes('indarrean dauden prozesuak'))
      && (text.includes('procesos finalizados') || text.includes('amaituta dauden prozesuak'))
      && $(node).find('.listasPDF ul.bipo > li a[href]').length > 0;
  }).first();
  if (!panel.length) throw new Error('No se reconoce el apartado de ofertas de empleo público de BizkaiKOA');

  const current: string[] = [];
  const finished: string[] = [];
  panel.find('.bipo_infopanel ol > li').each((_, node) => {
    const item = $(node);
    const heading = normalize(clean(item.clone().children('ul, p').remove().end().text()));
    if (/^(?:procesos en vigor|indarrean dauden prozesuak)/.test(heading)) {
      item.find('p.bipo_listaflecha, ul.bipo_listaflecha > li').each((__, entry) => {
        const title = clean($(entry).text());
        if (title) current.push(title);
      });
    } else if (/^(?:procesos finalizados|amaituta dauden prozesuak)/.test(heading)) {
      item.find('ul.bipo_listaflecha > li').each((__, entry) => {
        const title = clean($(entry).text());
        if (title) finished.push(title);
      });
    }
  });
  if (!current.length && !finished.length) throw new Error('No se reconocen procesos en la lista de BizkaiKOA');

  const documents = panel.find('.listasPDF ul.bipo > li').toArray().flatMap(node => {
    const anchor = $(node).find('a[href]').first();
    const raw = anchor.attr('href');
    if (!raw) return [];
    let url: string;
    try { url = canonical(raw, BIZKAIKOA_LIST) ?? ''; } catch { return []; }
    if (!url) return [];
    const parsed = new URL(url);
    if (parsed.hostname !== 'gardentasuna.bizkaia.eus' || !parsed.pathname.startsWith('/documents/')) return [];
    const clone = anchor.clone();
    clone.find('.bipoicon').remove();
    const title = clean(clone.text());
    if (!title) return [];
    return [{ title, url, key: titleKey(title), excluded: isResultDocument(title, url) }];
  });
  const byTitle = new Map<string, typeof documents>();
  for (const document of documents) {
    if (document.excluded) continue;
    const list = byTitle.get(document.key) ?? [];
    if (!list.some(other => other.url === document.url)) list.push(document);
    byTitle.set(document.key, list);
  }

  const processes = new Map<string, { title: string; status: 'En curso' | 'Cerrada' }>();
  for (const title of current) {
    const key = titleKey(title);
    if (key && !processes.has(key)) processes.set(key, { title, status: 'En curso' });
  }
  for (const title of finished) {
    const key = titleKey(title);
    if (key && !processes.has(key)) processes.set(key, { title, status: 'Cerrada' });
  }

  const calls: Call[] = [];
  for (const [key, process] of processes) {
    const matches = byTitle.get(key) ?? [];
    if (!matches.length) {
      warn(`BizkaiKOA: proceso sin documento oficial emparejado: ${displayTitle(process.title)}`);
      continue;
    }
    const primary = matches[0];
    const identity = new URL(primary.url);
    identity.search = ''; identity.hash = '';
    const call = baseCall('bizkaikoa', BIZKAIKOA_LIST, now, 'Euskadi');
    call.id = stableId('bizkaikoa', identity.href);
    call.title = displayTitle(process.title);
    call.organization = 'BizkaiKOA';
    call.province = 'Bizkaia';
    call.location = 'Bizkaia';
    call.category = categoryFor(call.title);
    call.status = process.status;
    call.description = process.status === 'En curso'
      ? 'Proceso de selección en vigor publicado por BizkaiKOA en la página oficial de recursos humanos de Bizkaia Gardena. La presencia en la lista de procesos en vigor no confirma que el plazo de inscripción siga abierto; consulta el documento oficial y las bases.'
      : 'Proceso de selección finalizado publicado por BizkaiKOA en la página oficial de recursos humanos de Bizkaia Gardena. Se conserva como referencia histórica; consulta el documento oficial.';
    call.sourceHash = hash($.html(panel));
    call.documents = matches.map(document => ({
      title: document.title,
      url: document.url,
      kind: 'bases' as const,
      checkedAt: null,
      sha256: null,
    }));
    calls.push(callSchema.parse(call));
  }
  if (!calls.length) throw new Error('No se reconocen procesos con documento oficial en BizkaiKOA');
  return calls;
}

export async function scrapeBizkaikoa(client: OfficialClient, now: string, warn: (message: string) => void = () => {}): Promise<Call[]> {
  const html = await client.text(BIZKAIKOA_LIST, BIZKAIKOA_HEADERS);
  const calls = parseBizkaikoaListing(html, now, warn);
  // Revalidate only active processes on each run; historical processes keep their linked document.
  for (const call of calls.filter(item => item.status === 'En curso')) {
    for (const document of call.documents) {
      try {
        const result = await client.get(document.url, BIZKAIKOA_HEADERS);
        if (!result.body.subarray(0, 5).equals(Buffer.from('%PDF-'))) throw new Error('El enlace no contiene un PDF');
        document.checkedAt = now;
        document.sha256 = hash(result.body);
      } catch (error) {
        warn(`${document.url}: ${error instanceof Error ? error.message : 'Error'}`);
      }
    }
  }
  return calls;
}
