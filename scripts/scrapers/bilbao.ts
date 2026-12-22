import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseIvapList,parseIvapDetail,type IvapListing} from './ivap';
import {readEuskadiFields} from './euskadi';
import {clean,categoryFor,educationIds,parseDate,stableId} from './shared';

export const BILBAO_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m:documentLanguage.EQ.es,rrhhSponsor.EQ.Ayuntamiento%20de%20Bilbao,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export type BilbaoListing=IvapListing & {startDate:string|null};
const OFFICIAL_DOCUMENT_HOSTS=['www.bizkaia.eus','bizkaia.eus','www.bizkaia.net','bizkaia.net','www.ivap.euskadi.eus','www.euskadi.eus','www.boe.es','boe.es','www.bilbao.eus','bilbao.eus','ope.bilbao.eus'];
const STOP_STEMS=new Set(['plaza','plazas','ayunt','bilba','bilbao','varias','del','para','con','por','empleo']);

function officialDocumentUrl(raw:string,base:string):string|null{
  try{
    const url=new URL(raw,base);url.hash='';
    const host=url.hostname.toLowerCase();
    if(url.protocol==='http:'&&OFFICIAL_DOCUMENT_HOSTS.includes(host))url.protocol='https:';
    if(url.protocol!=='https:'||!OFFICIAL_DOCUMENT_HOSTS.includes(host))return null;
    return url.href;
  }catch{return null;}
}

function isDocumentAnchor(title:string,url:string):boolean{
  return /^(?:bases(?:\s+(?:generales|espec[ií]ficas))?|oinarriak|convocatoria\/bases|convocatoria|epea\/plazo)(?:\s*\([^)]*\))?$/i.test(title)
    || /\.pdf$/i.test(new URL(url).pathname);
}

export function parseBilbaoSearch(html:string):BilbaoListing[]{
  const listings=parseIvapList(html);
  if(!listings.length){
    const text=clean(load(html)('body').text());
    if(/Su b[uú]squeda no ha obtenido ning[uú]n resultado/i.test(text))return [];
    throw new Error('El buscador oficial del IVAP no reconoce resultados para Bilbao');
  }
  const bilbao=listings.filter(listing=>{
    const summary=normalize(listing.summary);
    return summary.includes('ayuntamiento de bilbao')||summary.includes('bilboko udala');
  });
  if(!bilbao.length)throw new Error('El buscador oficial del IVAP no identifica al Ayuntamiento de Bilbao');
  return bilbao.map(listing=>{
    const range=listing.summary.match(/Plazo(?: de inscripci[oó]n)?\s+(?:abierto|cerrado|sin comenzar)\s*\(\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*-\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*\)/i);
    const startDate=range?parseDate(range[1]):null;
    const deadline=(range&&parseDate(range[2]))??listing.deadline;
    return {...listing,deadline,startDate};
  });
}

export function parseBilbaoDetail(html:string,listing:BilbaoListing,now:string):Call{
  const call=parseIvapDetail(html,listing,now);
  const $=load(html);
  const fields=readEuskadiFields($);
  const text=normalize(clean($('body').text()));
  if(!text.includes('ayuntamiento de bilbao')&&!text.includes('bilboko udala')&&!normalize(call.organization).includes('ayuntamiento de bilbao'))
    throw new Error('La ficha del IVAP no corresponde al Ayuntamiento de Bilbao');
  const legacy=/\/contenidos\/empleo_publico\/empleo_publico_\d+\//i.test(listing.url);
  const heading=clean($('h3').first().text());
  const detailMatches=!legacy||!heading||normalize(heading)==='informacion general'||normalize(heading)===normalize(listing.title);
  if(!detailMatches){
    // Several legacy IVAP record pages currently display another process's
    // detail. Keep only the search card data and do not attach those documents.
    call.title=listing.title;
    call.category=categoryFor(call.title);
    call.group='Sin clasificar';
    call.places=listing.places&&listing.places>0?listing.places:null;
    call.educationText='Consulta las bases específicas de la convocatoria para confirmar la titulación y requisitos del puesto.';
    call.acceptedQualifications=[];
    call.requirements=['Consulta las bases específicas de la convocatoria para confirmar los requisitos de acceso.'];
    call.language=null;
    call.languageStatus='unknown';
    call.topics=[];
    call.syllabusUrl=null;
    call.documents=listing.documents.flatMap(doc=>{
      const url=officialDocumentUrl(doc.url,listing.url);
      return url?[{title:doc.title,url,kind:/temario|programa/i.test(doc.title)?'temario' as const:'bases' as const,checkedAt:null,sha256:null}]:[];
    });
  }else if(legacy){
    if(heading&&normalize(heading)!=='informacion general')call.title=heading;
    call.category=categoryFor(call.title);
    const titlePlaces=call.title.match(/^(\d+|un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+plazas?\b/i)?.[1];
    const numberWords:Record<string,number>={un:1,una:1,uno:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9,diez:10};
    const placesFromTitle=titlePlaces?(/^\d+$/.test(titlePlaces)?Number(titlePlaces):numberWords[normalize(titlePlaces)]):null;
    call.places=listing.places&&listing.places>0?listing.places:placesFromTitle&&placesFromTitle>0?placesFromTitle:null;
    if(fields.requisitos){
      call.educationText=fields.requisitos;
      call.acceptedQualifications=educationIds(fields.requisitos);
      call.requirements=[fields.requisitos];
    }
  }
  const documents=call.documents.filter(doc=>doc.url!==listing.url);
  if(detailMatches){
    $('a[href]').each((_,anchor)=>{
      const title=clean($(anchor).text());
      const url=officialDocumentUrl($(anchor).attr('href')??'',listing.url);
      if(!url||url===listing.url||!isDocumentAnchor(title,url))return;
      if(!documents.some(doc=>doc.url===url))documents.push({title:title||'Bases',url,kind:/temario|programa/i.test(title)?'temario':'bases',checkedAt:null,sha256:null});
    });
  }
  call.documents=documents;
  call.sourceId='bilbao';
  call.id=stableId('bilbao',listing.url);
  call.organization='Ayuntamiento de Bilbao';
  call.location='Bilbao';
  call.province='Bizkaia';
  call.deadline=parseDate(fields.plazo??'')??listing.deadline??call.deadline;
  const today=now.slice(0,10);
  const start=listing.deadline===call.deadline?listing.startDate:null;
  if(call.deadline){
    call.status=call.deadline<today?'Cerrada':start&&start>today?'Próximamente':'Abierta';
  }else{
    call.status='Pendiente de confirmar';
  }
  call.description='Proceso de Bilbao publicado en el buscador oficial de empleo público del IVAP. La ficha enlaza la documentación oficial; consulta las bases para requisitos, turnos y programa. Algunos registros genéricos del IVAP muestran contenido de otro proceso: en esos casos se conservan los datos de la tarjeta y no se adjuntan documentos de la ficha. No cubre convocatorias publicadas sólo en el portal municipal, el BOB o el BOE.';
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

export function dedupeBilbaoCalls(calls:Call[]):Call[]{
  const score=(call:Call)=>(legacyAnnouncement(call)?0:2)+(call.places?1:0);
  const result:Call[]=[];
  for(const call of calls){
    const index=result.findIndex(item=>sameProcess(item,call));
    if(index<0)result.push(call);
    else if(score(call)>score(result[index]))result[index]=call;
  }
  return result;
}

export async function scrapeBilbao(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const html=await client.text(BILBAO_IVAP_SEARCH);
  const listings=parseBilbaoSearch(html);
  if(load(html)('a[href*="r01kTgtPg"],a[href*="r01kPgCmd"]').length)
    warn('El buscador del IVAP publica más páginas; robots.txt excluye la paginación y sólo se lee la primera.');
  if(!listings.length)return [];
  const calls:Call[]=[];
  for(const listing of listings){
    try{calls.push(parseBilbaoDetail(await client.text(listing.url),listing,now));}
    catch(error){warn(`${listing.url}: ${error instanceof Error?error.message:'Ficha de Bilbao no accesible'}`);}
  }
  if(!calls.length)throw new Error('No se ha podido leer ninguna convocatoria de Bilbao');
  return dedupeBilbaoCalls(calls);
}
