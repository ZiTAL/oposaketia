import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean} from './shared';
import {BON_LOCAL_INDEX,parseBonIndex} from './bon-local';

const institution='Oficina de Buenas Prácticas y Anticorrupción de la Comunidad Foral de Navarra';
function isCall(title:string):boolean{
 const value=normalize(title);
 return value.includes(normalize(institution))&&/aprueba la convocatoria/.test(value)
  &&!/se declara desierta|se declaran desiertas|correccion|rectifica|modifica|finaliza|resuelve/.test(value);
}
export function parseOanaBonSummary(html:string,year:number,number:number):string[]{
 const $=load(html),heading=clean($('#numero_boletin').text());
 if(!heading||Number(heading.match(/N[º°o]\s*(\d+)/i)?.[1])!==number||!heading.includes(String(year)))throw new Error('BON bulletin identity mismatch');
 const urls:string[]=[];
 $('a[href]').each((_,node)=>{
  if(!isCall(clean($(node).text())))return;
  const url=new URL($(node).attr('href')!,'https://bon.navarra.es');
  if(url.origin!=='https://bon.navarra.es'||!new RegExp(`^/es/anuncio/-/texto/${year}/${number}/\\d+$`).test(url.pathname)||url.search||url.hash)throw new Error('BON OANA announcement identity mismatch');
  urls.push(url.href);
 });
 return [...new Set(urls)];
}
export function parseOanaBonArticle(html:string,url:string,now:string):Call{
 const $=load(html),title=clean($('p.a-titulo').first().text());
 if(!isCall(title)||!/^1\. comunidad foral de navarra/.test(normalize(clean($('p.a-ambito').first().text())))||!/^1\.2\./.test(clean($('p.a-seccion').first().text())))throw new Error('BON OANA article identity mismatch');
 const paragraphs=$('p[class^="foral-"]').map((_,node)=>clean($(node).text())).get();
 const body=normalize(paragraphs.join(' '));
 if(!body.includes(normalize(institution))||!body.includes('bases')||!body.includes('convocatoria'))throw new Error('BON OANA legal bases missing');
 const call=baseCall('oana-bon',url,now,'Navarra');
 call.title=title;call.organization=institution;call.province='Navarra';call.location='Navarra';call.category=categoryFor(title);
 call.description='Convocatoria de OANA publicada con sus bases en el Boletín Oficial de Navarra. Puede tratarse de una comisión de servicios para personal funcionario. El plazo, los requisitos detallados y la situación actual requieren consulta de las bases y de los actos posteriores.';
 call.documents=[{title:'Resolución y bases publicadas en el BON',url,kind:'bases',checkedAt:now,sha256:hash(html)}];call.sourceHash=hash(html);
 return callSchema.parse(call);
}
export async function scrapeOanaBon(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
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
 for(const bulletin of recent)try{for(const url of parseOanaBonSummary(await client.text(bulletin.url),bulletin.year,bulletin.number))urls.add(url);read++;}catch(error){warn(`${bulletin.url}: ${error instanceof Error?error.message:'BON summary unavailable'}`);}
 if(!read)throw new Error('No recent BON summary could be read');
 const calls:Call[]=[];
 for(const url of urls)try{calls.push(parseOanaBonArticle(await client.text(url),url,now));}catch(error){warn(`${url}: ${error instanceof Error?error.message:'BON bases unavailable'}`);}
 if(urls.size&&!calls.length)throw new Error('No OANA legal call could be verified');
 return calls;
}
