import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseIvapList,parseIvapDetail,type IvapListing} from './ivap';
import {readEuskadiFields} from './euskadi';
import {clean,categoryFor,educationIds,parseDate,stableId} from './shared';

export const SANTURTZI_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m:documentLanguage.EQ.es,rrhhSponsor.EQ.Ayuntamiento%20de%20Santurtzi,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export type SanturtziListing=IvapListing & {startDate:string|null};
const OFFICIAL_DOCUMENT_HOSTS=['www.bizkaia.eus','bizkaia.eus','www.bizkaia.net','bizkaia.net','www.ivap.euskadi.eus','ivap.euskadi.eus','www.euskadi.eus','euskadi.eus','www.boe.es','boe.es','www.santurtzi.eus','santurtzi.eus','www.santurtzi.net','santurtzi.net'];
const STOP_STEMS=new Set(['plaza','plazas','puesto','puestos','ayunt','santur','munic','en','del','para','con','por','una','uno','los','las','de','juez','paz','titular','suplente']);

function isSanturtziName(value:string):boolean{
  const text=normalize(value);
  return /\bayuntamiento de santurtzi(?![a-z])/.test(text)||/\bsanturtziko udala\b/.test(text);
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

function countedPlaces(value:string):number|null{
  // The IVAP detail field concatenates adjacent spans without a separator;
  // restore a boundary before a capitalised word or a digit before counting.
  const text=normalize(value.replace(/([a-záéíóúñ])([A-ZÁÉÍÓÚÑ])/g,'$1 $2').replace(/([A-Za-zÁÉÍÓÚÑáéíóúñ])(\d)/g,'$1 $2'));
  const numberWords:Record<string,number>={un:1,una:1,uno:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9,diez:10};
  let total=0;
  for(const match of text.matchAll(/\b(\d+|un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+plazas?\b/g)){
    const token=match[1];
    const count=/^\d+$/.test(token)?Number(token):numberWords[token];
    if(count>0)total+=count;
  }
  return total>0?total:null;
}

function fieldMatching(fields:Record<string,string>,pattern:RegExp):string{
  return Object.entries(fields).find(([key])=>pattern.test(key))?.[1]??'';
}

function isDocumentAnchor(title:string,url:string):boolean{
  if(!title||/^funciones$/i.test(normalize(title)))return false;
  try{
    if(/\.pdf$/i.test(new URL(url).pathname))return true;
  }catch{return false;}
  return /^(?:\.?\s*)?(?:bases(?:\s+(?:generales|espec[ií]ficas|de la convocatoria|modificaci[oó]n))?|bases\s+modificaci[oó]n|modificaci[oó]n\s+de\s+las\s+bases\b.*|oinarriak|convocatoria(?:\/bases)?|anuncio|temarios?|programa)(?:\s*\([^)]*\))?$/i.test(title);
}

export function parseSanturtziSearch(html:string):SanturtziListing[]{
  const listings=parseIvapList(html);
  if(!listings.length){
    const text=clean(load(html)('body').text());
    if(/Su b[uú]squeda no ha obtenido ning[uú]n resultado/i.test(text))return [];
    throw new Error('El buscador oficial del IVAP no reconoce resultados para Santurtzi');
  }
  const santurtzi=listings.filter(listing=>isSanturtziName(listing.summary));
  if(!santurtzi.length)throw new Error('El buscador oficial del IVAP no identifica al Ayuntamiento de Santurtzi');
  return santurtzi.map(listing=>{
    const range=listing.summary.match(/Plazo(?: de inscripci[oó]n)?\s+(?:abierto|cerrado|sin comenzar)\s*\(\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*-\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*\)/i);
    const startDate=range?parseDate(range[1]):null;
    const deadline=(range&&parseDate(range[2]))??listing.deadline;
    return {...listing,deadline,startDate};
  });
}

export function parseSanturtziDetail(html:string,listing:SanturtziListing,now:string):Call{
  const call=parseIvapDetail(html,listing,now);
  const $=load(html);
  const fields=readEuskadiFields($);
  if(call.organization!=='Consultar organismo convocante'){
    if(!isSanturtziName(call.organization))
      throw new Error('La ficha del IVAP no corresponde al Ayuntamiento de Santurtzi');
  }else if(!isSanturtziName(clean($('body').text()))&&!isSanturtziName(fieldMatching(fields,/oferta|convoca/))){
    throw new Error('La ficha del IVAP no corresponde al Ayuntamiento de Santurtzi');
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
  }else{
    const education=fieldMatching(fields,/^titulaci/);
    const linguistic=fieldMatching(fields,/^perfil ling/);
    const requirements=[education,linguistic,fields['otros requisitos']].filter(Boolean);
    if(education){
      call.educationText=education;
      call.acceptedQualifications=educationIds(education);
    }
    if(requirements.length)call.requirements=requirements;
  }
  const documents=call.documents
    .filter(doc=>doc.url!==listing.url)
    .map(doc=>{const url=officialDocumentUrl(doc.url,listing.url);return url?{...doc,url}:null;})
    .filter((doc):doc is NonNullable<typeof doc>=>doc!==null);
  // Older IVAP records link the BOB bases over plain HTTP with a page fragment
  // and hide the PDF from the listing parser. Upgrade only approved hosts.
  $('a[href]').each((_,anchor)=>{
    const title=clean($(anchor).text());
    const url=officialDocumentUrl($(anchor).attr('href')??'',listing.url);
    if(!url||url===listing.url||!isDocumentAnchor(title,url))return;
    if(!documents.some(doc=>doc.url===url))documents.push({title,url,kind:/temario|programa/i.test(title)?'temario':'bases',checkedAt:null,sha256:null});
  });
  call.documents=documents;
  if(fields.presencial){
    call.requirements=[fields.presencial,...call.requirements.filter(text=>!/^Consulta las bases espec/i.test(text))];
  }
  call.sourceId='santurtzi';
  call.id=stableId('santurtzi',listing.url);
  call.organization='Ayuntamiento de Santurtzi';
  call.location='Santurtzi';
  call.province='Bizkaia';
  const detailPlaces=fields['nº plazas'];
  if(!call.places&&detailPlaces&&/^\d+$/.test(detailPlaces)&&Number(detailPlaces)>0)call.places=Number(detailPlaces);
  if(!call.places){
    const distribution=fieldMatching(fields,/^distribuci/);
    const count=countedPlaces(distribution);
    if(count)call.places=count;
  }
  call.deadline=parseDate(fields.plazo??'')??listing.deadline??call.deadline;
  const today=now.slice(0,10);
  const start=listing.deadline===call.deadline?listing.startDate:null;
  if(call.deadline){
    call.status=call.deadline<today?'Cerrada':start&&start>today?'Próximamente':'Abierta';
  }else{
    call.status='Pendiente de confirmar';
  }
  call.description='Proceso de Santurtzi publicado en el buscador oficial de empleo público del IVAP. La ficha enlaza la documentación oficial; consulta las bases para requisitos, turnos y programa. No cubre convocatorias publicadas sólo en la web municipal, el tablón, el BOB o el BOE.';
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

function titleStems(call:Call):Set<string>{
  return new Set(normalize(call.title).replace(/[^a-z0-9]+/g,' ').split(' ').filter(word=>word.length>=4).map(word=>word.slice(0,5)).filter(stem=>!STOP_STEMS.has(stem)));
}

function sameProcess(a:Call,b:Call):boolean{
  if(isLegacyUrl(a.sourceUrl)===isLegacyUrl(b.sourceUrl))return false;
  if(!a.deadline||!b.deadline)return false;
  // A legacy generic record and a structured record may be the same process.
  // Shared bases alone are not enough: a municipality may reuse bases across years.
  if(Math.abs(Date.parse(a.deadline)-Date.parse(b.deadline))>120*86400000)return false;
  if(a.places&&b.places&&a.places!==b.places)return false;
  const documentA=a.documents.find(doc=>doc.url!==a.sourceUrl)?.url;
  const documentB=b.documents.find(doc=>doc.url!==b.sourceUrl)?.url;
  if(documentA&&documentB&&documentA===documentB)return true;
  const stemsA=titleStems(a),stemsB=titleStems(b);
  return [...stemsA].some(stem=>stemsB.has(stem));
}

export function dedupeSanturtziCalls(calls:Call[]):Call[]{
  const score=(call:Call)=>(isLegacyUrl(call.sourceUrl)?0:2)+(call.places?1:0);
  const result:Call[]=[];
  for(const call of calls){
    const index=result.findIndex(item=>sameProcess(item,call));
    if(index<0)result.push(call);
    else if(score(call)>score(result[index]))result[index]=call;
  }
  return result;
}

export async function scrapeSanturtzi(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const html=await client.text(SANTURTZI_IVAP_SEARCH);
  const listings=parseSanturtziSearch(html);
  if(load(html)('a[href*="r01kTgtPg"],a[href*="r01kPgCmd"]').length)
    warn('El buscador del IVAP publica más páginas; robots.txt excluye la paginación y sólo se lee la primera.');
  if(!listings.length)return [];
  const calls:Call[]=[];
  for(const listing of listings){
    try{calls.push(parseSanturtziDetail(await client.text(listing.url),listing,now));}
    catch(error){warn(`${listing.url}: ${error instanceof Error?error.message:'Ficha de Santurtzi no accesible'}`);}
  }
  if(!calls.length)throw new Error('No se ha podido leer ninguna convocatoria de Santurtzi');
  return dedupeSanturtziCalls(calls);
}
