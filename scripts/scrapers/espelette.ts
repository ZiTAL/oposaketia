import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

export const ESPELETTE_NEWS='https://www.mairie-espelette.fr/fr/actualites/';
const origin='https://www.mairie-espelette.fr';
const recruitment=/\b(?:recrutement|recrute|emploi|emplois|poste|postes|candidature)\b/i;

export function parseEspeletteArchive(html:string):{urls:string[];next:string|null}{
  const $=load(html);
  if(clean($('h1.page-title').first().text())!=='Actualités' && !clean($('body').text()).includes('Actualités'))throw new Error('Espelette news archive changed');
  const urls:string[]=[];
  $('article h1.entry-title a[href]').each((_,a)=>{
    if(!recruitment.test(clean($(a).text())))return;
    const u=new URL($(a).attr('href')!,origin);
    if(u.origin!==origin||u.search||u.hash||!/^\/fr\/[a-z0-9-]+\/$/.test(u.pathname))throw new Error('Unexpected Espelette news URL');
    urls.push(u.href);
  });
  const older=$('a[href]').filter((_,a)=>/Older posts/i.test(clean($(a).text()))).first().attr('href');
  if(!older)return {urls,next:null};
  const next=new URL(older,origin);
  if(next.origin!==origin||next.search||!/^\/fr\/actualites\/page\/[1-9]\d*\/$/.test(next.pathname) || Number(next.pathname.match(/page\/(\d+)/)?.[1])<2)throw new Error('Unexpected Espelette archive pagination');
  return {urls,next:next.href};
}

export function parseEspeletteNotice(html:string,url:string,now:string):Call|null{
  const $=load(html),article=$('article').first();
  const title=clean(article.find('h1.entry-title').first().text());
  const content=article.find('.entry-content');
  const body=clean(content.text());
  if(!recruitment.test(title)||!/(?:commune d[’']Espelette|mairie d[’']Espelette|Ezpeletako herriko etxeak)/i.test(body))return null;
  if(content.find('a[href*="emploi-territorial.fr/offre/"]').length)return null;
  const call=baseCall('espelette',url,now,'País Vasco francés');
  call.id=stableId('espelette',url);call.title=title;call.organization='Commune d’Espelette';
  call.location='Espelette';call.province='Lapurdi';call.places=null;
  call.status='Pendiente de confirmar';call.deadline=null;
  call.educationText='Consulter l’annonce municipale pour les conditions de candidature.';
  call.requirements=[];
  call.description='Annonce de recrutement publiée dans les actualités municipales. Vérifier la période de candidature sur la page officielle.';
  call.documents=[{title:'Annonce municipale',url,kind:'guia',checkedAt:now,sha256:hash(html)}];
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeEspelette(client:Pick<OfficialClient,'text'>,now:string):Promise<Call[]>{
  const found=new Set<string>();let page=ESPELETTE_NEWS;
  // New calls enter at the front. Ten pages cover bursts between scheduled runs.
  for(let n=0;n<10;n++){
    const result=parseEspeletteArchive(await client.text(page));
    for(const url of result.urls)found.add(url);
    if(!result.next)break;
    page=result.next;
  }
  const calls:Call[]=[];
  for(const url of found){const call=parseEspeletteNotice(await client.text(url),url,now);if(call)calls.push(call);}
  return calls;
}
