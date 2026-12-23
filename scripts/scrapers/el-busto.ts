import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseIvapList,parseIvapDetail,type IvapListing} from './ivap';
import {readEuskadiFields} from './euskadi';
import {clean,categoryFor,educationIds,parseDate,stableId} from './shared';

export const EL_BUSTO_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.EL%20BUSTO,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const BUSTO_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.BUSTO,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const AYUNTAMIENTO_DE_EL_BUSTO_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20EL%20BUSTO,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const AYUNTAMIENTO_DE_BUSTO_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20BUSTO,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const UDALA_DE_EL_BUSTO_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.UDALA%20DE%20EL%20BUSTO,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const UDALA_DE_BUSTO_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.UDALA%20DE%20BUSTO,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const EL_BUSTO_EL_BUSTO_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.EL%20BUSTO%20%2F%20EL%20BUSTO,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const AYUNTAMIENTO_DE_EL_BUSTO_EL_BUSTO_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20EL%20BUSTO%20%2F%20EL%20BUSTO,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const EL_BUSTO_IVAP_SEARCHES=[
  EL_BUSTO_IVAP_SEARCH,
  BUSTO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_EL_BUSTO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BUSTO_IVAP_SEARCH,
  UDALA_DE_EL_BUSTO_IVAP_SEARCH,
  UDALA_DE_BUSTO_IVAP_SEARCH,
  EL_BUSTO_EL_BUSTO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_EL_BUSTO_EL_BUSTO_IVAP_SEARCH,
] as const;
export type ElBustoListing=IvapListing & {startDate:string|null};
type ElBustoRecord={call:Call;detailMatches:boolean;detailDocuments:string[]};
const OFFICIAL_DOCUMENT_HOSTS=['www.ivap.euskadi.eus','ivap.euskadi.eus','www.euskadi.eus','euskadi.eus','www.navarra.es','navarra.es','bon.navarra.es','www.bon.navarra.es','elbusto.sedipualba.es','www.elbusto.es','elbusto.es','www.boe.es','boe.es'];
const STOP_STEMS=new Set(['plaza','plazas','puesto','puestos','ayunt','busto','el','munic','en','del','para','con','por','una','uno','los','las','de']);
const EL_BUSTO_NAMES='(?:el\\s+busto|busto)';
const EL_BUSTO_COMBINED=`${EL_BUSTO_NAMES}(?:\\s+${EL_BUSTO_NAMES})?`;
const EL_BUSTO_END='(?=\\s*(?:\\(|,|\\.|;|$))';

function isElBustoName(value:string):boolean{
  const text=normalize(value).replace(/[-_/]+/g,' ').replace(/\s+/g,' ').trim();
  return new RegExp(`^(?:(?:ayuntamiento de|udala de)\\s+)?${EL_BUSTO_COMBINED}(?:\\s*\\(navarra\\))?$`).test(text)
    || new RegExp(`(?:\\bayuntamiento\\s+(?:de\\s+)?|\\bofertante\\??:\\s*)(?:(?:ayuntamiento de|udala de)\\s+)?${EL_BUSTO_COMBINED}${EL_BUSTO_END}`).test(text);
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
    if(url.pathname==='/'||url.pathname==='')return null;
    return url.href;
  }catch{return null;}
}

function isDocumentAnchor(title:string,url:string):boolean{
  if(!title)return false;
  if(/\.pdf$/i.test(new URL(url).pathname))return true;
  return /^(?:\.?\s*)?(?:bases(?:\s+(?:generales|espec[ií]ficas|de la convocatoria))?|oinarriak(?:\s*\/\s*modificaci[oó]n de bases)?|dealdia\s*\/\s*convocatoria|convocatoria(?:\/bases)?|epea\s*\/\s*plazo|plazo|temario|programa)$/i.test(title);
}

function titlePlaces(title:string):number|null{
  const value=title.match(/^(\d+|un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+plazas?\b/i)?.[1];
  if(!value)return null;
  const numberWords:Record<string,number>={un:1,una:1,uno:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9,diez:10};
  const count=/^\d+$/.test(value)?Number(value):numberWords[normalize(value)];
  return count&&count>0?count:null;
}

export function parseElBustoSearch(html:string):ElBustoListing[]{
  const listings=parseIvapList(html);
  if(!listings.length){
    const text=clean(load(html)('body').text());
    if(/Su b[uú]squeda no ha obtenido ning[uú]n resultado/i.test(text))return [];
    throw new Error('El buscador oficial del IVAP no reconoce resultados para El Busto');
  }
  const target=listings.filter(listing=>isElBustoName(listing.summary));
  if(!target.length)throw new Error('El buscador oficial del IVAP no identifica al Ayuntamiento de El Busto');
  return target.map(listing=>{
    const range=listing.summary.match(/Plazo(?: de inscripci[oó]n)?\s+(?:abierto|cerrado|sin comenzar)\s*\(\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*-\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*\)/i);
    const startDate=range?parseDate(range[1]):null;
    const deadline=(range&&parseDate(range[2]))??listing.deadline;
    return {...listing,deadline,startDate};
  });
}

export function parseElBustoRecord(html:string,listing:ElBustoListing,now:string):ElBustoRecord{
  const call=parseIvapDetail(html,listing,now);
  const $=load(html);
  const fields=readEuskadiFields($);
  if(call.organization!=='Consultar organismo convocante'){
    if(!isElBustoName(call.organization))
      throw new Error('La ficha del IVAP no corresponde al Ayuntamiento de El Busto');
  }else if(!isElBustoName(clean($('body').text()))&&!isElBustoName(Object.values(fields).join(' '))){
    throw new Error('La ficha del IVAP no corresponde al Ayuntamiento de El Busto');
  }
  const legacy=isLegacyUrl(listing.url);
  const heading=clean($('h3').first().text());
  const detailMatches=!legacy||!heading||normalize(heading)==='informacion general'||normalize(heading)===normalize(listing.title);
  const detailDocuments:string[]=[];
  $('a[href]').each((_,anchor)=>{
    const title=clean($(anchor).text());
    const url=officialDocumentUrl($(anchor).attr('href')??'',listing.url);
    if(!url||url===listing.url||!isDocumentAnchor(title,url))return;
    if(!detailDocuments.includes(url))detailDocuments.push(url);
  });
  if(!detailMatches){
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
    call.places=listing.places&&listing.places>0?listing.places:titlePlaces(call.title);
    if(fields.requisitos){
      call.educationText=fields.requisitos;
      call.acceptedQualifications=educationIds(fields.requisitos);
    }
    const requirements=[fields.requisitos,fields['otros requisitos'],fields.contenido].filter(Boolean);
    if(requirements.length)call.requirements=requirements;
  }
  const documents=call.documents
    .filter(doc=>doc.url!==listing.url)
    .flatMap(doc=>{
      const url=officialDocumentUrl(doc.url,listing.url);
      return url?[{...doc,url}]:[];
    });
  if(detailMatches){
    for(const url of detailDocuments){
      if(!documents.some(doc=>doc.url===url))documents.push({title:'Bases',url,kind:'bases',checkedAt:null,sha256:null});
    }
  }
  call.documents=documents;
  if(detailMatches&&fields.presencial){
    call.requirements=[fields.presencial,...call.requirements.filter(text=>!/^Consulta las bases espec/i.test(text))];
  }
  call.sourceId='el-busto';
  call.id=stableId('el-busto',listing.url);
  call.organization='Ayuntamiento de El Busto';
  call.territory='Navarra';
  call.location='El Busto';
  call.province='Navarra';
  const detailPlaces=fields['nº plazas'];
  if(detailMatches&&!call.places&&detailPlaces&&/^\d+$/.test(detailPlaces)&&Number(detailPlaces)>0)call.places=Number(detailPlaces);
  call.deadline=detailMatches?(parseDate(fields.plazo??'')??listing.deadline??call.deadline):(listing.deadline??call.deadline);
  const today=now.slice(0,10);
  const start=listing.deadline===call.deadline?listing.startDate:null;
  if(call.deadline){
    call.status=call.deadline<today?'Cerrada':start&&start>today?'Próximamente':'Abierta';
  }else{
    call.status='Pendiente de confirmar';
  }
  call.description='Proceso de El Busto publicado en el buscador oficial de empleo público del IVAP. La ficha enlaza la documentación oficial; consulta las bases para requisitos, turnos y programa. En registros genéricos antiguos cuyo título no coincide con la ficha, se conservan los datos de la tarjeta y no se adjuntan requisitos ni documentos de la ficha. No cubre convocatorias publicadas sólo en la web municipal, el tablón de anuncios/edictos, el BON o el BOE.';
  call.sourceHash=hash(html);
  const parsed=callSchema.parse(call);
  return {call:parsed,detailMatches,detailDocuments};
}

export function parseElBustoDetail(html:string,listing:ElBustoListing,now:string):Call{
  return parseElBustoRecord(html,listing,now).call;
}

function titleStems(call:Call):Set<string>{
  return new Set(normalize(call.title).replace(/[^a-z0-9]+/g,' ').split(' ').filter(word=>word.length>=4).map(word=>word.slice(0,5)).filter(stem=>!STOP_STEMS.has(stem)));
}

export function dedupeElBustoCalls(calls:Call[]):Call[]{
  const score=(call:Call)=>(isLegacyUrl(call.sourceUrl)?0:2)+(call.places?1:0);
  const result:Call[]=[];
  for(const call of calls){
    const index=result.findIndex(item=>{
      const documentA=item.documents.find(doc=>doc.url!==item.sourceUrl)?.url;
      const documentB=call.documents.find(doc=>doc.url!==call.sourceUrl)?.url;
      if(documentA&&documentB&&documentA===documentB)return true;
      if(!item.deadline||item.deadline!==call.deadline||isLegacyUrl(item.sourceUrl)===isLegacyUrl(call.sourceUrl))return false;
      const stemsA=titleStems(item),stemsB=titleStems(call);
      return [...stemsA].some(stem=>stemsB.has(stem));
    });
    if(index<0)result.push(call);
    else if(score(call)>score(result[index]))result[index]=call;
  }
  return result;
}

export async function scrapeElBusto(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const listingsByUrl=new Map<string,ElBustoListing>();
  for(const searchUrl of EL_BUSTO_IVAP_SEARCHES){
    const html=await client.text(searchUrl);
    const listings=parseElBustoSearch(html);
    if(load(html)('a[href*="r01kTgtPg"],a[href*="r01kPgCmd"]').length)
      warn('El buscador del IVAP publica más páginas; robots.txt excluye la paginación y sólo se lee la primera.');
    for(const listing of listings)listingsByUrl.set(listing.url,listing);
  }
  if(!listingsByUrl.size)return [];
  const records:ElBustoRecord[]=[];
  for(const listing of listingsByUrl.values()){
    try{records.push(parseElBustoRecord(await client.text(listing.url),listing,now));}
    catch(error){warn(`${listing.url}: ${error instanceof Error?error.message:'Ficha de El Busto no accesible'}`);}
  }
  if(!records.length)throw new Error('No se ha podido leer ninguna convocatoria de El Busto');
  const structuredDocuments=new Set(
    records
      .filter(record=>!isLegacyUrl(record.call.sourceUrl))
      .flatMap(record=>record.call.documents.map(document=>document.url)),
  );
  const calls=records
    .filter(record=>{
      if(record.detailMatches||!isLegacyUrl(record.call.sourceUrl))return true;
      return !record.detailDocuments.some(url=>structuredDocuments.has(url));
    })
    .map(record=>record.call);
  return dedupeElBustoCalls(calls);
}
