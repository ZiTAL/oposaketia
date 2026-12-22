import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseIvapList,parseIvapDetail,type IvapListing} from './ivap';
import {readEuskadiFields} from './euskadi';
import {clean,parseDate,stableId} from './shared';

export const BERRIATUA_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m:documentLanguage.EQ.es,rrhhSponsor.EQ.Ayuntamiento%20de%20Berriatua,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export type BerriatuaListing=IvapListing & {startDate:string|null};
const OFFICIAL_DOCUMENT_HOSTS=['www.bizkaia.eus','bizkaia.eus','www.bizkaia.net','bizkaia.net','www.ivap.euskadi.eus','www.euskadi.eus','www.boe.es','boe.es','www.berriatua.eus','berriatua.eus'];

function officialDocumentUrl(raw:string,base:string):string|null{
  try{
    const url=new URL(raw,base);url.hash='';
    if(url.protocol==='http:'&&OFFICIAL_DOCUMENT_HOSTS.includes(url.hostname.toLowerCase()))url.protocol='https:';
    return url.protocol==='https:'?url.href:null;
  }catch{return null;}
}

export function parseBerriatuaSearch(html:string):BerriatuaListing[]{
  const listings=parseIvapList(html);
  if(!listings.length){
    const text=clean(load(html)('body').text());
    if(/Su b[uú]squeda no ha obtenido ning[uú]n resultado/i.test(text))return [];
    throw new Error('El buscador oficial del IVAP no reconoce resultados para Berriatua');
  }
  const berriatua=listings.filter(listing=>{
    const summary=normalize(listing.summary);
    return summary.includes('ayuntamiento de berriatua')||summary.includes('berriatuko udala');
  });
  if(!berriatua.length)throw new Error('El buscador oficial del IVAP no identifica al Ayuntamiento de Berriatua');
  return berriatua.map(listing=>{
    const range=listing.summary.match(/Plazo(?: de inscripci[oó]n)?\s+(?:abierto|cerrado|sin comenzar)\s*\(\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*-\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*\)/i);
    const startDate=range?parseDate(range[1]):null;
    const deadline=(range&&parseDate(range[2]))??listing.deadline;
    return {...listing,deadline,startDate};
  });
}

export function parseBerriatuaDetail(html:string,listing:BerriatuaListing,now:string):Call{
  const call=parseIvapDetail(html,listing,now);
  const $=load(html);
  const fields=readEuskadiFields($);
  const organization=normalize(call.organization);
  if(!organization.includes('ayuntamiento de berriatua')&&!organization.includes('berriatuko udala'))
    throw new Error('La ficha del IVAP no corresponde al Ayuntamiento de Berriatua');
  const documents=call.documents.filter(doc=>doc.url!==listing.url);
  $('a[href]').each((_,anchor)=>{
    const title=clean($(anchor).text());
    if(!/^(?:bases(?:\s+(?:generales|espec[ií]ficas))?|oinarriak|convocatoria\/bases|convocatoria)(?:\s*\([^)]*\))?$/i.test(title))return;
    const url=officialDocumentUrl($(anchor).attr('href')??'',listing.url);
    if(!url||url===listing.url)return;
    if(!documents.some(doc=>doc.url===url))documents.push({title,url,kind:'bases',checkedAt:null,sha256:null});
  });
  call.documents=documents;
  call.sourceId='berriatua';
  call.id=stableId('berriatua',listing.url);
  call.organization='Ayuntamiento de Berriatua';
  call.location='Berriatua';
  call.province='Bizkaia';
  const detailPlaces=fields['nº plazas'];
  if(!call.places&&detailPlaces&&/^\d+$/.test(detailPlaces)&&Number(detailPlaces)>0)call.places=Number(detailPlaces);
  call.deadline=parseDate(fields.plazo??'')??listing.deadline??call.deadline;
  const today=now.slice(0,10);
  const start=listing.deadline===call.deadline?listing.startDate:null;
  if(call.deadline){
    call.status=call.deadline<today?'Cerrada':start&&start>today?'Próximamente':'Abierta';
  }else{
    call.status='Pendiente de confirmar';
  }
  call.description='Proceso de Berriatua publicado en el buscador oficial de empleo público del IVAP. La ficha enlaza la documentación oficial; consulta las bases para requisitos, turnos y programa. No cubre convocatorias publicadas sólo en el tablón municipal, el BOB o el BOE.';
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeBerriatua(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const html=await client.text(BERRIATUA_IVAP_SEARCH);
  const listings=parseBerriatuaSearch(html);
  if(load(html)('a[href*="r01kTgtPg"],a[href*="r01kPgCmd"]').length)
    warn('El buscador del IVAP publica más páginas; robots.txt excluye la paginación y sólo se lee la primera.');
  if(!listings.length)return [];
  const calls:Call[]=[];
  for(const listing of listings){
    try{calls.push(parseBerriatuaDetail(await client.text(listing.url),listing,now));}
    catch(error){warn(`${listing.url}: ${error instanceof Error?error.message:'Ficha de Berriatua no accesible'}`);}
  }
  if(!calls.length)throw new Error('No se ha podido leer ninguna convocatoria de Berriatua');
  return calls;
}
