import {load} from 'cheerio';
import {callSchema, type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean} from './shared';

const origin='https://www.villefranque.fr';
const terms=['emploi','recrutement'];
export function parseVillefranqueSearch(html:string,term:string,page:number):{urls:string[];pages:number}{
  const $=load(html);
  if(clean($('h1').first().text())!=='Recherche'||!/\d+ résultats/.test(clean($('main').text())))throw new Error('Villefranque search structure changed');
  const urls:string[]=[];
  $('main article h2 a[href]').each((_,a)=>{
    if(!/\b(?:emplois?|recrutement)\b/i.test(clean($(a).text())))return;
    const url=new URL($(a).attr('href')!,origin);
    if(url.origin!==origin||url.search||url.hash||!/^\/[a-z0-9-]+$/.test(url.pathname))throw new Error('Unexpected Villefranque notice URL');
    urls.push(url.href);
  });
  let pages=page;
  $('nav[aria-label="Pagination"] a[href]').each((_,a)=>{
    const link=new URL($(a).attr('href')!,origin);
    if(link.origin!==origin||!link.pathname.startsWith(`/recherche/${term}`))throw new Error('Unexpected Villefranque pagination');
    pages=Math.max(pages,Number(link.pathname.match(/page_(\d+)$/)?.[1]||1));
  });
  if(pages>50)throw new Error('Villefranque search pagination too large');
  return {urls,pages};
}
export function parseVillefranqueNotice(html:string,url:string,now:string):Call|null{
  const $=load(html),title=clean($('h1').first().text()),body=clean($('#description,#texte').text());
  if(!/\b(?:emplois?|recrutement)\b/i.test(title)||!/(?:la mairie recherche|la commune de villefranque|mairie de villefranque)/i.test(body))return null;
  if(!/\b(?:recherche|recrute|candidature|cv)\b/i.test(body))return null;
  if($('a[href*="emploi-territorial.fr/offre/"]').length)return null;
  const call=baseCall('villefranque',url,now,'País Vasco francés');
  call.title=title;call.organization='Commune de Villefranque';call.location='Villefranque';call.province='Lapurdi';call.places=null;
  call.requirements=[];call.educationText='Consulter l’annonce municipale pour les conditions de candidature.';
  call.description='Annonce de recrutement publiée par la mairie de Villefranque. Vérifier la période de candidature sur la page officielle. Aucun programme d’examen distinct vérifié.';
  const end=$('input#aaaa-mm-jj-fin').attr('value');
  if(end&&/^20\d\d-\d\d-\d\d$/.test(end)&&end<now.slice(0,10))call.status='Cerrada';
  call.documents=[{title:'Annonce municipale',url,kind:'guia',checkedAt:now,sha256:hash(html)}];call.sourceHash=hash(html);
  return callSchema.parse(call);
}
export async function scrapeVillefranque(client:OfficialClient,now:string):Promise<Call[]>{
  const urls=new Set<string>();
  for(const term of terms){
    let page=1,pages=1;
    do {const path=`${origin}/recherche/${term}${page>1?`/page_${page}`:''}`;
      const result=parseVillefranqueSearch(await client.text(path),term,page);
      for(const url of result.urls)urls.add(url);
      pages=result.pages;page++;
    } while(page<=pages);
  }
  const calls:Call[]=[];
  for(const url of urls){const call=parseVillefranqueNotice(await client.text(url),url,now);if(call)calls.push(call);}
  return calls;
}
