import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseIvapList,parseIvapDetail,type IvapListing} from './ivap';
import {readEuskadiFields} from './euskadi';
import {clean,educationIds,parseDate,stableId} from './shared';

export const IURRETA_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m:documentLanguage.EQ.es,rrhhSponsor.EQ.Ayuntamiento%20de%20Iurreta,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export type IurretaListing=IvapListing & {startDate:string|null};
const OFFICIAL_DOCUMENT_HOSTS=['www.bizkaia.eus','bizkaia.eus','www.bizkaia.net','bizkaia.net','www.ivap.euskadi.eus','www.euskadi.eus','www.boe.es','boe.es'];
const STOP_STEMS=new Set(['plaza','plazas','ayunt','iurre','del','para','con','por']);

function officialDocumentUrl(raw:string,base:string):string|null{
  try{
    const url=new URL(raw,base);url.hash='';
    if(url.protocol==='http:'&&OFFICIAL_DOCUMENT_HOSTS.includes(url.hostname.toLowerCase()))url.protocol='https:';
    return url.protocol==='https:'?url.href:null;
  }catch{return null;}
}

export function parseIurretaSearch(html:string):IurretaListing[]{
  const listings=parseIvapList(html);
  if(!listings.length){
    const text=clean(load(html)('body').text());
    if(/Su b[uú]squeda no ha obtenido ning[uú]n resultado/i.test(text))return [];
    throw new Error('El buscador oficial del IVAP no reconoce resultados para Iurreta');
  }
  const iurreta=listings.filter(listing=>normalize(listing.summary).includes('ayuntamiento de iurreta'));
  if(!iurreta.length)throw new Error('El buscador oficial del IVAP no identifica al Ayuntamiento de Iurreta');
  return iurreta.map(listing=>{
    const range=listing.summary.match(/Plazo(?: de inscripci[oó]n)?\s+(?:abierto|cerrado|sin comenzar)\s*\(\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*-\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*\)/i);
    const startDate=range?parseDate(range[1]):null;
    const deadline=(range&&parseDate(range[2]))??listing.deadline;
    return {...listing,deadline,startDate};
  });
}

export function parseIurretaDetail(html:string,listing:IurretaListing,now:string):Call{
  const call=parseIvapDetail(html,listing,now);
  const $=load(html);
  const fields=readEuskadiFields($);
  const text=normalize(clean($('body').text()));
  if(!text.includes('ayuntamiento de iurreta')&&!text.includes('iurretako udala')&&!normalize(call.organization).includes('ayuntamiento de iurreta'))
    throw new Error('La ficha del IVAP no corresponde al Ayuntamiento de Iurreta');
  const legacy=/\/contenidos\/empleo_publico\/empleo_publico_\d+\//i.test(listing.url);
  if(legacy){
    const heading=clean($('h3').first().text());
    if(heading&&!/^informacion general$/i.test(normalize(heading)))call.title=heading;
    const titlePlaces=call.title.match(/^(\d+)\s+plaza/i)?.[1];
    call.places=listing.places&&listing.places>0?listing.places:titlePlaces&&Number(titlePlaces)>0?Number(titlePlaces):null;
    if(fields.requisitos){
      call.educationText=fields.requisitos;
      call.acceptedQualifications=educationIds(fields.requisitos);
      call.requirements=[fields.requisitos];
    }
  }
  const documents=call.documents.filter(doc=>doc.url!==listing.url);
  // IVAP's older BOB links use plain HTTP. Upgrade only approved official hosts
  // to the HTTPS URL served by the repository runtime.
  $('a[href]').each((_,anchor)=>{
    const title=clean($(anchor).text());
    if(!/^(?:bases|oinarriak|convocatoria\/bases)(?:\s*\([^)]*\))?$/i.test(title))return;
    const url=officialDocumentUrl($(anchor).attr('href')??'',listing.url);
    if(!url||url===listing.url)return;
    if(!documents.some(doc=>doc.url===url))documents.push({title,url,kind:'bases',checkedAt:null,sha256:null});
  });
  call.documents=documents;
  call.sourceId='iurreta';
  call.id=stableId('iurreta',listing.url);
  call.organization='Ayuntamiento de Iurreta';
  call.location='Iurreta';
  call.province='Bizkaia';
  call.deadline=listing.deadline??call.deadline;
  const today=now.slice(0,10);
  if(call.deadline){
    call.status=listing.startDate&&listing.startDate>today?'Próximamente':call.deadline<today?'Cerrada':'Abierta';
  }else{
    call.status='Pendiente de confirmar';
  }
  call.description='Proceso de Iurreta publicado en el buscador oficial de empleo público del IVAP. La ficha enlaza la documentación oficial; consulta las bases para requisitos, turnos y programa. Algunos registros genéricos del IVAP muestran el título de la tarjeta desactualizado; se usa el encabezado de la ficha. No cubre convocatorias publicadas sólo en el tablón municipal, el BOB o el BOE.';
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

function titleStems(call:Call):Set<string>{
  return new Set(normalize(call.title).replace(/[^a-z0-9]+/g,' ').split(' ').filter(word=>word.length>=4).map(word=>word.slice(0,5)).filter(stem=>!STOP_STEMS.has(stem)));
}

function legacyAnnouncement(call:Call):boolean{
  return /\/contenidos\/empleo_publico\/empleo_publico_\d+\//i.test(call.sourceUrl);
}

function sameProcess(a:Call,b:Call):boolean{
  const documentA=a.documents.find(doc=>doc.url!==a.sourceUrl)?.url;
  const documentB=b.documents.find(doc=>doc.url!==b.sourceUrl)?.url;
  if(documentA&&documentB&&documentA===documentB)return true;
  if(!a.deadline||a.deadline!==b.deadline||legacyAnnouncement(a)===legacyAnnouncement(b))return false;
  const stemsA=titleStems(a),stemsB=titleStems(b);
  return [...stemsA].some(stem=>stemsB.has(stem));
}

export function dedupeIurretaCalls(calls:Call[]):Call[]{
  const score=(call:Call)=>(legacyAnnouncement(call)?0:2)+(call.places?1:0);
  const result:Call[]=[];
  for(const call of calls){
    const index=result.findIndex(item=>sameProcess(item,call));
    if(index<0)result.push(call);
    else if(score(call)>score(result[index]))result[index]=call;
  }
  return result;
}

export async function scrapeIurreta(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const html=await client.text(IURRETA_IVAP_SEARCH);
  const listings=parseIurretaSearch(html);
  if(load(html)('a[href*="r01kTgtPg"],a[href*="r01kPgCmd"]').length)
    warn('El buscador del IVAP publica más páginas; robots.txt excluye la paginación y sólo se lee la primera.');
  if(!listings.length)return [];
  const calls:Call[]=[];
  for(const listing of listings){
    try{calls.push(parseIurretaDetail(await client.text(listing.url),listing,now));}
    catch(error){warn(`${listing.url}: ${error instanceof Error?error.message:'Ficha de Iurreta no accesible'}`);}
  }
  if(!calls.length)throw new Error('No se ha podido leer ninguna convocatoria de Iurreta');
  return dedupeIurretaCalls(calls);
}
