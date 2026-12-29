import { normalize, type Call } from '../../src/lib/catalogue';
import { OfficialClient } from './http';
import {
  CAMPO_HEADERS,
  parseCampoListing,
  verifyCampoDocuments,
  type CampoProcess,
} from './azpiegiturak';

export const SEED_CAPITAL_LIST = 'https://www.campo-ochandiano.com/conexiones/api/ProcesoSeleccion/GetActivos';
export const SEED_CAPITAL_OFFERS = 'https://www.campo-ochandiano.com/ofertas/list';
export const SEED_CAPITAL_HEADERS = CAMPO_HEADERS;

function words(value: string | null | undefined) {
  return normalize(value ?? '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
}

function subtitle(item: CampoProcess) {
  return item.subtitulo_es || item.subtitulo_eu || item.subtitulo_en || item.subtitulo || '';
}

export function isSeedCapitalItem(item: Pick<CampoProcess, 'subtitulo' | 'subtitulo_es' | 'subtitulo_eu' | 'subtitulo_en'>) {
  const tokens = words(subtitle(item as CampoProcess));
  return tokens.includes('seed') && tokens.includes('capital');
}

export function parseSeedCapitalListing(payload: unknown, now: string): Call[] {
  return parseCampoListing(payload, now, isSeedCapitalItem, 'seed-capital', 'Seed Capital Bizkaia');
}

export async function scrapeSeedCapital(client: OfficialClient, now: string, warn: (message: string) => void = () => {}): Promise<Call[]> {
  const payload = await client.json(SEED_CAPITAL_LIST, SEED_CAPITAL_HEADERS);
  const calls = parseSeedCapitalListing(payload, now);
  await verifyCampoDocuments(client, calls, now, warn);
  return calls;
}
