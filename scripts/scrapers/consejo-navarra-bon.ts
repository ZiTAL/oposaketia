import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean} from './shared';
import {BON_LOCAL_INDEX,parseBonIndex} from './bon-local';

const institution='Consejo de Navarra';
const callPattern=/convoc(?:a|atoria)|bases|oposicion|concurso|proceso selectivo|seleccion/;
const excludedPattern=/plantilla organica|relacion de funcionarios|retribucion|incremento|nombramiento|cese|designacion|correccion|rectificacion|resultado|lista (?:provisional|definitiva)|admitid|excluid|desist|desiert|recurso|alegacion|examen|puntuaci|calificaci|adjudicaci/;

function isCallTitle(title:string):boolean{
 const value=normalize(clean(title));
 return callPattern.test(value)&&!excludedPattern.test(value);
}

export function parseConsejoNavarraBonSummary(html:string,year:number,number:number):string[]{
 const $=load(html),heading=clean($('#numero_boletin').text());
 if(!heading||Number(heading.match(/N[º°o]\s*(\d+)/i)?.[1])!==number||!heading.includes(String(year)))throw new Error('BON bulletin identity mismatch');
 const urls:string[]=[];
 let section='',issuer='';
 $('#numero_boletin').parent().children('p').each((_,node)=>{
  const p=$(node),text=clean(p.text());
  if(p.hasClass('b-ambito')){section='';issuer='';return;}
  if(p.hasClass('b-seccion')||p.hasClass('b-subseccion')){section=text;issuer='';return;}
  if(p.hasClass('b-denominacion')){issuer=text;return;}
  const inCouncilSection=/^1\.6\.\s*Consejo de Navarra$/i.test(section);
  const mentionsCouncil=/consejo de navarra/i.test(text)||/consejo de navarra/i.test(issuer);
  if(!inCouncilSection&&!mentionsCouncil)return;
  const anchor=p.children('a[href]').first();
  if(!anchor.length)return;
  const title=clean(anchor.text());
  if(!isCallTitle(title))return;
  const url=new URL(anchor.attr('href')!,'https://bon.navarra.es');
  if(url.origin!=='https://bon.navarra.es'||!new RegExp(`^/es/anuncio/-/texto/${year}/${number}/\\d+$`).test(url.pathname)||url.search||url.hash)throw new Error('BON Consejo de Navarra announcement identity mismatch');
  urls.push(url.href);
 });
 return [...new Set(urls)];
}

export function parseConsejoNavarraBonArticle(html:string,url:string,now:string):Call{
 const parsed=new URL(url),match=parsed.pathname.match(/^\/es\/anuncio\/-\/texto\/(\d{4})\/(\d+)\/\d+$/);
 if(parsed.origin!=='https://bon.navarra.es'||parsed.search||parsed.hash||!match)throw new Error('BON Consejo de Navarra canonical URL mismatch');
 const year=Number(match[1]),number=Number(match[2]);
 const $=load(html),title=clean($('p.a-titulo').first().text());
 if(!isCallTitle(title))throw new Error('BON Consejo de Navarra call identity mismatch');
 const ambito=normalize(clean($('p.a-ambito').first().text())),section=normalize(clean($('p.a-seccion').first().text()));
 if(ambito!=='1. comunidad foral de navarra'||(!/^1\.6\.\s*consejo de navarra$/.test(section)&&!/consejo de navarra/.test(normalize(title))))throw new Error('BON Consejo de Navarra article chapter mismatch');
 const header=$('h2').map((_,node)=>clean($(node).text())).get().find(text=>/BOLET[ÍI]N N[º°o]/i.test(text));
 const printed=header?.match(/BOLET[ÍI]N N[º°o]\s*(\d+)\s*-\s*\d{1,2}\s+de\s+[a-záéíóúü]+\s+de\s+(\d{4})/i);
 if(!printed||Number(printed[1])!==number||Number(printed[2])!==year)throw new Error('BON Consejo de Navarra article publication mismatch');
 const paragraphs=$('p[class^="foral-"]').map((_,node)=>clean($(node).text())).get();
 if(!paragraphs.length)throw new Error('BON Consejo de Navarra legal paragraphs missing');
 const text=paragraphs.join('\n'),flat=normalize(text);
 if(!flat.includes('consejo de navarra')||!/(?:convocatoria|convoca|proceso selectivo)/.test(flat)||!/(?:bases|anexo)/.test(flat))throw new Error('BON Consejo de Navarra call or bases missing');
 const call=baseCall('consejo-navarra-bon',parsed.href,now,'Navarra');
 call.title=title;call.organization=institution;call.location='Navarra';call.province='Navarra';call.category=categoryFor(title);
 call.description='Convocatoria publicada por el Consejo de Navarra en el Boletín Oficial de Navarra, con sus bases o anexos en el mismo anuncio. El plazo, los requisitos, los turnos y el temario deben consultarse en el texto oficial; no se deducen plazos relativos ni se presupone que el proceso esté abierto.';
 call.documents=[{title:'Convocatoria y bases publicadas en el BON',url:parsed.href,kind:'bases',checkedAt:now,sha256:hash(html)}];
 call.sourceHash=hash(html);
 return callSchema.parse(call);
}

export async function scrapeConsejoNavarraBon(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
 const today=now.slice(0,10),cutoff=new Date(Date.parse(now)-90*86400000).toISOString().slice(0,10);
 const index=parseBonIndex(await client.text(BON_LOCAL_INDEX),BON_LOCAL_INDEX);
 const monthKey=(year:number,month:number)=>year*12+month;
 const floor=monthKey(Number(cutoff.slice(0,4)),Number(cutoff.slice(5,7))),ceiling=monthKey(Number(today.slice(0,4)),Number(today.slice(5,7)));
 const refs=new Map(index.bulletins.map(item=>[item.url,item]));
 for(const month of index.months.filter(item=>monthKey(item.year,item.month)>=floor&&monthKey(item.year,item.month)<=ceiling)){
  try{for(const item of parseBonIndex(await client.text(month.url),month.url).bulletins)refs.set(item.url,item);}catch(error){warn(`${month.url}: ${error instanceof Error?error.message:'BON month unavailable'}`);}
 }
 const recent=[...refs.values()].filter(item=>item.publishedAt>=cutoff&&item.publishedAt<=today);
 if(!recent.length||recent.length>200)throw new Error('No bounded recent BON bulletin list');
 const urls=new Set<string>();let read=0;
 for(const bulletin of recent)try{for(const url of parseConsejoNavarraBonSummary(await client.text(bulletin.url),bulletin.year,bulletin.number))urls.add(url);read++;}catch(error){warn(`${bulletin.url}: ${error instanceof Error?error.message:'BON summary unavailable'}`);}
 if(!read)throw new Error('No recent BON summary could be read');
 const calls:Call[]=[];
 for(const url of urls)try{calls.push(parseConsejoNavarraBonArticle(await client.text(url),url,now));}catch(error){warn(`${url}: ${error instanceof Error?error.message:'BON Consejo de Navarra call unavailable'}`);}
 if(urls.size&&!calls.length)throw new Error('No Consejo de Navarra legal call could be verified');
 return calls;
}
