import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseIvapList,parseIvapDetail,type IvapListing} from './ivap';
import {clean,parseDate,stableId} from './shared';

export const FORUA_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m:documentLanguage.EQ.es,rrhhSponsor.EQ.Ayuntamiento%20de%20Forua,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export type ForuaListing=IvapListing & {startDate:string|null};

export function parseForuaSearch(html:string):ForuaListing[]{
  const listings=parseIvapList(html);
  if(!listings.length){
    const text=clean(load(html)('body').text());
    if(/Su b[uú]squeda no ha obtenido ning[uú]n resultado/i.test(text))return [];
    throw new Error('El buscador oficial del IVAP no reconoce resultados para Forua');
  }
  const forua=listings.filter(listing=>normalize(listing.summary).includes('ayuntamiento de forua'));
  if(!forua.length)throw new Error('El buscador oficial del IVAP no identifica al Ayuntamiento de Forua');
  return forua.map(listing=>{
    const range=listing.summary.match(/Plazo(?: de inscripci[oó]n)?\s+(?:abierto|cerrado|sin comenzar)\s*\(\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*-\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*\)/i);
    const startDate=range?parseDate(range[1]):null;
    const deadline=(range&&parseDate(range[2]))??listing.deadline;
    return {...listing,deadline,startDate};
  });
}

export function parseForuaDetail(html:string,listing:ForuaListing,now:string):Call{
  const call=parseIvapDetail(html,listing,now);
  const $=load(html);
  const text=normalize(clean($('body').text()));
  if(!text.includes('ayuntamiento de forua')&&!normalize(call.organization).includes('ayuntamiento de forua'))
    throw new Error('La ficha del IVAP no corresponde al Ayuntamiento de Forua');
  call.documents=call.documents.filter(doc=>doc.url!==listing.url);
  call.sourceId='forua';
  call.id=stableId('forua',listing.url);
  call.organization='Ayuntamiento de Forua';
  call.location='Forua';
  call.province='Bizkaia';
  call.deadline=listing.deadline??call.deadline;
  const today=now.slice(0,10);
  if(call.deadline){
    call.status=listing.startDate&&listing.startDate>today?'Próximamente':call.deadline<today?'Cerrada':'Abierta';
  }else{
    call.status='Pendiente de confirmar';
  }
  call.description='Proceso de Forua publicado en el buscador oficial de empleo público del IVAP. La ficha enlaza la documentación oficial; consulta las bases para requisitos, turnos y programa. No cubre convocatorias publicadas sólo en el tablón municipal, el BOB o el BOE.';
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export function dedupeForuaCalls(calls:Call[]):Call[]{
  const score=(call:Call)=>(/^empleo_publico_\d+$/i.test(call.title)?0:2)+(call.places?1:0);
  const result:Call[]=[];
  for(const call of calls){
    const document=call.documents.find(doc=>doc.url!==call.sourceUrl)?.url;
    if(!document){result.push(call);continue;}
    const index=result.findIndex(item=>item.documents.find(doc=>doc.url!==item.sourceUrl)?.url===document);
    if(index<0)result.push(call);
    else if(score(call)>score(result[index]))result[index]=call;
  }
  return result;
}

export async function scrapeForua(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const html=await client.text(FORUA_IVAP_SEARCH);
  const listings=parseForuaSearch(html);
  if(load(html)('a[href*="r01kTgtPg"],a[href*="r01kPgCmd"]').length)
    warn('El buscador del IVAP publica más páginas; robots.txt excluye la paginación y sólo se lee la primera.');
  if(!listings.length)return [];
  const calls:Call[]=[];
  for(const listing of listings){
    try{calls.push(parseForuaDetail(await client.text(listing.url),listing,now));}
    catch(error){warn(`${listing.url}: ${error instanceof Error?error.message:'Ficha de Forua no accesible'}`);}
  }
  if(!calls.length)throw new Error('No se ha podido leer ninguna convocatoria de Forua');
  return dedupeForuaCalls(calls);
}
