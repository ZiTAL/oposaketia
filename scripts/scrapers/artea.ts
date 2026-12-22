import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseIvapList,parseIvapDetail,type IvapListing} from './ivap';
import {readEuskadiFields} from './euskadi';
import {clean,categoryFor,educationIds,parseDate,stableId} from './shared';

export const ARTEA_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m:documentLanguage.EQ.es,rrhhSponsor.EQ.Ayuntamiento%20de%20Artea,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export type ArteaListing=IvapListing & {startDate:string|null};
const OFFICIAL_DOCUMENT_HOSTS=['www.bizkaia.eus','bizkaia.eus','www.bizkaia.net','bizkaia.net','www.ivap.euskadi.eus','www.euskadi.eus','www.boe.es','boe.es','www.artea.eus','artea.eus','www.artea-udala.org','artea-udala.org'];
const STOP_STEMS=new Set(['plaza','plazas','ayunt','artea','del','para','con','por']);

function isArteaName(value:string):boolean{
  const text=normalize(value);
  // Guard against the separate municipality of Gautegiz Arteaga.
  return /\bayuntamiento de artea(?![a-z])/.test(text)||/\barteako udala\b/.test(text);
}

function officialDocumentUrl(raw:string,base:string):string|null{
  try{
    const url=new URL(raw,base);url.hash='';
    if(url.protocol==='http:'&&OFFICIAL_DOCUMENT_HOSTS.includes(url.hostname.toLowerCase()))url.protocol='https:';
    return url.protocol==='https:'?url.href:null;
  }catch{return null;}
}

export function parseArteaSearch(html:string):ArteaListing[]{
  const listings=parseIvapList(html);
  if(!listings.length){
    const text=clean(load(html)('body').text());
    if(/Su b[uú]squeda no ha obtenido ning[uú]n resultado/i.test(text))return [];
    throw new Error('El buscador oficial del IVAP no reconoce resultados para Artea');
  }
  const artea=listings.filter(listing=>isArteaName(listing.summary));
  if(!artea.length)throw new Error('El buscador oficial del IVAP no identifica al Ayuntamiento de Artea');
  return artea.map(listing=>{
    const range=listing.summary.match(/Plazo(?: de inscripci[oó]n)?\s+(?:abierto|cerrado|sin comenzar)\s*\(\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*-\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*\)/i);
    const startDate=range?parseDate(range[1]):null;
    const deadline=(range&&parseDate(range[2]))??listing.deadline;
    return {...listing,deadline,startDate};
  });
}

export function parseArteaDetail(html:string,listing:ArteaListing,now:string):Call{
  const call=parseIvapDetail(html,listing,now);
  const $=load(html);
  const fields=readEuskadiFields($);
  const text=normalize(clean($('body').text()));
  if(!isArteaName(call.organization)&&!isArteaName(text))
    throw new Error('La ficha del IVAP no corresponde al Ayuntamiento de Artea');
  const legacy=/\/contenidos\/empleo_publico\/empleo_publico_\d+\//i.test(listing.url);
  if(legacy){
    const heading=clean($('h3').first().text());
    if(heading&&normalize(heading)!=='informacion general')call.title=heading;
    call.category=categoryFor(call.title);
    const titlePlaces=call.title.match(/^(\d+|un|una|uno|dos|tres|cuatro|cinco)\s+plazas?\b/i)?.[1];
    const numberWords:Record<string,number>={un:1,una:1,uno:1,dos:2,tres:3,cuatro:4,cinco:5};
    const placesFromTitle=titlePlaces?(/^\d+$/.test(titlePlaces)?Number(titlePlaces):numberWords[normalize(titlePlaces)]):null;
    call.places=listing.places&&listing.places>0?listing.places:placesFromTitle&&placesFromTitle>0?placesFromTitle:null;
    if(fields.requisitos){
      call.educationText=fields.requisitos;
      call.acceptedQualifications=educationIds(fields.requisitos);
      call.requirements=[fields.requisitos];
    }
  }
  const documents=call.documents.filter(doc=>doc.url!==listing.url);
  $('a[href]').each((_,anchor)=>{
    const title=clean($(anchor).text());
    if(!/^(?:bases(?:\s+(?:generales|espec[ií]ficas))?|oinarriak|convocatoria\/bases|convocatoria)(?:\s*\([^)]*\))?$/i.test(title))return;
    const url=officialDocumentUrl($(anchor).attr('href')??'',listing.url);
    if(!url||url===listing.url)return;
    if(!documents.some(doc=>doc.url===url))documents.push({title,url,kind:'bases',checkedAt:null,sha256:null});
  });
  call.documents=documents;
  call.sourceId='artea';
  call.id=stableId('artea',listing.url);
  call.organization='Ayuntamiento de Artea';
  call.location='Artea';
  call.province='Bizkaia';
  call.deadline=listing.deadline??parseDate(fields.plazo??'')??call.deadline;
  const today=now.slice(0,10);
  const start=listing.deadline===call.deadline?listing.startDate:null;
  if(call.deadline){
    call.status=call.deadline<today?'Cerrada':start&&start>today?'Próximamente':'Abierta';
  }else{
    call.status='Pendiente de confirmar';
  }
  call.description='Proceso de Artea publicado en el buscador oficial de empleo público del IVAP. La ficha enlaza la documentación oficial; consulta las bases para requisitos, turnos y programa. En registros genéricos antiguos se usa el encabezado de la ficha y sus requisitos. No cubre convocatorias publicadas sólo en el tablón municipal, el BOB o el BOE.';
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

export function dedupeArteaCalls(calls:Call[]):Call[]{
  const score=(call:Call)=>(legacyAnnouncement(call)?0:2)+(call.places?1:0);
  const result:Call[]=[];
  for(const call of calls){
    const index=result.findIndex(item=>sameProcess(item,call));
    if(index<0)result.push(call);
    else if(score(call)>score(result[index]))result[index]=call;
  }
  return result;
}

export async function scrapeArtea(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const html=await client.text(ARTEA_IVAP_SEARCH);
  const listings=parseArteaSearch(html);
  if(load(html)('a[href*="r01kTgtPg"],a[href*="r01kPgCmd"]').length)
    warn('El buscador del IVAP publica más páginas; robots.txt excluye la paginación y sólo se lee la primera.');
  if(!listings.length)return [];
  const calls:Call[]=[];
  for(const listing of listings){
    try{calls.push(parseArteaDetail(await client.text(listing.url),listing,now));}
    catch(error){warn(`${listing.url}: ${error instanceof Error?error.message:'Ficha de Artea no accesible'}`);}
  }
  if(!calls.length)throw new Error('No se ha podido leer ninguna convocatoria de Artea');
  return dedupeArteaCalls(calls);
}
