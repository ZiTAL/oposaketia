import { z } from 'zod';
import { callSchema, normalize, type Call } from '../../src/lib/catalogue';
import { OfficialClient, hash } from './http';
import { baseCall, categoryFor, clean, stableId } from './shared';

export const AZPIEGITURAK_LIST = 'https://www.campo-ochandiano.com/conexiones/api/ProcesoSeleccion/GetActivos';
export const AZPIEGITURAK_OFFERS = 'https://www.campo-ochandiano.com/ofertas/list';
export const CAMPO_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept-Language': 'es-ES,es;q=0.9,eu;q=0.8,en;q=0.7',
};
export const AZPIEGITURAK_HEADERS = CAMPO_HEADERS;
const CAMPO_API = 'https://www.campo-ochandiano.com/conexiones/api';
const CAMPO_DETAIL = 'https://www.campo-ochandiano.com/ofertas/detail/';
const CALL_DOCUMENT = /(?:^|[^a-z])(?:bases?|oinarri\w*|convocatoria|procedimiento|anuncio|oferta)(?:[^a-z]|$)/;
const RESULT_DOCUMENT = /listado|resultado|admitid|excluid|puntuaci|calificaci|acta|tribunal|fase|definitiv|provisional|nombramiento|designacion|respuesta|ejercicio|modelo|solicitud|borrador/;

const documentSchema = z.object({
  id: z.number().int().positive(),
  nombre: z.string().min(1),
  idProcesoSeleccion: z.number().int().positive().optional(),
  referencia: z.string().nullable().optional(),
});

const processSchema = z.object({
  id: z.number().int().positive(),
  referencia: z.string().min(1),
  titulo: z.string().nullable().optional(),
  titulo_es: z.string().nullable().optional(),
  titulo_eu: z.string().nullable().optional(),
  titulo_en: z.string().nullable().optional(),
  subtitulo: z.string().nullable().optional(),
  subtitulo_es: z.string().nullable().optional(),
  subtitulo_eu: z.string().nullable().optional(),
  subtitulo_en: z.string().nullable().optional(),
  fechaInicioPublicacionInternet: z.string().nullable().optional(),
  fechaFinPublicacionInternet: z.string().nullable().optional(),
  fechaFinInscripcion: z.string().nullable().optional(),
  procesosSeleccionDocumentos: z.array(documentSchema).nullable().optional(),
});
export type CampoProcess = z.infer<typeof processSchema>;

function words(value: string | null | undefined) {
  return normalize(clean(value ?? '')).replace(/[^a-z0-9]+/g, ' ').trim();
}

function subtitle(item: CampoProcess) {
  return item.subtitulo_es || item.subtitulo_eu || item.subtitulo_en || item.subtitulo || '';
}

export function isAzpiegiturakItem(item: Pick<CampoProcess, 'subtitulo' | 'subtitulo_es' | 'subtitulo_eu' | 'subtitulo_en'>) {
  return words(subtitle(item as CampoProcess)).split(' ').includes('azpiegiturak');
}

function isoDay(value: string | null | undefined): string | null {
  const day = value?.match(/^(\d{4}-\d{2}-\d{2})(?:$|T)/)?.[1];
  return day && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day ? day : null;
}

function titleFor(item: CampoProcess) {
  return clean(item.titulo_es || item.titulo || item.titulo_eu || item.titulo_en || '');
}

function callDocuments(item: CampoProcess): Call['documents'] {
  const documents = item.procesosSeleccionDocumentos ?? [];
  const spanish = documents.filter(document => document.referencia === 'microsite_es');
  const selected = spanish.length ? spanish : documents;
  const seen = new Set<string>();
  const result: Call['documents'] = [];
  for (const document of selected) {
    const name = clean(document.nombre);
    const key = normalize(name);
    if (!/\.pdf$/i.test(name) || !CALL_DOCUMENT.test(key) || RESULT_DOCUMENT.test(key)) continue;
    const url = `${CAMPO_API}/ProcesoSeleccionDocumentos/${document.id}`;
    if (seen.has(url)) continue;
    seen.add(url);
    result.push({ title: name, url, kind: 'bases', checkedAt: null, sha256: null });
  }
  return result;
}

function parseProcess(raw: CampoProcess, now: string, sourceHash: string, sourceId: string, sourceLabel: string): Call {
  const title = titleFor(raw);
  const organization = clean(subtitle(raw));
  if (!title || !organization) throw new Error('La oferta de Campo & Ochandiano no tiene título u organismo');
  const url = `${CAMPO_DETAIL}${raw.id}`;
  const deadline = isoDay(raw.fechaFinInscripcion);
  const publicationStart = isoDay(raw.fechaInicioPublicacionInternet);
  const today = now.slice(0, 10);
  const call = baseCall(sourceId, url, now, 'Euskadi');
  call.id = stableId(sourceId, url);
  call.title = title;
  call.organization = organization;
  call.province = 'Bizkaia';
  call.location = 'Bizkaia';
  call.category = categoryFor(title);
  call.deadline = deadline;
  call.status = deadline
    ? deadline < today
      ? 'Cerrada'
      : publicationStart && publicationStart > today
        ? 'Próximamente'
        : 'Abierta'
    : 'Pendiente de confirmar';
  call.educationText = 'Titulación y requisitos pendientes de extracción. Consulta el anuncio y las bases oficiales.';
  call.requirements = ['Revisa el anuncio y las bases oficiales para confirmar los requisitos de acceso.'];
  call.language = null;
  call.languageStatus = 'unknown';
  call.documents = callDocuments(raw);
  call.sourceHash = sourceHash;
  call.description = `Oferta publicada en el listado público de procesos de selección de Campo & Ochandiano, canal de inscripción indicado por ${sourceLabel} (referencia ${raw.referencia}). Consulta el anuncio y las bases oficiales para confirmar plazas, requisitos y condiciones; no se deduce temario ni grupo.`;
  return callSchema.parse(call);
}

export function parseCampoListing(
  payload: unknown,
  now: string,
  include: (item: CampoProcess) => boolean = () => true,
  sourceId = 'azpiegiturak',
  sourceLabel = 'Azpiegiturak',
): Call[] {
  const parsed = z.array(processSchema).parse(payload);
  const calls: Call[] = [];
  for (const item of parsed) {
    if (!include(item)) continue;
    calls.push(parseProcess(item, now, hash(JSON.stringify(item)), sourceId, sourceLabel));
  }
  return calls;
}

export function parseAzpiegiturakListing(payload: unknown, now: string): Call[] {
  return parseCampoListing(payload, now, isAzpiegiturakItem);
}

export async function verifyCampoDocuments(client: OfficialClient, calls: Call[], now: string, warn: (message: string) => void = () => {}) {
  for (const call of calls) {
    for (const document of call.documents) {
      try {
        const result = await client.get(document.url, CAMPO_HEADERS);
        if (!result.body.subarray(0, 5).equals(Buffer.from('%PDF-'))) throw new Error('El enlace no contiene un PDF');
        document.checkedAt = now;
        document.sha256 = hash(result.body);
      } catch (error) {
        warn(`${document.url}: ${error instanceof Error ? error.message : 'Error'}`);
      }
    }
  }
}

export async function scrapeAzpiegiturak(client: OfficialClient, now: string, warn: (message: string) => void = () => {}): Promise<Call[]> {
  const payload = await client.json(AZPIEGITURAK_LIST, CAMPO_HEADERS);
  const calls = parseAzpiegiturakListing(payload, now);
  await verifyCampoDocuments(client, calls, now, warn);
  return calls;
}
