import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean} from './shared';
import {bopvCalendarUrl,parseBopvMonthCalendar,parseBopvSummary as parseBopvSummaryNotices,bulletinHeading,recentBopvMonths,type BopvBulletin,type BopvNoticeRef} from './bopv';

const CALL_PATTERN=/convoc(?:a|atoria|o)|bases|oposicion|concurso|proceso selectivo|seleccion|selectiv/;
const EXCLUDED_PATTERN=/nombra|cesa|cese|nombramiento|resuelve|resolucion de (?:nombramiento|cese|desist|adjudicacion)|declara desiert|designa(?:n|do|da)?\b|concede|subvencion|ayuda|beca|premio|sancion|resultado|admitid|excluid|desist|recurso|alegaci|examen|puntuaci|calificaci|adjudicaci|correcci|rectificaci|modificaci|prorroga|plantilla|retribuci|relacion de puestos|concurso especifico|correccion de errores|convenio|encomienda/;
const WORKPLACE_PROVISION=/provision de (?:un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|\d+) puestos? de trabajo/;
const OPEN_ACCESS=/acceso libre|turno libre|oposicion|concurso-oposicion/;

export function identifiesAvpd(text:string):boolean{
 const value=normalize(clean(text));
 return value.includes('autoridad vasca de proteccion de datos')
  ||value.includes('agencia vasca de proteccion de datos')
  ||value.includes('datuak babesteko euskal agintaritza')
  ||/\bavpd\b/.test(value);
}

export function isAvpdCallTitle(title:string):boolean{
 const value=normalize(clean(title));
 return identifiesAvpd(value)
  &&CALL_PATTERN.test(value)
  &&!EXCLUDED_PATTERN.test(value)
  &&!(WORKPLACE_PROVISION.test(value)&&!OPEN_ACCESS.test(value));
}

function isRestrictedInternalProvision(text:string):boolean{
 const value=normalize(clean(text));
 if(!/concurso especifico|concurso de meritos/.test(value))return false;
 if(!/reservad[oa]s? a (?:personal )?funcionari/.test(value))return false;
 return !/acceso libre|turno libre/.test(value);
}

export function parseBopvSummary(html:string,bulletin:BopvBulletin):BopvNoticeRef[]{
 return parseBopvSummaryNotices(html,bulletin,isAvpdCallTitle);
}

export function parseAvpdBopvArticle(html:string,ref:BopvNoticeRef,now:string):Call{
 const parsed=new URL(ref.url);
 if(parsed.origin!=='https://www.euskadi.eus'||parsed.search||parsed.hash||!/^\/web01-bopv\/es\/bopv2\/datos\/\d{4}\/\d{2}\/\d+[ae]\.shtml$/.test(parsed.pathname))throw new Error('URL canónica de convocatoria del BOPV no válida');
 const $=load(html);
 const title=clean($('.BOPVTitulo').first().text());
 if(!title||normalize(title)!==normalize(ref.title)||!isAvpdCallTitle(title))throw new Error('El título del artículo del BOPV no coincide con la convocatoria de la Autoridad Vasca de Protección de Datos');
 const section=normalize(clean($('.BOPVSeccion').first().text()));
 if(section!=='autoridades y personal')throw new Error('El artículo del BOPV no pertenece a Autoridades y Personal');
 const heading=bulletinHeading($);
 if(!heading||heading.number!==ref.bulletin.number||heading.date!==ref.bulletin.publishedAt)throw new Error('La fecha o número del artículo del BOPV no coincide con su boletín');
 const paragraphs=$('.BOPVDetalle').map((_,node)=>clean($(node).text())).get();
 const text=paragraphs.join('\n');
 if(!paragraphs.length||!identifiesAvpd(text))throw new Error('El artículo del BOPV no identifica a la Autoridad Vasca de Protección de Datos en su texto');
 if(isRestrictedInternalProvision(text))throw new Error('El artículo del BOPV convoca un concurso interno reservado a personal funcionario de carrera');
 const call=baseCall('avpd',parsed.href,now,'Euskadi');
 call.title=title;
 call.organization='Autoridad Vasca de Protección de Datos';
 call.location='Comunidad Autónoma de Euskadi';
 call.category=categoryFor(title);
 call.description=`Convocatoria publicada por la Autoridad Vasca de Protección de Datos en la sección Autoridades y Personal del Boletín Oficial del País Vasco (${ref.bulletin.publishedAt}). Consulta las bases oficiales para el sistema de provisión, los requisitos, el plazo y el temario; no se deduce un plazo absoluto ni se presupone que la inscripción esté abierta.`;
 call.documents=[{title:'Publicación oficial y bases en el BOPV',url:parsed.href,kind:'bases',checkedAt:now,sha256:hash(html)}];
 const pdf=$('.formatoPdf a[href]').first().attr('href');
 if(pdf){
  const documentUrl=new URL(pdf,parsed);documentUrl.hash='';
  if(documentUrl.origin===parsed.origin&&/\.pdf$/i.test(documentUrl.pathname))
   call.documents.push({title:'PDF oficial de la convocatoria y bases (BOPV)',url:documentUrl.href,kind:'bases',checkedAt:null,sha256:null});
 }
 call.sourceHash=hash(html);
 return callSchema.parse(call);
}

export async function scrapeAvpd(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
 const today=now.slice(0,10);
 const cutoff=new Date(Date.parse(now)-90*86400000).toISOString().slice(0,10);
 const bulletins=new Map<string,BopvBulletin>();
 let calendarsRead=0;
 for(const {year,month} of recentBopvMonths(cutoff,today)){
  const url=bopvCalendarUrl(year,month);
  try{
   for(const bulletin of parseBopvMonthCalendar(await client.text(url),year,month))
    if(bulletin.publishedAt>=cutoff&&bulletin.publishedAt<=today)bulletins.set(bulletin.url,bulletin);
   calendarsRead++;
  }catch(error){warn(`${url}: ${error instanceof Error?error.message:'Calendario del BOPV no disponible'}`);}
 }
 if(!calendarsRead)throw new Error('No se pudo leer ningún calendario reciente del BOPV');
 const recent=[...bulletins.values()].sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt));
 if(recent.length>150)throw new Error('Demasiados boletines recientes del BOPV para una ventana de 90 días');
 if(!recent.length)return [];
 const refs=new Map<string,BopvNoticeRef>();
 let summariesRead=0;
 for(const bulletin of recent){
  try{
   for(const ref of parseBopvSummary(await client.text(bulletin.url),bulletin))refs.set(ref.url,ref);
   summariesRead++;
  }catch(error){warn(`${bulletin.url}: ${error instanceof Error?error.message:'Sumario del BOPV no disponible'}`);}
 }
 if(!summariesRead)throw new Error('No se pudo leer ningún sumario reciente del BOPV');
 const calls:Call[]=[];
 for(const ref of refs.values()){
  try{calls.push(parseAvpdBopvArticle(await client.text(ref.url),ref,now));}
  catch(error){warn(`${ref.url}: ${error instanceof Error?error.message:'Convocatoria de la Autoridad Vasca de Protección de Datos no verificable'}`);}
 }
 if(refs.size&&!calls.length)throw new Error('No se pudo verificar ninguna convocatoria de la Autoridad Vasca de Protección de Datos del BOPV');
 return calls;
}
