import { Pool } from 'pg';
import { cache } from 'react';
import { randomUUID } from 'node:crypto';
import { callSchema, catalogueSchema,normalizeCallQualifications } from './catalogue';
import demo from '../../data/demo.json';

const globalDb = globalThis as unknown as { oposaketiaPool?: Pool };
type Snapshot = {token:string;key:string;version:string;expiresAt:number;retainUntil:number;calls:import('./catalogue').Call[]};
const snapshots=new Map<string,Snapshot>();
let currentSnapshot:Snapshot|undefined;
let refreshPromise:Promise<Snapshot>|undefined;
export class SnapshotExpired extends Error {}
export function getPool() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL no configurada');
  return globalDb.oposaketiaPool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 5, connectionTimeoutMillis: 5000, statement_timeout: 10000 });
}
export async function getCatalogueSnapshot(token?:string) {
  if (!process.env.DATABASE_URL) {
    if (process.env.DEMO_MODE !== 'true') throw new Error('Configura DATABASE_URL o activa DEMO_MODE=true');
  }
  const key=`${process.env.DATABASE_URL}|${process.env.DEMO_MODE}`;
  const now=Date.now();
  for(const [id,snapshot] of snapshots)if(snapshot.retainUntil<=now)snapshots.delete(id);
  if(token){
    const snapshot=snapshots.get(token);
    if(!snapshot||snapshot.key!==key)throw new SnapshotExpired('Catalogue snapshot expired. Restart pagination from page 1.');
    snapshot.retainUntil=now+5*60_000;
    return snapshot;
  }
  if(currentSnapshot?.key===key&&currentSnapshot.expiresAt>now){currentSnapshot.retainUntil=now+5*60_000;return currentSnapshot;}
  if(!refreshPromise)refreshPromise=refreshSnapshot(key).finally(()=>{refreshPromise=undefined;});
  return refreshPromise;
}
async function refreshSnapshot(key:string):Promise<Snapshot>{
  const previous=currentSnapshot?.key===key?currentSnapshot:undefined;
  const version=process.env.DATABASE_URL?await catalogueVersion():'demo';
  if(previous?.version===version){previous.expiresAt=Date.now()+30_000;previous.retainUntil=Date.now()+5*60_000;snapshots.set(previous.token,previous);return previous;}
  const calls=process.env.DATABASE_URL?await loadCatalogueFromDatabase():catalogueSchema.parse(demo).map(normalizeCallQualifications);
  const snapshot:Snapshot={token:randomUUID().replaceAll('-',''),key,version,expiresAt:Date.now()+30_000,retainUntil:Date.now()+5*60_000,calls};
  snapshots.set(snapshot.token,snapshot);
  while(snapshots.size>12)snapshots.delete(snapshots.keys().next().value!);
  currentSnapshot=snapshot;
  return snapshot;
}
async function catalogueVersion(){
  const result=await getPool().query('SELECT count(*)::int AS count, max(updated_at) AS latest FROM calls');
  return `${result.rows[0].count}:${result.rows[0].latest?.toISOString()??''}`;
}
export async function getCatalogue() {
  return (await getCatalogueSnapshot()).calls;
}
async function loadCatalogueFromDatabase(){
  // Lists do not need the full syllabus; individual pages retrieve the full document.
  const result = await getPool().query(`SELECT document - 'topics' - 'requirements' - 'documents' || '{"topics":[],"requirements":[],"documents":[]}'::jsonb AS document FROM calls ORDER BY document->>'title'`);
  const calls = catalogueSchema.parse(result.rows.map(row => row.document)).map(normalizeCallQualifications);
  return process.env.DEMO_MODE === 'true' ? calls : calls.filter(call => !call.isDemo);
}
export const getCall = cache(async (id: string) => {
  if (!process.env.DATABASE_URL) return (await getCatalogue()).find(call=>call.id===id);
  const result=await getPool().query('SELECT document FROM calls WHERE id=$1',[id]);
  if(!result.rows.length)return undefined;
  const call=normalizeCallQualifications(callSchema.parse(result.rows[0].document));
  return call.isDemo && process.env.DEMO_MODE!=='true'?undefined:call;
});
export async function getSourceReports():Promise<Array<{id:string;last_success:string|null;status:string;count:number;attemptedAt:string;warningCount:number}>>{
  if(!process.env.DATABASE_URL)return [];
  const exists=await getPool().query("SELECT to_regclass('public.scrape_sources') AS table_name");
  if(!exists.rows[0]?.table_name)return [];
  const result=await getPool().query('SELECT id,last_success,report FROM scrape_sources ORDER BY id');
  return result.rows.map(row=>({id:row.id,last_success:row.last_success?new Date(row.last_success).toISOString():null,status:row.report.status,count:row.report.count,attemptedAt:row.report.attemptedAt,warningCount:row.report.warningCount}));
}
