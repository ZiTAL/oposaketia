import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean,linkList,parseDate,pdfText,stableId} from './shared';

export const ABANTO_LIST='https://www.abanto-zierbena.eus/es-ES/soy-abanto-zierbena/empleo-formacion/Paginas/turno-libre.aspx';
const origin=new URL(ABANTO_LIST).origin;
export type AbantoListing={title:string;url:string};

export function parseAbantoList(html:string):AbantoListing[]{
 const $=load(html);
 const links=linkList($,'.link-item a[href]',ABANTO_LIST);
 return links.filter(link=>new URL(link.url).origin===origin&&/\/Paginas\/vigente_turno_libre-[^/]+\.aspx$/i.test(new URL(link.url).pathname)&&/\bplaza/i.test(link.title));
}

export function parseAbantoDetail(html:string,listing:AbantoListing,now:string):Call{
 const $=load(html);
 const title=clean($('h3.ms-WPTitle').first().text());
 if(!title||normalize(title)!==normalize(listing.title))throw new Error('Municipal process title does not match its listing');
 const links=linkList($,'td.CSPFileName a[href]',listing.url);
 const bases=links.filter(link=>new URL(link.url).origin===origin&&/\.pdf$/i.test(new URL(link.url).pathname)&&/\bbases\b/i.test(link.title)&&!/modelo|instancia|admitid|excluid|resultad|tribunal/i.test(link.title));
 if(!bases.length)throw new Error('Municipal process has no linked official bases PDF');
 const call=baseCall('abanto-zierbena',listing.url,now,'Euskadi');
 call.id=stableId('abanto-zierbena',listing.url);call.title=title;
 call.organization='Ayuntamiento de Abanto y Ciérvana-Abanto Zierbena';call.location='Abanto Zierbena';call.province='Bizkaia';
 call.category=categoryFor(title);
 const places=title.match(/^(\d+)\s+plazas?\b/i);call.places=places?Number(places[1]):null;
 const deadline=links.map(link=>link.title).join(' ').match(/Plazo de presentaci[oó]n de instancias:\s*del\s+\d{1,2}\s+de\s+\w+\s+al\s+(\d{1,2})\s+de\s+(\w+)\s+de\s+(\d{4})/i);
 const months:Record<string,number>={enero:1,febrero:2,marzo:3,abril:4,mayo:5,junio:6,julio:7,agosto:8,septiembre:9,octubre:10,noviembre:11,diciembre:12};
 if(deadline&&months[normalize(deadline[2])])call.deadline=parseDate(`${deadline[1]}/${months[normalize(deadline[2])]}/${deadline[3]}`);
 call.status=call.deadline&&call.deadline>=now.slice(0,10)?'Abierta':/admitid|excluid|examen|ejercicio|resultado/i.test(links.map(link=>link.title).join(' '))?'En curso':'Pendiente de confirmar';
 call.description='Proceso de turno libre publicado por el Ayuntamiento de Abanto y Ciérvana-Abanto Zierbena. Consulta las bases municipales para los requisitos y el programa.';
 call.documents=bases.map(link=>({...link,kind:'bases' as const,checkedAt:null,sha256:null}));
 call.sourceHash=hash(html);return callSchema.parse(call);
}

export async function scrapeAbantoZierbena(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
 const listings=parseAbantoList(await client.text(ABANTO_LIST));
 if(!listings.length)throw new Error('No municipal free-turn processes found');
 const calls:Call[]=[];
 for(const listing of listings)try{
  const call=parseAbantoDetail(await client.text(listing.url),listing,now);
  for(const doc of call.documents)try{const pdf=await pdfText(client,doc.url);doc.checkedAt=now;doc.sha256=pdf.sha256;}catch(error){warn(`${doc.url}: ${error instanceof Error?error.message:'PDF unavailable'}`);}
  if(!call.documents.some(doc=>doc.sha256))throw new Error('No official bases PDF could be verified');
  calls.push(callSchema.parse(call));
 }catch(error){warn(`${listing.url}: ${error instanceof Error?error.message:'Process unavailable'}`);}
 if(!calls.length)throw new Error('No Abanto Zierbena process with verified official bases');
 return calls;
}
