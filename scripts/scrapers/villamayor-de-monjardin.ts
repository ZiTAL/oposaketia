import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseIvapList,parseIvapDetail,type IvapListing} from './ivap';
import {readEuskadiFields} from './euskadi';
import {clean,categoryFor,educationIds,parseDate,stableId} from './shared';

export const VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.VILLAMAYOR%20DE%20MONJARD%C3%8DN,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const VILLAMAYOR_DE_MONJARDIN_UNACCENTED_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.VILLAMAYOR%20DE%20MONJARDIN,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20VILLAMAYOR%20DE%20MONJARD%C3%8DN,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_UNACCENTED_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20VILLAMAYOR%20DE%20MONJARDIN,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const VILLAMAYOR_DE_MONJARDIN_PAIR_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.VILLAMAYOR%20DE%20MONJARD%C3%8DN%20%2F%20VILLAMAYOR%20DE%20MONJARD%C3%8DN,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const VILLAMAYOR_DE_MONJARDIN_PAIR_UNSPACED_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.VILLAMAYOR%20DE%20MONJARD%C3%8DN%2FVILLAMAYOR%20DE%20MONJARD%C3%8DN,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const VILLAMAYOR_DE_MONJARDIN_UNACCENTED_PAIR_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.VILLAMAYOR%20DE%20MONJARDIN%20%2F%20VILLAMAYOR%20DE%20MONJARDIN,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const VILLAMAYOR_DE_MONJARDIN_UNACCENTED_PAIR_UNSPACED_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.VILLAMAYOR%20DE%20MONJARDIN%2FVILLAMAYOR%20DE%20MONJARDIN,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_PAIR_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20VILLAMAYOR%20DE%20MONJARD%C3%8DN%20%2F%20VILLAMAYOR%20DE%20MONJARD%C3%8DN,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_PAIR_UNSPACED_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20VILLAMAYOR%20DE%20MONJARD%C3%8DN%2FVILLAMAYOR%20DE%20MONJARD%C3%8DN,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_UNACCENTED_PAIR_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20VILLAMAYOR%20DE%20MONJARDIN%20%2F%20VILLAMAYOR%20DE%20MONJARDIN,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_UNACCENTED_PAIR_UNSPACED_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20VILLAMAYOR%20DE%20MONJARDIN%2FVILLAMAYOR%20DE%20MONJARDIN,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const VILLAMAYOR_DE_MONJARDINGO_UDALA_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.VILLAMAYOR%20DE%20MONJARDINGO%20UDALA,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const UDALA_DE_VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.UDALA%20DE%20VILLAMAYOR%20DE%20MONJARD%C3%8DN,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const UDALA_DE_VILLAMAYOR_DE_MONJARDIN_UNACCENTED_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.UDALA%20DE%20VILLAMAYOR%20DE%20MONJARDIN,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export const VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCHES=[
  VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCH,
  VILLAMAYOR_DE_MONJARDIN_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_UNACCENTED_IVAP_SEARCH,
  VILLAMAYOR_DE_MONJARDIN_PAIR_IVAP_SEARCH,
  VILLAMAYOR_DE_MONJARDIN_PAIR_UNSPACED_IVAP_SEARCH,
  VILLAMAYOR_DE_MONJARDIN_UNACCENTED_PAIR_IVAP_SEARCH,
  VILLAMAYOR_DE_MONJARDIN_UNACCENTED_PAIR_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_PAIR_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_PAIR_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_UNACCENTED_PAIR_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_UNACCENTED_PAIR_UNSPACED_IVAP_SEARCH,
  VILLAMAYOR_DE_MONJARDINGO_UDALA_IVAP_SEARCH,
  UDALA_DE_VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCH,
  UDALA_DE_VILLAMAYOR_DE_MONJARDIN_UNACCENTED_IVAP_SEARCH,
] as const;
export type VillamayorDeMonjardinListing=IvapListing & {startDate:string|null};
type VillamayorDeMonjardinRecord={call:Call;detailMatches:boolean;detailDocuments:string[]};
const OFFICIAL_DOCUMENT_HOSTS=['www.ivap.euskadi.eus','ivap.euskadi.eus','www.gazteaukera.euskadi.eus','gazteaukera.euskadi.eus','www.euskadi.eus','euskadi.eus','www.navarra.es','navarra.es','bon.navarra.es','www.bon.navarra.es','administracionelectronica.navarra.es','www.villamayordemonjardin.es','villamayordemonjardin.es','villamayordemonjardin.sedelectronica.es','www.villamayordemonjardin.sedelectronica.es','sedeelectronica.villamayordemonjardin.es','www.sedeelectronica.villamayordemonjardin.es','www.boe.es','boe.es'];
const STOP_STEMS=new Set(['plaza','plazas','puesto','puestos','ayunt','villamayor','monjardin','monjardingo','munic','villa','en','del','de','la','para','con','por','una','uno','los','las']);
const VILLAMAYOR_NAMES='villamayor\\s+de\\s+monjardin';
const VILLAMAYOR_COMBINED=`${VILLAMAYOR_NAMES}(?:\\s+${VILLAMAYOR_NAMES})?`;
const VILLAMAYOR_UDALA='villamayor\\s+de\\s+monjardingo\\s+udala';
const VILLAMAYOR_END='(?=\\s*(?:\\(|,|\\.|;|$))';
const VILLAMAYOR_COUNCIL='ayuntamiento\\s+(?:de\\s+)?(?:(?:la\\s+)?villa\\s+de\\s+)?';

function isVillamayorDeMonjardinName(value:string):boolean{
  const text=normalize(value).replace(/[-_/]+/g,' ').replace(/\s+/g,' ').trim();
  if(/\b(?:agrupacion|agrupaciones|ayuntamientos|municipios|mancomunidad|mancomunidades|mankomunitatea|mankomunitateak|concejo|concejos|junta|valle|servicio agrupado|servicios sociales|servicios administrativos|servicios generales|elkartea|gizarte|zerbitzu|iguzquiza|barbarin|luquin|arellano|arroniz|dicastillo|lerin|allo|azqueta|labeaga|urbiola|montejurra|estella|merindad)\b/.test(text))return false;
  return new RegExp(`^(?:(?:${VILLAMAYOR_COUNCIL}|udala\\s+de\\s+))?${VILLAMAYOR_COMBINED}(?:\\s*\\(navarra\\))?$`).test(text)
    || new RegExp(`^${VILLAMAYOR_UDALA}$`).test(text)
    || new RegExp(`(?:\\b${VILLAMAYOR_COUNCIL}|\\bofertante\\??:\\s*(?:(?:${VILLAMAYOR_COUNCIL}|udala\\s+de\\s+))?)(?:${VILLAMAYOR_COMBINED}|${VILLAMAYOR_UDALA})${VILLAMAYOR_END}`).test(text)
    || new RegExp(`^${VILLAMAYOR_UDALA}\\s*\\(navarra\\)$`).test(text);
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

export function parseVillamayorDeMonjardinSearch(html:string):VillamayorDeMonjardinListing[]{
  const listings=parseIvapList(html);
  if(!listings.length){
    const text=clean(load(html)('body').text());
    if(/Su b[uú]squeda no ha obtenido ning[uú]n resultado/i.test(text))return [];
    throw new Error('El buscador oficial del IVAP no reconoce resultados para Villamayor de Monjardín');
  }
  const target=listings.filter(listing=>isVillamayorDeMonjardinName(listing.summary));
  if(!target.length)throw new Error('El buscador oficial del IVAP no identifica al Ayuntamiento de Villamayor de Monjardín');
  return target.map(listing=>{
    const range=listing.summary.match(/Plazo(?: de inscripci[oó]n)?\s+(?:abierto|cerrado|sin comenzar)\s*\(\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*-\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*\)/i);
    const startDate=range?parseDate(range[1]):null;
    const deadline=(range&&parseDate(range[2]))??listing.deadline;
    return {...listing,deadline,startDate};
  });
}

export function parseVillamayorDeMonjardinRecord(html:string,listing:VillamayorDeMonjardinListing,now:string):VillamayorDeMonjardinRecord{
  const call=parseIvapDetail(html,listing,now);
  const $=load(html);
  const fields=readEuskadiFields($);
  if(call.organization!=='Consultar organismo convocante'){
    if(!isVillamayorDeMonjardinName(call.organization))
      throw new Error('La ficha del IVAP no corresponde al Ayuntamiento de Villamayor de Monjardín');
  }else if(!isVillamayorDeMonjardinName(clean($('body').text()))&&!isVillamayorDeMonjardinName(Object.values(fields).join(' '))){
    throw new Error('La ficha del IVAP no corresponde al Ayuntamiento de Villamayor de Monjardín');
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
  call.sourceId='villamayor-de-monjardin';
  call.id=stableId('villamayor-de-monjardin',listing.url);
  call.organization='Ayuntamiento de Villamayor de Monjardín';
  call.territory='Navarra';
  call.location='Villamayor de Monjardín';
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
  call.description='Proceso de Villamayor de Monjardín publicado en el buscador oficial de empleo público del IVAP. La ficha enlaza la documentación oficial; consulta las bases para requisitos, turnos y programa. En registros cuyo título de tarjeta no coincide con el encabezado de la ficha, se conservan los datos de la tarjeta y no se adjuntan requisitos ni documentos de la ficha. No cubre convocatorias publicadas sólo en la web municipal, el tablón de anuncios/edictos, el BON o el BOE, ni las de la Agrupación de Ayuntamientos de Igúzquiza, Barbarin, Luquin y Villamayor de Monjardín, Mancomunidad de Montejurra, Mancomunidad de Servicios Sociales de Base de Allo, Arellano, Arróniz, Dicastillo y Lerín, mancomunidades, agrupaciones, concejos u otras entidades separadas.';
  call.sourceHash=hash(html);
  const parsed=callSchema.parse(call);
  return {call:parsed,detailMatches,detailDocuments};
}

export function parseVillamayorDeMonjardinDetail(html:string,listing:VillamayorDeMonjardinListing,now:string):Call{
  return parseVillamayorDeMonjardinRecord(html,listing,now).call;
}

function titleStems(call:Call):Set<string>{
  return new Set(normalize(call.title).replace(/[^a-z0-9]+/g,' ').split(' ').filter(word=>word.length>=4).map(word=>word.slice(0,5)).filter(stem=>!STOP_STEMS.has(stem)));
}

export function dedupeVillamayorDeMonjardinCalls(calls:Call[]):Call[]{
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

export async function scrapeVillamayorDeMonjardin(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const listingsByUrl=new Map<string,VillamayorDeMonjardinListing>();
  for(const searchUrl of VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCHES){
    const html=await client.text(searchUrl);
    const listings=parseVillamayorDeMonjardinSearch(html);
    if(load(html)('a[href*="r01kTgtPg"],a[href*="r01kPgCmd"]').length)
      warn('El buscador del IVAP publica más páginas; robots.txt excluye la paginación y sólo se lee la primera.');
    for(const listing of listings)listingsByUrl.set(listing.url,listing);
  }
  if(!listingsByUrl.size)return [];
  const records:VillamayorDeMonjardinRecord[]=[];
  for(const listing of listingsByUrl.values()){
    try{records.push(parseVillamayorDeMonjardinRecord(await client.text(listing.url),listing,now));}
    catch(error){warn(`${listing.url}: ${error instanceof Error?error.message:'Ficha de Villamayor de Monjardín no accesible'}`);}
  }
  if(!records.length)throw new Error('No se ha podido leer ninguna convocatoria de Villamayor de Monjardín');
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
  return dedupeVillamayorDeMonjardinCalls(calls);
}
