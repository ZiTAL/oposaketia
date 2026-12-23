import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseIvapList,parseIvapDetail,type IvapListing} from './ivap';
import {readEuskadiFields} from './euskadi';
import {clean,categoryFor,educationIds,parseDate,stableId} from './shared';

export const OTXANDIO_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m:documentLanguage.EQ.es,rrhhSponsor.EQ.Ayuntamiento%20de%20Otxandio,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export type OtxandioListing=IvapListing & {startDate:string|null};
const OFFICIAL_DOCUMENT_HOSTS=['www.bizkaia.eus','bizkaia.eus','www.bizkaia.net','bizkaia.net','www.ivap.euskadi.eus','ivap.euskadi.eus','www.euskadi.eus','euskadi.eus','www.boe.es','boe.es','www.otxandio.eus','otxandio.eus'];
const STOP_STEMS=new Set(['plaza','plazas','puesto','puestos','ayunt','otxand','munic','en','del','para','con','por','una','uno','los','las','de','juez','paz','elecc']);

function isOtxandioName(value:string):boolean{
  const text=normalize(value);
  return /\bayuntamiento de otxandio(?![a-z])/.test(text)||/\botxandioko udala\b/.test(text);
}

function isLegacyUrl(url:string):boolean{
  return /\/contenidos\/empleo_publico\/empleo_publico_\d+\//i.test(url);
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

function explicitPlaces(value:string):number|null{
  const text=normalize(value).replace(/[()]/g,' ');
  const numeric=text.match(/\b(\d+)\s+(?:puestos?|plazas?)\b/);
  if(numeric){const count=Number(numeric[1]);if(count>0)return count;}
  const word=text.match(/\b(un|una|uno|dos|tres|cuatro|cinco)\s+(?:puestos?|plazas?)\b/);
  const numberWords:Record<string,number>={un:1,una:1,uno:1,dos:2,tres:3,cuatro:4,cinco:5};
  return word?numberWords[word[1]]:null;
}

export function parseOtxandioSearch(html:string):OtxandioListing[]{
  const listings=parseIvapList(html);
  if(!listings.length){
    const text=clean(load(html)('body').text());
    if(/Su b[uú]squeda no ha obtenido ning[uú]n resultado/i.test(text))return [];
    throw new Error('El buscador oficial del IVAP no reconoce resultados para Otxandio');
  }
  const otxandio=listings.filter(listing=>isOtxandioName(listing.summary));
  if(!otxandio.length)throw new Error('El buscador oficial del IVAP no identifica al Ayuntamiento de Otxandio');
  return otxandio.map(listing=>{
    const range=listing.summary.match(/Plazo(?: de inscripci[oó]n)?\s+(?:abierto|cerrado|sin comenzar)\s*\(\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*-\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*\)/i);
    const startDate=range?parseDate(range[1]):null;
    const deadline=(range&&parseDate(range[2]))??listing.deadline;
    return {...listing,deadline,startDate};
  });
}

export function parseOtxandioDetail(html:string,listing:OtxandioListing,now:string):Call{
  const call=parseIvapDetail(html,listing,now);
  const $=load(html);
  const fields=readEuskadiFields($);
  if(call.organization!=='Consultar organismo convocante'){
    if(!isOtxandioName(call.organization))
      throw new Error('La ficha del IVAP no corresponde al Ayuntamiento de Otxandio');
  }else if(!isOtxandioName(clean($('body').text()))){
    throw new Error('La ficha del IVAP no corresponde al Ayuntamiento de Otxandio');
  }
  const legacy=isLegacyUrl(listing.url);
  if(legacy){
    const heading=clean($('h3').first().text());
    if(heading&&normalize(heading)!=='informacion general')call.title=heading;
    call.category=categoryFor(call.title);
    call.places=listing.places&&listing.places>0?listing.places:explicitPlaces(call.title)??explicitPlaces(fields.contenido??'')??null;
    if(fields.requisitos){
      call.educationText=fields.requisitos;
      call.acceptedQualifications=educationIds(fields.requisitos);
    }
    const requirements=[fields.requisitos,fields['otros requisitos'],fields.contenido].filter(Boolean);
    if(requirements.length)call.requirements=requirements;
  }
  const documents=call.documents
    .filter(doc=>doc.url!==listing.url)
    .map(doc=>{const url=officialDocumentUrl(doc.url,listing.url);return url?{...doc,url}:null;})
    .filter((doc):doc is NonNullable<typeof doc>=>doc!==null);
  // Older IVAP records link the BOB bases over plain HTTP with a page fragment.
  // Upgrade only approved official hosts to HTTPS and strip the fragment.
  $('a[href]').each((_,anchor)=>{
    const title=clean($(anchor).text());
    if(!/^(?:\.?\s*)?(?:bases(?:\s+(?:generales|espec[ií]ficas|de la convocatoria|modificaci[oó]n))?|bases\s+modificaci[oó]n|modificaci[oó]n\s+de\s+las\s+bases\b.*|oinarriak|convocatoria(?:\/bases)?|anuncio|temarios?|programa)(?:\s*\([^)]*\))?$/i.test(title))return;
    const url=officialDocumentUrl($(anchor).attr('href')??'',listing.url);
    if(!url||url===listing.url)return;
    if(!documents.some(doc=>doc.url===url))documents.push({title,url,kind:/temario|programa/i.test(title)?'temario':'bases',checkedAt:null,sha256:null});
  });
  call.documents=documents;
  if(fields.presencial){
    call.requirements=[fields.presencial,...call.requirements.filter(text=>!/^Consulta las bases espec/i.test(text))];
  }
  call.sourceId='otxandio';
  call.id=stableId('otxandio',listing.url);
  call.organization='Ayuntamiento de Otxandio';
  call.location='Otxandio';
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
  call.description='Proceso de Otxandio publicado en el buscador oficial de empleo público del IVAP. La ficha enlaza la documentación oficial; consulta las bases para requisitos, turnos y programa. No cubre convocatorias publicadas sólo en la web municipal, el tablón, el BOB o el BOE.';
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

function titleStems(call:Call):Set<string>{
  return new Set(normalize(call.title).replace(/[^a-z0-9]+/g,' ').split(' ').filter(word=>word.length>=4).map(word=>word.slice(0,5)).filter(stem=>!STOP_STEMS.has(stem)));
}

function sameProcess(a:Call,b:Call):boolean{
  if(isLegacyUrl(a.sourceUrl)===isLegacyUrl(b.sourceUrl))return false;
  const documentA=a.documents.find(doc=>doc.url!==a.sourceUrl)?.url;
  const documentB=b.documents.find(doc=>doc.url!==b.sourceUrl)?.url;
  if(documentA&&documentB&&documentA===documentB)return true;
  if(!a.deadline||a.deadline!==b.deadline)return false;
  const stemsA=titleStems(a),stemsB=titleStems(b);
  return [...stemsA].some(stem=>stemsB.has(stem));
}

export function dedupeOtxandioCalls(calls:Call[]):Call[]{
  const score=(call:Call)=>(isLegacyUrl(call.sourceUrl)?0:2)+(call.places?1:0);
  const result:Call[]=[];
  for(const call of calls){
    const index=result.findIndex(item=>sameProcess(item,call));
    if(index<0)result.push(call);
    else if(score(call)>score(result[index]))result[index]=call;
  }
  return result;
}

export async function scrapeOtxandio(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const html=await client.text(OTXANDIO_IVAP_SEARCH);
  const listings=parseOtxandioSearch(html);
  if(load(html)('a[href*="r01kTgtPg"],a[href*="r01kPgCmd"]').length)
    warn('El buscador del IVAP publica más páginas; robots.txt excluye la paginación y sólo se lee la primera.');
  if(!listings.length)return [];
  const calls:Call[]=[];
  for(const listing of listings){
    try{calls.push(parseOtxandioDetail(await client.text(listing.url),listing,now));}
    catch(error){warn(`${listing.url}: ${error instanceof Error?error.message:'Ficha de Otxandio no accesible'}`);}
  }
  if(!calls.length)throw new Error('No se ha podido leer ninguna convocatoria de Otxandio');
  return dedupeOtxandioCalls(calls);
}
