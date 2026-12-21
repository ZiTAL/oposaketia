import {load} from 'cheerio';
import {callSchema, type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean} from './shared';

export const SAINT_PIERRE_LISTING='https://www.saintpierredirube.fr/fr/category/offres-demploi/';
const origin='https://www.saintpierredirube.fr';

export function parseSaintPierreListing(html:string):{urls:string[];next:string|null}{
  const $=load(html);
  if(!/offres d.emploi/i.test(clean($('h1').first().text())))throw new Error('Saint-Pierre employment category changed');
  const urls:string[]=[];
  $('main article.category-offres-demploi h1 a[href], main article.category-offres-demploi h2 a[href], main article.category-offres-demploi h3 a[href]').each((_,a)=>{
    const url=new URL($(a).attr('href')!,origin);
    if(url.origin!==origin||!/^\/fr\/[a-z0-9-]+\/$/.test(url.pathname))throw new Error('Unexpected Saint-Pierre offer URL');
    urls.push(url.href);
  });
  const nextHref=$('a.next.page-numbers, a[rel="next"]').first().attr('href');
  const next=nextHref?new URL(nextHref,origin):null;
  if(next&&(next.origin!==origin||!/^\/fr\/category\/offres-demploi\/page\/\d+\/$/.test(next.pathname)))throw new Error('Unexpected Saint-Pierre pagination');
  return {urls:[...new Set(urls)],next:next?.href??null};
}

export function parseSaintPierreNotice(html:string,url:string,now:string):Call|null{
  const $=load(html),title=clean($('main article h1').first().text()),body=clean($('main article .entry-content').first().text());
  if(!title||!body||!/emploi|recrut/i.test(title)||!/Saint.Pierre d.Irube|Hiriburu/i.test(body))return null;
  if(/\bCCAS\b/i.test(body))return null;
  if(!/candidatur|recherche|recrute|contrat/i.test(body))return null;
  if($('main article a[href*="emploi-territorial.fr/offre/"]').length)return null;
  const call=baseCall('saint-pierre-dirube',url,now,'País Vasco francés');
  call.title=title;call.organization="Commune de Saint-Pierre-d'Irube";call.location="Saint-Pierre-d'Irube";call.province='Lapurdi';
  call.requirements=[];call.educationText='Consulter l’annonce municipale pour les conditions de candidature.';
  call.description='Annonce de recrutement publiée par la commune. Vérifier la période de candidature sur la page officielle; aucun programme d’examen distinct vérifié.';
  call.documents=[{title:'Annonce municipale',url,kind:'guia',checkedAt:now,sha256:hash(html)}];call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeSaintPierreDirube(client:OfficialClient,now:string):Promise<Call[]>{
  const urls=new Set<string>(),seen=new Set<string>();let page:string|null=SAINT_PIERRE_LISTING;
  while(page){
    if(seen.has(page)||seen.size>=50)throw new Error('Saint-Pierre pagination loop or limit');
    seen.add(page);const result=parseSaintPierreListing(await client.text(page));
    for(const url of result.urls)urls.add(url);
    page=result.next;
  }
  const calls:Call[]=[];
  for(const url of urls){const call=parseSaintPierreNotice(await client.text(url),url,now);if(call)calls.push(call);}
  return calls;
}
