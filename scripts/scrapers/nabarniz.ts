import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseIvapList,parseIvapDetail,type IvapListing} from './ivap';
import {clean,parseDate,stableId} from './shared';

export const NABARNIZ_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m:documentLanguage.EQ.es,rrhhSponsor.EQ.Ayuntamiento%20de%20Nabarniz,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export type NabarnizListing=IvapListing & {startDate:string|null};
const OFFICIAL_DOCUMENT_HOSTS=['www.bizkaia.eus','bizkaia.eus','www.ivap.euskadi.eus','www.euskadi.eus','www.boe.es','boe.es'];

function officialDocumentUrl(raw:string,base:string):string|null{
  try{
    const url=new URL(raw,base);url.hash='';
    if(url.protocol==='http:'&&OFFICIAL_DOCUMENT_HOSTS.includes(url.hostname.toLowerCase()))url.protocol='https:';
    return url.protocol==='https:'?url.href:null;
  }catch{return null;}
}

export function parseNabarnizSearch(html:string):NabarnizListing[]{
  const listings=parseIvapList(html);
  if(!listings.length){
    const text=clean(load(html)('body').text());
    if(/Su b[uú]squeda no ha obtenido ning[uú]n resultado/i.test(text))return [];
    throw new Error('El buscador oficial del IVAP no reconoce resultados para Nabarniz');
  }
  const nabarniz=listings.filter(listing=>normalize(listing.summary).includes('ayuntamiento de nabarniz'));
  if(!nabarniz.length)throw new Error('El buscador oficial del IVAP no identifica al Ayuntamiento de Nabarniz');
  return nabarniz.map(listing=>{
    const range=listing.summary.match(/Plazo(?: de inscripci[oó]n)?\s+(?:abierto|cerrado|sin comenzar)\s*\(\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*-\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*\)/i);
    const startDate=range?parseDate(range[1]):null;
    const deadline=(range&&parseDate(range[2]))??listing.deadline;
    return {...listing,deadline,startDate};
  });
}

export function parseNabarnizDetail(html:string,listing:NabarnizListing,now:string):Call{
  const call=parseIvapDetail(html,listing,now);
  const $=load(html);
  const organization=normalize(call.organization);
  if(!organization.includes('ayuntamiento de nabarniz')&&!organization.includes('nabarnizko udala'))
    throw new Error('La ficha del IVAP no corresponde al Ayuntamiento de Nabarniz');
  const documents=call.documents.filter(doc=>doc.url!==listing.url);
  // IVAP's older BOB links use plain HTTP. Upgrade only approved official hosts
  // to the HTTPS URL actually served by the repository runtime.
  $('a[href]').each((_,anchor)=>{
    const title=clean($(anchor).text());
    if(!/^(?:bases|oinarriak)(?:\s*\([^)]*\))?$/i.test(title))return;
    const url=officialDocumentUrl($(anchor).attr('href')??'',listing.url);
    if(!url||url===listing.url)return;
    if(!documents.some(doc=>doc.url===url))documents.push({title,url,kind:'bases',checkedAt:null,sha256:null});
  });
  call.documents=documents;
  call.sourceId='nabarniz';
  call.id=stableId('nabarniz',listing.url);
  call.organization='Ayuntamiento de Nabarniz';
  call.location='Nabarniz';
  call.province='Bizkaia';
  call.deadline=listing.deadline??call.deadline;
  const today=now.slice(0,10);
  if(call.deadline){
    call.status=listing.startDate&&listing.startDate>today?'Próximamente':call.deadline<today?'Cerrada':'Abierta';
  }else{
    call.status='Pendiente de confirmar';
  }
  call.description='Proceso de Nabarniz publicado en el buscador oficial de empleo público del IVAP. La ficha enlaza la documentación oficial; consulta las bases para requisitos, turnos y programa. No cubre convocatorias publicadas sólo en el tablón municipal, el BOB o el BOE.';
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export function dedupeNabarnizCalls(calls:Call[]):Call[]{
  const score=(call:Call)=>(/\/empleo_publico_\d+\//i.test(call.sourceUrl)?0:2)+(call.places?1:0);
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

export async function scrapeNabarniz(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const html=await client.text(NABARNIZ_IVAP_SEARCH);
  const listings=parseNabarnizSearch(html);
  if(load(html)('a[href*="r01kTgtPg"],a[href*="r01kPgCmd"]').length)
    warn('El buscador del IVAP publica más páginas; robots.txt excluye la paginación y sólo se lee la primera.');
  if(!listings.length)return [];
  const calls:Call[]=[];
  for(const listing of listings){
    try{calls.push(parseNabarnizDetail(await client.text(listing.url),listing,now));}
    catch(error){warn(`${listing.url}: ${error instanceof Error?error.message:'Ficha de Nabarniz no accesible'}`);}
  }
  if(!calls.length)throw new Error('No se ha podido leer ninguna convocatoria de Nabarniz');
  return dedupeNabarnizCalls(calls);
}
