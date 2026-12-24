import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseIvapList,parseIvapDetail,type IvapListing} from './ivap';
import {readEuskadiFields} from './euskadi';
import {clean,categoryFor,educationIds,parseDate,stableId} from './shared';

export const IZA_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.IZA,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const ITZA_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.ITZA,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const IZA_ITZA_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.IZA%20%2F%20ITZA,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const IZA_ITZA_UNSPACED_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.IZA%2FITZA,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const AYUNTAMIENTO_DE_IZA_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20IZA,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const AYUNTAMIENTO_DE_ITZA_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20ITZA,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const AYUNTAMIENTO_DE_IZA_ITZA_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20IZA%20%2F%20ITZA,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const AYUNTAMIENTO_DE_IZA_ITZA_UNSPACED_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20IZA%2FITZA,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const IZAKO_UDALA_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.IZAKO%20UDALA,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const ITZAKO_UDALA_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.ITZAKO%20UDALA,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const UDALA_DE_IZA_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.UDALA%20DE%20IZA,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const UDALA_DE_ITZA_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.UDALA%20DE%20ITZA,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const IZA_IVAP_SEARCHES=[
  IZA_IVAP_SEARCH,
  ITZA_IVAP_SEARCH,
  IZA_ITZA_IVAP_SEARCH,
  IZA_ITZA_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_IZA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ITZA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_IZA_ITZA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_IZA_ITZA_UNSPACED_IVAP_SEARCH,
  IZAKO_UDALA_IVAP_SEARCH,
  ITZAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_IZA_IVAP_SEARCH,
  UDALA_DE_ITZA_IVAP_SEARCH,
] as const;
export type IzaListing=IvapListing & {startDate:string|null};
type IzaRecord={call:Call;detailMatches:boolean;detailDocuments:string[]};
const OFFICIAL_DOCUMENT_HOSTS=['www.ivap.euskadi.eus','ivap.euskadi.eus','www.gazteaukera.euskadi.eus','gazteaukera.euskadi.eus','www.euskadi.eus','euskadi.eus','www.navarra.es','navarra.es','bon.navarra.es','www.bon.navarra.es','www.municipiodeiza.es','municipiodeiza.es','sedeelectronica.municipiodeiza.es','www.sedeelectronica.municipiodeiza.es','municipiodeiza.sedipualba.es','www.boe.es','boe.es'];
const STOP_STEMS=new Set(['plaza','plazas','puesto','puestos','ayunt','iza','itza','izako','itzako','munic','villa','en','del','de','la','para','con','por','una','uno','los','las']);
const IZA_NAMES='(?:iza|itza)';
const IZA_COMBINED=`${IZA_NAMES}(?:\\s+${IZA_NAMES})?`;
const IZA_UDALA='(?:izako|itzako)\\s+udala';
const IZA_END='(?=\\s*(?:\\(|,|\\.|;|$))';
const IZA_COUNCIL='ayuntamiento\\s+(?:de\\s+)?(?:(?:la\\s+)?villa\\s+de\\s+)?';

function isIzaName(value:string):boolean{
  const text=normalize(value).replace(/[-_/]+/g,' ').replace(/\s+/g,' ').trim();
  if(/\b(?:agrupacion(?:es)?|mancomunidad(?:es)?|concejo(?:s)?|junta(?:s)? general(?:es)?|valle(?:s)?|universidad(?:es)?|distrito(?:s)?|ayuntamientos)\b/.test(text))return false;
  return new RegExp(`^(?:(?:${IZA_COUNCIL}|udala\\s+de\\s+))?${IZA_COMBINED}(?:\\s*\\(navarra\\))?$`).test(text)
    || new RegExp(`^${IZA_UDALA}$`).test(text)
    || new RegExp(`(?:\\b${IZA_COUNCIL}|\\bofertante\\??:\\s*(?:(?:${IZA_COUNCIL}|udala\\s+de\\s+))?)(?:${IZA_COMBINED}|${IZA_UDALA})${IZA_END}`).test(text)
    || new RegExp(`^${IZA_UDALA}\\s*\\(navarra\\)$`).test(text);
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
  return /^(?:\.?\s*)?(?:bases(?:\s+(?:generales|espec[ií]ficas|de la convocatoria))?|oinarriak(?:\s*\/\s*modificaci[oó]n de bases)?|dealdia\s*\/\s*convocatoria|convocatoria(?:\/bases)?|anuncio|epea\s*\/\s*plazo|plazo|temario|programa)$/i.test(title);
}

function titlePlaces(title:string):number|null{
  const value=title.match(/^(\d+|un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+(?:plazas?|puestos?)\b/i)?.[1];
  if(!value)return null;
  const numberWords:Record<string,number>={un:1,una:1,uno:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9,diez:10};
  const count=/^\d+$/.test(value)?Number(value):numberWords[normalize(value)];
  return count&&count>0?count:null;
}

export function parseIzaSearch(html:string):IzaListing[]{
  const listings=parseIvapList(html);
  if(!listings.length){
    const text=clean(load(html)('body').text());
    if(/Su b[uú]squeda no ha obtenido ning[uú]n resultado/i.test(text))return [];
    throw new Error('El buscador oficial del IVAP no reconoce resultados para Iza / Itza');
  }
  const target=listings.filter(listing=>isIzaName(listing.summary));
  if(!target.length)throw new Error('El buscador oficial del IVAP no identifica al Ayuntamiento de Iza / Itza');
  return target.map(listing=>{
    const range=listing.summary.match(/Plazo(?: de inscripci[oó]n)?\s+(?:abierto|cerrado|sin comenzar)\s*\(\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*-\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*\)/i);
    const startDate=range?parseDate(range[1]):null;
    const deadline=(range&&parseDate(range[2]))??listing.deadline;
    return {...listing,deadline,startDate};
  });
}

export function parseIzaRecord(html:string,listing:IzaListing,now:string):IzaRecord{
  const call=parseIvapDetail(html,listing,now);
  const $=load(html);
  const fields=readEuskadiFields($);
  if(call.organization!=='Consultar organismo convocante'){
    if(!isIzaName(call.organization))
      throw new Error('La ficha del IVAP no corresponde al Ayuntamiento de Iza / Itza');
  }else if(!isIzaName(clean($('body').text()))&&!isIzaName(Object.values(fields).join(' '))){
    throw new Error('La ficha del IVAP no corresponde al Ayuntamiento de Iza / Itza');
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
    call.places=listing.places&&listing.places>0?listing.places:titlePlaces(call.title);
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
      return url&&isDocumentAnchor(doc.title??'',url)?[{...doc,url}]:[];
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
  call.sourceId='iza';
  call.id=stableId('iza',listing.url);
  call.organization='Ayuntamiento de Iza / Itza';
  call.territory='Navarra';
  call.location='Iza / Itza';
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
  call.description='Proceso de Iza / Itza publicado en el buscador oficial de empleo público del IVAP. La ficha enlaza la documentación oficial; consulta las bases para requisitos, turnos y programa. En registros cuyo título de tarjeta no coincide con el encabezado de la ficha, se conservan los datos de la tarjeta y no se adjuntan requisitos ni documentos de la ficha. No cubre convocatorias publicadas sólo en la web municipal, el tablón de anuncios/edictos, el BON o el BOE, ni las de la Mancomunidad de Servicios Sociales de Base de Ansoáin, Berrioplano, Berriozar, Iza y Juslapeña, la Mancomunidad de la Comarca de Pamplona, la Mancomunidad de Valdizarbe-Izarbeibarko Mankomunitatea, concejos, agrupaciones u otras entidades separadas.';
  call.sourceHash=hash(html);
  const parsed=callSchema.parse(call);
  return {call:parsed,detailMatches,detailDocuments};
}

export function parseIzaDetail(html:string,listing:IzaListing,now:string):Call{
  return parseIzaRecord(html,listing,now).call;
}

function titleStems(call:Call):Set<string>{
  return new Set(normalize(call.title).replace(/[^a-z0-9]+/g,' ').split(' ').filter(word=>word.length>=4).map(word=>word.slice(0,5)).filter(stem=>!STOP_STEMS.has(stem)));
}

export function dedupeIzaCalls(calls:Call[]):Call[]{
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

export async function scrapeIza(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const listingsByUrl=new Map<string,IzaListing>();
  for(const searchUrl of IZA_IVAP_SEARCHES){
    const html=await client.text(searchUrl);
    const listings=parseIzaSearch(html);
    if(load(html)('a[href*="r01kTgtPg"],a[href*="r01kPgCmd"]').length)
      warn('El buscador del IVAP publica más páginas; robots.txt excluye la paginación y sólo se lee la primera.');
    for(const listing of listings)listingsByUrl.set(listing.url,listing);
  }
  if(!listingsByUrl.size)return [];
  const records:IzaRecord[]=[];
  for(const listing of listingsByUrl.values()){
    try{records.push(parseIzaRecord(await client.text(listing.url),listing,now));}
    catch(error){warn(`${listing.url}: ${error instanceof Error?error.message:'Ficha de Iza / Itza no accesible'}`);}
  }
  if(!records.length)throw new Error('No se ha podido leer ninguna convocatoria de Iza / Itza');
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
  return dedupeIzaCalls(calls);
}
