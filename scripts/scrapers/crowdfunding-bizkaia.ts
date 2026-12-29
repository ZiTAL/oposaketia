import { normalize, type Call } from '../../src/lib/catalogue';
import { OfficialClient } from './http';
import {
  CAMPO_HEADERS,
  parseCampoListing,
  verifyCampoDocuments,
  type CampoProcess,
} from './azpiegiturak';

export const CROWDFUNDING_BIZKAIA_LIST = 'https://www.campo-ochandiano.com/conexiones/api/ProcesoSeleccion/GetActivos';
export const CROWDFUNDING_BIZKAIA_OFFERS = 'https://www.campo-ochandiano.com/ofertas/list';
export const CROWDFUNDING_BIZKAIA_HEADERS = CAMPO_HEADERS;

function words(value: string | null | undefined) {
  return normalize(value ?? '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
}

function subtitle(item: CampoProcess) {
  return item.subtitulo_es || item.subtitulo_eu || item.subtitulo_en || item.subtitulo || '';
}

export function isCrowdfundingBizkaiaItem(item: Pick<CampoProcess, 'subtitulo' | 'subtitulo_es' | 'subtitulo_eu' | 'subtitulo_en'>) {
  const tokens = words(subtitle(item as CampoProcess));
  return tokens.includes('crowdfunding') && tokens.includes('bizkaia');
}

export function parseCrowdfundingBizkaiaListing(payload: unknown, now: string): Call[] {
  return parseCampoListing(payload, now, isCrowdfundingBizkaiaItem, 'crowdfunding-bizkaia', 'Crowdfunding Bizkaia');
}

export async function scrapeCrowdfundingBizkaia(client: OfficialClient, now: string, warn: (message: string) => void = () => {}): Promise<Call[]> {
  const payload = await client.json(CROWDFUNDING_BIZKAIA_LIST, CROWDFUNDING_BIZKAIA_HEADERS);
  const calls = parseCrowdfundingBizkaiaListing(payload, now);
  await verifyCampoDocuments(client, calls, now, warn);
  return calls;
}
