import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,canonical,categoryFor,clean,linkList,pdfText} from './shared';

export const LEKUNBERRI_LIST='https://www.lekunberri.eus/es/category/empleo-publico/';
type Listing={title:string;url:string};
const municipal=/Ayuntamiento de Lekunberri/i;
const recruitment=/convocatoria|plaza|contrataci[oó]n/i;
const excluded=/lista|admitid|aprobados|resultado|provisional|definitiv|promoci[oó]n interna/i;
const pdf=/^https:\/\/www\.lekunberri\.eus\/wp-content\/uploads\/\d{4}\/\d{2}\/[^?#]+\.pdf$/i;

export function parseLekunberriList(html:string):{listings:Listing[];pages:number}{
  const $=load(html);
  if(!/Empleo p[uú]blico/i.test(clean($('h1').first().text())))throw new Error('No se reconoce el archivo de empleo público de Lekunberri');
  const cards=$('article.category-empleo-publico');
  const pages=Math.max(1,...$('a.page-numbers[href]').map((_,a)=>Number(canonical($(a).attr('href')??'',LEKUNBERRI_LIST)?.match(/\/category\/empleo-publico\/page\/(\d+)\/$/)?.[1]??0)).get());
  if(pages>30)throw new Error('Paginación inesperada en Lekunberri');
  const listings=cards.map((_,node)=>{
    const link=$(node).find('h2.entry-title a,h3.entry-title a').first();
    const title=clean(link.text()),url=canonical(link.attr('href')??'',LEKUNBERRI_LIST);
    if(!title||!url?.startsWith('https://www.lekunberri.eus/es/'))throw new Error('Entrada incompleta en Lekunberri');
    return {title,url};
  }).get().filter(item=>municipal.test(item.title)&&recruitment.test(item.title)&&!excluded.test(item.title));
  return {listings,pages};
}

export function parseLekunberriDetail(html:string,listing:Listing,now:string):Call|null{
  const $=load(html),article=$('article').first();
  const title=clean(article.find('h1').first().text());
  if(title!==listing.title)throw new Error('El título de Lekunberri no coincide con el archivo');
  const body=clean(article.text());
  if(!municipal.test(body))return null;
  const documents=linkList($,'article a[href]',listing.url)
    .filter(link=>pdf.test(link.url)&&/bases|convocatoria/i.test(`${link.title} ${decodeURIComponent(link.url)}`)&&!/lista|admitid|resultado|provisional|definitiv/i.test(link.title))
    .map(link=>({...link,kind:'bases' as const,checkedAt:null,sha256:null}));
  if(!documents.length)return null;
  const call=baseCall('lekunberri',listing.url,now,'Navarra');
  call.title=title;call.organization='Ayuntamiento de Lekunberri';call.location='Lekunberri';call.province='Navarra';
  call.category=categoryFor(title);call.places=Number(title.match(/\b(\d+)\s+(?:plazas?|personas|peones)\b/i)?.[1]??0)||(/\buna?\s+plaza\b/i.test(title)?1:null);
  call.status='Pendiente de confirmar';
  call.description='Convocatoria municipal archivada con bases originales enlazadas. El plazo de solicitud y los requisitos se deben comprobar en las bases; las noticias de empleo de otros empleadores se excluyen.';
  call.documents=documents;call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeLekunberri(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const first=parseLekunberriList(await client.text(LEKUNBERRI_LIST));
  const listings=[...first.listings];
  for(let page=2;page<=first.pages;page++)listings.push(...parseLekunberriList(await client.text(`${LEKUNBERRI_LIST}page/${page}/`)).listings);
  if(new Set(listings.map(item=>item.url)).size!==listings.length)throw new Error('Páginas repetidas en Lekunberri');
  const calls:Call[]=[];
  for(const listing of listings){
    try{
      const call=parseLekunberriDetail(await client.text(listing.url),listing,now);
      if(!call){warn(`${listing.url}: sin bases municipales enlazadas`);continue;}
      for(const doc of call.documents){
        try{const result=await pdfText(client,doc.url);doc.sha256=result.sha256;doc.checkedAt=now;}
        catch(error){warn(`${doc.url}: ${error instanceof Error?error.message:'PDF no disponible'}`);}
      }
      calls.push(callSchema.parse(call));
    }catch(error){warn(`${listing.url}: ${error instanceof Error?error.message:'Ficha no disponible'}`);}
  }
  if(!calls.length)throw new Error('No hay convocatorias verificadas de Lekunberri');
  return calls;
}
