import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseIvapList,parseIvapDetail,type IvapListing} from './ivap';
import {readEuskadiFields} from './euskadi';
import {clean,categoryFor,educationIds,parseDate,stableId} from './shared';

export const GALLUES_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.GALLU%C3%89S,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const GALLUES_UNACCENTED_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.GALLUES,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const GALOZE_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.GALOZE,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const GALLUES_GALOZE_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.GALLU%C3%89S%20%2F%20GALOZE,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const GALLUES_GALOZE_UNSPACED_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.GALLU%C3%89S%2FGALOZE,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const GALLUES_UNACCENTED_GALOZE_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.GALLUES%20%2F%20GALOZE,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const GALLUES_UNACCENTED_GALOZE_UNSPACED_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.GALLUES%2FGALOZE,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const AYUNTAMIENTO_DE_GALLUES_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20GALLU%C3%89S,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const AYUNTAMIENTO_DE_GALLUES_UNACCENTED_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20GALLUES,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const AYUNTAMIENTO_DE_GALOZE_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20GALOZE,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const AYUNTAMIENTO_DE_GALLUES_GALOZE_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20GALLU%C3%89S%20%2F%20GALOZE,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const AYUNTAMIENTO_DE_GALLUES_GALOZE_UNSPACED_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20GALLU%C3%89S%2FGALOZE,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const AYUNTAMIENTO_DE_GALLUES_UNACCENTED_GALOZE_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20GALLUES%20%2F%20GALOZE,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const AYUNTAMIENTO_DE_GALLUES_UNACCENTED_GALOZE_UNSPACED_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20GALLUES%2FGALOZE,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const GALLUESKO_UDALA_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.GALLUESKO%20UDALA,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const GALOZEKO_UDALA_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.GALOZEKO%20UDALA,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const UDALA_DE_GALLUES_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.UDALA%20DE%20GALLU%C3%89S,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const UDALA_DE_GALLUES_UNACCENTED_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.UDALA%20DE%20GALLUES,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const UDALA_DE_GALOZE_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.UDALA%20DE%20GALOZE,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const GALLUES_IVAP_SEARCHES=[
  GALLUES_IVAP_SEARCH,
  GALLUES_UNACCENTED_IVAP_SEARCH,
  GALOZE_IVAP_SEARCH,
  GALLUES_GALOZE_IVAP_SEARCH,
  GALLUES_GALOZE_UNSPACED_IVAP_SEARCH,
  GALLUES_UNACCENTED_GALOZE_IVAP_SEARCH,
  GALLUES_UNACCENTED_GALOZE_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GALLUES_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GALLUES_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GALOZE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GALLUES_GALOZE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GALLUES_GALOZE_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GALLUES_UNACCENTED_GALOZE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GALLUES_UNACCENTED_GALOZE_UNSPACED_IVAP_SEARCH,
  GALLUESKO_UDALA_IVAP_SEARCH,
  GALOZEKO_UDALA_IVAP_SEARCH,
  UDALA_DE_GALLUES_IVAP_SEARCH,
  UDALA_DE_GALLUES_UNACCENTED_IVAP_SEARCH,
  UDALA_DE_GALOZE_IVAP_SEARCH,
] as const;
export type GalluesListing=IvapListing & {startDate:string|null};
type GalluesRecord={call:Call;detailMatches:boolean;detailDocuments:string[]};
const OFFICIAL_DOCUMENT_HOSTS=['www.ivap.euskadi.eus','ivap.euskadi.eus','www.gazteaukera.euskadi.eus','gazteaukera.euskadi.eus','www.euskadi.eus','euskadi.eus','www.navarra.es','navarra.es','bon.navarra.es','www.bon.navarra.es','www.valledesalazar.com','valledesalazar.com','www.boe.es','boe.es'];
const STOP_STEMS=new Set(['plaza','plazas','puesto','puestos','ayunt','gallues','galoze','galluesko','galozeko','munic','villa','en','del','de','la','para','con','por','una','uno','los','las']);
const GALLUES_NAMES='(?:gallues(?:\\s+galoze)?|galoze)';
const GALLUES_UDALA='(?:galluesko|galozeko)\\s+udala';
const GALLUES_END='(?=\\s*(?:\\(|,|\\.|;|$))';
const GALLUES_COUNCIL='ayuntamiento\\s+(?:de\\s+)?(?:(?:la\\s+)?villa\\s+de\\s+)?';

function isGalluesName(value:string):boolean{
  const text=normalize(value).replace(/[-_/]+/g,' ').replace(/\s+/g,' ').trim();
  if(/\b(?:agrupacion|mancomunidad|concejo|junta general|valle de salazar)\b/.test(text))return false;
  return new RegExp(`^(?:(?:${GALLUES_COUNCIL}|udala\\s+de\\s+))?${GALLUES_NAMES}(?:\\s*\\(navarra\\))?$`).test(text)
    || new RegExp(`^${GALLUES_UDALA}$`).test(text)
    || new RegExp(`(?:\\b${GALLUES_COUNCIL}|\\bofertante\\??:\\s*(?:(?:${GALLUES_COUNCIL}|udala\\s+de\\s+))?)(?:${GALLUES_NAMES}|${GALLUES_UDALA})${GALLUES_END}`).test(text)
    || new RegExp(`^${GALLUES_UDALA}\\s*\\(navarra\\)$`).test(text);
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

export function parseGalluesSearch(html:string):GalluesListing[]{
  const listings=parseIvapList(html);
  if(!listings.length){
    const text=clean(load(html)('body').text());
    if(/Su b[uú]squeda no ha obtenido ning[uú]n resultado/i.test(text))return [];
    throw new Error('El buscador oficial del IVAP no reconoce resultados para Gallués / Galoze');
  }
  const target=listings.filter(listing=>isGalluesName(listing.summary));
  if(!target.length)throw new Error('El buscador oficial del IVAP no identifica al Ayuntamiento de Gallués / Galoze');
  return target.map(listing=>{
    const range=listing.summary.match(/Plazo(?: de inscripci[oó]n)?\s+(?:abierto|cerrado|sin comenzar)\s*\(\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*-\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*\)/i);
    const startDate=range?parseDate(range[1]):null;
    const deadline=(range&&parseDate(range[2]))??listing.deadline;
    return {...listing,deadline,startDate};
  });
}

export function parseGalluesRecord(html:string,listing:GalluesListing,now:string):GalluesRecord{
  const call=parseIvapDetail(html,listing,now);
  const $=load(html);
  const fields=readEuskadiFields($);
  if(call.organization!=='Consultar organismo convocante'){
    if(!isGalluesName(call.organization))
      throw new Error('La ficha del IVAP no corresponde al Ayuntamiento de Gallués / Galoze');
  }else if(!isGalluesName(clean($('body').text()))&&!isGalluesName(Object.values(fields).join(' '))){
    throw new Error('La ficha del IVAP no corresponde al Ayuntamiento de Gallués / Galoze');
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
  call.sourceId='gallues';
  call.id=stableId('gallues',listing.url);
  call.organization='Ayuntamiento de Gallués / Galoze';
  call.territory='Navarra';
  call.location='Gallués / Galoze';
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
  call.description='Proceso de Gallués / Galoze publicado en el buscador oficial de empleo público del IVAP. La ficha enlaza la documentación oficial; consulta las bases para requisitos, turnos y programa. En registros cuyo título de tarjeta no coincide con el encabezado de la ficha, se conservan los datos de la tarjeta y no se adjuntan requisitos ni documentos de la ficha. No cubre convocatorias publicadas sólo en la web municipal, el tablón de anuncios/edictos, el BON o el BOE, ni las de Güesa, Esparza de Salazar, Sarriés, Ezcároz, Jaurrieta, Oronz, la Agrupación de Ayuntamientos de Ezcároz, Jaurrieta y Oronz, la Junta General del Valle de Salazar, la Mancomunidad de Servicios de la Comarca de Sangüesa, mancomunidades, concejos u otras entidades separadas.';
  call.sourceHash=hash(html);
  const parsed=callSchema.parse(call);
  return {call:parsed,detailMatches,detailDocuments};
}

export function parseGalluesDetail(html:string,listing:GalluesListing,now:string):Call{
  return parseGalluesRecord(html,listing,now).call;
}

function titleStems(call:Call):Set<string>{
  return new Set(normalize(call.title).replace(/[^a-z0-9]+/g,' ').split(' ').filter(word=>word.length>=4).map(word=>word.slice(0,5)).filter(stem=>!STOP_STEMS.has(stem)));
}

export function dedupeGalluesCalls(calls:Call[]):Call[]{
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

export async function scrapeGallues(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const listingsByUrl=new Map<string,GalluesListing>();
  for(const searchUrl of GALLUES_IVAP_SEARCHES){
    const html=await client.text(searchUrl);
    const listings=parseGalluesSearch(html);
    if(load(html)('a[href*="r01kTgtPg"],a[href*="r01kPgCmd"]').length)
      warn('El buscador del IVAP publica más páginas; robots.txt excluye la paginación y sólo se lee la primera.');
    for(const listing of listings)listingsByUrl.set(listing.url,listing);
  }
  if(!listingsByUrl.size)return [];
  const records:GalluesRecord[]=[];
  for(const listing of listingsByUrl.values()){
    try{records.push(parseGalluesRecord(await client.text(listing.url),listing,now));}
    catch(error){warn(`${listing.url}: ${error instanceof Error?error.message:'Ficha de Gallués / Galoze no accesible'}`);}
  }
  if(!records.length)throw new Error('No se ha podido leer ninguna convocatoria de Gallués / Galoze');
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
  return dedupeGalluesCalls(calls);
}
