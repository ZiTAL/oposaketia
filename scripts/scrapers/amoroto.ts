import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseIvapList,parseIvapDetail,type IvapListing} from './ivap';
import {readEuskadiFields} from './euskadi';
import {clean,categoryFor,educationIds,parseDate,stableId} from './shared';

export const AMOROTO_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m:documentLanguage.EQ.es,rrhhSponsor.EQ.Ayuntamiento%20de%20Amoroto,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export type AmorotoListing=IvapListing & {startDate:string|null};
const OFFICIAL_DOCUMENT_HOSTS=['www.bizkaia.eus','bizkaia.eus','www.bizkaia.net','bizkaia.net','www.ivap.euskadi.eus','www.euskadi.eus','www.boe.es','boe.es','www.amoroto.eus','amoroto.eus','www.amoroto.net','amoroto.net'];
const STOP_STEMS=new Set(['plaza','plazas','ayunt','amoro','del','para','con','por']);

function officialDocumentUrl(raw:string,base:string):string|null{
  try{
    const url=new URL(raw,base);url.hash='';
    const host=url.hostname.toLowerCase();
    // The directory-listed .net host now redirects documents to a login page;
    // the municipal .eus alias serves the same official paths over HTTPS.
    if(host==='amoroto.net'||host==='www.amoroto.net')url.hostname='www.amoroto.eus';
    const normalizedHost=url.hostname.toLowerCase();
    if(url.protocol==='http:'&&OFFICIAL_DOCUMENT_HOSTS.includes(normalizedHost))url.protocol='https:';
    return url.protocol==='https:'?url.href:null;
  }catch{return null;}
}

export function parseAmorotoSearch(html:string):AmorotoListing[]{
  const listings=parseIvapList(html);
  if(!listings.length){
    const text=clean(load(html)('body').text());
    if(/Su b[uú]squeda no ha obtenido ning[uú]n resultado/i.test(text))return [];
    throw new Error('El buscador oficial del IVAP no reconoce resultados para Amoroto');
  }
  const amoroto=listings.filter(listing=>{
    const summary=normalize(listing.summary);
    return summary.includes('ayuntamiento de amoroto')||summary.includes('amorotoko udala');
  });
  if(!amoroto.length)throw new Error('El buscador oficial del IVAP no identifica al Ayuntamiento de Amoroto');
  return amoroto.map(listing=>{
    const range=listing.summary.match(/Plazo(?: de inscripci[oó]n)?\s+(?:abierto|cerrado|sin comenzar)\s*\(\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*-\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*\)/i);
    const startDate=range?parseDate(range[1]):null;
    const deadline=(range&&parseDate(range[2]))??listing.deadline;
    return {...listing,deadline,startDate};
  });
}

export function parseAmorotoDetail(html:string,listing:AmorotoListing,now:string):Call{
  const call=parseIvapDetail(html,listing,now);
  const $=load(html);
  const fields=readEuskadiFields($);
  const organization=normalize(call.organization);
  if(!organization.includes('ayuntamiento de amoroto')&&!organization.includes('amorotoko udala'))
    throw new Error('La ficha del IVAP no corresponde al Ayuntamiento de Amoroto');
  const legacy=/\/contenidos\/empleo_publico\/empleo_publico_\d+\//i.test(listing.url);
  if(legacy){
    const heading=clean($('h3').first().text());
    if(heading&&normalize(heading)!=='informacion general')call.title=heading;
    call.category=categoryFor(call.title);
    const titlePlaces=call.title.match(/^(\d+|un|una|uno|dos|tres|cuatro|cinco)\s+(?:\(\d+\)\s+)?plazas?\b/i)?.[1];
    const numberWords:Record<string,number>={un:1,una:1,uno:1,dos:2,tres:3,cuatro:4,cinco:5};
    const placesFromTitle=titlePlaces?(/^\d+$/.test(titlePlaces)?Number(titlePlaces):numberWords[normalize(titlePlaces)]):null;
    call.places=listing.places&&listing.places>0?listing.places:placesFromTitle&&placesFromTitle>0?placesFromTitle:null;
    if(fields.requisitos){
      call.educationText=fields.requisitos;
      call.acceptedQualifications=educationIds(fields.requisitos);
      call.requirements=[fields.requisitos];
    }
  }
  const documents=call.documents
    .filter(doc=>doc.url!==listing.url)
    .flatMap(doc=>{
      const url=officialDocumentUrl(doc.url,listing.url);
      return url&&url!==listing.url?[{...doc,url}]:[];
    })
    .filter((doc,index,array)=>array.findIndex(other=>other.url===doc.url)===index);
  $('a[href]').each((_,anchor)=>{
    const title=clean($(anchor).text());
    if(!/^(?:bases(?:\s+(?:generales|espec[ií]ficas))?|oinarriak|convocatoria\/bases|convocatoria)(?:\s*\([^)]*\))?$/i.test(title))return;
    const url=officialDocumentUrl($(anchor).attr('href')??'',listing.url);
    if(!url||url===listing.url)return;
    if(!documents.some(doc=>doc.url===url))documents.push({title,url,kind:'bases',checkedAt:null,sha256:null});
  });
  call.documents=documents;
  call.sourceId='amoroto';
  call.id=stableId('amoroto',listing.url);
  call.organization='Ayuntamiento de Amoroto';
  call.location='Amoroto';
  call.province='Bizkaia';
  call.deadline=parseDate(fields.plazo??'')??listing.deadline??call.deadline;
  const today=now.slice(0,10);
  const start=listing.deadline===call.deadline?listing.startDate:null;
  if(call.deadline){
    call.status=call.deadline<today?'Cerrada':start&&start>today?'Próximamente':'Abierta';
  }else{
    call.status='Pendiente de confirmar';
  }
  call.description='Proceso de Amoroto publicado en el buscador oficial de empleo público del IVAP. La ficha enlaza la documentación oficial; consulta las bases para requisitos, turnos y programa. Algunos registros genéricos del IVAP muestran datos de la tarjeta desactualizados; se usan el encabezado, el campo Plazo y los requisitos de la ficha. Los enlaces municipales se dirigen al dominio oficial www.amoroto.eus. No cubre convocatorias publicadas sólo en el listado municipal, el BOB o el BOE.';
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
  if(!a.deadline||!b.deadline)return false;
  const stemsA=titleStems(a),stemsB=titleStems(b);
  if(![...stemsA].some(stem=>stemsB.has(stem)))return false;
  if(legacyAnnouncement(a)===legacyAnnouncement(b))return a.deadline===b.deadline;
  // The structured record and legacy generic record can show different
  // windows for the same process (BOE reopening versus the original BOB).
  if(Math.abs(Date.parse(a.deadline)-Date.parse(b.deadline))>120*86400000)return false;
  if(a.places&&b.places&&a.places!==b.places)return false;
  return true;
}

export function dedupeAmorotoCalls(calls:Call[]):Call[]{
  const score=(call:Call)=>(legacyAnnouncement(call)?0:2)+(call.places?1:0);
  const result:Call[]=[];
  for(const call of calls){
    const index=result.findIndex(item=>sameProcess(item,call));
    if(index<0)result.push(call);
    else if(score(call)>score(result[index]))result[index]=call;
  }
  return result;
}

export async function scrapeAmoroto(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const html=await client.text(AMOROTO_IVAP_SEARCH);
  const listings=parseAmorotoSearch(html);
  if(load(html)('a[href*="r01kTgtPg"],a[href*="r01kPgCmd"]').length)
    warn('El buscador del IVAP publica más páginas; robots.txt excluye la paginación y sólo se lee la primera.');
  if(!listings.length)return [];
  const calls:Call[]=[];
  for(const listing of listings){
    try{calls.push(parseAmorotoDetail(await client.text(listing.url),listing,now));}
    catch(error){warn(`${listing.url}: ${error instanceof Error?error.message:'Ficha de Amoroto no accesible'}`);}
  }
  if(!calls.length)throw new Error('No se ha podido leer ninguna convocatoria de Amoroto');
  return dedupeAmorotoCalls(calls);
}
