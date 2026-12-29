import { normalize, type Call } from '../../src/lib/catalogue';
import { OfficialClient } from './http';
import {
  CAMPO_HEADERS,
  parseCampoListing,
  verifyCampoDocuments,
  type CampoProcess,
} from './azpiegiturak';

export const AZKUE_LIST = 'https://www.campo-ochandiano.com/conexiones/api/ProcesoSeleccion/GetActivos';
export const AZKUE_OFFERS = 'https://www.campo-ochandiano.com/ofertas/list';
export const AZKUE_HEADERS = CAMPO_HEADERS;

function words(value: string | null | undefined) {
  return normalize(value ?? '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
}

function subtitle(item: CampoProcess) {
  return item.subtitulo_es || item.subtitulo_eu || item.subtitulo_en || item.subtitulo || '';
}

export function isAzkueItem(item: Pick<CampoProcess, 'subtitulo' | 'subtitulo_es' | 'subtitulo_eu' | 'subtitulo_en'>) {
  return words(subtitle(item as CampoProcess)).includes('azkue');
}

export function parseAzkueListing(payload: unknown, now: string): Call[] {
  return parseCampoListing(payload, now, isAzkueItem, 'azkue', 'Azkue Fundazioa');
}

export async function scrapeAzkue(client: OfficialClient, now: string, warn: (message: string) => void = () => {}): Promise<Call[]> {
  const payload = await client.json(AZKUE_LIST, AZKUE_HEADERS);
  const calls = parseAzkueListing(payload, now);
  await verifyCampoDocuments(client, calls, now, warn);
  return calls;
}
