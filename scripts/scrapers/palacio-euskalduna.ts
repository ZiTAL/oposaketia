import { load } from 'cheerio';
import { callSchema, normalize, type Call } from '../../src/lib/catalogue';
import { OfficialClient, hash } from './http';
import { baseCall, categoryFor, clean, educationIds, pdfText, stableId } from './shared';

export const PALACIO_EUSKALDUNA_LIST = 'https://gardentasuna.bizkaia.eus/es/web/euskalduna/ambito?urlTitle=giza-baliabideak';
export const PALACIO_EUSKALDUNA_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept-Language': 'es-ES,es;q=0.9,eu;q=0.8,en;q=0.7',
};
const OFFICIAL_ORIGIN = 'https://gardentasuna.bizkaia.eus';
const RESULT_DOCUMENT = /listado|solicitud|admitid|excluid|puntuaci|resultado|acta|tribunal|fase|provisional|definitivo|nombramiento|designacion|borrador/;
const MONTHS: Record<string, string> = {
  enero: '01', febrero: '02', marzo: '03', abril: '04', mayo: '05', junio: '06',
  julio: '07', agosto: '08', septiembre: '09', setiembre: '09', octubre: '10',
  noviembre: '11', diciembre: '12',
};

type ListingDocument = {
  title: string;
  url: string;
};

function recognizedPage(html: string) {
  const $ = load(html);
  const title = clean($('title').text());
  if (!/euskalduna/i.test(title) || !/bizkaia gardena/i.test(title)) {
    throw new Error('La página oficial de recursos humanos de Palacio Euskalduna no está reconocida');
  }
  const panel = $('li.panel').filter((_, node) => (
    normalize(clean($(node).find('h3.panel-title').first().text())) === 'ofertas de empleo publico'
  )).first();
  if (!panel.length) throw new Error('No se reconoce el apartado de ofertas de empleo público de Palacio Euskalduna');
  return { $, panel };
}

function officialDocumentUrl(raw: string) {
  try {
    const url = new URL(raw, PALACIO_EUSKALDUNA_LIST);
    if (url.protocol !== 'https:' || url.username || url.password || url.origin !== OFFICIAL_ORIGIN) return null;
    if (!url.pathname.startsWith('/documents/') || !/\.pdf\//i.test(url.pathname)) return null;
    url.hash = '';
    return url.href;
  } catch {
    return null;
  }
}

function identityUrl(url: string) {
  const identity = new URL(url);
  identity.search = '';
  identity.hash = '';
  return identity.href;
}

export function parseSpanishDeadline(text: string): string | null {
  const value = clean(text);
  const months = 'enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre';
  const pattern = new RegExp(`plazo[^.]{0,180}?(?:finalizar[aá]|finaliza|hasta)\\s*(?:el\\s*)?(\\d{1,2})\\s+de\\s+(${months})\\s+(?:de\\s+)?(\\d{4})`, 'i');
  const match = value.match(pattern);
  if (!match) return null;
  const day = match[1].padStart(2, '0');
  const month = MONTHS[match[2].toLowerCase()];
  const iso = `${match[3]}-${month}-${day}`;
  return !Number.isNaN(Date.parse(iso)) && new Date(iso).toISOString().slice(0, 10) === iso ? iso : null;
}

export function extractPalacioRequirements(text: string): string[] {
  const lines = text.split(/\r?\n/)
    .map(line => clean(line.replace(/^\s*Campo\s*&\s*Ochandiano\s*/i, '')))
    .filter(Boolean);
  const start = lines.findIndex(line => /^se\s+requiere:?$/i.test(line));
  if (start < 0) return [];
  const items: string[] = [];
  let current: string | null = null;
  for (const line of lines.slice(start + 1)) {
    if (/^(?:se\s+valora|la\s+valoraci[oó]n|se\s+ofrece|el\s+plazo|en\s+dependencia)\b/i.test(line)) break;
    if (/^[-•]\s*/.test(line)) {
      if (current) items.push(current);
      current = clean(line.replace(/^[-•]\s*/, ''));
    } else if (current) {
      current = clean(`${current} ${line}`);
    }
  }
  if (current) items.push(current);
  return items;
}

export function extractPalacioLanguage(text: string): Call['language'] {
  const value = clean(text);
  const match = value.match(/nivel\s+([ABC][12])\s+de\s+(?:euskera|euskara)/i)
    ?? value.match(/(?:euskera|euskara)[^.]{0,30}?(?:nivel\s+)?([ABC][12])\b/i);
  if (!match) return null;
  return { name: 'euskera', level: match[1].toUpperCase() as 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2' };
}

export function parsePalacioEuskaldunaListing(html: string, now: string, warn: (message: string) => void = () => {}): Call[] {
  const { $, panel } = recognizedPage(html);
  const documents: ListingDocument[] = [];
  const seen = new Set<string>();
  panel.find('.listasPDF ul.bipo > li a[href]').each((_, node) => {
    const anchor = $(node);
    const url = officialDocumentUrl(anchor.attr('href') ?? '');
    if (!url) return;
    const clone = anchor.clone();
    clone.find('.bipoicon').remove();
    const title = clean(clone.text());
    if (!title) return;
    let path = '';
    try { path = decodeURIComponent(new URL(url).pathname); } catch {}
    if (RESULT_DOCUMENT.test(normalize(`${title} ${path}`))) {
      warn(`Palacio Euskalduna: documento excluido por ser de fase o resultado: ${title}`);
      return;
    }
    if (seen.has(url)) return;
    seen.add(url);
    documents.push({ title, url });
  });

  if (!documents.length) {
    const sectionText = normalize(clean(panel.text()));
    if (/no\s+(?:hay|existen)\s+(?:ninguna\s+)?(?:oferta|convocatoria)|sin\s+ofertas|actualmente\s+no\s+hay/.test(sectionText)) return [];
    throw new Error('No se reconocen ofertas de empleo público en Palacio Euskalduna');
  }

  return documents.map(document => {
    const call = baseCall('palacio-euskalduna', PALACIO_EUSKALDUNA_LIST, now, 'Euskadi');
    call.id = stableId('palacio-euskalduna', identityUrl(document.url));
    call.title = document.title;
    call.organization = 'Palacio Euskalduna';
    call.province = 'Bizkaia';
    call.location = 'Bizkaia';
    call.category = categoryFor(document.title);
    call.status = 'Pendiente de confirmar';
    call.documents = [{
      title: document.title,
      url: document.url,
      kind: 'bases',
      checkedAt: null,
      sha256: null,
    }];
    call.sourceHash = hash(JSON.stringify(documents.map(item => ({ title: item.title, url: identityUrl(item.url) }))));
    call.description = 'Oferta publicada en el apartado oficial «Ofertas de empleo público» de la página de recursos humanos de Palacio Euskalduna en Bizkaia Gardena. Consulta el documento oficial para conocer las funciones, los requisitos, la fecha límite y las condiciones; no se deduce temario ni número de plazas.';
    return callSchema.parse(call);
  });
}

export function applyPalacioDocument(call: Call, text: string, now: string): Call {
  const deadline = parseSpanishDeadline(text);
  const requirements = extractPalacioRequirements(text);
  const language = extractPalacioLanguage(requirements.join(' '));
  call.deadline = deadline;
  call.status = deadline ? (deadline < now.slice(0, 10) ? 'Cerrada' : 'Abierta') : 'Pendiente de confirmar';
  if (requirements.length) {
    call.requirements = requirements;
    call.educationText = requirements.join(' ');
    call.acceptedQualifications = educationIds(call.educationText);
  } else {
    call.requirements = ['Consulta el documento oficial para confirmar los requisitos del puesto.'];
  }
  call.language = language;
  call.languageStatus = language ? 'known' : 'unknown';
  const deadlineNote = deadline
    ? call.status === 'Cerrada'
      ? `El plazo de recepción de solicitudes finalizó el ${deadline}.`
      : `El plazo de recepción de solicitudes termina el ${deadline}.`
    : 'El plazo de recepción de solicitudes no figura de forma reconocible en el documento.';
  const selectionFirm = /campo\s*&\s*ochandiano/i.test(text)
    ? ' El anuncio enlazado está encabezado por Campo & Ochandiano.'
    : '';
  call.description = `Oferta publicada en el apartado oficial «Ofertas de empleo público» de la página de recursos humanos de Palacio Euskalduna en Bizkaia Gardena. ${deadlineNote}${selectionFirm} El documento recoge funciones y requisitos del puesto, pero no publica bases, temario ni número de plazas; consulta el original antes de cualquier gestión.`;
  return callSchema.parse(call);
}

export async function scrapePalacioEuskalduna(
  client: OfficialClient,
  now: string,
  warn: (message: string) => void = () => {},
): Promise<Call[]> {
  const html = await client.text(PALACIO_EUSKALDUNA_LIST, PALACIO_EUSKALDUNA_HEADERS);
  const calls = parsePalacioEuskaldunaListing(html, now, warn);
  for (const call of calls) {
    for (const document of call.documents) {
      try {
        const pdf = await pdfText(client, document.url, true, PALACIO_EUSKALDUNA_HEADERS);
        document.checkedAt = now;
        document.sha256 = pdf.sha256;
        applyPalacioDocument(call, pdf.text, now);
      } catch (error) {
        warn(`${document.url}: ${error instanceof Error ? error.message : 'Error'}`);
      }
    }
  }
  return calls;
}
