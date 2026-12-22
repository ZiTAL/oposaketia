import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient} from './http';
import {baseCall,canonical,categoryFor,clean,educationIds,parseDate,pdfText,stableId} from './shared';

export const TVCP_JOBS='https://hkee-tvcp.eus/portal-de-transparencia/informacion-sobre-procesos-selectivos/';
export type TvcpListing={code:string;title:string;url:string};
const months:Record<string,number>={enero:1,febrero:2,marzo:3,abril:4,mayo:5,junio:6,julio:7,agosto:8,septiembre:9,setiembre:9,octubre:10,noviembre:11,diciembre:12};
function titleFromListing(text:string,code:string){
 const role=text.match(/bolsas?\s+de\s+trabajo\s+de\s+(.+?)(?:\s*[.,;]|$)/i)?.[1];
 if(role)return `Bolsa de trabajo de ${clean(role).replace(/[.,;]+$/,'')}`;
 const purpose=text.match(/por la que se convoca\s+(.+?)(?:\.\s*$|$)/i)?.[1]??text.replace(new RegExp(`^.*?${code}\\s*`,'i'),'');
 const title=clean(purpose).replace(/[.,;]+$/,'');
 return title?title.charAt(0).toUpperCase()+title.slice(1):`Resolución ${code}`;
}
function requirementFromBases(normalized:string){
 const start=normalized.search(/Tercera\.\s*Requisitos/i),end=normalized.indexOf('Cuarta.',start);
 const section=start>=0?normalized.slice(start,end>start?end:undefined):normalized;
 const match=section.match(/\be\)\s*(?:Titulaci[oó]n\s*:\s*)?(.+?)(?=\s+[f-z]\)\s)/i);
 if(!match)return null;
 const requirement=clean(match[1]).replace(/^[:\s]+/,'').replace(/[.;]+$/,'');
 if(!requirement)return null;
 return requirement.charAt(0).toUpperCase()+requirement.slice(1)+'.';
}
function deadlineFromBases(normalized:string){
 const match=normalized.match(/El plazo para presentar solicitudes ser[aá] de\s+\d+\s+d[ií]as?,?\s+desde el\s+(?:d[ií]a\s+)?\d{1,2}\s+de\s+([a-záéíóú]+)(?:\s+de\s+(\d{4}))?\s+hasta el\s+(?:d[ií]a\s+)?(\d{1,2})\s+de\s+([a-záéíóú]+)\s+de\s+(20\d{2})\s+incluid[oa]s?/i);
 if(!match)return null;
 const month=months[match[4].toLowerCase()];
 if(!month)return null;
 return parseDate(`${match[3]}/${month}/${match[5]}`);
}
function groupFromBases(normalized:string){
 const match=normalized.match(/Grupo\s+([ABC]),?\s*subgrupo\s+([A-C][12](?:\s*\/\s*[A-C][12])?)/i);
 return match?clean(match[2]).replace(/\s+/g,''):null;
}

export function parseTvcpList(html:string):TvcpListing[]{
 const $=load(html);
 if(clean($('h1').first().text())!=='Información sobre procesos selectivos')throw new Error('No se reconoce el portal de procesos selectivos del TVCP');
 const listings:TvcpListing[]=[];
 $('.linea_descarga').each((_,node)=>{
  const row=$(node);
  const text=clean(row.find('.texto_descarga').text());
  const match=text.match(/^RESOLUCI[ÓO]N\s+(\d{4}-\d{1,4})\b/i);
  if(!match||!/por la que se convoca\b/i.test(text)||!/proceso selectivo|bolsas?\s+de\s+trabajo/i.test(text))return;
  if(/por la que se designa|lista definitiva|admitidas|excluidas|calificaciones|resultados/i.test(text))return;
  const code=match[1];
  const raw=row.find('.link_descarga a[href]').first().attr('href')??row.find('a[href]').first().attr('href');
  const url=raw?canonical(raw,TVCP_JOBS):null;
  if(!url)throw new Error(`Bases PDF de la resolución ${code} no identificadas`);
  const parsed=new URL(url);
  if(parsed.protocol!=='https:'||parsed.hostname!=='hkee-tvcp.eus'||!/\.pdf$/i.test(parsed.pathname)||!parsed.pathname.toLowerCase().includes(code.toLowerCase()))throw new Error(`Bases PDF de la resolución ${code} fuera del dominio oficial`);
  listings.push({code,title:titleFromListing(text,code),url});
 });
 if(new Set(listings.map(item=>item.code)).size!==listings.length)throw new Error('Resoluciones del TVCP duplicadas');
 return listings;
}

export function parseTvcpBases(listing:TvcpListing,text:string,sha256:string,now:string):Call{
 const normalized=clean(text);
 if(!normalized.includes(listing.code)||!/Tribunal Vasco de Cuentas P[uú]blicas/i.test(normalized))throw new Error('Las bases del TVCP no corresponden a la resolución');
 const requirement=requirementFromBases(normalized);
 const deadline=deadlineFromBases(normalized);
 const call=baseCall('tvcp',TVCP_JOBS,now,'Euskadi');
 call.id=stableId('tvcp',listing.url);call.title=listing.title;call.organization='Tribunal Vasco de Cuentas Públicas';
 call.location='Vitoria-Gasteiz';call.province='Araba / Álava';call.category=categoryFor(listing.title);
 const group=groupFromBases(normalized);if(group)call.group=group;
 call.deadline=deadline;call.status=deadline?(deadline>=now.slice(0,10)?'Abierta':'Cerrada'):'Pendiente de confirmar';
 if(requirement){call.educationText=requirement;call.acceptedQualifications=educationIds(requirement);}
 const meritOnly=/BAREMO DE M[ÉE]RITOS CONCURSO/i.test(normalized);
 call.requirements=[...(requirement?[requirement]:['Consulta los requisitos de participación en las bases oficiales.']),...(meritOnly?['Proceso de concurso de méritos; las bases contienen el baremo y no publican un temario de examen.']:['Consulta las bases oficiales para confirmar pruebas, turnos y condiciones de acceso.'])];
 call.description=meritOnly?'Proceso de creación de bolsa(s) de trabajo por concurso de méritos. Las bases oficiales contienen el baremo y no se publica un temario de examen.':'Proceso selectivo del Tribunal Vasco de Cuentas Públicas. Consulta las bases oficiales para confirmar pruebas y condiciones.';
 call.languageStatus=/perfil ling[uü][ií]stico/i.test(normalized)?'unknown':'known';
 if(/perfil ling[uü][ií]stico/i.test(normalized))call.requirements=[...call.requirements,'Las bases distinguen bolsas con y sin perfil lingüístico preceptivo; comprueba la acreditación exigida en cada una.'];
 call.sourceHash=sha256;call.documents=[{title:`Resolución ${listing.code} y bases oficiales`,url:listing.url,kind:'bases',checkedAt:now,sha256}];
 return callSchema.parse(call);
}

export async function scrapeTvcp(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
 const listings=parseTvcpList(await client.text(TVCP_JOBS)),calls:Call[]=[];
 for(const listing of listings){
  try{const pdf=await pdfText(client,listing.url);calls.push(parseTvcpBases(listing,pdf.text,pdf.sha256,now));}
  catch(error){warn(`${listing.url}: ${error instanceof Error?error.message:'Bases no disponibles'}`);}
 }
 return calls;
}
