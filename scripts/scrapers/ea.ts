import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseIvapList,parseIvapDetail,type IvapListing} from './ivap';
import {readEuskadiFields} from './euskadi';
import {clean,parseDate,stableId} from './shared';

export const EA_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m:documentLanguage.EQ.es,rrhhSponsor.EQ.Ayuntamiento%20de%20Ea,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export type EaListing=IvapListing & {startDate:string|null};
const OFFICIAL_DOCUMENT_HOSTS=['www.bizkaia.eus','bizkaia.eus','www.bizkaia.net','bizkaia.net','www.ivap.euskadi.eus','www.euskadi.eus','www.boe.es','boe.es','www.eakoudala.net','eakoudala.net'];

function isEaName(value:string):boolean{
  const text=normalize(value);
  return /\bayuntamiento de ea(?![a-z])/.test(text)||/\beako udala\b/.test(text);
}

function officialDocumentUrl(raw:string,base:string):string|null{
  try{
    const url=new URL(raw,base);url.hash='';
    const host=url.hostname.toLowerCase();
    if(url.protocol==='http:'&&OFFICIAL_DOCUMENT_HOSTS.includes(host))url.protocol='https:';
    if(url.protocol!=='https:'||!OFFICIAL_DOCUMENT_HOSTS.includes(host))return null;
    return url.href;
  }catch{return null;}
}

export function parseEaSearch(html:string):EaListing[]{
  const listings=parseIvapList(html);
  if(!listings.length){
    const text=clean(load(html)('body').text());
    if(/Su b[uú]squeda no ha obtenido ning[uú]n resultado/i.test(text))return [];
    throw new Error('El buscador oficial del IVAP no reconoce resultados para Ea');
  }
  const ea=listings.filter(listing=>isEaName(listing.summary));
  if(!ea.length)throw new Error('El buscador oficial del IVAP no identifica al Ayuntamiento de Ea');
  return ea.map(listing=>{
    const range=listing.summary.match(/Plazo(?: de inscripci[oó]n)?\s+(?:abierto|cerrado|sin comenzar)\s*\(\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*-\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*\)/i);
    const startDate=range?parseDate(range[1]):null;
    const deadline=(range&&parseDate(range[2]))??listing.deadline;
    return {...listing,deadline,startDate};
  });
}

export function parseEaDetail(html:string,listing:EaListing,now:string):Call{
  const call=parseIvapDetail(html,listing,now);
  const $=load(html);
  const fields=readEuskadiFields($);
  if(!isEaName(call.organization))
    throw new Error('La ficha del IVAP no corresponde al Ayuntamiento de Ea');
  const documents=call.documents.filter(doc=>doc.url!==listing.url);
  // Historical IVAP records link BOB bases over plain HTTP and hide the PDF
  // from the listing parser. Upgrade only approved official hosts to HTTPS.
  $('a[href]').each((_,anchor)=>{
    const title=clean($(anchor).text());
    if(!/^\.?(?:bases(?:\s+(?:generales|espec[ií]ficas))?|oinarriak|convocatoria\/bases|convocatoria)(?:\s*\([^)]*\))?$/i.test(title))return;
    const url=officialDocumentUrl($(anchor).attr('href')??'',listing.url);
    if(!url||url===listing.url)return;
    if(!documents.some(doc=>doc.url===url))documents.push({title,url,kind:'bases',checkedAt:null,sha256:null});
  });
  call.documents=documents;
  call.sourceId='ea';
  call.id=stableId('ea',listing.url);
  call.organization='Ayuntamiento de Ea';
  call.location='Ea';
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
  call.description='Proceso de Ea publicado en el buscador oficial de empleo público del IVAP. La ficha enlaza la documentación oficial; consulta las bases para requisitos, turnos y programa. Un registro de «Varios procesos» puede agrupar varias categorías bajo las mismas bases y se conserva como una sola entrada del buscador. No cubre convocatorias publicadas sólo en el tablón municipal, el BOB o el BOE.';
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeEa(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const html=await client.text(EA_IVAP_SEARCH);
  const listings=parseEaSearch(html);
  if(load(html)('a[href*="r01kTgtPg"],a[href*="r01kPgCmd"]').length)
    warn('El buscador del IVAP publica más páginas; robots.txt excluye la paginación y sólo se lee la primera.');
  if(!listings.length)return [];
  const calls:Call[]=[];
  for(const listing of listings){
    try{calls.push(parseEaDetail(await client.text(listing.url),listing,now));}
    catch(error){warn(`${listing.url}: ${error instanceof Error?error.message:'Ficha de Ea no accesible'}`);}
  }
  if(!calls.length)throw new Error('No se ha podido leer ninguna convocatoria de Ea');
  return calls;
}
