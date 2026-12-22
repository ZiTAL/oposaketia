import { z } from 'zod';
import { callSchema, type Call } from '../../src/lib/catalogue';
import { OfficialClient, hash } from './http';
import { baseCall, categoryFor, clean } from './shared';

export const SOPELA_PORTAL = 'https://sopela.convoca.online';
export const SOPELA_API = 'https://apigw.convoca.online/';
export const SOPELA_API_CALLS = 'https://apigw.convoca.online/api/calls?origin=https%3A%2F%2Fsopela.convoca.online';
export const SOPELA_API_BAGS = 'https://apigw.convoca.online/api/bags?origin=https%3A%2F%2Fsopela.convoca.online';
const ORIGIN = `origin=${encodeURIComponent(SOPELA_PORTAL)}`;
const identifier = z.string().regex(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i);
const languages = z.record(z.string(), z.string());
const rowSchema = z.object({
  id: identifier,
  entityOepId: identifier,
  title: languages,
  description: languages.optional().default({}),
  startDate: z.string().nullable().optional(),
  endDate: z.string().nullable().optional(),
  vacancies: z.object({ total: z.number().int().nonnegative() }).passthrough().nullable().optional(),
  type: z.number().int().optional(),
}).passthrough();
const documentSchema = z.object({
  name: languages,
  processTitle: languages,
  url: z.string(),
  type: z.number().int().optional(),
  externalUrl: z.string().nullable().optional(),
});
type ProcessRow = z.infer<typeof rowSchema>;
type PublicationDocument = z.infer<typeof documentSchema>;

function date(value: string | null | undefined): string | null {
  if (!value) return null;
  const day = value.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day ? day : null;
}
function text(value: Record<string, string>): string {
  return clean(value['es-ES'] || value['eu-ES'] || '');
}
function isInternalPromotion(row: ProcessRow): boolean {
  const content = `${text(row.title)} ${text(row.description)}`;
  return /promoci[oó]n\s+(?:interna|restringida)|barne[- ]sustapen|promozio(?:n)?\s+interna|concurso\s+de\s+traslado/i.test(content);
}
function isBasisDocument(doc: PublicationDocument): boolean {
  const name = text(doc.name);
  return doc.type === 2 || /^BOB\s+(?:correcci[oó]n|ampliaci[oó]n|reducci[oó]n)\b/i.test(name);
}
function documentKind(name: string): 'bases' | 'temario' {
  return /temario|gai[\s.-]*zerrenda|programa/i.test(name) ? 'temario' : 'bases';
}

export function parseSopelaProcesses(callsInput: unknown, bagsInput: unknown, documentsInput: unknown, now: string, entityId: string): Call[] {
  const calls = z.array(rowSchema).parse(callsInput).map(row => ({row, kind: 'call' as const}));
  const bags = z.array(rowSchema).parse(bagsInput).map(row => ({row, kind: 'bag' as const}));
  const documents = z.array(documentSchema).parse(documentsInput);
  const today = now.slice(0, 10);
  const result: Call[] = [];
  for (const {row, kind} of [...calls, ...bags]) {
    if (row.entityOepId !== entityId) throw new Error('La API ha devuelto un proceso de otra entidad');
    if (isInternalPromotion(row)) continue;
    const title = text(row.title);
    if (!title) throw new Error('Proceso de Sopela sin título');
    const processType = kind === 'bag' ? 1 : 0;
    const url = `${SOPELA_PORTAL}/processDetail.html?id=${row.id}&type=${processType}`;
    const call = baseCall('sopela', url, now, 'Euskadi');
    call.title = title;
    call.organization = 'Ayuntamiento de Sopela';
    call.location = 'Sopela';
    call.province = 'Bizkaia';
    call.category = categoryFor(title);
    call.places = row.vacancies?.total ? row.vacancies.total : null;
    call.deadline = date(row.endDate);
    const start = date(row.startDate);
    if (!call.deadline) call.status = 'Pendiente de confirmar';
    else if (call.deadline < today) call.status = 'Cerrada';
    else if (start && start > today) call.status = 'Próximamente';
    else call.status = 'Abierta';
    call.description = `Proceso publicado en el portal oficial de empleo público de Sopela (${kind === 'bag' ? 'bolsa de trabajo' : 'convocatoria'}). Los plazos de inscripción proceden del portal y las bases enlazadas son documentos oficiales del Ayuntamiento; comprueba en las bases si el proceso es de turno libre, promoción interna o provisión de puestos, así como sus requisitos y programa. No cubre convocatorias publicadas sólo en otros tablones.`;
    const rowTitles = [row.title['es-ES'], row.title['eu-ES']].filter((value): value is string => Boolean(value));
    call.documents = documents
      .filter(doc => rowTitles.includes(doc.processTitle['es-ES'] ?? '') || rowTitles.includes(doc.processTitle['eu-ES'] ?? ''))
      .filter(isBasisDocument)
      .flatMap(doc => {
        const file = new URL(doc.url, SOPELA_API);
        if (file.origin !== new URL(SOPELA_API).origin || !file.pathname.startsWith('/api/files/public/')) return [];
        file.searchParams.set('origin', SOPELA_PORTAL);
        const name = text(doc.name);
        return [{title: name, url: file.href, kind: documentKind(name), checkedAt: null, sha256: null}];
      })
      .filter((doc, index, array) => array.findIndex(other => other.url === doc.url) === index);
    call.syllabusUrl = call.documents.find(doc => doc.kind === 'temario')?.url ?? null;
    call.sourceHash = hash(JSON.stringify(row));
    result.push(callSchema.parse(call));
  }
  return result;
}

export async function scrapeSopela(client: OfficialClient, now: string, warn: (message: string) => void): Promise<Call[]> {
  const callsInput: unknown = JSON.parse(await client.text(SOPELA_API_CALLS));
  const bagsInput: unknown = JSON.parse(await client.text(SOPELA_API_BAGS));
  const rows = [...z.array(z.object({entityOepId: identifier})).parse(callsInput), ...z.array(z.object({entityOepId: identifier})).parse(bagsInput)];
  if (!rows.length) throw new Error('La API de Sopela no contiene procesos');
  const entityId = rows[0].entityOepId;
  if (rows.some(row => row.entityOepId !== entityId)) throw new Error('La API de Sopela mezcla procesos de varias entidades');
  const entity = z.object({id: identifier, name: z.string()}).parse(JSON.parse(await client.text(`${SOPELA_API}api/EntityOep/${entityId}?${ORIGIN}`)));
  if (entity.id !== entityId || !/^ayuntamiento de sopela\b/i.test(clean(entity.name))) throw new Error('La API no confirma que el convocante sea el Ayuntamiento de Sopela');
  const documents: unknown = JSON.parse(await client.text(`${SOPELA_API}api/publications/1000?${ORIGIN}`));
  if (Array.isArray(documents) && documents.length >= 1000) warn('Los documentos se limitan a las 1000 últimas publicaciones; algunas bases históricas pueden no estar incluidas.');
  return parseSopelaProcesses(callsInput, bagsInput, documents, now, entityId);
}
