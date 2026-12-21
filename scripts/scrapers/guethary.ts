import {load} from 'cheerio';
import {callSchema, type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

export const GUETHARY_SEARCH='https://www.guethary.fr/recherche';
const origin='https://www.guethary.fr';
const terms=['emploi','recrutement'];

export function parseGuetharySearch(html:string,term:string,page:number):{urls:string[];pages:number}{
  const $=load(html);
  if(clean($('h1').first().text())!=='Recherche'||!clean($('main').text()).includes('résultats'))throw new Error('Guéthary search structure changed');
  const urls:string[]=[];
  $('main article h2 a[href]').each((_,a)=>{
    const title=clean($(a).text());
    if(!/\b(?:emplois?|recrutement)\b/i.test(title))return;
    const url=new URL($(a).attr('href')!,origin);
    if(url.origin!==origin||url.search||url.hash||!/^\/[a-z0-9-]+$/.test(url.pathname))throw new Error('Unexpected Guéthary notice URL');
    urls.push(url.href);
  });
  const pagination=$('nav[aria-label="Pagination"] a[href]').map((_,a)=>$(a).attr('href')).get();
  let pages=page;
  for(const href of pagination){const url=new URL(href,origin);if(url.origin!==origin||!url.pathname.startsWith(`/recherche/${term}`))throw new Error('Unexpected Guéthary pagination');pages=Math.max(pages,Number(url.pathname.match(/page_(\d+)$/)?.[1]||1));}
  if(pages>50)throw new Error('Guéthary search pagination too large');
  return {urls,pages};
}

export function parseGuetharyNotice(html:string,url:string,now:string):Call|null{
  const $=load(html),title=clean($('h1').first().text()),body=clean($('main').text());
  if(!/\b(?:emplois?|recrutement)\b/i.test(title)||!/(?:commune|mairie) de gu[eé]thary/i.test(body))return null;
  // Emploi Territorial already has a recurring departmental connector.
  if($('main a[href*="emploi-territorial.fr/offre/"]').length)return null;
  if(!/\b(?:emplois?|recrut\w*|candidatur\w*|postes?)\b/i.test(body))return null;
  const call=baseCall('guethary',url,now,'País Vasco francés');
  call.id=stableId('guethary',url);call.title=title;call.organization='Commune de Guéthary';
  call.location='Guéthary';call.province='Lapurdi';call.places=null;
  const months:Record<string,string>={janvier:'01',fevrier:'02',mars:'03',avril:'04',mai:'05',juin:'06',juillet:'07',aout:'08',septembre:'09',octobre:'10',novembre:'11',decembre:'12'};
  const normalized=body.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const date=normalized.match(/(?:avant le|date limite de candidature\s*:?\s*(?:le)?)\s*(\d{1,2})\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\s+(20\d{2})/);
  call.deadline=date?`${date[3]}-${months[date[2]]}-${date[1].padStart(2,'0')}`:null;
  call.status=call.deadline?(call.deadline<now.slice(0,10)?'Cerrada':'Abierta'):'Pendiente de confirmar';
  const seasonYear=title.match(/\b(20\d{2})\b/)?.[1];
  if(!call.deadline&&seasonYear&&/juillet et ao[uû]t/i.test(body)&&`${seasonYear}-08-31`<now.slice(0,10))call.status='Cerrada';
  call.educationText='Consulter l’annonce municipale pour les conditions de candidature.';
  call.requirements=[];call.description='Annonce de recrutement publiée par la commune de Guéthary. Les conditions et la procédure figurent sur la page officielle; aucun programme d’examen distinct n’a été vérifié.';
  call.documents=[{title:'Annonce municipale',url,kind:'guia',checkedAt:now,sha256:hash(html)}];call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeGuethary(client:OfficialClient,now:string):Promise<Call[]>{
  const urls=new Set<string>();
  for(const term of terms){
    let page=1,pages=1;
    do {const url=`${GUETHARY_SEARCH}/${term}${page>1?`/page_${page}`:''}`;
      const result=parseGuetharySearch(await client.text(url),term,page);
      for(const item of result.urls)urls.add(item);
      pages=result.pages;page++;
    } while(page<=pages);
  }
  const calls:Call[]=[];
  for(const url of urls){const call=parseGuetharyNotice(await client.text(url),url,now);if(call)calls.push(call);}
  return calls;
}
